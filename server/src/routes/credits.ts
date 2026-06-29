import { Router } from 'express';
import db from '../db/database.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { v4 as uuidv4 } from 'uuid';
import multer from 'multer';
import { createNotification } from '../services/notification.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Get balance
router.get('/balance', authMiddleware, (req: AuthRequest, res) => {
  const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user!.id) as any;
  res.json({ credits: user.credits });
});

// Top-up request (manual slip upload — API verification later)
router.post('/topup', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { amount } = req.body;
    
    if (!amount || amount < 10 || amount > 100000) {
      return res.status(400).json({ error: 'จำนวนเครดิตไม่ถูกต้อง (10-100,000)' });
    }

    const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user!.id) as any;
    const newBalance = user.credits + amount;
    const refCode = `TRX${Date.now()}`;

    const transaction = db.transaction(() => {
      db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(newBalance, req.user!.id);
      
      db.prepare(`
        INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
        VALUES (?, 'topup', ?, ?, ?, 'completed', ?)
      `).run(req.user!.id, amount, newBalance, refCode, `เติมเครดิต ${amount} เครดิต`);
    });

    transaction();

    res.json({ 
      credits: newBalance, 
      reference_code: refCode,
      message: `เติมเครดิตสำเร็จ +${amount} เครดิต` 
    });
  } catch (error) {
    console.error('Topup error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// Verify slip top-up via Slip2Go API
router.post('/verify-slip', authMiddleware, upload.single('slip'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'กรุณาอัปโหลดไฟล์รูปภาพสลิป' });
    }

    const base64Data = req.file.buffer.toString('base64');
    const base64Image = `data:${req.file.mimetype};base64,${base64Data}`;

    const apiKey = process.env.SLIP2GO_API_KEY || '';

    if (!apiKey || apiKey === 'sandbox' || apiKey === 'mock') {
      return res.status(500).json({ error: 'ระบบเติมเงินยังไม่ได้ตั้งค่า API Key หรืออยู่ในโหมดทดสอบที่ถูกระงับ' });
    }

    let amount = 0;
    let refNo = '';

    // Real Slip2Go API integration
    try {
      const formData = new FormData();
      const fileBlob = new Blob([new Uint8Array(req.file.buffer)], { type: req.file.mimetype });
      formData.append('file', fileBlob, req.file.originalname);

      formData.append('payload', JSON.stringify({
        checkDuplicate: true
      }));

      const response = await fetch('https://connect.slip2go.com/api/verify-slip/qr-image/info', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`
        },
        body: formData
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error('Slip2Go verification error details:', errText);
        return res.status(400).json({ error: 'ไม่สามารถตรวจสอบสลิปได้จากเซิร์ฟเวอร์ Slip2Go' });
      }

      const result: any = await response.json();
      
      if (!result || result.code !== '200000') {
        return res.status(400).json({ error: result.message || 'ตรวจสอบสลิปไม่ผ่าน (สลิปปลอมหรือไม่ถูกต้อง)' });
      }

      const slipData = result.data;
      if (!slipData) {
        return res.status(400).json({ error: 'ข้อมูลสลิปไม่สมบูรณ์' });
      }

      refNo = slipData.transRef || slipData.refNo || slipData.transactionId;
      amount = parseFloat(slipData.amount);

      if (!refNo || isNaN(amount) || amount <= 0) {
        return res.status(400).json({ error: 'ข้อมูลสลิปไม่สามารถประมวลผลยอดเงินได้' });
      }
    } catch (apiErr) {
      console.error('Slip2Go API Connection Error:', apiErr);
      return res.status(500).json({ error: 'ไม่สามารถเชื่อมต่อไปยังผู้ให้บริการตรวจสอบสลิปได้' });
    }

    // Double check duplicate in DB
    const existingTx = db.prepare('SELECT id FROM credit_transactions WHERE reference_code = ?').get(refNo) as any;
    if (existingTx) {
      return res.status(400).json({ error: 'สลิปนี้เคยนำมาสแกนเติมเครดิตแล้ว' });
    }

    // Add credits to user wallet
    const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user!.id) as any;
    const newBalance = user.credits + amount;

    const transaction = db.transaction(() => {
      db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(newBalance, req.user!.id);
      
      db.prepare(`
        INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
        VALUES (?, 'topup', ?, ?, ?, 'completed', ?)
      `).run(
        req.user!.id, 
        amount, 
        newBalance, 
        refNo, 
        `เติมเครดิตอัตโนมัติผ่าน Slip2Go +${amount} เครดิต`
      );
    });

    transaction();

    // Trigger Notification
    createNotification(
      req.user!.id,
      '💰 เติมเครดิตสำเร็จ!',
      `ตรวจสอบสลิปสำเร็จ เครดิตเข้าบัญชีจำนวน +${amount.toLocaleString()} เครดิต (เลขที่อ้างอิง: ${refNo})`
    );

    res.json({
      success: true,
      credits: newBalance,
      reference_code: refNo,
      amount,
      message: `ตรวจสอบสลิปและเติมเครดิตสำเร็จ +${amount.toLocaleString()} เครดิต`
    });

  } catch (error) {
    console.error('Slip verification main error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผลระบบ' });
  }
});

// Get transaction history
router.get('/history', authMiddleware, (req: AuthRequest, res) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;

  const transactions = db.prepare(`
    SELECT * FROM credit_transactions 
    WHERE user_id = ? 
    ORDER BY created_at DESC 
    LIMIT ? OFFSET ?
  `).all(req.user!.id, limit, offset);

  const total = db.prepare('SELECT COUNT(*) as count FROM credit_transactions WHERE user_id = ?').get(req.user!.id) as any;

  res.json({ 
    transactions, 
    total: total.count,
    page,
    totalPages: Math.ceil(total.count / limit)
  });
});

// Withdraw request
router.post('/withdraw', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { amount, bankName, bankAccount, accountName, contactInfo } = req.body;
    
    if (!amount || amount < 10) {
      return res.status(400).json({ error: 'จำนวนเครดิตขั้นต่ำ 10 เครดิต' });
    }

    if (!bankName || !bankName.trim() || !bankAccount || !bankAccount.trim() || !accountName || !accountName.trim() || !contactInfo || !contactInfo.trim()) {
      return res.status(400).json({ error: 'กรุณากรอกข้อมูลธนาคาร เลขบัญชี ชื่อบัญชี และช่องทางติดต่อให้ครบถ้วน' });
    }

    const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(req.user!.id) as any;
    if (user.credits < amount) {
      return res.status(400).json({ error: 'เครดิตไม่เพียงพอ' });
    }

    const newBalance = user.credits - amount;
    const refCode = `WD${Date.now()}`;

    const transaction = db.transaction(() => {
      db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(newBalance, req.user!.id);
      
      db.prepare(`
        INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
        VALUES (?, 'withdraw', ?, ?, ?, 'pending', ?)
      `).run(
        req.user!.id, 
        -amount, 
        newBalance, 
        refCode, 
        `ธนาคาร: ${bankName.trim()} | บัญชี: ${bankAccount.trim()} | ชื่อบัญชี: ${accountName.trim()} | ติดต่อ: ${contactInfo.trim()}`
      );
    });

    transaction();

    res.json({ 
      credits: newBalance, 
      reference_code: refCode,
      message: `คำขอถอนเครดิต ${amount} เครดิต อยู่ระหว่างดำเนินการ` 
    });
  } catch (error) {
    console.error('Withdraw error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// Get saved bank accounts
router.get('/bank-accounts', authMiddleware, (req: AuthRequest, res) => {
  try {
    const accounts = db.prepare('SELECT * FROM saved_bank_accounts WHERE user_id = ? ORDER BY created_at DESC').all(req.user!.id);
    res.json({ accounts });
  } catch (error) {
    console.error('Get bank accounts error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึงข้อมูลบัญชีธนาคาร' });
  }
});

// Save a new bank account
router.post('/bank-accounts', authMiddleware, (req: AuthRequest, res) => {
  try {
    const { bankName, bankAccount, accountName, contactInfo } = req.body;
    
    if (!bankName || !bankName.trim() || !bankAccount || !bankAccount.trim() || !accountName || !accountName.trim() || !contactInfo || !contactInfo.trim()) {
      return res.status(400).json({ error: 'กรุณากรอกข้อมูลธนาคาร เลขบัญชี ชื่อบัญชี และช่องทางติดต่อให้ครบถ้วน' });
    }

    // Check duplicate
    const exists = db.prepare('SELECT id FROM saved_bank_accounts WHERE user_id = ? AND bank_name = ? AND bank_account = ?').get(req.user!.id, bankName.trim(), bankAccount.trim());
    if (exists) {
      return res.status(400).json({ error: 'มีข้อมูลบัญชีนี้อยู่ในระบบแล้ว' });
    }

    const result = db.prepare(`
      INSERT INTO saved_bank_accounts (user_id, bank_name, bank_account, account_name, contact_info)
      VALUES (?, ?, ?, ?, ?)
    `).run(req.user!.id, bankName.trim(), bankAccount.trim(), accountName.trim(), contactInfo.trim());

    res.json({ 
      message: 'บันทึกบัญชีสำเร็จ', 
      account: {
        id: result.lastInsertRowid,
        user_id: req.user!.id,
        bank_name: bankName.trim(),
        bank_account: bankAccount.trim(),
        account_name: accountName.trim(),
        contact_info: contactInfo.trim()
      }
    });
  } catch (error) {
    console.error('Save bank account error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการบันทึกบัญชี' });
  }
});

// Delete a saved bank account
router.delete('/bank-accounts/:id', authMiddleware, (req: AuthRequest, res) => {
  try {
    const accountId = parseInt(String(req.params.id));
    
    // Check ownership
    const account = db.prepare('SELECT user_id FROM saved_bank_accounts WHERE id = ?').get(accountId) as any;
    if (!account) {
      return res.status(404).json({ error: 'ไม่พบข้อมูลบัญชี' });
    }
    if (account.user_id !== req.user!.id) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์ลบข้อมูลบัญชีนี้' });
    }

    db.prepare('DELETE FROM saved_bank_accounts WHERE id = ?').run(accountId);
    res.json({ message: 'ลบข้อมูลบัญชีสำเร็จ' });
  } catch (error) {
    console.error('Delete bank account error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการลบข้อมูลบัญชี' });
  }
});

export default router;
