import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.display_name || user.username || '');
    setPhone(user.phone || '');
    setAvatarUrl(user.avatar_url || '');
  }, [user]);

  const uploadAvatar = async (file: File) => {
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'อัปโหลดรูปโปรไฟล์ไม่สำเร็จ');
    }
    return data.file_url as string;
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError('');
    setMessage('');
    try {
      const uploadedUrl = await uploadAvatar(file);
      setAvatarUrl(uploadedUrl);
      setMessage('เลือกรูปโปรไฟล์แล้ว กดบันทึกเพื่อใช้งาน');
    } catch (err: any) {
      setError(err.message || 'อัปโหลดรูปโปรไฟล์ไม่สำเร็จ');
    } finally {
      setLoading(false);
      event.target.value = '';
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const nextName = displayName.trim();
    if (nextName.length < 2 || nextName.length > 40) {
      setError('ชื่อ User ในเกมต้องมี 2-40 ตัวอักษร');
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');
    try {
      await api.updateProfile({
        display_name: nextName,
        phone: phone.trim(),
        avatar_url: avatarUrl,
      });
      await refreshUser();
      setMessage('บันทึกโปรไฟล์สำเร็จ');
    } catch (err: any) {
      setError(err.message || 'บันทึกโปรไฟล์ไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="page-container">
      <div className="page-main">
        <div style={{ marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          หน้าหลัก &gt; ตั้งค่าโปรไฟล์
        </div>
        <h1 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.5rem', marginBottom: '4px' }}>ตั้งค่าโปรไฟล์</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '20px', fontSize: '0.9rem' }}>
          ตั้งชื่อ User และรูปโปรไฟล์ที่ใช้แสดงในห้องเดิมพัน แชท และหลักฐานการแข่งขัน
        </p>

        <div style={{ padding: '14px 16px', background: 'rgba(255,193,7,0.08)', border: '1px solid rgba(255,193,7,0.25)', borderRadius: '12px', marginBottom: '16px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--accent-orange)' }}>หมายเหตุสำคัญ:</strong> ชื่อ User ต้องตรงกับชื่อในเกม eFootball เท่านั้น เพื่อให้คู่แข่งและแอดมินตรวจสอบหลักฐานได้ถูกต้อง หากชื่อไม่ตรง อาจทำให้การยืนยันผลล่าช้าหรือถูกตีกลับ
        </div>

        {error && (
          <div style={{ padding: '12px 16px', background: 'rgba(244,67,54,0.1)', border: '1px solid rgba(244,67,54,0.3)', borderRadius: '8px', color: 'var(--accent-red)', marginBottom: '16px' }}>
            ⚠️ {error}
          </div>
        )}
        {message && (
          <div style={{ padding: '12px 16px', background: 'rgba(0,230,118,0.1)', border: '1px solid rgba(0,230,118,0.24)', borderRadius: '8px', color: 'var(--accent-green)', marginBottom: '16px' }}>
            ✅ {message}
          </div>
        )}

        <form className="card" onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: '24px', alignItems: 'start' }}>
            <div style={{ textAlign: 'center' }}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="รูปโปรไฟล์" style={{ width: '132px', height: '132px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border-accent)', marginBottom: '12px' }} />
              ) : (
                <div className="player-avatar" style={{ width: '132px', height: '132px', fontSize: '3rem', margin: '0 auto 12px' }}>
                  {(displayName || user.username || '?')[0]}
                </div>
              )}
              <label className="btn btn-secondary btn-full" style={{ cursor: 'pointer' }}>
                เปลี่ยนรูป
                <input type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} disabled={loading} />
              </label>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '8px' }}>
                รองรับไฟล์รูปภาพเท่านั้น
              </div>
            </div>

            <div>
              <div className="form-group">
                <label className="form-label">ชื่อ User ในเกม eFootball</label>
                <input
                  className="form-input"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  minLength={2}
                  maxLength={40}
                  required
                  placeholder="กรอกชื่อให้ตรงกับชื่อในเกม"
                />
                <div style={{ fontSize: '0.75rem', color: 'var(--accent-orange)', marginTop: '6px' }}>
                  ต้องตรงกับชื่อในเกมเท่านั้น ใช้ตรวจสอบตอนส่งหลักฐานและตัดสินข้อพิพาท
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">เบอร์โทรศัพท์ / ช่องทางติดต่อ</label>
                <input
                  className="form-input"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  maxLength={30}
                  placeholder="เช่น 0891234567"
                />
              </div>

              <div style={{ padding: '12px', background: 'var(--bg-input)', borderRadius: '10px', color: 'var(--text-muted)', fontSize: '0.82rem', lineHeight: 1.6, marginBottom: '18px' }}>
                บัญชีเข้าสู่ระบบ: <strong style={{ color: 'var(--text-secondary)' }}>@{user.username}</strong><br />
                ชื่อนี้ใช้ล็อกอินและจะไม่เปลี่ยนในหน้านี้ ส่วนชื่อ User ด้านบนคือชื่อที่ใช้แสดงกับผู้เล่นคนอื่น
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button className="btn btn-primary" type="submit" disabled={loading}>
                  {loading ? <span className="loading-spinner" /> : 'บันทึกโปรไฟล์'}
                </button>
                <Link className="btn btn-secondary" to="/">
                  กลับหน้าหลัก
                </Link>
              </div>
            </div>
          </div>
        </form>
      </div>

      <div className="page-sidebar">
        <div className="card card-accent-green">
          <h3 className="card-title" style={{ marginBottom: '12px' }}>ทำไมต้องชื่อตรงกับในเกม?</h3>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: 1.8 }}>
            <div>1. คู่แข่งรู้ว่ากำลังแข่งกับผู้เล่นคนไหน</div>
            <div>2. รูปหลักฐานตรวจเทียบกับชื่อในเกมได้ง่าย</div>
            <div>3. ลดปัญหาการแอบอ้างหรือส่งผลผิดห้อง</div>
            <div>4. แอดมินตัดสินข้อพิพาทได้เร็วขึ้น</div>
          </div>
        </div>
      </div>
    </div>
  );
}
