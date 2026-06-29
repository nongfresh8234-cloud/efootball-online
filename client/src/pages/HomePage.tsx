import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import AssetIcon from '../components/AssetIcon';
import { useAuth } from '../context/AuthContext';
import heroEscrow from '../assets/generated/hero-escrow.png';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';

export default function HomePage() {
  const { user, refreshUser } = useAuth();
  const [rooms, setRooms] = useState<any[]>([]);
  const [stats, setStats] = useState({ open: 0, playing: 0, confirming: 0 });
  const [publicStats, setPublicStats] = useState({
    totalRooms: 0,
    todayRooms: 0,
    totalUsers: 0,
    todayUsers: 0,
    completedToday: 0,
    disputedToday: 0,
    todayCreditVolume: 0,
    activeEscrow: 0,
  });

  // Profile Edit states
  const [editProfileModal, setEditProfileModal] = useState(false);
  const [profileDisplayName, setProfileDisplayName] = useState(user?.display_name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileAvatar, setProfileAvatar] = useState(user?.avatar_url || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  useEffect(() => {
    if (user) {
      setProfileDisplayName(user.display_name || '');
      setProfilePhone(user.phone || '');
      setProfileAvatar(user.avatar_url || '');
    }
  }, [user]);

  const fetchHomeData = useCallback(() => {
    Promise.all([
      api.getRooms({ page: '1' }),
      api.getPublicStats(),
    ]).then(([roomData, statsData]) => {
      setRooms(roomData.rooms.slice(0, 5));
      setStats(roomData.stats);
      setPublicStats(statsData.stats);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    fetchHomeData();
  }, [fetchHomeData]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    const handleRoomsUpdated = () => fetchHomeData();
    socket.on('rooms-updated', handleRoomsUpdated);
    return () => {
      socket.off('rooms-updated', handleRoomsUpdated);
    };
  }, [fetchHomeData, user]);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setProfileLoading(true);
    setProfileError('');
    
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('file', file);
      
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData,
      });
      
      if (!res.ok) throw new Error('อัปโหลดรูปล้มเหลว');
      const data = await res.json();
      setProfileAvatar(data.file_url);
    } catch (err: any) {
      setProfileError(err.message || 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileError('');
    setProfileSuccess('');
    
    try {
      await api.updateProfile({
        display_name: profileDisplayName,
        phone: profilePhone,
        avatar_url: profileAvatar
      });
      setProfileSuccess('อัปเดตข้อมูลโปรไฟล์สำเร็จ');
      refreshUser();
      setTimeout(() => {
        setEditProfileModal(false);
        setProfileSuccess('');
      }, 1500);
    } catch (err: any) {
      setProfileError(err.message || 'บันทึกการแก้ไขไม่สำเร็จ');
    } finally {
      setProfileLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { class: string; label: string }> = {
      waiting: { class: 'badge-waiting', label: 'รอผู้เล่น' },
      ready: { class: 'badge-ready', label: 'พร้อมแข่ง' },
      playing: { class: 'badge-playing', label: 'กำลังแข่ง' },
      confirming: { class: 'badge-confirming', label: 'รอยืนยัน' },
      completed: { class: 'badge-completed', label: 'สำเร็จ' },
      disputed: { class: 'badge-disputed', label: 'ข้อพิพาท' },
      cancelled: { class: 'badge-cancelled', label: 'ยกเลิก' },
    };
    const s = map[status] || { class: 'badge-cancelled', label: status };
    return <span className={`badge ${s.class}`}><span className="badge-dot" />{s.label}</span>;
  };

  return (
    <div className="page-container">
      <div className="page-main">
        {/* Hero */}
        <div className="hero" style={{ '--hero-image': `url(${heroEscrow})` } as any}>
          <h1>
            เว็บคนกลางเดิมพัน <span className="highlight">eFootball</span><br/>
            อัตโนมัติ <span className="highlight">24 ชม.</span>
          </h1>
          <p>ปลอดภัย มั่นใจ ได้เงินชัวร์ ระบบคนกลางอัตโนมัติ 100% ตรวจสอบได้ทุกขั้นตอน</p>
        </div>

        {/* Stats */}
        <div className="stats-grid">
          <div className="stat-card blue-glow">
            <div className="stat-icon blue"><AssetIcon name="room" alt="" /></div>
            <div className="stat-info">
              <h3>{publicStats.totalRooms.toLocaleString()}</h3>
              <div className="stat-label">ห้องเดิมพันทั้งหมด</div>
              <div className="stat-sub">{publicStats.todayRooms.toLocaleString()} ห้องวันนี้</div>
            </div>
          </div>
          <div className="stat-card green-glow">
            <div className="stat-icon green"><AssetIcon name="credits" alt="" /></div>
            <div className="stat-info">
              <h3>{publicStats.todayCreditVolume.toLocaleString()}</h3>
              <div className="stat-label">มูลค่ารวมวันนี้ (เครดิต)</div>
              <div className="stat-sub">≈ {publicStats.todayCreditVolume.toLocaleString()} บาท</div>
            </div>
          </div>
          <div className="stat-card yellow-glow">
            <div className="stat-icon yellow"><AssetIcon name="security" alt="" /></div>
            <div className="stat-info">
              <h3>{publicStats.totalUsers.toLocaleString()}</h3>
              <div className="stat-label">ผู้เล่นทั้งหมด</div>
              <div className="stat-sub">{publicStats.todayUsers.toLocaleString()} คนวันนี้</div>
            </div>
          </div>
          <div className="stat-card green-glow">
            <div className="stat-icon green"><AssetIcon name="evidence" alt="" /></div>
            <div className="stat-info">
              <h3>{publicStats.completedToday.toLocaleString()}</h3>
              <div className="stat-label">รายการสำเร็จวันนี้</div>
              <div className="stat-sub">ข้อพิพาทวันนี้ {publicStats.disputedToday.toLocaleString()} ห้อง</div>
            </div>
          </div>
        </div>

        {/* Steps Timeline Card */}
        <div className="card" style={{ marginBottom: '24px', padding: '24px' }}>
          <h3 style={{ fontFamily: 'var(--font-thai)', marginBottom: '18px', textAlign: 'center', fontSize: '1.2rem', color: 'var(--text-primary)' }}>🎮 ขั้นตอนการเล่นเดิมพัน 6 ขั้นตอน</h3>
          <div className="steps-grid-layout" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '16px' }}>
            {[
              { icon: '👤', label: 'สมัคร / Login', sub: 'เข้าสู่ระบบสมาชิก' },
              { icon: '💰', label: 'เติมเครดิต', sub: '1 เครดิต = 1 บาท ผ่านออโต้' },
              { icon: '🎮', label: 'สร้างห้องเดิมพัน', sub: 'ระบุยอดเดิมพันที่ท่านต้องการ' },
              { icon: '🔍', label: 'ค้นหาห้องเดิมพัน', sub: 'กดท้าชิงจับคู่เพื่อเริ่มเล่น' },
              { icon: '✅', label: 'ส่งผล & ตรวจสอบ', sub: 'ยืนยันผล ปลอดภัย โปร่งใส' },
              { icon: '🕐', label: 'เงินเข้ากระเป๋า', sub: 'รับเงินเข้ากระเป๋าเงินทันที' },
            ].map((step, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                <div style={{
                  width: '46px',
                  height: '46px',
                  borderRadius: '50%',
                  background: 'rgba(33, 150, 243, 0.1)',
                  border: '2px solid var(--accent-blue)',
                  boxShadow: '0 0 10px rgba(33, 150, 243, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.25rem',
                  marginBottom: '10px'
                }}>
                  {step.icon}
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.8rem', marginBottom: '3px', color: 'var(--text-primary)' }}>{i + 1}. {step.label}</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: '1.3' }}>{step.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Menu */}
        <h3 style={{ fontFamily: 'var(--font-thai)', marginBottom: '12px' }}>เมนูด่วน</h3>
        <div className="quick-menu">
          <Link to="/find-room" className="quick-menu-item">
            <div className="qm-icon blue"><AssetIcon name="room" alt="" /></div>
            <div>
              <div className="qm-label">หาห้องเดิมพัน</div>
              <div className="qm-sub">ค้นหาห้องที่เปิดอยู่</div>
            </div>
          </Link>
          <Link to="/create-room" className="quick-menu-item">
            <div className="qm-icon green"><AssetIcon name="security" alt="" /></div>
            <div>
              <div className="qm-label">สร้างห้องเดิมพัน</div>
              <div className="qm-sub">สร้างห้องของคุณ</div>
            </div>
          </Link>
          <Link to="/topup" className="quick-menu-item">
            <div className="qm-icon yellow"><AssetIcon name="credits" alt="" /></div>
            <div>
              <div className="qm-label">เติมเครดิต</div>
              <div className="qm-sub">1 เครดิต = 1 บาท</div>
            </div>
          </Link>
          <Link to="/history" className="quick-menu-item">
            <div className="qm-icon purple"><AssetIcon name="evidence" alt="" /></div>
            <div>
              <div className="qm-label">ประวัติการเล่น</div>
              <div className="qm-sub">ดูประวัติทั้งหมด</div>
            </div>
          </Link>
        </div>

        {/* Recent Rooms */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">ห้องเดิมพันล่าสุด</h3>
            <Link to="/find-room" style={{ color: 'var(--accent-blue)', fontSize: '0.85rem' }}>ดูทั้งหมด →</Link>
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>ห้อง</th>
                  <th>ผู้เล่น</th>
                  <th>รูปแบบ</th>
                  <th>เดิมพัน</th>
                  <th>ผู้เล่น</th>
                  <th>สถานะ</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {rooms.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>ยังไม่มีห้องเดิมพัน</td></tr>
                ) : rooms.map((room) => (
                  <tr key={room.id}>
                    <td><span className="room-code">{room.room_code}</span></td>
                    <td>
                      <div className="player-cell">
                        <div className="player-avatar">{(room.creator_display_name || room.creator_username || '?')[0]}</div>
                        <span>{room.creator_display_name || room.creator_username}</span>
                        {room.opponent_username && (
                          <>
                            <span className="vs-badge">VS</span>
                            <div className="player-avatar">{(room.opponent_display_name || room.opponent_username || '?')[0]}</div>
                            <span>{room.opponent_display_name || room.opponent_username}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td>{room.mode}<br/><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{room.match_type}</span></td>
                    <td><strong style={{ color: 'var(--accent-green)' }}>{room.credit_amount}</strong><br/><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>เครดิต</span></td>
                    <td>{room.opponent_id ? '2 / 2' : '1 / 2'}</td>
                    <td>{getStatusBadge(room.status)}</td>
                    <td>
                      <Link to={`/room/${room.id}`} className="btn btn-sm btn-secondary">
                        {room.status === 'waiting' ? 'เข้าร่วม' : 'ดูห้อง'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right Sidebar */}
      <div className="page-sidebar">
        {/* Credit Widget */}
        <div className="credit-widget">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span className="cw-label">เครดิตของฉัน</span>
            <button className="btn btn-sm btn-outline" onClick={() => window.location.reload()}>🔄</button>
          </div>
          <div className="cw-balance">{user ? user.credits.toLocaleString() : '0'}</div>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>เครดิต</div>
          <div className="cw-sub">≈ {user ? user.credits.toLocaleString() : '0'} บาท</div>
          <Link to="/topup" className="btn btn-primary btn-full" style={{ marginTop: '12px' }}>เติมเครดิต</Link>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px' }}>1 เครดิต = 1 บาท</div>
        </div>

        {/* Profile Widget */}
        {user && (
          <div className="card" style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px', textAlign: 'left' }}>
            <h3 className="card-title">👤 โปรไฟล์ของฉัน</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ position: 'relative' }}>
                {profileAvatar ? (
                  <img src={profileAvatar} alt="avatar" style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }} />
                ) : (
                  <div className="player-avatar" style={{ width: '48px', height: '48px', fontSize: '1.25rem' }}>
                    {(user.display_name || user.username || '?')[0]}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>{user.display_name || user.username}</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>@{user.username}</span>
              </div>
            </div>
            <Link className="btn btn-secondary btn-full btn-sm" to="/profile">
              ⚙️ ตั้งค่าโปรไฟล์
            </Link>
            <div style={{ fontSize: '0.75rem', color: 'var(--accent-orange)', lineHeight: 1.5 }}>
              ชื่อ User ต้องตรงกับชื่อในเกม eFootball เท่านั้น
            </div>
          </div>
        )}

        {/* Escrow Process */}
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '16px' }}>กระบวนการคนกลาง (Escrow)</h3>
          <div className="escrow-steps">
            {[
              { num: 1, title: 'ผู้เล่นต้องเติมเครดิต', desc: 'ผู้เล่นเติมเครดิตเข้าระบบเพื่อใช้ในการสร้างห้องหรือเข้าร่วมห้องเดิมพัน' },
              { num: 2, title: 'สร้างห้อง / เข้าร่วมห้อง', desc: 'สร้างห้องกำหนดเงินเดิมพัน หรือค้นหาห้องที่ต้องการแล้วเข้าร่วม' },
              { num: 3, title: 'ระบบกักเครดิต (Escrow)', desc: 'เมื่อเริ่มเล่น ระบบจะกักเครดิตของทั้งสองฝ่ายไว้ในระบบอัตโนมัติ' },
              { num: 4, title: 'แข่งขัน eFootball', desc: 'ผู้เล่นทำการแข่งขันตามกติกาที่ตกลงกัน จนจบเกม' },
              { num: 5, title: 'ยืนยันผลและจ่ายเครดิต', desc: 'ผู้ชนะยืนยันผล ระบบตรวจสอบอัตโนมัติ และโอนเครดิตให้ทันที' },
            ].map((s) => (
              <div key={s.num} className="escrow-step">
                <div className="step-num">{s.num}</div>
                <div>
                  <h4>{s.title}</h4>
                  <p>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Trust badges */}
        <div className="card" style={{ textAlign: 'center' }}>
          <div className="generated-feature-art" style={{ margin: '0 auto 8px' }}><AssetIcon name="security" alt="" /></div>
          <h4 style={{ color: 'var(--accent-green)', marginBottom: '8px' }}>โปร่งใส ตรวจสอบได้ทุกขั้นตอน</h4>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ระบบคนกลางอัตโนมัติ สามารถตรวจสอบข้อมูลทุกรายการได้จากฐานข้อมูล</p>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {editProfileModal && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 className="modal-title">⚙️ ตั้งค่าข้อมูลโปรไฟล์</h3>
              <button className="modal-close" onClick={() => setEditProfileModal(false)}>×</button>
            </div>
            <form onSubmit={handleUpdateProfile}>
              {profileError && <div style={{ color: 'var(--accent-red)', padding: '8px', background: 'rgba(244,67,54,0.1)', borderRadius: '6px', marginBottom: '12px', fontSize: '0.85rem' }}>⚠️ {profileError}</div>}
              {profileSuccess && <div style={{ color: 'var(--accent-green)', padding: '8px', background: 'rgba(0,230,118,0.1)', borderRadius: '6px', marginBottom: '12px', fontSize: '0.85rem' }}>✅ {profileSuccess}</div>}

              {/* Avatar Uploader */}
              <div className="form-group" style={{ textAlign: 'center', marginBottom: '16px' }}>
                <div style={{ display: 'inline-block', position: 'relative', cursor: 'pointer' }}>
                  {profileAvatar ? (
                    <img src={profileAvatar} alt="preview" style={{ width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border-accent)', display: 'block', margin: '0 auto' }} />
                  ) : (
                    <div className="player-avatar" style={{ width: '80px', height: '80px', fontSize: '2rem', margin: '0 auto' }}>
                      {(profileDisplayName || user?.username || '?')[0]}
                    </div>
                  )}
                  <input 
                    type="file" 
                    accept="image/*" 
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} 
                    onChange={handleAvatarFileChange} 
                  />
                  <div style={{ fontSize: '0.75rem', color: 'var(--accent-blue)', marginTop: '6px' }}>📁 คลิกเพื่อเปลี่ยนรูปโปรไฟล์</div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">ชื่อที่แสดง (Display Name)</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={profileDisplayName} 
                  onChange={e => setProfileDisplayName(e.target.value)} 
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">เบอร์โทรศัพท์ (สำหรับการรับเงิน)</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={profilePhone} 
                  placeholder="เช่น 0891234567"
                  onChange={e => setProfilePhone(e.target.value)} 
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
                <button className="btn btn-secondary btn-full" type="button" onClick={() => setEditProfileModal(false)} disabled={profileLoading}>
                  ยกเลิก
                </button>
                <button className="btn btn-blue btn-full" type="submit" disabled={profileLoading}>
                  {profileLoading ? <span className="loading-spinner" /> : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
