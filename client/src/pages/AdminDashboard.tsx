import { useState, useEffect } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [rooms, setRooms] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [statusCounts, setStatusCounts] = useState<any>({});
  const [activities, setActivities] = useState<any[]>([]);
  const [recentRooms, setRecentRooms] = useState<any[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<any>(null);
  const [dailyStats, setDailyStats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolveNote, setResolveNote] = useState('');
  
  // User Management tab states
  const [activeTab, setActiveTab] = useState<'rooms' | 'users'>('rooms');
  const [users, setUsers] = useState<any[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [creditAdjustModal, setCreditAdjustModal] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);

  useEffect(() => {
    fetchData();
  }, [statusFilter]);

  const fetchData = async () => {
    try {
      const [dashData, roomsData, actData, usersData] = await Promise.all([
        api.getDashboard(),
        api.getAdminRooms({ status: statusFilter }),
        api.getActivity(),
        api.getAdminUsers(),
      ]);
      setStats(dashData.stats);
      setDailyStats(dashData.dailyStats || []);
      setRooms(roomsData.rooms);
      setStatusCounts(roomsData.statusCounts);
      setActivities(actData.activities);
      setRecentRooms(actData.recentRooms);
      setUsers(usersData.users || []);
    } catch { }
    setLoading(false);
  };

  const handleResolve = async (winnerId: string) => {
    if (!selectedRoom) return;
    try {
      await api.resolveDispute(selectedRoom.id, winnerId, resolveNote);
      setSelectedRoom(null);
      setResolveNote('');
      fetchData();
    } catch { }
  };

  const handleAdjustCredits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    const amount = parseInt(adjustAmount);
    if (!amount || amount === 0) {
      alert('กรุณากรอกจำนวนเครดิตที่ถูกต้อง');
      return;
    }
    setAdjustLoading(true);
    try {
      await api.adjustUserCredits(selectedUser.id, amount, adjustNote);
      setCreditAdjustModal(false);
      setAdjustAmount('');
      setAdjustNote('');
      setSelectedUser(null);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการปรับปรุงเครดิต');
    } finally {
      setAdjustLoading(false);
    }
  };

  const handleToggleBan = async (u: any) => {
    if (!window.confirm(`คุณต้องการ ${u.is_banned ? 'ปลดแบน' : 'แบน'} ผู้ใช้ ${u.username} ใช่หรือไม่?`)) return;
    try {
      await api.toggleUserBan(u.id);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการตั้งค่าสถานะบัญชี');
    }
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { class: string; label: string }> = {
      waiting: { class: 'badge-waiting', label: 'รอผู้ชื่อยืนยัน' },
      ready: { class: 'badge-ready', label: 'รอผู้ชนะยืนยัน' },
      playing: { class: 'badge-playing', label: 'ตรวจสอบหลักฐาน' },
      confirming: { class: 'badge-confirming', label: 'เสร็จสิ้น' },
      completed: { class: 'badge-completed', label: 'เสร็จสิ้น' },
      disputed: { class: 'badge-disputed', label: 'มีข้อพิพาท' },
      cancelled: { class: 'badge-cancelled', label: 'ยกเลิก' },
    };
    const s = map[status] || { class: 'badge-cancelled', label: status };
    return <span className={`badge ${s.class}`}><span className="badge-dot" />{s.label}</span>;
  };

  if (loading) return <div className="loading-page"><span className="loading-spinner" style={{ width: '40px', height: '40px' }} /></div>;
  if (user?.role !== 'admin') return <div className="loading-page"><p>⚠️ ไม่มีสิทธิ์เข้าถึง</p></div>;

  return (
    <div className="page-shell wide admin-page">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
        <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent-green), var(--accent-blue))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>🛡️</div>
        <div>
          <h1 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.5rem' }}>แผงควบคุมแอดมิน</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>ศูนย์ควบคุมระบบ Escrow & Monitoring แบบเรียลไทม์</p>
        </div>
        <div style={{ marginLeft: 'auto', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          {new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })} | {new Date().toLocaleTimeString('th-TH')}
        </div>
      </div>

      {/* Stats */}
      <div className="admin-stats-grid">
        <div className="admin-stat-card green">
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>👥 ผู้ใช้งานออนไลน์</div>
          <div className="asc-value" style={{ color: 'var(--accent-green)' }}>{stats?.onlineUsers?.toLocaleString()}</div>
          <div className="asc-label">คน</div>
          <div className="asc-change">ผู้ใช้ใหม่วันนี้ {stats?.todayUsers || 0}</div>
        </div>
        <div className="admin-stat-card blue">
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>🏠 ห้องที่ active</div>
          <div className="asc-value" style={{ color: 'var(--accent-blue)' }}>{stats?.activeRooms}</div>
          <div className="asc-label">ห้อง</div>
        </div>
        <div className="admin-stat-card yellow">
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>💰 เครดิต Escrow รวม</div>
          <div className="asc-value" style={{ color: 'var(--accent-yellow)' }}>{stats?.totalEscrow?.toLocaleString()}</div>
          <div className="asc-label">เครดิต</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>≈ {stats?.totalEscrow?.toLocaleString()} บาท</div>
        </div>
        <div className="admin-stat-card red">
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>⚠️ ห้องที่มีข้อพิพาท</div>
          <div className="asc-value" style={{ color: 'var(--accent-red)' }}>{stats?.disputedRooms}</div>
          <div className="asc-label">ห้อง</div>
        </div>
        <div className="admin-stat-card green">
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>✅ สำเร็จวันนี้</div>
          <div className="asc-value" style={{ color: 'var(--accent-green)' }}>{stats?.completedToday}</div>
          <div className="asc-label">รายการ</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ข้อพิพาทวันนี้ {stats?.disputedRooms || 0} ห้อง</div>
        </div>
      </div>

      {/* Top Tab Bar Switcher */}
      <div className="tabs" style={{ marginBottom: '20px' }}>
        <button className={`tab ${activeTab === 'rooms' ? 'active' : ''}`} onClick={() => setActiveTab('rooms')}>
          🏠 รายการห้องเดิมพัน ({rooms.length})
        </button>
        <button className={`tab ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
          👥 จัดการสมาชิก ({users.length})
        </button>
      </div>

      <div className="admin-workspace-grid">
        <div>
          {activeTab === 'users' ? (
            <div className="card" style={{ marginBottom: '24px' }}>
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="card-title">👥 รายการบัญชีผู้ใช้งาน ({users.filter(u => u.username.toLowerCase().includes(userSearchQuery.toLowerCase()) || u.display_name?.toLowerCase().includes(userSearchQuery.toLowerCase())).length})</h3>
                <input 
                  type="text" 
                  placeholder="🔍 ค้นหาด้วยชื่อผู้เล่น..." 
                  className="form-input" 
                  value={userSearchQuery}
                  onChange={e => setUserSearchQuery(e.target.value)}
                  style={{ maxWidth: '200px', fontSize: '0.85rem', padding: '6px 12px' }}
                />
              </div>
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>ชื่อผู้ใช้ / โปรไฟล์</th>
                      <th>อีเมล</th>
                      <th>เครดิตคงเหลือ</th>
                      <th>จำนวนห้องแข่ง</th>
                      <th>สถิติชนะ</th>
                      <th>สถานะบัญชี</th>
                      <th>การจัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter(u => u.username.toLowerCase().includes(userSearchQuery.toLowerCase()) || u.display_name?.toLowerCase().includes(userSearchQuery.toLowerCase())).length === 0 ? (
                      <tr><td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>ไม่พบข้อมูลผู้เล่น</td></tr>
                    ) : users.filter(u => u.username.toLowerCase().includes(userSearchQuery.toLowerCase()) || u.display_name?.toLowerCase().includes(userSearchQuery.toLowerCase())).map((u: any) => (
                      <tr key={u.id}>
                        <td><code>#{u.id}</code></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div className="player-avatar" style={{ width: '28px', height: '28px', fontSize: '0.75rem' }}>
                              {(u.display_name || u.username || '?')[0]}
                            </div>
                            <div>
                              <div style={{ fontWeight: 600 }}>{u.display_name || u.username}</div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>@{u.username}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>{u.email}</td>
                        <td style={{ fontWeight: 700, color: 'var(--accent-green)' }}>{u.credits.toLocaleString()}</td>
                        <td>{u.total_rooms} แมตช์</td>
                        <td style={{ color: 'var(--accent-yellow)', fontWeight: 600 }}>🏆 {u.wins} ชนะ</td>
                        <td>
                          {u.is_banned ? (
                            <span className="badge" style={{ background: 'rgba(244,67,54,0.15)', color: 'var(--accent-red)' }}>ถูกระงับ</span>
                          ) : (
                            <span className="badge badge-ready">ปกติ</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button className="btn btn-sm btn-secondary" onClick={() => { setSelectedUser(u); setAdjustAmount(''); setAdjustNote(''); setCreditAdjustModal(true); }}>
                              💰 ปรับเครดิต
                            </button>
                            <button 
                              className={`btn btn-sm ${u.is_banned ? 'btn-blue' : 'btn-outline'}`} 
                              onClick={() => handleToggleBan(u)}
                              style={{ borderColor: u.is_banned ? '' : 'rgba(244,67,54,0.5)', color: u.is_banned ? '' : 'var(--accent-red)' }}
                            >
                              {u.is_banned ? '🔓 ปลดแบน' : '🚫 แบน'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <>
              {/* Room Monitoring */}
              <div className="card" style={{ marginBottom: '24px' }}>
                <div className="card-header">
                  <h3 className="card-title">ห้องออนไลน์ (Monitoring & Overview)</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>🟢 อัปเดตล่าสุด {new Date().toLocaleTimeString('th-TH')}</span>
                </div>

                {/* Status Tabs */}
                <div className="tabs" style={{ marginBottom: '16px' }}>
                  {[
                    { key: 'all', label: 'ทั้งหมด' },
                    { key: 'waiting', label: 'รอเริ่ม' },
                    { key: 'playing', label: 'รอผู้ชนะยืนยัน' },
                    { key: 'confirming', label: 'ตรวจสอบหลักฐาน' },
                    { key: 'completed', label: 'เสร็จสิ้น' },
                    { key: 'disputed', label: 'มีข้อพิพาท' },
                  ].map(t => (
                    <button key={t.key} className={`tab ${statusFilter === t.key ? 'active' : ''}`}
                      onClick={() => setStatusFilter(t.key)}>
                      {t.label}
                      <span className="tab-count">{statusCounts?.[t.key] || 0}</span>
                    </button>
                  ))}
                </div>

                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Room ID</th>
                        <th>ผู้สร้าง</th>
                        <th>ผู้ขาย</th>
                        <th>เดิมพัน (เครดิต)</th>
                        <th>ขั้นตอนปัจจุบัน</th>
                        <th>เวลาร่วม</th>
                        <th>ลง/สถานะ</th>
                        <th>การดำเนินการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rooms.length === 0 ? (
                        <tr><td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>ไม่มีข้อมูล</td></tr>
                      ) : rooms.map(room => (
                        <tr key={room.id}>
                          <td><span className="room-code">{room.room_code}</span></td>
                          <td>
                            <div className="player-cell">
                              <div className="player-avatar">{(room.creator_display_name || room.creator_username || '?')[0]}</div>
                              <span style={{ fontSize: '0.8rem' }}>{room.creator_username}</span>
                            </div>
                          </td>
                          <td>
                            {room.opponent_username ? (
                              <div className="player-cell">
                                <div className="player-avatar">{(room.opponent_display_name || room.opponent_username || '?')[0]}</div>
                                <span style={{ fontSize: '0.8rem' }}>{room.opponent_username}</span>
                              </div>
                            ) : <span style={{ color: 'var(--text-muted)' }}>-</span>}
                          </td>
                          <td style={{ fontWeight: 700 }}>{room.credit_amount}</td>
                          <td>{getStatusBadge(room.status)}</td>
                          <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {new Date(room.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td>
                            {room.status === 'disputed' ? (
                              <span style={{ color: 'var(--accent-red)' }}>⚠️</span>
                            ) : (
                              <span style={{ color: 'var(--accent-green)' }}>✅</span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button className="btn btn-sm btn-secondary" onClick={() => setSelectedRoom(room)}>ดูรายละเอียด</button>
                              {room.status === 'disputed' && (
                                <button className="btn btn-sm btn-primary" onClick={() => setSelectedRoom(room)}>ตรวจสอบ</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SVG Charts and Activity Feed side-by-side */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="card">
                  <div className="card-header">
                    <h3 className="card-title">📊 กราฟสถิติสำคัญ</h3>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>7 วันล่าสุด</span>
                  </div>
                  
                  {dailyStats.length === 0 ? (
                    <div style={{ height: '140px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      ไม่มีข้อมูลสถิติเพียงพอ
                    </div>
                  ) : (
                    <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <svg viewBox="0 0 450 130" style={{ width: '100%', height: '140px' }}>
                        <defs>
                          <linearGradient id="blueGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--accent-blue)" />
                            <stop offset="100%" stopColor="var(--bg-secondary)" stopOpacity="0.3" />
                          </linearGradient>
                        </defs>

                        {dailyStats.map((d: any, index: number) => {
                          const maxRooms = Math.max(...dailyStats.map((x: any) => x.rooms), 5);
                          const chartHeight = 80;
                          const barWidth = 24;
                          const gap = 24;
                          const barHeight = (d.rooms / maxRooms) * chartHeight;
                          const x = index * (barWidth + gap) + 40;
                          const y = chartHeight - barHeight + 15;
                          const formattedDate = d.date ? d.date.split('-').slice(1).reverse().join('/') : '';

                          return (
                            <g key={index}>
                              <text x={x + barWidth / 2} y={y - 6} fill="var(--accent-blue)" fontSize="10" textAnchor="middle" fontWeight="bold">
                                {d.rooms}
                              </text>
                              <rect x={x} y={y} width={barWidth} height={barHeight} fill="url(#blueGradient)" stroke="var(--accent-blue)" strokeWidth="1" rx="4" ry="4" />
                              <text x={x + barWidth / 2} y={chartHeight + 35} fill="var(--text-secondary)" fontSize="9" textAnchor="middle">
                                {formattedDate}
                              </text>
                            </g>
                          );
                        })}
                        <line x1="20" y1="95" x2="430" y2="95" stroke="var(--border-primary)" strokeWidth="1" />
                      </svg>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ width: '10px', height: '10px', background: 'var(--accent-blue)', borderRadius: '2px' }} />
                          จำนวนห้องเดิมพันที่สร้างใหม่ต่อวัน
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="card">
                  <div className="card-header">
                    <h3 className="card-title">📋 กิจกรรมล่าสุด (Activity Feed)</h3>
                    <a href="#" style={{ color: 'var(--accent-blue)', fontSize: '0.8rem' }}>ดูทั้งหมด</a>
                  </div>
                  <div className="activity-feed">
                    {recentRooms.slice(0, 5).map((r: any, i: number) => (
                      <div key={i} className="activity-item">
                        <div className={`ai-icon ${r.status === 'completed' ? 'green' : r.status === 'disputed' ? 'red' : 'blue'}`}>
                          {r.status === 'completed' ? '✅' : r.status === 'disputed' ? '⚠️' : '🎮'}
                        </div>
                        <div>
                          <div className="ai-text">
                            <strong>{r.creator_username}</strong>
                            {r.opponent_username && <> vs <strong>{r.opponent_username}</strong></>}
                            {' '}{r.room_code} • {r.credit_amount} เครดิต • {getStatusBadge(r.status)}
                          </div>
                          <div className="ai-time">{new Date(r.updated_at).toLocaleString('th-TH')}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Panel - Dispute Detail */}
        <div>
          {selectedRoom ? (
            <div className="card" style={{ position: 'sticky', top: '80px' }}>
              <div className="card-header">
                <h3 className="card-title">ห้อง {selectedRoom.room_code}</h3>
                <button className="btn btn-sm btn-outline" onClick={() => setSelectedRoom(null)}>✕</button>
              </div>

              <div style={{ padding: '12px', background: 'var(--bg-input)', borderRadius: '8px', marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{selectedRoom.creator_username}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>เจ้าของห้อง</div>
                  </div>
                  <div style={{ fontWeight: 800, color: 'var(--accent-green)', fontSize: '1.2rem' }}>{selectedRoom.credit_amount}</div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 600 }}>{selectedRoom.opponent_username || '-'}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ผู้ท้า</div>
                  </div>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  สถานะ: {getStatusBadge(selectedRoom.status)}
                </div>
              </div>

              {selectedRoom.status === 'disputed' && (
                <>
                  <h4 style={{ fontSize: '0.9rem', marginBottom: '8px' }}>🔨 ตัดสินข้อพิพาท</h4>
                  <textarea className="form-textarea" placeholder="บันทึกของแอดมิน..." value={resolveNote}
                    onChange={e => setResolveNote(e.target.value)} style={{ marginBottom: '12px', minHeight: '60px' }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <button className="btn btn-primary btn-full" onClick={() => handleResolve(String(selectedRoom.creator_id))}>
                      🏆 {selectedRoom.creator_username} ชนะ
                    </button>
                    {selectedRoom.opponent_id && (
                      <button className="btn btn-blue btn-full" onClick={() => handleResolve(String(selectedRoom.opponent_id))}>
                        🏆 {selectedRoom.opponent_username} ชนะ
                      </button>
                    )}
                    <button className="btn btn-secondary btn-full" onClick={() => handleResolve('refund')}>
                      ↩️ คืนเครดิตทั้งสองฝ่าย
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <div style={{ fontSize: '2rem', marginBottom: '12px' }}>📋</div>
              <h4 style={{ color: 'var(--text-secondary)' }}>เลือกห้องเพื่อดูรายละเอียด</h4>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>คลิก "ดูรายละเอียด" หรือ "ตรวจสอบ" ที่ตารางด้านซ้าย</p>
            </div>
          )}

          {/* System Status */}
          <div className="card" style={{ marginTop: '16px', textAlign: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-green)' }} />
              <span style={{ fontSize: '0.85rem', color: 'var(--accent-green)', fontWeight: 600 }}>ระบบเชื่อมต่อฐานข้อมูลปกติ</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Escrow อัตโนมัติ 24 ชม.</p>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              🔄 อัปเดตล่าสุด {new Date().toLocaleTimeString('th-TH')}
            </p>
          </div>
        </div>
      </div>

      {/* Credit Adjust Modal */}
      {creditAdjustModal && selectedUser && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 className="modal-title">💰 ปรับปรุงยอดเครดิต: {selectedUser.username}</h3>
              <button className="modal-close" onClick={() => { setCreditAdjustModal(false); setSelectedUser(null); }}>×</button>
            </div>
            <form onSubmit={handleAdjustCredits}>
              <div className="form-group">
                <label className="form-label">เครดิตปัจจุบัน: {selectedUser.credits} เครดิต</label>
                <input 
                  type="number" 
                  className="form-input" 
                  placeholder="กรอกบวก (+) เพื่อเติม หรือ ลบ (-) เพื่อหักเครดิต" 
                  value={adjustAmount} 
                  onChange={e => setAdjustAmount(e.target.value)} 
                  required 
                  disabled={adjustLoading}
                />
              </div>
              <div className="form-group">
                <label className="form-label">สาเหตุ / บันทึก (โน้ต)</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="เช่น เติมเงินผิดช่องทาง / คืนเงินระบบขัดข้อง" 
                  value={adjustNote} 
                  onChange={e => setAdjustNote(e.target.value)} 
                  required
                  disabled={adjustLoading}
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
                <button className="btn btn-secondary btn-full" type="button" onClick={() => { setCreditAdjustModal(false); setSelectedUser(null); }} disabled={adjustLoading}>
                  ยกเลิก
                </button>
                <button className="btn btn-blue btn-full" type="submit" disabled={adjustLoading}>
                  {adjustLoading ? <span className="loading-spinner" /> : 'ยืนยันการปรับปรุง'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
