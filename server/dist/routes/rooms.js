import { Router } from 'express';
import db from '../db/database.js';
import { authMiddleware } from '../middleware/auth.js';
import { lockCredits, releaseCredits, refundCredits } from '../services/escrow.js';
const router = Router();
// Create room
router.post('/', authMiddleware, (req, res) => {
    try {
        const { mode, match_type, credit_amount, room_name, rules, time_limit, result_method, allow_self_resolve } = req.body;
        const allowSelfResolveValue = allow_self_resolve === false || allow_self_resolve === 0 ? 0 : 1;
        if (!mode || !match_type || !credit_amount) {
            return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบ' });
        }
        if (credit_amount < 10 || credit_amount > 100000) {
            return res.status(400).json({ error: 'จำนวนเครดิตต้องอยู่ระหว่าง 10-100,000' });
        }
        // Check balance
        const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user.id);
        if (user.credits < credit_amount) {
            return res.status(400).json({ error: 'เครดิตไม่เพียงพอ' });
        }
        // Generate room code
        const lastRoom = db.prepare('SELECT id FROM rooms ORDER BY id DESC LIMIT 1').get();
        const nextId = (lastRoom?.id || 0) + 1;
        const room_code = `#${nextId}`;
        // Create room
        const result = db.prepare(`
      INSERT INTO rooms (room_code, creator_id, mode, match_type, credit_amount, room_name, rules, time_limit, result_method, allow_self_resolve, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+' || ? || ' minutes'))
    `).run(room_code, req.user.id, mode, match_type, credit_amount, room_name || null, rules || null, time_limit || 15, result_method || 'screenshot', allowSelfResolveValue, time_limit || 15);
        const roomId = result.lastInsertRowid;
        // Lock credits
        const locked = lockCredits(req.user.id, credit_amount, roomId);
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
        res.status(201).json({ room });
    }
    catch (error) {
        console.error('Create room error:', error);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});
// List rooms
router.get('/', (req, res) => {
    const { mode, min_credit, max_credit, status, search, page: pageStr } = req.query;
    const page = parseInt(pageStr) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;
    let where = 'WHERE 1=1';
    const params = [];
    if (mode && mode !== 'all') {
        where += ' AND r.mode = ?';
        params.push(mode);
    }
    if (min_credit) {
        where += ' AND r.credit_amount >= ?';
        params.push(parseInt(min_credit));
    }
    if (max_credit) {
        where += ' AND r.credit_amount <= ?';
        params.push(parseInt(max_credit));
    }
    if (status && status !== 'all') {
        where += ' AND r.status = ?';
        params.push(status);
    }
    if (search) {
        where += ' AND (r.room_code LIKE ? OR r.room_name LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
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
    const total = db.prepare(`SELECT COUNT(*) as count FROM rooms r ${where}`).get(...params);
    // Stats
    const stats = {
        open: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'waiting'").get().count,
        playing: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'playing'").get().count,
        confirming: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'confirming'").get().count,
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
    // Get chat messages
    const messages = db.prepare(`
    SELECT m.*, u.username, u.display_name, u.avatar_url
    FROM chat_messages m
    LEFT JOIN users u ON m.user_id = u.id
    WHERE m.room_id = ?
    ORDER BY m.created_at ASC
  `).all(room.id);
    // Get evidence
    const evidenceList = db.prepare(`
    SELECT e.*, u.username, u.display_name
    FROM evidence e
    LEFT JOIN users u ON e.user_id = u.id
    WHERE e.room_id = ?
    ORDER BY e.uploaded_at DESC
  `).all(room.id);
    res.json({ room, messages, evidence: evidenceList });
});
// Join room
router.post('/:id/join', authMiddleware, (req, res) => {
    try {
        const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
        if (!room) {
            return res.status(404).json({ error: 'ไม่พบห้อง' });
        }
        if (room.status !== 'waiting') {
            return res.status(400).json({ error: 'ห้องนี้ไม่สามารถเข้าร่วมได้' });
        }
        if (room.creator_id === req.user.id) {
            return res.status(400).json({ error: 'ไม่สามารถเข้าร่วมห้องของตัวเองได้' });
        }
        // Lock opponent's credits
        const locked = lockCredits(req.user.id, room.credit_amount, room.id);
        if (!locked) {
            return res.status(400).json({ error: 'เครดิตไม่เพียงพอ' });
        }
        db.prepare(`
      UPDATE rooms SET opponent_id = ?, status = 'ready', updated_at = datetime('now') WHERE id = ?
    `).run(req.user.id, room.id);
        // System message
        db.prepare(`
      INSERT INTO chat_messages (room_id, user_id, message, type)
      VALUES (?, NULL, ?, 'system')
    `).run(room.id, `${req.user.display_name || req.user.username} เข้าร่วมห้องแล้ว`);
        const updatedRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(room.id);
        res.json({ room: updatedRoom, message: 'เข้าร่วมห้องสำเร็จ' });
    }
    catch (error) {
        console.error('Join room error:', error);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});
// Start match (creator confirms both ready)
router.post('/:id/start', authMiddleware, (req, res) => {
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
    if (!room)
        return res.status(404).json({ error: 'ไม่พบห้อง' });
    if (room.creator_id !== req.user.id)
        return res.status(403).json({ error: 'เฉพาะเจ้าของห้อง' });
    if (room.status !== 'ready')
        return res.status(400).json({ error: 'ห้องยังไม่พร้อม' });
    db.prepare("UPDATE rooms SET status = 'playing', updated_at = datetime('now') WHERE id = ?").run(room.id);
    db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'เริ่มการแข่งขันแล้ว! ขอให้โชคดี', 'system')").run(room.id);
    res.json({ message: 'เริ่มการแข่งขันแล้ว' });
});
// Submit result
router.post('/:id/result', authMiddleware, (req, res) => {
    try {
        const { result } = req.body; // 'win' or 'lose'
        if (!['win', 'lose'].includes(result)) {
            return res.status(400).json({ error: 'ผลการแข่งไม่ถูกต้อง' });
        }
        const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
        if (!room)
            return res.status(404).json({ error: 'ไม่พบห้อง' });
        if (!['playing', 'ready', 'confirming'].includes(room.status)) {
            return res.status(400).json({ error: 'ไม่สามารถส่งผลได้ในสถานะนี้' });
        }
        const isCreator = room.creator_id === req.user.id;
        const isOpponent = room.opponent_id === req.user.id;
        if (!isCreator && !isOpponent) {
            return res.status(403).json({ error: 'คุณไม่ได้อยู่ในห้องนี้' });
        }
        // Update result
        if (isCreator) {
            db.prepare("UPDATE rooms SET creator_result = ?, status = 'confirming', updated_at = datetime('now') WHERE id = ?").run(result, room.id);
        }
        else {
            db.prepare("UPDATE rooms SET opponent_result = ?, status = 'confirming', updated_at = datetime('now') WHERE id = ?").run(result, room.id);
        }
        // Check if both submitted
        const updatedRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(room.id);
        if (updatedRoom.creator_result && updatedRoom.opponent_result) {
            // Both submitted — check if they agree
            const creatorSaysWin = updatedRoom.creator_result === 'win';
            const opponentSaysWin = updatedRoom.opponent_result === 'win';
            if (creatorSaysWin && !opponentSaysWin) {
                // Creator wins — both agree
                releaseCredits(room.id, room.creator_id);
                db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'ผลการแข่ง: เจ้าของห้องชนะ! เครดิตถูกโอนแล้ว', 'system')").run(room.id);
            }
            else if (!creatorSaysWin && opponentSaysWin) {
                // Opponent wins — both agree
                releaseCredits(room.id, room.opponent_id);
                db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'ผลการแข่ง: ผู้ท้าชนะ! เครดิตถูกโอนแล้ว', 'system')").run(room.id);
            }
            else {
                // Dispute — both say win or both say lose
                db.prepare("UPDATE rooms SET status = 'disputed', updated_at = datetime('now') WHERE id = ?").run(room.id);
                db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, 'ผลการแข่งไม่ตรงกัน! กรุณาส่งหลักฐานเพื่อให้แอดมินตรวจสอบ', 'system')").run(room.id);
            }
        }
        const finalRoom = db.prepare('SELECT * FROM rooms WHERE id = ?').get(room.id);
        res.json({ room: finalRoom, message: 'ส่งผลการแข่งแล้ว' });
    }
    catch (error) {
        console.error('Result error:', error);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});
// Cancel room
router.post('/:id/cancel', authMiddleware, (req, res) => {
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
    if (!room)
        return res.status(404).json({ error: 'ไม่พบห้อง' });
    if (room.creator_id !== req.user.id)
        return res.status(403).json({ error: 'เฉพาะเจ้าของห้อง' });
    if (room.status !== 'waiting')
        return res.status(400).json({ error: 'ไม่สามารถยกเลิกห้องที่มีคนเข้าร่วมแล้ว' });
    refundCredits(room.id);
    res.json({ message: 'ยกเลิกห้องสำเร็จ' });
});
// Upload evidence
router.post('/:id/evidence', authMiddleware, (req, res) => {
    try {
        const { file_url, file_type } = req.body;
        const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id);
        if (!room)
            return res.status(404).json({ error: 'ไม่พบห้อง' });
        db.prepare(`
      INSERT INTO evidence (room_id, user_id, file_url, file_type)
      VALUES (?, ?, ?, ?)
    `).run(room.id, req.user.id, file_url, file_type || 'image');
        db.prepare("INSERT INTO chat_messages (room_id, user_id, message, type) VALUES (?, NULL, ?, 'system')")
            .run(room.id, `${req.user.display_name || req.user.username} อัปโหลดหลักฐานแล้ว`);
        res.json({ message: 'อัปโหลดหลักฐานสำเร็จ' });
    }
    catch (error) {
        console.error('Evidence error:', error);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});
export default router;
