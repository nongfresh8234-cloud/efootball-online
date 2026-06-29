import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import AssetIcon from '../components/AssetIcon';
import GoogleSignInButton from '../components/GoogleSignInButton';
import heroEscrow from '../assets/generated/hero-escrow.png';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(searchParams.get('tab') === 'register' ? 'register' : 'login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login, googleLogin, register } = useAuth();
  const navigate = useNavigate();
  const [publicStats, setPublicStats] = useState({
    totalRooms: 0,
    todayCreditVolume: 0,
    totalUsers: 0,
    completedToday: 0,
  });

  // Login form
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  // Register form
  const [regData, setRegData] = useState({
    username: '', email: '', password: '', confirmPassword: '', display_name: '', phone: ''
  });

  useEffect(() => {
    api.getPublicStats()
      .then((data) => setPublicStats(data.stats))
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(loginData.username, loginData.password);
      navigate('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (regData.password !== regData.confirmPassword) {
      setError('รหัสผ่านไม่ตรงกัน');
      return;
    }
    setLoading(true);
    try {
      await register({
        username: regData.username,
        email: regData.email,
        password: regData.password,
        display_name: regData.display_name || regData.username,
        phone: regData.phone,
      });
      navigate('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setError('');
    setLoading(true);
    try {
      await googleLogin(credential);
      navigate('/');
    } catch (err: any) {
      setError(err.message);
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

      {/* Right Panel - Forms */}
      <div className="auth-right">
        <div className="auth-tabs">
          <button className={`auth-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => { setTab('login'); setError(''); }}>
            👤 เข้าสู่ระบบ
          </button>
          <button className={`auth-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => { setTab('register'); setError(''); }}>
            ✨ สมัครสมาชิก
          </button>
        </div>

        {error && (
          <div style={{ padding: '12px 16px', background: 'rgba(244,67,54,0.1)', border: '1px solid rgba(244,67,54,0.3)', borderRadius: '8px', color: 'var(--accent-red)', marginBottom: '16px', fontSize: '0.875rem' }}>
            ⚠️ {error}
          </div>
        )}

        {tab === 'login' ? (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label">อีเมลหรือชื่อผู้ใช้</label>
              <div className="form-input-icon">
                <span className="icon-left">👤</span>
                <input className="form-input" placeholder="กรอกอีเมลหรือชื่อผู้ใช้" value={loginData.username}
                  onChange={(e) => setLoginData({ ...loginData, username: e.target.value })} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">รหัสผ่าน</label>
              <div className="form-input-icon">
                <span className="icon-left">🔒</span>
                <input className="form-input" type="password" placeholder="กรอกรหัสผ่าน" value={loginData.password}
                  onChange={(e) => setLoginData({ ...loginData, password: e.target.value })} required />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <label className="form-checkbox">
                <input type="checkbox" defaultChecked /> จดจำฉันในอุปกรณ์นี้
              </label>
              <Link to="/forgot-password" style={{ fontSize: '0.85rem', textDecoration: 'none', color: 'var(--accent-blue)' }}>ลืมรหัสผ่าน?</Link>
            </div>
            <button className="btn btn-blue btn-lg btn-full" type="submit" disabled={loading}>
              {loading ? <span className="loading-spinner" /> : '👤'} เข้าสู่ระบบ
            </button>
            <div className="auth-divider">หรือเข้าสู่ระบบด้วย</div>
            <GoogleSignInButton mode="signin" disabled={loading} onCredential={handleGoogleCredential} />

            <div style={{ marginTop: '24px', padding: '16px', background: 'rgba(0,230,118,0.05)', borderRadius: '12px', border: '1px solid var(--border-primary)', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ fontSize: '2rem' }}>💰</div>
              <div>
                <div style={{ fontWeight: 700, color: 'var(--accent-green)' }}>1 เครดิต = 1 บาท</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>เติมเครดิตหลังสมัครได้ทันที ใช้เดิมพัน เล่นห้อง หรือสร้างห้องได้เลย</div>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label className="form-label">อีเมล</label>
              <div className="form-input-icon">
                <span className="icon-left">✉️</span>
                <input className="form-input" type="email" placeholder="กรอกอีเมลของคุณ" value={regData.email}
                  onChange={(e) => setRegData({ ...regData, email: e.target.value })} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">ชื่อผู้ใช้</label>
              <div className="form-input-icon">
                <span className="icon-left">👤</span>
                <input className="form-input" placeholder="ตั้งชื่อผู้ใช้ (อย่างน้อย 4 ตัวอักษร)" value={regData.username}
                  onChange={(e) => setRegData({ ...regData, username: e.target.value })} required minLength={4} />
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-orange)', marginTop: '6px', lineHeight: 1.5 }}>
                หมายเหตุ: หลังสมัครให้ตั้งค่า “ชื่อ User” ให้ตรงกับชื่อในเกม eFootball เท่านั้น เพื่อใช้ตรวจสอบผลการแข่งขัน
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">รหัสผ่าน</label>
              <div className="form-input-icon">
                <span className="icon-left">🔒</span>
                <input className="form-input" type="password" placeholder="ตั้งรหัสผ่าน (อย่างน้อย 6 ตัวอักษร)" value={regData.password}
                  onChange={(e) => setRegData({ ...regData, password: e.target.value })} required minLength={6} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">ยืนยันรหัสผ่าน</label>
              <div className="form-input-icon">
                <span className="icon-left">🔒</span>
                <input className="form-input" type="password" placeholder="ยืนยันรหัสผ่านอีกครั้ง" value={regData.confirmPassword}
                  onChange={(e) => setRegData({ ...regData, confirmPassword: e.target.value })} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">เบอร์โทรศัพท์</label>
              <div className="form-input-icon">
                <span className="icon-left">📱</span>
                <input className="form-input" placeholder="เบอร์โทรศัพท์" value={regData.phone}
                  onChange={(e) => setRegData({ ...regData, phone: e.target.value })} />
              </div>
            </div>
            <label className="form-checkbox" style={{ marginBottom: '20px' }}>
              <input type="checkbox" required /> ฉันยอมรับ <a href="#">ข้อตกลงการใช้งาน</a> และ <a href="#">นโยบายความเป็นส่วนตัว</a>
            </label>
            <button className="btn btn-primary btn-lg btn-full" type="submit" disabled={loading}>
              {loading ? <span className="loading-spinner" /> : '✨'} สมัครสมาชิก
            </button>
            <div className="auth-divider">หรือสมัครด้วย</div>
            <GoogleSignInButton mode="signup" disabled={loading} onCredential={handleGoogleCredential} />
          </form>
        )}
      </div>
    </div>
  );
}
