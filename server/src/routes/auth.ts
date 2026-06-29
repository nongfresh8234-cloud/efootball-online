import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db/database.js';
import { authMiddleware, AuthRequest, JWT_SECRET } from '../middleware/auth.js';
import { sanitizeInput } from '../utils/sanitize.js';
import {
  buildGoogleUsername,
  createUnusablePasswordHashSeed,
  GoogleTokenInfo,
  isVerifiedGoogleEmail,
} from './authHelpers.js';

const router = Router();

function publicUser(user: any) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    credits: user.credits,
    display_name: user.display_name,
    avatar_url: user.avatar_url,
    phone: user.phone,
  };
}

async function verifyGoogleCredential(credential: string) {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  if (!googleClientId) {
    throw new Error('ยังไม่ได้ตั้งค่า GOOGLE_CLIENT_ID บนเซิร์ฟเวอร์');
  }

  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!response.ok) {
    throw new Error('Google token ไม่ถูกต้องหรือหมดอายุ');
  }

  const profile = (await response.json()) as GoogleTokenInfo;
  if (profile.aud !== googleClientId) {
    throw new Error('Google Client ID ไม่ตรงกับเซิร์ฟเวอร์');
  }

  if (!isVerifiedGoogleEmail(profile)) {
    throw new Error('บัญชี Google นี้ยังไม่ได้ยืนยันอีเมล');
  }

  return profile;
}

// Register
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, display_name, phone } = req.body;
    
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบ' });
    }

    const cleanUsername = sanitizeInput(username);
    const cleanEmail = sanitizeInput(email);
    const cleanDisplayName = sanitizeInput(display_name || username);
    const cleanPhone = phone ? sanitizeInput(phone) : null;

    if (cleanUsername.length < 4) {
      return res.status(400).json({ error: 'ชื่อผู้ใช้ต้องมีอย่างน้อย 4 ตัวอักษร' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' });
    }

    // Check existing
    const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(cleanUsername, cleanEmail) as any;
    if (existing) {
      return res.status(400).json({ error: 'ชื่อผู้ใช้หรืออีเมลนี้ถูกใช้แล้ว' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    
    const result = db.prepare(`
      INSERT INTO users (username, email, password_hash, display_name, phone, auth_provider)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(cleanUsername, cleanEmail, password_hash, cleanDisplayName, cleanPhone, 'password');

    const token = jwt.sign({ userId: result.lastInsertRowid }, JWT_SECRET, { expiresIn: '7d' });

    const user = db.prepare('SELECT id, username, email, role, credits, display_name, avatar_url FROM users WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({ token, user });
  } catch (error: any) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// Google Login
router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'ไม่พบข้อมูลยืนยันจาก Google' });
    }

    const profile = await verifyGoogleCredential(credential);

    let user = db.prepare('SELECT * FROM users WHERE google_id = ? OR email = ?').get(profile.sub, profile.email) as any;

    if (user) {
      if (user.is_banned) {
        return res.status(403).json({ error: 'บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
      }
      db.prepare(`
        UPDATE users
        SET google_id = COALESCE(google_id, ?),
            avatar_url = COALESCE(?, avatar_url),
            display_name = COALESCE(display_name, ?),
            auth_provider = CASE WHEN google_id IS NULL THEN 'google' ELSE auth_provider END,
            is_online = 1,
            updated_at = datetime('now')
        WHERE id = ?
      `).run(profile.sub, profile.picture || null, profile.name || null, user.id);
    } else {
      const username = buildGoogleUsername(profile.email, (candidate) => {
        return Boolean(db.prepare('SELECT id FROM users WHERE username = ?').get(candidate));
      });
      const passwordHashSeed = createUnusablePasswordHashSeed();
      const password_hash = await bcrypt.hash(passwordHashSeed, 10);

      const result = db.prepare(`
        INSERT INTO users (username, email, password_hash, display_name, avatar_url, google_id, auth_provider, is_online)
        VALUES (?, ?, ?, ?, ?, ?, 'google', 1)
      `).run(username, profile.email, password_hash, profile.name || username, profile.picture || null, profile.sub);

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid) as any;
    }

    db.prepare(`UPDATE users SET is_online = 1, updated_at = datetime('now') WHERE id = ?`).run(user.id);
    const freshUser = db.prepare('SELECT id, username, email, role, credits, display_name, avatar_url FROM users WHERE id = ?').get(user.id);
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user: freshUser });
  } catch (error: any) {
    console.error('Google login error:', error);
    res.status(401).json({ error: error.message || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบ' });
    }

    const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username) as any;
    if (!user) {
      return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }

    if (user.is_banned) {
      return res.status(403).json({ error: 'บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }

    // Update online status
    db.prepare(`UPDATE users SET is_online = 1, updated_at = datetime('now') WHERE id = ?`).run(user.id);

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: publicUser(user),
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// Get current user
router.get('/me', authMiddleware, (req: AuthRequest, res) => {
  const user = db.prepare('SELECT id, username, email, role, credits, display_name, avatar_url, phone, created_at FROM users WHERE id = ?').get(req.user!.id);
  res.json({ user });
});

// Update profile
router.put('/profile', authMiddleware, (req: AuthRequest, res) => {
  const { display_name, phone, avatar_url } = req.body;
  const nextDisplayName = typeof display_name === 'string' ? sanitizeInput(display_name.trim()) : '';
  const nextPhone = typeof phone === 'string' ? sanitizeInput(phone.trim()) : null;
  const nextAvatarUrl = typeof avatar_url === 'string' ? sanitizeInput(avatar_url.trim()) : null;

  if (nextDisplayName.length < 2 || nextDisplayName.length > 100) { // accounting for escaped chars length
    return res.status(400).json({ error: 'ชื่อ User ในเกมต้องมี 2-40 ตัวอักษร' });
  }

  if (nextPhone && nextPhone.length > 100) {
    return res.status(400).json({ error: 'เบอร์โทรศัพท์หรือช่องทางติดต่อยาวเกินไป' });
  }

  if (nextAvatarUrl && !nextAvatarUrl.startsWith('/uploads/') && !nextAvatarUrl.startsWith('https://')) {
    return res.status(400).json({ error: 'รูปโปรไฟล์ไม่ถูกต้อง' });
  }
  
  db.prepare(`
    UPDATE users
    SET display_name = ?,
        phone = ?,
        avatar_url = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(nextDisplayName, nextPhone, nextAvatarUrl || null, req.user!.id);

  const user = db.prepare('SELECT id, username, email, role, credits, display_name, avatar_url, phone FROM users WHERE id = ?').get(req.user!.id);
  res.json({ user });
});

export default router;
