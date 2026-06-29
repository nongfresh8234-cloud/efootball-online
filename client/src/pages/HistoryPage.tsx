import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function HistoryPage() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getRooms({ page: '1' }).then(data => {
      // Filter to show user's rooms
      const myRooms = data.rooms.filter((r: any) => 
        r.creator_id === user?.id || r.opponent_id === user?.id
      );
      setRooms(myRooms);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [user]);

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
    <div className="page-container full-width">
      <div className="page-main">
        <h1 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.5rem', marginBottom: '4px' }}>ประวัติการเล่น</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>ดูประวัติการเดิมพันทั้งหมดของคุณ</p>

        <div className="card">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>ห้อง</th>
                  <th>ผู้เล่น</th>
                  <th>โหมด</th>
                  <th>เดิมพัน</th>
                  <th>สถานะ</th>
                  <th>ผลลัพธ์</th>
                  <th>วันที่</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: '32px' }}><span className="loading-spinner" /></td></tr>
                ) : rooms.length === 0 ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
                    <div style={{ fontSize: '2rem', marginBottom: '8px' }}>📋</div>
                    ยังไม่มีประวัติการเล่น
                  </td></tr>
                ) : rooms.map(room => (
                  <tr key={room.id}>
                    <td><span className="room-code">{room.room_code}</span></td>
                    <td>
                      <div className="player-cell">
                        <div className="player-avatar">{(room.creator_display_name || room.creator_username || '?')[0]}</div>
                        <span>{room.creator_display_name || room.creator_username}</span>
                        {room.opponent_username && (
                          <>
                            <span className="vs-badge">VS</span>
                            <div className="player-avatar">{(room.opponent_display_name || room.opponent_username)[0]}</div>
                            <span>{room.opponent_display_name || room.opponent_username}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td>{room.mode} {room.match_type}</td>
                    <td style={{ fontWeight: 700, color: 'var(--accent-green)' }}>{room.credit_amount} เครดิต</td>
                    <td>{getStatusBadge(room.status)}</td>
                    <td>
                      {room.winner_id ? (
                        room.winner_id === user?.id ? (
                          <span style={{ color: 'var(--accent-green)', fontWeight: 700 }}>🏆 ชนะ +{room.credit_amount * 2}</span>
                        ) : (
                          <span style={{ color: 'var(--accent-red)', fontWeight: 700 }}>😔 แพ้ -{room.credit_amount}</span>
                        )
                      ) : <span style={{ color: 'var(--text-muted)' }}>-</span>}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(room.created_at).toLocaleDateString('th-TH')}</td>
                    <td>
                      <Link to={`/room/${room.id}`} className="btn btn-sm btn-secondary">ดูรายละเอียด</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
