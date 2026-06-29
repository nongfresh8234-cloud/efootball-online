import { Router } from 'express';
import db from '../db/database.js';
const router = Router();
router.get('/public', (_req, res) => {
    const stats = {
        totalRooms: db.prepare('SELECT COUNT(*) as count FROM rooms').get().count,
        todayRooms: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE date(created_at) = date('now')").get().count,
        totalUsers: db.prepare('SELECT COUNT(*) as count FROM users').get().count,
        todayUsers: db.prepare("SELECT COUNT(*) as count FROM users WHERE date(created_at) = date('now')").get().count,
        completedToday: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'completed' AND date(updated_at) = date('now')").get().count,
        disputedToday: db.prepare("SELECT COUNT(*) as count FROM rooms WHERE status = 'disputed' AND date(updated_at) = date('now')").get().count,
        todayCreditVolume: db.prepare(`
      SELECT COALESCE(SUM(credit_amount), 0) as total
      FROM rooms
      WHERE date(created_at) = date('now')
    `).get().total,
        activeEscrow: db.prepare(`
      SELECT COALESCE(SUM(credit_amount), 0) as total
      FROM rooms
      WHERE status IN ('waiting', 'ready', 'playing', 'confirming')
    `).get().total,
    };
    res.json({ stats });
});
export default router;
