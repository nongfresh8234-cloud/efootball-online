import { Router } from 'express';
import db from '../db/database.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';

const router = Router();

// Get notification history (recent 50)
router.get('/', authMiddleware, (req: AuthRequest, res) => {
  try {
    const notifications = db.prepare(`
      SELECT * FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 50
    `).all(req.user!.id);
    res.json({ notifications });
  } catch (error) {
    console.error('Fetch notifications error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการโหลดการแจ้งเตือน' });
  }
});

// Mark all as read
router.put('/read', authMiddleware, (req: AuthRequest, res) => {
  try {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
    res.json({ message: 'ทำเครื่องหมายว่าอ่านแล้วทั้งหมด' });
  } catch (error) {
    console.error('Mark read notifications error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการอัปเดตแจ้งเตือน' });
  }
});

export default router;
