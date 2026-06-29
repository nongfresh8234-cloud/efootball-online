import { Router } from 'express';
import db from '../db/database.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';

const router = Router();

router.get('/public', authMiddleware, (req: AuthRequest, res) => {
  const stats = {
    totalRooms: (db.prepare('SELECT COUNT(*) as count FROM rooms').get() as any).count,
    todayRooms: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE date(created_at) = date('now')").get() as any).count,
    totalUsers: (db.prepare('SELECT COUNT(*) as count FROM users').get() as any).count,
    todayUsers: (db.prepare("SELECT COUNT(*) as count FROM users WHERE date(created_at) = date('now')").get() as any).count,
    completedToday: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'completed' AND date(updated_at) = date('now')").get() as any).count,
    disputedToday: (db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'disputed' AND date(updated_at) = date('now')").get() as any).count,
    todayCreditVolume: (db.prepare(`
      SELECT COALESCE(SUM(credit_amount), 0) as total
      FROM rooms
      WHERE date(created_at) = date('now')
    `).get() as any).total,
    activeEscrow: (db.prepare(`
      SELECT COALESCE(SUM(credit_amount), 0) as total
      FROM rooms
      WHERE status IN ('waiting', 'ready', 'playing', 'confirming')
    `).get() as any).total,
  };

  res.json({ stats });
});

export default router;
