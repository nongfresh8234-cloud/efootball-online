import { Router } from 'express';
import jwt from 'jsonwebtoken';
import db from '../db/database.js';
import { authMiddleware, AuthRequest, JWT_SECRET } from '../middleware/auth.js';
import { lockCredits, releaseCredits, refundCredits } from '../services/escrow.js';
import { createNotification } from '../services/notification.js';
import { sanitizeInput } from '../utils/sanitize.js';

const router = Router();

function emitRoomUpdated(req: AuthRequest, room: any, messages: any[] = []) {
  const io = (req as any).io;
  if (!io || !room?.id) return;

  const payload = { roomId: room.id };
  io.to(`room-${room.id}`).emit('room-updated', payload);
  io.emit('rooms-updated', payload);

  if (room.creator_id) {
    io.to(`user-${room.creator_id}`).emit('room-updated', payload);
  }
  if (room.opponent_id) {
    io.to(`user-${room.opponent_id}`).emit('room-updated', payload);
  }

  for (const message of messages) {
    if (message) {
      io.to(`room-${room.id}`).emit('new-message', message);
    }
  }
}

// Create room
router.post('/', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { mode, match_type, credit_amount, room_name, rules, result_method, allow_self_resolve } = req.body;
    const allowSelfResolveValue = allow_self_resolve === false || allow_self_resolve === 0 ? 0 : 1;

    if (!mode || !match_type || credit_amount === undefined) {
      return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบ' });
    }

    if (typeof credit_amount !== 'number' || !Number.isInteger(credit_amount) || credit_amount < 10 || credit_amount > 100000) {
      return res.status(400).json({ error: 'จำนวนเครดิตต้องเป็นตัวเลขจำนวนเต็มบวกระหว่าง 10-100,000' });
    }

    // Check balance
    const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user!.id) as any;
    if (user.credits < credit_amount) {
      return res.status(400).json({ error: 'เครดิตไม่เพียงพอ' });
    }

    // Generate room code
    const lastRoom = db.prepare('SELECT id FROM rooms ORDER BY id DESC LIMIT 1').get() as any;
    const nextId = (lastRoom?.id || 0) + 1;
    const room_code = `#${nextId}`;

    const cleanRoomName = room_name ? sanitizeInput(String(room_name).trim()) : null;
    const cleanRules = rules ? sanitizeInput(String(rules).trim()) : null;

    // Create room
    const result = db.prepare(`
      INSERT INTO rooms (room_code, creator_id, mode, match_type, credit_amount, room_name, rules, result_method, allow_self_resolve)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      room_code, req.user!.id, mode, match_type, credit_amount,
      cleanRoomName, cleanRules,
      result_method || 'screenshot', allowSelfResolveValue
    );

    const roomId = result.lastInsertRowid as number;

    // Lock credits
    const locked = lockCredits(req.user!.id, credit_amount, roomId);
    if (!locked) {
      db.prepare('DELETE FROM rooms WHERE id = ?').run(roomId);
      return res.status(400).json({ error: 'ไม่สามารถกักเครดิตได้' });
    }

    // System message
    db.prepare(`
      INSERT INTO chat_messages (room_id, user_id, message, type)
      VALUES (?, NULL, ?, 'system')
    `).run(roomId, `สร้างห้องเดิมพันสำเร็จ รหัสห้อง ${room_code}`);

    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId);
    emitRoomUpdated(req, room);
    res.status(201).json({ room });
  } catch (error) {
    console.error('Create room error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// List rooms
router.get('/', (req, res) => {
  const { mode, min_credit, max_credit, status, search, page: pageStr } = req.query;
  const page = parseInt(pageStr as string) || 1;
  const limit = 10;
  const offset = (page - 1) * limit;

  let where = 'WHERE 1=1';
  const params: any[] = [];

  let requestingUserId: number | null = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };
      requestingUserId = decoded.userId;
    } catch (err) {}
  }

  if (mode && mode !== 'all') {
    where += ' AND r.mode = ?';
    params.push(mode);
  }
  if (min_credit) {
    where += ' AND r.credit_amount >= ?';
    params.push(parseInt(min_credit as string));
  }
  if (max_credit) {
    where += ' AND r.credit_amount <= ?';
    params.push(parseInt(max_credit as string));
  }
  if (search) {
    where += ' AND (r.room_code LIKE ? OR r.room_name LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  // Handle status and participant security checks
  if (status && status !== 'all') {
    if (status === 'waiting') {
      where += ' AND (r.status = \'waiting\' AND r.opponent_id IS NULL)';
    } else {
      if (requestingUserId !== null) {
        where += ' AND r.status = ? AND (r.creator_id = ? OR r.opponent_id = ?)';
        params.push(status, requestingUserId, requestingUserId);
      } else {
        where += ' AND 1=0'; // Outsiders cannot query active status
      }
    }
  } else {
    // status is 'all' or undefined
    if (requestingUserId !== null) {
      where += ' AND ((r.status = \'waiting\' AND r.opponent_id IS NULL) OR (r.creator_id = ? OR r.opponent_id = ?))';
      params.push(requestingUserId, requestingUserId);
    } else {
      where += ' AND (r.status = \'waiting\' AND r.opponent_id IS NULL)';
    }
  }

  const rooms = db.prepare(`
    SELECT r.*, 
      c.username as creator_username, c.display_name as creator_display_name, c.avatar_url as creator_avatar,
      o.username as opponent_username, o.display_name as opponent_display_name, o.avatar_url as opponent_avatar
    FROM rooms r
    LEFT JOIN users c ON r.creator_id = c.id
    LEFT JOIN users o ON r.opponent_id = o.id
    ${where}
    ORDER BY r.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  const total = db.prepare(`SELECT COUNT(*) as count FROM rooms r ${where}`).get(...params) as any;

  // Stats
  const stats = {
    open: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'waiting'").get() as any).count,
    playing: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'playing'").get() as any).count,
    confirming: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'confirming'").get() as any).count,
  };

  res.json({ 
    rooms, 
    total: total.count, 
    page, 
    totalPages: Math.ceil(total.count / limit),
    stats
  });
});

// Get room detail
router.get('/:id', (req, res) => {
  const room = db.prepare(`
    SELECT r.*, 
      c.username as creator_username, c.display_name as creator_display_name, c.avatar_url as creator_avatar, c.credits as creator_credits, c.created_at as creator_joined, c.is_online as creator_online,
      o.username as opponent_username, o.display_name as opponent_display_name, o.avatar_url as opponent_avatar, o.credits as opponent_credits, o.created_at as opponent_joined, o.is_online as opponent_online
    FROM rooms r
    LEFT JOIN users c ON r.creator_id = c.id
    LEFT JOIN users o ON r.opponent_id = o.id
    WHERE r.id = ? OR r.room_code = ?
  `).get(req.params.id, `#${req.params.id}`);

  if (!room) {
    return res.status(404).json({ error: 'ไม่พบห้อง' });
  }

  // Security Check: If room is not waiting or has opponent, only creator, opponent, or admin can access
  const rObj = room as any;
  if (rObj.status !== 'waiting' || rObj.opponent_id !== null) {
    let requestingUserId: number | null = null;
    let requestingUserRole: string | null = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };
        requestingUserId = decoded.userId;
        const user = db.prepare('SELECT role FROM users WHERE id = ?').get(requestingUserId) as any;
        if (user) {
          requestingUserRole = user.role;
        }
      } catch (err) {}
    }

    const isCreator = requestingUserId === rObj.creator_id;
    const isOpponent = requestingUserId === rObj.opponent_id;
    const isAdmin = requestingUserRole === 'admin';

    if (!isCreator && !isOpponent && !isAdmin) {
      return res.status(403).json({ error: 'ห้องนี้กำลังแข่งขันหรือสิ้นสุดการแข่งไปแล้ว บุคคลภายนอกไม่สามารถเข้าชมได้' });
    }
  }

  // Get chat messages
  const messages = db.prepare(`
    SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
    FROM chat_messages m
    LEFT JOIN users u ON m.user_id = u.id
    WHERE m.room_id = ?
    ORDER BY m.created_at ASC
  `).all((room as any).id);

  // Get evidence
  const evidenceList = db.prepare(`
    SELECT e.*, u.username, u.display_name
    FROM evidence e
    LEFT JOIN users u ON e.user_id = u.id
    WHERE e.room_id = ?
    ORDER BY e.uploaded_at DESC
  `).all((room as any).id);

  res.json({ room, messages, evidence: evidenceList });
});

// Join room
router.post('/:id/join', authMiddleware, (req: AuthRequest, res) => {
  try {
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id) as any;
    if (!room) {
      return res.status(404).json({ error: 'ไม่พบห้อง' });
    }

    if (room.status !== 'waiting') {
      return res.status(400).json({ error: 'ห้องนี้ไม่สามารถเข้าร่วมได้' });
    }

    if (room.creator_id === req.user!.id) {
      return res.status(400).json({ error: 'ไม่สามารถเข้าร่วมห้องของตัวเองได้' });
    }

    // Lock opponent's credits
    const locked = lockCredits(req.user!.id, room.credit_amount, room.id);
    if (!locked) {
      return res.status(400).json({ error: 'เครดิตไม่เพียงพอ' });
    }

    db.prepare(`
      UPDATE rooms SET opponent_id = ?, status = 'ready', updated_at = datetime('now') WHERE id = ?
    `).run(req.user!.id, room.id);

    // System message
    const msgResult = db.prepare(`
      INSERT INTO chat_messages (room_id, user_id, message, type)
      VALUES (?, NULL, ?, 'system')
    `).run(room.id, `${req.user!.display_name || req.user!.username} เข้าร่วมห้องแล้ว`);

    const systemMsg = db.prepare(`
      SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
      FROM chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.id = ?
    `).get(msgResult.lastInsertRowid);

    const updatedRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(room.id);

    emitRoomUpdated(req, updatedRoom, [systemMsg]);

    // Dispatch Notification
    createNotification(room.creator_id, '🎮 คู่แข่งจับคู่สำเร็จ', `มีผู้เล่นเข้าร่วมห้องแข่งขัน #${room.room_code} ของคุณแล้ว`);

    res.json({ room: updatedRoom, message: 'เข้าร่วมห้องสำเร็จ' });
  } catch (error) {
    console.error('Join room error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// Start match (creator confirms both ready)
router.post('/:id/start', authMiddleware, (req: AuthRequest, res) => {
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id) as any;
  if (!room) return res.status(404).json({ error: 'ไม่พบห้อง' });
  if (room.creator_id !== req.user!.id) return res.status(403).json({ error: 'เฉพาะเจ้าของห้อง' });
  if (room.status !== 'ready') return res.status(400).json({ error: 'ห้องยังไม่พร้อม' });

  db.prepare("UPDATE rooms SET status = 'playing', updated_at = datetime('now') WHERE id = ?").run(room.id);
  const msgResult = db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'เริ่มการแข่งขันแล้ว! ขอให้โชคดี', 'system')").run(room.id);

  const systemMsg = db.prepare(`
    SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
    FROM chat_messages m
    LEFT JOIN users u ON m.user_id = u.id
    WHERE m.id = ?
  `).get(msgResult.lastInsertRowid);

  emitRoomUpdated(req, room, [systemMsg]);

  // Dispatch Notification
  createNotification(room.opponent_id, '🏁 การแข่งขันเริ่มต้นขึ้นแล้ว', `เจ้าของห้องได้กดเริ่มการแข่งขันห้อง #${room.room_code} แล้ว`);

  res.json({ message: 'เริ่มการแข่งขันแล้ว' });
});

// Submit result
router.post('/:id/result', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { result } = req.body; // 'win' or 'lose'
    if (!['win', 'lose'].includes(result)) {
      return res.status(400).json({ error: 'ผลการแข่งไม่ถูกต้อง' });
    }

    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id) as any;
    if (!room) return res.status(404).json({ error: 'ไม่พบห้อง' });
    if (!['playing', 'confirming'].includes(room.status)) {
      return res.status(400).json({ error: room.status === 'ready' ? 'ต้องเริ่มการแข่งขันก่อนจึงจะส่งผลได้' : 'ไม่สามารถส่งผลได้ในสถานะนี้' });
    }

    const isCreator = room.creator_id === req.user!.id;
    const isOpponent = room.opponent_id === req.user!.id;
    if (!isCreator && !isOpponent) {
      return res.status(403).json({ error: 'คุณไม่ได้อยู่ในห้องนี้' });
    }

    const existingResult = isCreator ? room.creator_result : room.opponent_result;
    if (existingResult) {
      return res.status(400).json({ error: 'คุณส่งผลการแข่งขันไปแล้ว ไม่สามารถส่งซ้ำได้' });
    }

    const userEvidence = db.prepare(`
      SELECT id FROM evidence
      WHERE room_id = ? AND user_id = ?
      LIMIT 1
    `).get(room.id, req.user!.id);
    if (!userEvidence) {
      return res.status(400).json({ error: 'กรุณาอัปโหลดรูปหลักฐานก่อนส่งผลการแข่งขัน' });
    }

    // Update result and claim timers
    const claimedWinnerId = result === 'win' 
      ? req.user!.id 
      : (isCreator ? room.opponent_id : room.creator_id);

    if (isCreator) {
      db.prepare(`
        UPDATE rooms 
        SET creator_result = ?, 
            status = 'confirming', 
            claimed_winner_id = CASE WHEN claimed_at IS NULL THEN ? ELSE claimed_winner_id END,
            claimed_at = CASE WHEN claimed_at IS NULL THEN datetime('now') ELSE claimed_at END,
            updated_at = datetime('now') 
        WHERE id = ?
      `).run(result, claimedWinnerId, room.id);
    } else {
      db.prepare(`
        UPDATE rooms 
        SET opponent_result = ?, 
            status = 'confirming', 
            claimed_winner_id = CASE WHEN claimed_at IS NULL THEN ? ELSE claimed_winner_id END,
            claimed_at = CASE WHEN claimed_at IS NULL THEN datetime('now') ELSE claimed_at END,
            updated_at = datetime('now') 
        WHERE id = ?
      `).run(result, claimedWinnerId, room.id);
    }

    // Save system message for user submitting result
    const submitMsgText = `${req.user!.display_name || req.user!.username} ส่งผลการแข่งขันแล้ว (${result === 'win' ? 'แจ้งว่าชนะ' : 'แจ้งว่าแพ้'})`;
    const submitMsgResult = db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, ?, 'system')").run(room.id, submitMsgText);

    // Notify the other player that result was submitted
    const otherPlayerId = isCreator ? room.opponent_id : room.creator_id;
    createNotification(
      otherPlayerId,
      '⚖️ คู่แข่งส่งรายงานผลการแข่ง',
      `${req.user!.display_name || req.user!.username} ได้รายงานผลห้อง #${room.room_code} แล้ว กรุณาเข้าไปยืนยัน`
    );

    let resolvedMsg: any = null;

    // Check if both submitted
    const updatedRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(room.id) as any;

    if (updatedRoom.creator_result && updatedRoom.opponent_result) {
      // Both submitted — check if they agree
      const creatorSaysWin = updatedRoom.creator_result === 'win';
      const opponentSaysWin = updatedRoom.opponent_result === 'win';

      if (creatorSaysWin && !opponentSaysWin) {
        // Creator wins — both agree
        releaseCredits(room.id, room.creator_id);
        
        createNotification(room.creator_id, '🏆 ชนะการแข่งขัน', `ผลการแข่งขันห้อง #${room.room_code} ตรงกัน ยอดรางวัลสะสมโอนเข้ากระเป๋าของคุณแล้ว`);
        createNotification(room.opponent_id, '🏁 สรุปผลการแข่งขัน', `ผลการแข่งขันห้อง #${room.room_code} ตรงกัน เจ้าของห้องได้รับการยืนยันสิทธิ์ชนะ`);

        const resMsgResult = db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'ผลการแข่งตรงกัน: เจ้าของห้องชนะ! เครดิตถูกโอนแล้ว', 'system')").run(room.id);
        resolvedMsg = db.prepare(`
          SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
          FROM chat_messages m
          LEFT JOIN users u ON m.user_id = u.id
          WHERE m.id = ?
        `).get(resMsgResult.lastInsertRowid);
      } else if (!creatorSaysWin && opponentSaysWin) {
        // Opponent wins — both agree
        releaseCredits(room.id, room.opponent_id);

        createNotification(room.opponent_id, '🏆 ชนะการแข่งขัน', `ผลการแข่งขันห้อง #${room.room_code} ตรงกัน ยอดรางวัลสะสมโอนเข้ากระเป๋าของคุณแล้ว`);
        createNotification(room.creator_id, '🏁 สรุปผลการแข่งขัน', `ผลการแข่งขันห้อง #${room.room_code} ตรงกัน ผู้ท้าชิงได้รับการยืนยันสิทธิ์ชนะ`);

        const resMsgResult = db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'ผลการแข่งตรงกัน: ผู้ท้าชนะ! เครดิตถูกโอนแล้ว', 'system')").run(room.id);
        resolvedMsg = db.prepare(`
          SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
          FROM chat_messages m
          LEFT JOIN users u ON m.user_id = u.id
          WHERE m.id = ?
        `).get(resMsgResult.lastInsertRowid);
      } else {
        // Dispute — both say win or both say lose
        db.prepare("UPDATE rooms SET status = 'disputed', updated_at = datetime('now') WHERE id = ?").run(room.id);
        
        createNotification(room.creator_id, '🚨 เกิดข้อพิพาทในห้องแข่ง', `ผลห้อง #${room.room_code} ไม่ตรงกัน แอดมินจะดำเนินการตัดสินและสืบประวัติข้อมูลหลักฐาน`);
        createNotification(room.opponent_id, '🚨 เกิดข้อพิพาทในห้องแข่ง', `ผลห้อง #${room.room_code} ไม่ตรงกัน แอดมินจะดำเนินการตัดสินและสืบประวัติข้อมูลหลักฐาน`);

        const resMsgResult = db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'ผลการแข่งไม่ตรงกัน! เกิดข้อพิพาท กรุณาส่งหลักฐานเพื่อให้แอดมินตรวจสอบ', 'system')").run(room.id);
        resolvedMsg = db.prepare(`
          SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
          FROM chat_messages m
          LEFT JOIN users u ON m.user_id = u.id
          WHERE m.id = ?
        `).get(resMsgResult.lastInsertRowid);
      }
    }

    const finalRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(room.id);

    // Get the submission message
    const submitMsg = db.prepare(`
      SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
      FROM chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.id = ?
    `).get(submitMsgResult.lastInsertRowid);

    emitRoomUpdated(req, finalRoom, resolvedMsg ? [submitMsg, resolvedMsg] : [submitMsg]);

    res.json({ room: finalRoom, message: 'ส่งผลการแข่งแล้ว' });
  } catch (error) {
    console.error('Result error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// Cancel room
router.post('/:id/cancel', authMiddleware, (req: AuthRequest, res) => {
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id) as any;
  if (!room) return res.status(404).json({ error: 'ไม่พบห้อง' });
  if (room.creator_id !== req.user!.id) return res.status(403).json({ error: 'เฉพาะเจ้าของห้อง' });
  if (room.status !== 'waiting') return res.status(400).json({ error: 'ไม่สามารถยกเลิกห้องที่มีคนเข้าร่วมแล้ว' });

  refundCredits(room.id);

  emitRoomUpdated(req, room);

  res.json({ message: 'ยกเลิกห้องสำเร็จ' });
});

// Upload evidence
router.post('/:id/evidence', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { file_url, file_type } = req.body;
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id) as any;
    if (!room) return res.status(404).json({ error: 'ไม่พบห้อง' });

    const isCreator = room.creator_id === req.user!.id;
    const isOpponent = room.opponent_id === req.user!.id;
    if (!isCreator && !isOpponent) {
      return res.status(403).json({ error: 'เฉพาะผู้เล่นในห้องนี้เท่านั้นที่อัปโหลดหลักฐานได้' });
    }

    if (typeof file_url !== 'string' || !file_url.startsWith('/uploads/')) {
      return res.status(400).json({ error: 'ไฟล์หลักฐานไม่ถูกต้อง' });
    }

    db.prepare(`
      INSERT INTO evidence (room_id, user_id, file_url, file_type)
      VALUES (?, ?, ?, ?)
    `).run(room.id, req.user!.id, file_url, file_type || 'image');

    const msgResult = db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, ?, 'system')")
      .run(room.id, `${req.user!.display_name || req.user!.username} อัปโหลดหลักฐานแล้ว`);

    const systemMsg = db.prepare(`
      SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
      FROM chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.id = ?
    `).get(msgResult.lastInsertRowid);

    emitRoomUpdated(req, room, [systemMsg]);

    res.json({ message: 'อัปโหลดหลักฐานสำเร็จ' });
  } catch (error) {
    console.error('Evidence error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

export default router;
