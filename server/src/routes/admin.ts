import { Router } from 'express';
import db from '../db/database.js';
import { authMiddleware, adminMiddleware, AuthRequest } from '../middleware/auth.js';
import { releaseCredits, refundCredits } from '../services/escrow.js';

const router = Router();

// All admin routes require auth + admin role
router.use(authMiddleware, adminMiddleware);

// Dashboard stats
router.get('/dashboard', (req: AuthRequest, res) => {
  const stats = {
    totalUsers: (db.prepare('SELECT COUNT(*) as count FROM users').get() as any).count,
    onlineUsers: (db.prepare("SELECT COUNT(*) as count FROM users WHERE is_online = 1").get() as any).count,
    totalRooms: (db.prepare('SELECT COUNT(*) as count FROM rooms').get() as any).count,
    activeRooms: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status IN ('waiting', 'ready', 'playing', 'confirming')").get() as any).count,
    totalEscrow: (db.prepare("SELECT COALESCE(SUM(credit_amount), 0) as total FROM rooms WHERE status IN ('waiting', 'ready', 'playing', 'confirming')").get() as any).total * 2,
    disputedRooms: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'disputed'").get() as any).count,
    completedToday: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'completed' AND date(updated_at) = date('now')").get() as any).count,
    todayRooms: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE date(created_at) = date('now')").get() as any).count,
    todayUsers: (db.prepare("SELECT COUNT(*) as count FROM users WHERE date(created_at) = date('now')").get() as any).count,
    totalCredits: (db.prepare("SELECT COALESCE(SUM(credits), 0) as total FROM users").get() as any).total,
  };

  // Recent 7-day stats for chart
  const dailyStats = db.prepare(`
    SELECT 
      date(created_at) as date,
      COUNT(*) as rooms,
      SUM(credit_amount) as escrow_value
    FROM rooms
    WHERE created_at >= datetime('now', '-7 days')
    GROUP BY date(created_at)
    ORDER BY date ASC
  `).all();

  res.json({ stats, dailyStats });
});

// All rooms for admin
router.get('/rooms', (req: AuthRequest, res) => {
  const { status, search, page: pageStr } = req.query;
  const page = parseInt(pageStr as string) || 1;
  const limit = 10;
  const offset = (page - 1) * limit;

  let where = 'WHERE 1=1';
  const params: any[] = [];

  if (status && status !== 'all') {
    where += ' AND r.status = ?';
    params.push(status);
  }
  if (search) {
    where += ' AND (r.room_code LIKE ? OR c.username LIKE ? OR o.username LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const rooms = db.prepare(`
    SELECT r.*, 
      c.username as creator_username, c.display_name as creator_display_name,
      o.username as opponent_username, o.display_name as opponent_display_name
    FROM rooms r
    LEFT JOIN users c ON r.creator_id = c.id
    LEFT JOIN users o ON r.opponent_id = o.id
    ${where}
    ORDER BY r.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  const total = db.prepare(`
    SELECT COUNT(*) as count FROM rooms r 
    LEFT JOIN users c ON r.creator_id = c.id
    LEFT JOIN users o ON r.opponent_id = o.id
    ${where}
  `).get(...params) as any;

  // Status counts
  const statusCounts = {
    all: (db.prepare('SELECT COUNT(*) as count FROM rooms').get() as any).count,
    waiting: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'waiting'").get() as any).count,
    playing: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status IN ('ready', 'playing')").get() as any).count,
    confirming: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'confirming'").get() as any).count,
    completed: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'completed'").get() as any).count,
    disputed: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'disputed'").get() as any).count,
  };

  res.json({ rooms, total: total.count, page, totalPages: Math.ceil(total.count / limit), statusCounts });
});

// Admin resolve dispute
router.post('/rooms/:id/resolve', (req: AuthRequest, res) => {
  try {
    const { winner_id, note } = req.body;
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id) as any;
    if (!room) return res.status(404).json({ error: 'ไม่พบห้อง' });

    let msgResult: any = null;

    if (winner_id === 'refund') {
      refundCredits(room.id);
      msgResult = db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'แอดมินตัดสินให้คืนเครดิตทั้งสองฝ่าย', 'system')").run(room.id);
    } else {
      releaseCredits(room.id, parseInt(winner_id));
      const winner = db.prepare('SELECT username FROM users WHERE id = ?').get(parseInt(winner_id)) as any;
      msgResult = db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, ?, 'system')")
        .run(room.id, `แอดมินตัดสิน: ${winner?.username} ชนะ เครดิตถูกโอนแล้ว`);
    }

    const systemMsg = db.prepare(`
      SELECT m.*, u.username, u.display_name, u.avatar_url
      FROM chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.id = ?
    `).get(msgResult.lastInsertRowid);

    // Real-time update
    if ((req as any).io) {
      const payload = { roomId: room.id };
      (req as any).io.to(`room-${room.id}`).emit('room-updated', payload);
      (req as any).io.to(`user-${room.creator_id}`).emit('room-updated', payload);
      if (room.opponent_id) {
        (req as any).io.to(`user-${room.opponent_id}`).emit('room-updated', payload);
      }
      (req as any).io.emit('rooms-updated', payload);
      (req as any).io.to(`room-${room.id}`).emit('new-message', systemMsg);
    }

    // Log admin action
    db.prepare(`
      INSERT INTO admin_logs (admin_id, action, target_type, target_id, note)
      VALUES (?, 'resolve_dispute', 'room', ?, ?)
    `).run(req.user!.id, room.id, note || null);

    res.json({ message: 'ตัดสินเรียบร้อย' });
  } catch (error) {
    console.error('Resolve error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// All users
router.get('/users', (req: AuthRequest, res) => {
  const users = db.prepare(`
    SELECT id, username, email, display_name, credits, role, is_online, is_banned, created_at,
      (SELECT COUNT(*) FROM rooms WHERE creator_id = users.id OR opponent_id = users.id) as total_rooms,
      (SELECT COUNT(*) FROM rooms WHERE winner_id = users.id) as wins
    FROM users
    ORDER BY created_at DESC
  `).all();

  res.json({ users });
});

// Adjust credits
router.post('/users/:id/adjust-credits', (req: AuthRequest, res) => {
  const { amount, note } = req.body;
  if (typeof amount !== 'number' || amount === 0) {
    return res.status(400).json({ error: 'จำนวนเครดิตไม่ถูกต้อง' });
  }
  const targetUserId = parseInt(String(req.params.id));
  const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(targetUserId) as any;
  if (!user) return res.status(404).json({ error: 'ไม่พบผู้ใช้' });

  const newBalance = user.credits + amount;
  if (newBalance < 0) {
    return res.status(400).json({ error: 'เครดิตผู้ใช้ไม่สามารถติดลบได้' });
  }

  const type = amount > 0 ? 'topup' : 'withdraw';
  const refCode = `ADM${Date.now()}`;

  const transaction = db.transaction(() => {
    db.prepare("UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?").run(newBalance, targetUserId);
    db.prepare(`
      INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
      VALUES (?, ?, ?, ?, ?, 'completed', ?)
    `).run(targetUserId, type, amount, newBalance, refCode, note || `แอดมินปรับปรุงยอดเงิน: ${amount > 0 ? '+' : ''}${amount}`);

    // Log admin action
    db.prepare(`
      INSERT INTO admin_logs (admin_id, action, target_type, target_id, note)
      VALUES (?, 'adjust_credits', 'user', ?, ?)
    `).run(req.user!.id, targetUserId, `ปรับปรุงเครดิต ${amount} (ยอดใหม่: ${newBalance}) | โน้ต: ${note || '-'}`);
  });

  transaction();

  res.json({ message: 'ปรับปรุงเครดิตสำเร็จ', credits: newBalance });
});

// Toggle ban status
router.post('/users/:id/toggle-ban', (req: AuthRequest, res) => {
  const targetUserId = parseInt(String(req.params.id));
  if (targetUserId === req.user!.id) {
    return res.status(400).json({ error: 'ไม่สามารถแบนตัวเองได้' });
  }
  const user = db.prepare('SELECT is_banned, username FROM users WHERE id = ?').get(targetUserId) as any;
  if (!user) return res.status(404).json({ error: 'ไม่พบผู้ใช้' });

  const newBanStatus = user.is_banned ? 0 : 1;
  db.prepare("UPDATE users SET is_banned = ?, updated_at = datetime('now') WHERE id = ?").run(newBanStatus, targetUserId);

  // Log admin action
  db.prepare(`
    INSERT INTO admin_logs (admin_id, action, target_type, target_id, note)
    VALUES (?, 'toggle_ban', 'user', ?, ?)
  `).run(req.user!.id, targetUserId, `${newBanStatus ? 'แบน' : 'ปลดแบน'} ผู้ใช้ ${user.username}`);

  res.json({ message: newBanStatus ? 'แบนผู้ใช้งานเรียบร้อย' : 'ปลดแบนผู้ใช้งานเรียบร้อย', is_banned: newBanStatus });
});

// Activity feed
router.get('/activity', (req: AuthRequest, res) => {
  const activities = db.prepare(`
    SELECT al.*, u.username as admin_username
    FROM admin_logs al
    LEFT JOIN users u ON al.admin_id = u.id
    ORDER BY al.created_at DESC
    LIMIT 50
  `).all();

  // Also get recent system activities
  const recentRooms = db.prepare(`
    SELECT r.room_code, r.status, r.credit_amount, r.updated_at, 
      c.username as creator_username, o.username as opponent_username
    FROM rooms r
    LEFT JOIN users c ON r.creator_id = c.id
    LEFT JOIN users o ON r.opponent_id = o.id
    ORDER BY r.updated_at DESC
    LIMIT 20
  `).all();

  res.json({ activities, recentRooms });
});

export default router;
