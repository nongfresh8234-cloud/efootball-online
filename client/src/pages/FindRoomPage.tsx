import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import AssetIcon from '../components/AssetIcon';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';

export default function FindRoomPage() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<any[]>([]);
  const [stats, setStats] = useState({ open: 0, playing: 0, confirming: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({ mode: 'all', status: 'all', min_credit: '', search: '' });
  const [loading, setLoading] = useState(true);

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page) };
      if (filters.mode !== 'all') params.mode = filters.mode;
      if (filters.status !== 'all') params.status = filters.status;
      if (filters.search) params.search = filters.search;
      if (filters.min_credit) params.min_credit = filters.min_credit;

      const data = await api.getRooms(params);
      setRooms(data.rooms);
      setStats(data.stats);
      setTotalPages(data.totalPages);
    } catch { }
    setLoading(false);
  }, [filters, page]);

  useEffect(() => { fetchRooms(); }, [fetchRooms]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    const handleRoomsUpdated = () => fetchRooms();
    socket.on('rooms-updated', handleRoomsUpdated);
    return () => {
      socket.off('rooms-updated', handleRoomsUpdated);
    };
  }, [fetchRooms, user]);

  const getStatusBadge = (status: string) => {
    const map: Record<string, { class: string; label: string }> = {
      waiting: { class: 'badge-waiting', label: 'เปิดอยู่' },
      ready: { class: 'badge-ready', label: 'พร้อมแข่ง' },
      playing: { class: 'badge-playing', label: 'กำลังแข่ง' },
      confirming: { class: 'badge-confirming', label: 'รอยืนยันผล' },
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
        <h1 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.5rem', marginBottom: '4px' }}>หาห้องเดิมพัน</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.9rem' }}>ค้นหาห้องเดิมพันที่เปิดอยู่ เข้าร่วมง่าย พร้อมระบบคนกลางตรวจสอบได้</p>

        <div style={{ padding: '12px 16px', background: 'rgba(255,193,7,0.08)', border: '1px solid rgba(255,193,7,0.25)', borderRadius: '10px', color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.85rem', lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--accent-orange)' }}>ก่อนเข้าห้อง:</strong> ตรวจสอบว่า “ชื่อ User” ของคุณตรงกับชื่อในเกม eFootball เพื่อให้คู่แข่งและแอดมินตรวจหลักฐานได้ถูกต้อง
        </div>

        {/* Filters */}
        <div className="card" style={{ marginBottom: '24px' }}>
          <div className="filter-bar">
            <div className="filter-group">
              <label>👤 โหมดการเล่น</label>
              <select className="form-select" value={filters.mode} onChange={e => { setFilters({ ...filters, mode: e.target.value }); setPage(1); }}>
                <option value="all">ทั้งหมด</option>
                <option value="1v1">1v1</option>
                <option value="2v2">2v2</option>
                <option value="3v3">3v3</option>
              </select>
            </div>
            <div className="filter-group">
              <label>💰 เดิมพัน (เครดิต)</label>
              <select className="form-select" value={filters.min_credit} onChange={e => { setFilters({ ...filters, min_credit: e.target.value }); setPage(1); }}>
                <option value="">ทั้งหมด</option>
                <option value="10">10+</option>
                <option value="50">50+</option>
                <option value="100">100+</option>
                <option value="500">500+</option>
              </select>
            </div>
            <div className="filter-group">
              <label>✅ สถานะห้อง</label>
              <select className="form-select" value={filters.status} onChange={e => { setFilters({ ...filters, status: e.target.value }); setPage(1); }}>
                <option value="all">ทั้งหมด</option>
                <option value="waiting">เปิดอยู่</option>
                <option value="playing">กำลังแข่ง</option>
                <option value="confirming">รอยืนยัน</option>
              </select>
            </div>
            <div className="filter-group">
              <label>🔍 ค้นหาด้วยรหัสห้อง</label>
              <input className="form-input" placeholder="เช่น #12345" value={filters.search}
                onChange={e => { setFilters({ ...filters, search: e.target.value }); setPage(1); }} />
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="stat-card">
            <div className="stat-icon blue"><AssetIcon name="room" alt="" /></div>
            <div className="stat-info">
              <h3>{stats.open}</h3>
              <div className="stat-label">ห้องเปิดอยู่</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon yellow"><AssetIcon name="credits" alt="" /></div>
            <div className="stat-info">
              <h3>{stats.playing}</h3>
              <div className="stat-label">กำลังแข่ง</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon green"><AssetIcon name="evidence" alt="" /></div>
            <div className="stat-info">
              <h3>{stats.confirming}</h3>
              <div className="stat-label">รอการยืนยันผล</div>
            </div>
          </div>
        </div>

        {/* Room List */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">รายการห้องเดิมพันที่เปิดอยู่</h3>
            <button className="btn btn-sm btn-outline" onClick={fetchRooms}>🔄 รีเฟรช</button>
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>รหัสห้อง</th>
                  <th>ผู้เล่น</th>
                  <th>โหมด</th>
                  <th>เดิมพัน (เครดิต)</th>
                  <th>กติกา</th>
                  <th>สถานะ</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '32px' }}><span className="loading-spinner" /></td></tr>
                ) : rooms.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>ไม่พบห้องเดิมพัน</td></tr>
                ) : rooms.map(room => (
                  <tr key={room.id}>
                    <td><span className="room-code">{room.room_code}</span></td>
                    <td>
                      <div className="player-cell">
                        <div className="player-avatar">{(room.creator_display_name || room.creator_username || '?')[0]}</div>
                        <span style={{ fontSize: '0.85rem' }}>{room.creator_display_name || room.creator_username}</span>
                        {room.opponent_username && (
                          <>
                            <span className="vs-badge">VS</span>
                            <div className="player-avatar">{(room.opponent_display_name || room.opponent_username)[0]}</div>
                            <span style={{ fontSize: '0.85rem' }}>{room.opponent_display_name || room.opponent_username}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td>{room.mode}<br/><span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{room.match_type}</span></td>
                    <td style={{ fontWeight: 700, color: 'var(--accent-green)' }}>{room.credit_amount}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)', maxWidth: '120px' }}>{room.rules || 'ชนะ 2 ใน 3'}</td>
                    <td>{getStatusBadge(room.status)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {room.status === 'waiting' && (
                          <Link to={`/room/${room.id}`} className="btn btn-sm btn-primary">เข้าร่วม</Link>
                        )}
                        <Link to={`/room/${room.id}`} className="btn btn-sm btn-secondary">ดูห้อง</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pagination">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>‹</button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map(p => (
                <button key={p} className={page === p ? 'active' : ''} onClick={() => setPage(p)}>{p}</button>
              ))}
              {totalPages > 5 && <button disabled>...</button>}
              {totalPages > 5 && <button onClick={() => setPage(totalPages)}>{totalPages}</button>}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>›</button>
            </div>
          )}
          <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            แสดง {rooms.length} จาก {totalPages * 10} ห้อง
          </div>
        </div>
      </div>

      {/* Right Sidebar */}
      <div className="page-sidebar">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '16px' }}>วิธีเข้าร่วมห้องเดิมพัน</h3>
          <div className="escrow-steps">
            {[
              { num: 1, title: 'เลือกห้องเดิมพัน', desc: 'เลือกห้องที่ต้องการจากรายการ หรือค้นหาด้วยรหัสห้อง' },
              { num: 2, title: 'ตรวจสอบข้อมูลห้อง', desc: 'ตรวจสอบเดิมพัน, กติกา และผู้เล่น ให้ครบถ้วนก่อนเข้าร่วม' },
              { num: 3, title: 'เข้าร่วม & วางเงิน', desc: 'ระบบจะล็อคเครดิตของคุณไว้ในระบบทันที' },
              { num: 4, title: 'แข่งให้จบ', desc: 'เมื่อแข่งจบ อัปโหลดหลักฐาน เพื่อยืนยันผลการแข่งขัน' },
            ].map(s => (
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

        <div className="card card-accent-green">
          <h4 style={{ color: 'var(--accent-green)', marginBottom: '12px' }}>🛡️ โปร่งใส ตรวจสอบได้ทุกขั้นตอน</h4>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.8' }}>
            ✅ แอดมินสามารถดูแก้ไขผลการแข่งได้<br/>
            ✅ หลักฐานการเล่นถูกบันทึกอัตโนมัติ<br/>
            ✅ ตรวจสอบประวัติและหลักฐานย้อนหลังได้<br/>
            ✅ ทีมงานแอดมินดูแล 24 ชม.
          </div>
        </div>
      </div>
    </div>
  );
}
