import { Router } from 'express';
import db from '../db/database.js';
import { authMiddleware } from '../middleware/auth.js';
const router = Router();
// Get balance
router.get('/balance', authMiddleware, (req, res) => {
    const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user.id);
    res.json({ credits: user.credits });
});
// Top-up request (manual slip upload — API verification later)
router.post('/topup', authMiddleware, (req, res) => {
    try {
        const { amount } = req.body;
        if (!amount || amount < 10 || amount > 100000) {
            return res.status(400).json({ error: 'จำนวนเครดิตไม่ถูกต้อง (10-100,000)' });
        }
        const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user.id);
        const newBalance = user.credits + amount;
        const refCode = `TRX${Date.now()}`;
        const transaction = db.transaction(() => {
            db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(newBalance, req.user.id);
            db.prepare(`
        INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
        VALUES (?, 'topup', ?, ?, ?, 'completed', ?)
      `).run(req.user.id, amount, newBalance, refCode, `เติมเครดิต ${amount} เครดิต`);
        });
        transaction();
        res.json({
            credits: newBalance,
            reference_code: refCode,
            message: `เติมเครดิตสำเร็จ +${amount} เครดิต`
        });
    }
    catch (error) {
        console.error('Topup error:', error);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});
// Get transaction history
router.get('/history', authMiddleware, (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const transactions = db.prepare(`
    SELECT * FROM credit_transactions 
    WHERE user_id = ? 
    ORDER BY created_at DESC 
    LIMIT ? OFFSET ?
  `).all(req.user.id, limit, offset);
    const total = db.prepare('SELECT COUNT(*) as count FROM credit_transactions WHERE user_id = ?').get(req.user.id);
    res.json({
        transactions,
        total: total.count,
        page,
        totalPages: Math.ceil(total.count / limit)
    });
});
// Withdraw request
router.post('/withdraw', authMiddleware, (req, res) => {
    try {
        const { amount } = req.body;
        if (!amount || amount < 10) {
            return res.status(400).json({ error: 'จำนวนเครดิตขั้นต่ำ 10 เครดิต' });
        }
        const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user.id);
        if (user.credits < amount) {
            return res.status(400).json({ error: 'เครดิตไม่เพียงพอ' });
        }
        const newBalance = user.credits - amount;
        const refCode = `WD${Date.now()}`;
        const transaction = db.transaction(() => {
            db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(newBalance, req.user.id);
            db.prepare(`
        INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
        VALUES (?, 'withdraw', ?, ?, ?, 'pending', ?)
      `).run(req.user.id, -amount, newBalance, refCode, `ถอนเครดิต ${amount} เครดิต`);
        });
        transaction();
        res.json({
            credits: newBalance,
            reference_code: refCode,
            message: `คำขอถอนเครดิต ${amount} เครดิต อยู่ระหว่างดำเนินการ`
        });
    }
    catch (error) {
        console.error('Withdraw error:', error);
        res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
    }
});
export default router;
