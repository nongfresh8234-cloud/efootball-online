import { Router } from 'express';
import db from '../db/database.js';
import { authMiddleware, adminMiddleware } from '../middleware/auth.js';
import { releaseCredits, refundCredits } from '../services/escrow.js';
const router = Router();
// All admin routes require auth + admin role
router.use(authMiddleware, adminMiddleware);
// Dashboard stats
router.get('/dashboard', (req, res) => {
    const stats = {
        totalUsers: db.prepare('SELECT COUNT(*) as count FROM users').get().count,
        onlineUsers: db.prepare("SELECT COUNT(*) as count FROM users WHERE is_online = 1").get().count,
        totalRooms: db.prepare('SELECT COUNT(*) as count FROM rooms').get().count,
        activeRooms: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status IN ('waiting', 'ready', 'playing', 'confirming')").get().count,
        totalEscrow: db.prepare("SELECT COALESCE(SUM(credit_amount), 0) as total FROM rooms WHERE status IN ('waiting', 'ready', 'playing', 'confirming')").get().total * 2,
        disputedRooms: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'disputed'").get().count,
        completedToday: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'completed' AND date(updated_at) = date('now')").get().count,
        todayRooms: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE date(created_at) = date('now')").get().count,
        todayUsers: db.prepare("SELECT COUNT(*) as count FROM users WHERE date(created_at) = date('now')").get().count,
        totalCredits: db.prepare("SELECT COALESCE(SUM(credits), 0) as total FROM users").get().total,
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
router.get('/rooms', (req, res) => {
    const { status, search, page: pageStr } = req.query;
    const page = parseInt(pageStr) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;
    let where = 'WHERE 1=1';
    const params = [];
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
  `).get(...params);
    // Status counts
    const statusCounts = {
        all: db.prepare('SELECT COUNT(*) as count FROM rooms').get().count,
        waiting: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'waiting'").get().count,
        playing: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status IN ('ready', 'playing')").get().count,
        confirming: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'confirming'").get().count,
        completed: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'completed'").get().count,
        disputed: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'disputed'").get().count,
    };
    res.json({ rooms, total: total.count, page, totalPages: Math.ceil(total.count / limit), statusCounts });
});
// Admin resolve dispute
router.post('/rooms/:id/resolve', (req, res) => {
    try {
        const { winner_id, note } = req.body;
        const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
        if (!room)
            return res.status(404).json({ error: 'ไม่พบห้อง' });
        if (winner_id === 'refund') {
            refundCredits(room.id);
            db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'แอดมินตัดสินให้คืนเครดิตทั้งสองฝ่าย', 'system')").run(room.id);
        }
        else {
            releaseCredits(room.id, parseInt(winner_id));
            const winner = db.prepare('SELECT username FROM users WHERE id = ?').get(parseInt(winner_id));
            db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, ?, 'system')")
                .run(room.id, `แอดมินตัดสิน: ${winner?.username} ชนะ เครดิตถูกโอนแล้ว`);
        }
        // Log admin action
        db.prepare(`
      INSERT INTO admin_logs (admin_id, action, target_type, target_id, note)
      VALUES (?, 'resolve_dispute', 'room', ?, ?)
    `).run(req.user.id, room.id, note || null);
        res.json({ message: 'ตัดสินเรียบร้อย' });
    }
    catch (error) {
        console.error('Resolve error:', error);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});
// All users
router.get('/users', (req, res) => {
    const users = db.prepare(`
    SELECT id, username, email, display_name, credits, role, is_online, created_at,
      (SELECT COUNT(*) FROM rooms WHERE creator_id = users.id OR opponent_id = users.id) as total_rooms,
      (SELECT COUNT(*) FROM rooms WHERE winner_id = users.id) as wins
    FROM users
    ORDER BY created_at DESC
  `).all();
    res.json({ users });
});
// Activity feed
router.get('/activity', (req, res) => {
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
