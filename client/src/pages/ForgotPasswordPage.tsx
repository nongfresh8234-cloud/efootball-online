import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../lib/api';
import AssetIcon from '../components/AssetIcon';
import heroEscrow from '../assets/generated/hero-escrow.png';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: Request, 2: Reset
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [mockCode, setMockCode] = useState('');

  const [publicStats, setPublicStats] = useState({
    totalRooms: 0,
    todayCreditVolume: 0,
    totalUsers: 0,
    completedToday: 0,
  });

  useEffect(() => {
    api.getPublicStats()
      .then((data) => setPublicStats(data.stats))
      .catch(() => {});
  }, []);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    setError('');
    setMockCode('');
    try {
      const res = await api.forgotPassword(email);
      setToken(res.token);
      if (res.code) {
        setMockCode(res.code);
      }
      setStep(2);
      setSuccess('รหัสรีเซ็ตถูกส่งไปยังอีเมลของคุณเรียบร้อยแล้ว');
    } catch (err: any) {
      setError(err.message || 'เกิดข้อผิดพลาดในการขอรหัสรีเซ็ต');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!code || !newPassword || !confirmPassword) {
      setError('กรุณากรอกข้อมูลให้ครบถ้วน');
      return;
    }

    if (newPassword.length < 6) {
      setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('รหัสผ่านไม่ตรงกัน');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPassword({
        email,
        code,
        token,
        new_password: newPassword
      });
      setSuccess(res.message || 'รีเซ็ตรหัสผ่านใหม่สำเร็จแล้ว');
      setTimeout(() => {
        navigate('/auth');
      }, 3000);
    } catch (err: any) {
      setError(err.message || 'รหัสรีเซ็ตไม่ถูกต้อง หรือหมดอายุแล้ว');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Left Panel */}
      <div className="auth-left" style={{ '--hero-image': `url(${heroEscrow})` } as any}>
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <div className="logo-icon" style={{ width: '48px', height: '48px', fontSize: '1.5rem', overflow: 'hidden' }}><AssetIcon name="logo" alt="" /></div>
            <span className="brand-name" style={{ fontSize: '1.5rem' }}>E-FOOTBALL<br/>CENTER</span>
          </div>
        </div>

        <h1>
          เว็บคนกลางเดิมพัน <span className="highlight">eFootball</span><br/>
          อัตโนมัติ <span className="highlight">24 ชม.</span>
        </h1>
        <p>ปลอดภัย มั่นใจ ได้เงินจริง ระบบอัตโนมัติ ตรวจสอบได้ทุกขั้นตอน พร้อมข้อมูลสถิติจากฐานข้อมูลจริง</p>

        <div className="auth-features">
          <div className="auth-feature">
            <div className="feature-icon"><AssetIcon name="security" alt="" /></div>
            <div>
              <h4>ปลอดภัย</h4>
              <p>ระบบคนกลางอัตโนมัติ เงินถูกกักไว้ในระบบ Escrow และตรวจสอบได้ทุกขั้นตอน</p>
            </div>
          </div>
          <div className="auth-feature">
            <div className="feature-icon" style={{ background: 'rgba(33, 150, 243, 0.1)' }}><AssetIcon name="credits" alt="" /></div>
            <div>
              <h4>เล่นได้ 24 ชม.</h4>
              <p>เปิดให้บริการตลอด 24 ชั่วโมง ฝาก-ถอนอัตโนมัติ รวดเร็วทันใจ</p>
            </div>
          </div>
          <div className="auth-feature">
            <div className="feature-icon" style={{ background: 'rgba(156, 39, 176, 0.1)' }}><AssetIcon name="evidence" alt="" /></div>
            <div>
              <h4>ตรวจสอบได้ทุกขั้นตอน</h4>
              <p>หลักฐาน / แชท / ประวัติการทำรายการ ดูได้ครบ จบในที่เดียว</p>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
          {[
            { value: publicStats.totalRooms.toLocaleString(), label: 'ห้องเล่นทั้งหมด', icon: 'room' },
            { value: publicStats.todayCreditVolume.toLocaleString(), label: 'มูลค่าวันนี้ (เครดิต)', icon: 'credits' },
            { value: publicStats.totalUsers.toLocaleString(), label: 'ผู้เล่นทั้งหมด', icon: 'security' },
            { value: publicStats.completedToday.toLocaleString(), label: 'รายการสำเร็จวันนี้', icon: 'evidence' },
          ].map((s) => (
            <div key={s.label} style={{ textAlign: 'center' }}>
              <div style={{ width: '42px', height: '42px', margin: '0 auto 4px', borderRadius: '10px', overflow: 'hidden' }}><AssetIcon name={s.icon as any} alt="" /></div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-green)' }}>{s.value}</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Panel - Forgot Password Forms */}
      <div className="auth-right" style={{ justifyContent: 'center' }}>
        <div style={{ maxWidth: '420px', width: '100%', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 900, color: '#fff', marginBottom: '8px' }}>ลืมรหัสผ่าน</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              {step === 1 ? 'กรอกอีเมลของคุณเพื่อรับรหัสรีเซ็ตรหัสผ่าน' : 'กรอกรหัสยืนยันและรหัสผ่านใหม่ของคุณ'}
            </p>
          </div>

          {error && (
            <div style={{ padding: '12px 16px', background: 'rgba(244,67,54,0.1)', border: '1px solid rgba(244,67,54,0.3)', borderRadius: '8px', color: 'var(--accent-red)', marginBottom: '16px', fontSize: '0.875rem' }}>
              ⚠️ {error}
            </div>
          )}

          {success && (
            <div style={{ padding: '12px 16px', background: 'rgba(0,230,118,0.1)', border: '1px solid rgba(0,230,118,0.3)', borderRadius: '8px', color: 'var(--accent-green)', marginBottom: '16px', fontSize: '0.875rem' }}>
              ✅ {success}
            </div>
          )}

          {/* Reset code assistant badge for local testing */}
          {mockCode && (
            <div style={{ padding: '16px', background: 'rgba(33,150,243,0.1)', border: '1px solid rgba(33,150,243,0.3)', borderRadius: '12px', color: 'var(--accent-blue)', fontSize: '0.9rem', marginBottom: '20px', fontWeight: 600 }}>
              🛡️ [ข้อความแจ้งเตือนอัตโนมัติ]<br />
              รหัสรีเซ็ตรหัสผ่านของคุณคือ: <span style={{ fontSize: '1.25rem', color: 'var(--accent-green)', fontWeight: 800, letterSpacing: '2px', marginLeft: '6px' }}>{mockCode}</span>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleRequestCode}>
              <div className="form-group">
                <label className="form-label">อีเมล</label>
                <div className="form-input-icon">
                  <span className="icon-left">✉️</span>
                  <input 
                    className="form-input" 
                    type="email" 
                    placeholder="name@example.com" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    required 
                  />
                </div>
              </div>

              <button className="btn btn-blue btn-lg btn-full" type="submit" disabled={loading} style={{ marginTop: '24px' }}>
                {loading ? <span className="loading-spinner" /> : '📨'} ส่งรหัสรีเซ็ต
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword}>
              <div className="form-group">
                <label className="form-label">รหัสยืนยัน 6 หลัก</label>
                <div className="form-input-icon">
                  <span className="icon-left">🔑</span>
                  <input 
                    className="form-input" 
                    type="text" 
                    placeholder="กรอกรหัส 6 หลัก" 
                    maxLength={6}
                    value={code} 
                    onChange={(e) => setCode(e.target.value)} 
                    required 
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">รหัสผ่านใหม่</label>
                <div className="form-input-icon">
                  <span className="icon-left">🔒</span>
                  <input 
                    className="form-input" 
                    type="password" 
                    placeholder="รหัสผ่านใหม่ (ขั้นต่ำ 6 ตัวอักษร)" 
                    value={newPassword} 
                    onChange={(e) => setNewPassword(e.target.value)} 
                    required 
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">ยืนยันรหัสผ่านใหม่</label>
                <div className="form-input-icon">
                  <span className="icon-left">🔒</span>
                  <input 
                    className="form-input" 
                    type="password" 
                    placeholder="ยืนยันรหัสผ่านใหม่อีกครั้ง" 
                    value={confirmPassword} 
                    onChange={(e) => setConfirmPassword(e.target.value)} 
                    required 
                  />
                </div>
              </div>

              <button className="btn btn-primary btn-lg btn-full" type="submit" disabled={loading} style={{ marginTop: '24px' }}>
                {loading ? <span className="loading-spinner" /> : '💾'} ตั้งรหัสผ่านใหม่
              </button>

              <button 
                type="button" 
                className="btn btn-secondary btn-full" 
                style={{ marginTop: '12px' }} 
                onClick={() => { setStep(1); setError(''); setSuccess(''); setMockCode(''); }}
              >
                ย้อนกลับ
              </button>
            </form>
          )}

          <div style={{ textAlign: 'center', marginTop: '32px' }}>
            <Link to="/auth" style={{ fontSize: '0.875rem', color: 'var(--accent-blue)', textDecoration: 'none', fontWeight: 600 }}>
              ← กลับไปหน้าเข้าสู่ระบบ
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
