import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';

export default function RoomDetailPage() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const [room, setRoom] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [evidence, setEvidence] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');
  const [error, setError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchRoom = useCallback(async () => {
    try {
      setError('');
      const data = await api.getRoom(id!);
      setRoom(data.room);
      setMessages(data.messages);
      setEvidence(data.evidence);
    } catch (err: any) {
      setError(err.message || 'ไม่สามารถโหลดข้อมูลห้องได้');
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchRoom();

    if (user) {
      const socket = getSocket();
      const roomId = Number(id);
      if (!Number.isFinite(roomId)) return;

      const joinCurrentRoom = () => {
        socket.emit('join-room', roomId);
      };
      const handleNewMessage = (msg: any) => {
        setMessages(prev => prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]);
      };
      const handleRoomUpdated = () => {
        fetchRoom();
        refreshUser();
      };

      joinCurrentRoom();
      socket.on('connect', joinCurrentRoom);
      socket.on('new-message', handleNewMessage);
      socket.on('room-updated', handleRoomUpdated);

      return () => {
        socket.emit('leave-room', roomId);
        socket.off('connect', joinCurrentRoom);
        socket.off('new-message', handleNewMessage);
        socket.off('room-updated', handleRoomUpdated);
      };
    }
  }, [fetchRoom, id, refreshUser, user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = () => {
    const message = newMessage.trim();
    if (!message || !user || !room) return;
    const senderId = Number(user.id);
    const senderIsPlayer = senderId === Number(room.creator_id) || senderId === Number(room.opponent_id);
    if (!senderIsPlayer) {
      setError('ต้องเป็นผู้เล่นในห้องนี้ก่อนจึงจะแชทได้');
      return;
    }

    const socket = getSocket();
    socket.emit('send-message', { roomId: Number(room.id), message }, (response: { ok?: boolean; error?: string }) => {
      if (response?.error) {
        setError(response.error);
        setNewMessage(message);
      }
    });
    setNewMessage('');
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      setError('');
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
        headers
      });

      if (!res.ok) {
        throw new Error('อัปโหลดไฟล์ล้มเหลว');
      }

      const data = await res.json();
      if (data.file_url) {
        await api.uploadEvidence(room.id, data.file_url);
        fetchRoom();
      }
    } catch (err: any) {
      setError(err.message || 'เกิดข้อผิดพลาดในการอัปโหลด');
    }
  };

  const handleJoin = async () => {
    setActionLoading('join');
    try {
      await api.joinRoom(room.id);
      await refreshUser();
      await fetchRoom();
    } catch (err: any) {
      setError(err.message);
    }
    setActionLoading('');
  };

  const handleStart = async () => {
    setActionLoading('start');
    try {
      await api.startMatch(room.id);
      await fetchRoom();
    } catch (err: any) {
      setError(err.message);
    }
    setActionLoading('');
  };

  const handleResult = async (result: string) => {
    const isCurrentCreator = user?.id === room.creator_id;
    const isCurrentOpponent = user?.id === room.opponent_id;
    const alreadySubmitted = isCurrentCreator ? Boolean(room.creator_result) : isCurrentOpponent ? Boolean(room.opponent_result) : false;
    const hasEvidence = evidence.some((ev) => ev.user_id === user?.id);

    if (!['playing', 'confirming'].includes(room.status)) {
      setError('ต้องเริ่มการแข่งขันก่อนจึงจะส่งผลได้');
      return;
    }
    if (alreadySubmitted) {
      setError('คุณส่งผลการแข่งขันไปแล้ว ไม่สามารถส่งซ้ำได้');
      return;
    }
    if (!hasEvidence) {
      setError('กรุณาอัปโหลดรูปหลักฐานก่อนส่งผลการแข่งขัน');
      return;
    }

    setActionLoading(result);
    try {
      await api.submitResult(room.id, result);
      await refreshUser();
      await fetchRoom();
    } catch (err: any) {
      setError(err.message);
    }
    setActionLoading('');
  };

  const handleCancel = async () => {
    setActionLoading('cancel');
    try {
      await api.cancelRoom(room.id);
      await refreshUser();
      await fetchRoom();
    } catch (err: any) {
      setError(err.message);
    }
    setActionLoading('');
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { class: string; label: string }> = {
      waiting: { class: 'badge-waiting', label: 'รอผู้เล่นครบ' },
      ready: { class: 'badge-ready', label: 'พร้อมแข่ง' },
      playing: { class: 'badge-playing', label: 'กำลังแข่ง' },
      confirming: { class: 'badge-confirming', label: 'รอยืนยันผล' },
      completed: { class: 'badge-completed', label: 'สำเร็จ' },
      disputed: { class: 'badge-disputed', label: 'มีข้อพิพาท' },
      cancelled: { class: 'badge-cancelled', label: 'ยกเลิก' },
    };
    const s = map[status] || { class: 'badge-cancelled', label: status };
    return <span className={`badge ${s.class}`} style={{ fontSize: '0.85rem', padding: '6px 14px' }}><span className="badge-dot" />{s.label}</span>;
  };

  if (loading) return <div className="loading-page"><span className="loading-spinner" style={{ width: '40px', height: '40px' }} /><p>กำลังโหลด...</p></div>;
  if (error) return <div className="loading-page" style={{ padding: '40px 20px', textAlign: 'center' }}><p style={{ color: 'var(--accent-red)', maxWidth: '500px', margin: '0 auto', fontSize: '1.1rem', lineHeight: 1.6 }}>⚠️ {error}</p><div style={{ marginTop: '20px' }}><Link to="/find-room" className="btn btn-secondary">กลับไปหน้าหาห้องเดิมพัน</Link></div></div>;
  if (!room) return <div className="loading-page"><p>ไม่พบห้อง</p></div>;

  const currentUserId = user ? Number(user.id) : null;
  const isCreator = currentUserId === Number(room.creator_id);
  const isOpponent = currentUserId === Number(room.opponent_id);
  const isPlayer = isCreator || isOpponent;
  const myEvidence = user ? evidence.filter((ev) => ev.user_id === user.id) : [];
  const hasSubmittedResult = isCreator ? Boolean(room.creator_result) : isOpponent ? Boolean(room.opponent_result) : false;
  const resultStatusOpen = ['playing', 'confirming'].includes(room.status);
  const canSubmitResult = isPlayer && resultStatusOpen && myEvidence.length > 0 && !hasSubmittedResult;
  const resultHelpText = hasSubmittedResult
    ? 'คุณส่งผลการแข่งขันแล้ว รออีกฝ่ายยืนยัน'
    : myEvidence.length === 0
      ? 'อัปโหลดรูปหลักฐานอย่างน้อย 1 รูปก่อนยืนยันผล'
      : 'ตรวจสอบผลให้ถูกต้องก่อนยืนยัน ส่งได้ครั้งเดียว';

  return (
    <div className="page-container">
      <div className="page-main">
        {/* Breadcrumb */}
        <div style={{ marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          หน้าหลัก &gt; ห้องเดิมพัน &gt; ห้อง {room.room_code}
        </div>

        {/* Header */}
        <div className="room-header">
          <div>
            <h1 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.5rem' }}>
              ห้องเดิมพัน {room.room_code}
              <span style={{ marginLeft: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {room.allow_self_resolve ? '🔓 ห้องปกติ' : '🔒 ห้องจำกัด'}
              </span>
            </h1>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              สร้างเมื่อ {new Date(room.created_at).toLocaleString('th-TH')}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>สถานะห้อง</div>
              {getStatusBadge(room.status)}
            </div>
          </div>
        </div>

        {error && (
          <div style={{ padding: '12px', background: 'rgba(244,67,54,0.1)', borderRadius: '8px', color: 'var(--accent-red)', marginBottom: '16px' }}>⚠️ {error}</div>
        )}

        <div style={{ padding: '12px 16px', background: 'rgba(255,193,7,0.08)', border: '1px solid rgba(255,193,7,0.25)', borderRadius: '10px', color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.85rem', lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--accent-orange)' }}>หมายเหตุ:</strong> ผู้เล่นทั้งสองฝ่ายควรใช้ชื่อ User ให้ตรงกับชื่อในเกม eFootball ทุกครั้ง เพื่อให้การตรวจหลักฐานและการตัดสินผลทำได้ถูกต้อง
        </div>

        {/* Player VS */}
        <div className="room-vs-container">
          <div className="player-card">
            <div className="player-avatar-lg">{(room.creator_display_name || room.creator_username || '?')[0].toUpperCase()}</div>
            <div className="player-name">{room.creator_display_name || room.creator_username} {room.creator_online ? '🟢' : ''}</div>
            <div className="player-meta">
              สมาชิกตั้งแต่ {new Date(room.creator_joined).toLocaleDateString('th-TH')}
            </div>
            <div style={{ marginTop: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              เครดิตคงเหลือ: <strong>{room.creator_credits?.toLocaleString()}</strong> เครดิต
            </div>
            <div style={{ marginTop: '8px' }}>
              <span className={`badge ${isCreator ? 'badge-ready' : 'badge-waiting'}`}>
                {isCreator ? '👑 เจ้าของห้อง (คุณ)' : '👑 เจ้าของห้อง'}
              </span>
            </div>
          </div>

          <div className="vs-center">
            <div className="credit-display">
              <div className="label">จำนวนเดิมพัน (เครดิต)</div>
              <div className="amount">{room.credit_amount}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>เครดิต</div>
              <div style={{ marginTop: '8px', padding: '8px', background: 'rgba(0,230,118,0.08)', borderRadius: '8px', fontSize: '0.8rem', color: 'var(--accent-green)' }}>
                ✅ กักเครดิตแล้ว<br />เครดิตถูกกักในระบบเรียบร้อย
              </div>
            </div>
            <div className="vs-badge-lg" style={{ margin: '16px 0' }}>VS</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              โหมดการแข่งขัน<br /><strong>{room.mode} {room.match_type}</strong>
            </div>
          </div>

          <div className="player-card">
            {room.opponent_id ? (
              <>
                <div className="player-avatar-lg" style={{ background: 'linear-gradient(135deg, var(--accent-orange), var(--accent-red))' }}>
                  {(room.opponent_display_name || room.opponent_username || '?')[0].toUpperCase()}
                </div>
                <div className="player-name">{room.opponent_display_name || room.opponent_username} {room.opponent_online ? '🟢' : ''}</div>
                <div className="player-meta">
                  สมาชิกตั้งแต่ {new Date(room.opponent_joined).toLocaleDateString('th-TH')}
                </div>
                <div style={{ marginTop: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  เครดิตคงเหลือ: <strong>{room.opponent_credits?.toLocaleString()}</strong> เครดิต
                </div>
                <div style={{ marginTop: '8px' }}>
                  <span className={`badge ${isOpponent ? 'badge-ready' : 'badge-waiting'}`}>
                    {isOpponent ? '⚔️ ผู้เข้าร่วม (คุณ)' : '⚔️ ผู้เข้าร่วม'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="player-avatar-lg" style={{ background: 'var(--bg-input)', opacity: 0.5 }}>?</div>
                <div className="player-name" style={{ color: 'var(--text-muted)' }}>รอผู้เล่น...</div>
                <div className="player-meta">กำลังรอผู้เล่นเข้าร่วม</div>
                {user && !isCreator && room.status === 'waiting' && (
                  <button className="btn btn-primary" style={{ marginTop: '12px' }} onClick={handleJoin}
                    disabled={actionLoading === 'join'}>
                    {actionLoading === 'join' ? <span className="loading-spinner" /> : '⚔️'} เข้าร่วมห้อง
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Progress Timeline */}
        <div className="card" style={{ marginBottom: '16px' }}>
          <div className="progress-timeline">
            {[
              { icon: '👥', label: 'ผู้เล่นครบ', active: room.opponent_id, completed: room.opponent_id },
              { icon: '🔒', label: 'กักเครดิต', active: room.opponent_id, completed: room.opponent_id },
              { icon: '🎮', label: 'กำลังแข่ง', active: ['playing', 'confirming', 'completed'].includes(room.status), completed: ['confirming', 'completed'].includes(room.status) },
              { icon: '✅', label: 'ยืนยันผล', active: ['confirming', 'completed'].includes(room.status), completed: room.status === 'completed' },
              { icon: '💰', label: 'โอนเครดิต', active: room.status === 'completed', completed: room.status === 'completed' },
            ].map((s, i) => (
              <div key={i} className={`timeline-step ${s.completed ? 'completed' : s.active ? 'active' : ''}`}>
                <div className="ts-icon">{s.completed ? '✓' : s.icon}</div>
                <div className="ts-label">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        {isPlayer && (
          <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
            {isCreator && room.status === 'ready' && (
              <button className="btn btn-primary" onClick={handleStart} disabled={actionLoading === 'start'}>
                {actionLoading === 'start' ? <span className="loading-spinner" /> : '🎮'} เริ่มการแข่งขัน
              </button>
            )}
            {isCreator && room.status === 'waiting' && (
              <button className="btn btn-danger" onClick={handleCancel} disabled={actionLoading === 'cancel'}>
                ยกเลิกห้อง
              </button>
            )}
          </div>
        )}

        <div className="room-info-chat-grid">
          {/* Rules Table */}
          <div className="card">
            <h3 className="card-title">📋 กติกาการแข่งขัน</h3>
            <table className="table" style={{ marginTop: '12px', minWidth: 'auto' }}>
              <tbody>
                <tr><td style={{ color: 'var(--text-muted)' }}>ประเภทห้อง</td><td>{room.match_type}</td></tr>
                <tr><td style={{ color: 'var(--text-muted)' }}>โหมดการแข่งขัน</td><td>{room.mode} {room.match_type}</td></tr>
                <tr><td style={{ color: 'var(--text-muted)' }}>จำนวนเดิมพัน</td><td>{room.credit_amount} เครดิต</td></tr>
                {(() => {
                  const getCommissionFee = (b: number) => {
                    if (b >= 10 && b <= 40) return 1;
                    if (b >= 41 && b <= 100) return 3;
                    if (b >= 101 && b <= 500) return 5;
                    if (b >= 501) return 10;
                    return 1;
                  };
                  return (
                    <tr>
                      <td style={{ color: 'var(--text-muted)' }}>ค่าธรรมเนียม (ค่าคอม)</td>
                      <td style={{ fontWeight: 600, color: 'var(--accent-orange)' }}>
                        หัก {getCommissionFee(room.credit_amount)} เครดิต
                      </td>
                    </tr>
                  );
                })()}
                <tr><td style={{ color: 'var(--text-muted)' }}>ผลเสมอ</td><td>ต้องแข่ง (ต่อเวลา/PK)</td></tr>
                <tr><td style={{ color: 'var(--text-muted)' }}>กติกาเพิ่มเติม</td><td>{room.rules || '-'}</td></tr>
              </tbody>
            </table>
          </div>

          {/* Chat */}
          <div className="chat-box">
            <div className="chat-header">
              <h3>💬 ห้องสนทนา</h3>
              <span style={{ fontSize: '0.8rem', color: 'var(--accent-green)' }}>🟢 ออนไลน์ {room.opponent_id ? '2' : '1'} คน</span>
            </div>
            <div className="chat-messages">
              {messages.map((msg, i) => {
                const isSystem = msg.type === 'system';
                const isAdmin = msg.role === 'admin' || msg.username === 'admin';
                
                if (isSystem) {
                  return (
                    <div key={i} className="chat-msg system">
                      <div className="msg-bubble">🔔 {msg.message}</div>
                    </div>
                  );
                }

                return (
                  <div key={i} className={`chat-msg ${isAdmin ? 'admin-chat-msg' : ''}`} style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                    <div className="msg-avatar" style={isAdmin ? { background: 'linear-gradient(135deg, var(--accent-red), var(--accent-orange))', color: '#fff' } : undefined}>
                      {isAdmin ? '🛡️' : (msg.display_name || msg.username || '?')[0].toUpperCase()}
                    </div>
                    <div className="msg-content">
                      <div className="msg-name" style={isAdmin ? { color: 'var(--accent-red)', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' } : undefined}>
                        {msg.display_name || msg.username}
                        {isAdmin && (
                          <span style={{ fontSize: '0.65rem', background: 'var(--accent-red)', color: '#fff', padding: '1px 4px', borderRadius: '3px' }}>
                            แอดมิน
                          </span>
                        )}
                      </div>
                      <div className="msg-bubble" style={isAdmin ? { border: '1px solid rgba(244,67,54,0.25)', background: 'rgba(244,67,54,0.06)' } : undefined}>
                        {msg.type === 'image' ? (
                          <a href={msg.message} target="_blank" rel="noreferrer" style={{ display: 'block' }}>
                            <img src={msg.message} alt="Chat attachment" style={{ maxWidth: '100%', maxHeight: '180px', borderRadius: '6px', display: 'block' }} />
                          </a>
                        ) : (
                          msg.message
                        )}
                      </div>
                      <div className="msg-time">{new Date(msg.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
            {user && isPlayer && (
              <div className="chat-input-bar">
                <input type="text" placeholder="พิมพ์ข้อความ..." value={newMessage}
                  onChange={e => setNewMessage(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendMessage()} />
                <button type="button" onClick={sendMessage} disabled={!newMessage.trim()}>ส่ง</button>
              </div>
            )}
            {user && !isPlayer && (
              <div className="chat-join-prompt">
                <span>ต้องเข้าร่วมห้องก่อนจึงจะแชทได้</span>
                {room.status === 'waiting' && !isCreator && (
                  <button type="button" onClick={handleJoin} disabled={actionLoading === 'join'}>
                    {actionLoading === 'join' ? <span className="loading-spinner" /> : 'เข้าร่วมห้อง'}
                  </button>
                )}
              </div>
            )}
            {!user && (
              <div className="chat-join-prompt">
                เข้าสู่ระบบก่อนจึงจะแชทในห้องได้
              </div>
            )}
          </div>
        </div>

        {/* Agreement banner */}
        {room.status === 'ready' && (
          <div style={{ padding: '16px', background: 'rgba(0,230,118,0.08)', borderRadius: '12px', border: '1px solid rgba(0,230,118,0.2)', textAlign: 'center' }}>
            <div style={{ fontSize: '1.2rem', marginBottom: '8px' }}>✅</div>
            <strong>ทั้งสองฝ่ายตกลงกติกาเรียบร้อยแล้ว</strong>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>เจ้าของห้องต้องกดเริ่มการแข่งขันก่อน จึงจะอัปโหลดหลักฐานและส่งผลได้</p>
          </div>
        )}
      </div>

      {/* Right Sidebar */}
      <div className="page-sidebar">
        {/* Escrow Status */}
        <div className="card card-accent-green">
          <h3 className="card-title" style={{ marginBottom: '16px' }}>🔒 สถานะการกักเครดิต (Escrow)</h3>

          {room.creator_username && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px', background: 'var(--bg-input)', borderRadius: '8px', marginBottom: '8px' }}>
              <span style={{ color: 'var(--accent-green)' }}>✅</span>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{room.creator_display_name || room.creator_username}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{room.credit_amount} เครดิต • กักแล้ว</div>
              </div>
            </div>
          )}

          {room.opponent_username ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px', background: 'var(--bg-input)', borderRadius: '8px', marginBottom: '8px' }}>
              <span style={{ color: 'var(--accent-green)' }}>✅</span>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{room.opponent_display_name || room.opponent_username}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{room.credit_amount} เครดิต • กักแล้ว</div>
              </div>
            </div>
          ) : (
            <div style={{ padding: '8px', background: 'var(--bg-input)', borderRadius: '8px', marginBottom: '8px', textAlign: 'center', color: 'var(--text-muted)' }}>
              รอผู้เล่นเข้าร่วม...
            </div>
          )}
        </div>

        {/* Upload Evidence */}
        {isPlayer && ['playing', 'confirming', 'disputed'].includes(room.status) && (
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '12px' }}>📤 อัปโหลดหลักฐาน</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>อัปโหลดภาพหลักฐานให้ชัดเจน (อย่างน้อย 1 รูป)</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--accent-orange)', marginBottom: '12px', lineHeight: 1.5 }}>รูปหลักฐานควรเห็นชื่อในเกมที่ตรงกับชื่อ User ของผู้เล่น</p>
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" style={{ display: 'none' }} />
            <div style={{ border: '2px dashed var(--border-accent)', borderRadius: '12px', padding: '24px', textAlign: 'center', cursor: 'pointer' }} onClick={handleUploadClick}>
              <div style={{ fontSize: '1.5rem', marginBottom: '4px' }}>☁️</div>
              <div style={{ fontSize: '0.85rem' }}>คลิกเพื่อเลือกไฟล์หลักฐาน</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>รองรับไฟล์ภาพสกอร์บอร์ด</div>
            </div>
            {myEvidence.length > 0 && (
              <div style={{ marginTop: '10px', padding: '8px 10px', background: 'rgba(0,230,118,0.08)', border: '1px solid rgba(0,230,118,0.18)', borderRadius: '8px', fontSize: '0.78rem', color: 'var(--accent-green)' }}>
                คุณอัปโหลดหลักฐานแล้ว {myEvidence.length} รูป สามารถยืนยันผลได้
              </div>
            )}
            {evidence.length > 0 && (
              <div style={{ marginTop: '12px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  หลักฐานที่อัปโหลด ({evidence.length}):
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {evidence.map((ev, i) => (
                    <a key={i} href={ev.file_url} target="_blank" rel="noreferrer" style={{ position: 'relative', display: 'block', aspectRatio: '1', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-primary)' }}>
                      <img src={ev.file_url} alt="Evidence" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.6)', padding: '2px 4px', fontSize: '0.65rem', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>
                        {ev.username}
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Submit Result */}
        {isPlayer && resultStatusOpen && (
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: '12px' }}>✅ ยืนยันผลการแข่งขัน</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button className="btn btn-primary btn-lg" onClick={() => handleResult('win')}
                disabled={Boolean(actionLoading) || !canSubmitResult} style={{ borderRadius: '12px' }}>
                {actionLoading === 'win' ? <span className="loading-spinner" /> : '🏆'} ฉันชนะ
              </button>
              <button className="btn btn-danger btn-lg" onClick={() => handleResult('lose')}
                disabled={Boolean(actionLoading) || !canSubmitResult} style={{ borderRadius: '12px' }}>
                {actionLoading === 'lose' ? <span className="loading-spinner" /> : '😔'} ฉันแพ้
              </button>
            </div>
            <div style={{ marginTop: '8px', fontSize: '0.75rem', color: canSubmitResult ? 'var(--text-muted)' : 'var(--accent-orange)' }}>
              ⚠️ {resultHelpText}
            </div>
          </div>
        )}

        {/* Dispute Helper */}
        {room.status === 'disputed' && (
          <div className="card" style={{ borderColor: 'rgba(244,67,54,0.3)' }}>
            <h3 className="card-title" style={{ color: 'var(--accent-red)' }}>⚠️ มีปัญหาในการแข่งขัน?</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px' }}>เช่น อีกฝ่ายไม่มา / หลุดบ่อย / โกง / อื่นๆ</p>
            <div style={{ padding: '12px', background: 'rgba(244,67,54,0.08)', borderRadius: '8px', marginTop: '12px', textAlign: 'center', cursor: 'pointer', border: '1px solid rgba(244,67,54,0.2)' }}>
              <span style={{ fontSize: '1.2rem' }}>🚨</span>
              <div style={{ fontWeight: 600, color: 'var(--accent-red)' }}>ขอให้แอดมินช่วยเหลือ</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>แอดมินจะเข้ามาตรวจสอบและตัดสินอย่างเป็นธรรม</div>
            </div>
          </div>
        )}

        {/* Winner banner */}
        {room.status === 'completed' && room.winner_id && (
          <div className="card card-accent-green" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>🏆</div>
            <h3 style={{ color: 'var(--accent-green)' }}>
              {room.winner_id === room.creator_id ? (room.creator_display_name || room.creator_username) : (room.opponent_display_name || room.opponent_username)} ชนะ!
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              {(() => {
                const getCommissionFee = (b: number) => {
                  if (b >= 10 && b <= 40) return 1;
                  if (b >= 41 && b <= 100) return 3;
                  if (b >= 101 && b <= 500) return 5;
                  if (b >= 501) return 10;
                  return 1;
                };
                const f = getCommissionFee(room.credit_amount);
                return `เครดิต ${room.credit_amount * 2 - f} ถูกโอนให้ผู้ชนะแล้ว (หักค่าคอมมิชชันแอดมิน ${f} เครดิต)`;
              })()}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
