import { useState, useEffect, useRef } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { getSocket } from '../lib/socket';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [rooms, setRooms] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [statusCounts, setStatusCounts] = useState<any>({});
  const [activities, setActivities] = useState<any[]>([]);
  const [recentRooms, setRecentRooms] = useState<any[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<any>(null);
  const [selectedRoomEvidence, setSelectedRoomEvidence] = useState<any[]>([]);
  const [selectedRoomDetailsLoading, setSelectedRoomDetailsLoading] = useState(false);
  const [dailyStats, setDailyStats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolveNote, setResolveNote] = useState('');

  useEffect(() => {
    if (selectedRoom) {
      const fetchSelectedRoomDetails = async () => {
        setSelectedRoomDetailsLoading(true);
        try {
          const data = await api.getRoom(selectedRoom.id);
          setSelectedRoomEvidence(data.evidence || []);
        } catch (err) {
          console.error(err);
          setSelectedRoomEvidence([]);
        } finally {
          setSelectedRoomDetailsLoading(false);
        }
      };
      fetchSelectedRoomDetails();
    } else {
      setSelectedRoomEvidence([]);
    }
  }, [selectedRoom]);
  
  // User Management tab states
  const [activeTab, setActiveTab] = useState<'rooms' | 'livechat' | 'withdrawals' | 'users'>('rooms');
  const [users, setUsers] = useState<any[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [creditAdjustModal, setCreditAdjustModal] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);

  // Live Chat Monitor tab states
  const [selectedChatRoomId, setSelectedChatRoomId] = useState<number | null>(null);
  const [chatRoom, setChatRoom] = useState<any>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatEvidence, setChatEvidence] = useState<any[]>([]);
  const [adminChatText, setAdminChatText] = useState('');
  const [activeChatTab, setActiveChatTab] = useState<'chat' | 'evidence' | 'logs'>('chat');
  const chatMessagesEndRef = useRef<HTMLDivElement>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);

  // Transactions / Withdrawals tab states
  const [transactions, setTransactions] = useState<any[]>([]);
  const [txSearchQuery, setTxSearchQuery] = useState('');
  const [rejectTxModal, setRejectTxModal] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [txLoading, setTxLoading] = useState(false);

  // Detailed User Inspector state
  const [inspectedUserDetails, setInspectedUserDetails] = useState<any>(null);
  const [inspectorModalOpen, setInspectorModalOpen] = useState(false);

  useEffect(() => {
    fetchData();
    if (activeTab === 'withdrawals') {
      fetchTransactions();
    }
  }, [statusFilter, activeTab]);

  const fetchData = async () => {
    try {
      const [dashData, roomsData, actData, usersData, txData] = await Promise.all([
        api.getDashboard(),
        api.getAdminRooms({ status: statusFilter }),
        api.getActivity(),
        api.getAdminUsers(),
        api.getAdminTransactions({ type: 'withdraw', status: 'pending' })
      ]);
      setStats(dashData.stats);
      setDailyStats(dashData.dailyStats || []);
      setRooms(roomsData.rooms);
      setStatusCounts(roomsData.statusCounts);
      setActivities(actData.activities);
      setRecentRooms(actData.recentRooms);
      setUsers(usersData.users || []);
      setTransactions(txData.transactions || []);
    } catch { }
    setLoading(false);
  };

  const fetchTransactions = async () => {
    setTxLoading(true);
    try {
      const txData = await api.getAdminTransactions({ type: 'withdraw', status: 'pending' });
      setTransactions(txData.transactions || []);
    } catch (err) {
      console.error(err);
    } finally {
      setTxLoading(false);
    }
  };

  const fetchChatRoomDetails = async (roomId: number) => {
    try {
      const data = await api.getRoom(roomId);
      setChatRoom(data.room);
      setChatMessages(data.messages || []);
      setChatEvidence(data.evidence || []);
    } catch (err) {
      console.error('Error fetching chat room:', err);
    }
  };

  // Socket Connection for Real-time Monitoring
  useEffect(() => {
    if (selectedChatRoomId) {
      fetchChatRoomDetails(selectedChatRoomId);

      const socket = getSocket();
      const handleNewMessage = (msg: any) => {
        setChatMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
      };
      const handleRoomUpdated = () => {
        fetchChatRoomDetails(selectedChatRoomId);
      };

      socket.emit('join-room', selectedChatRoomId);
      socket.on('new-message', handleNewMessage);
      socket.on('room-updated', handleRoomUpdated);

      return () => {
        socket.emit('leave-room', selectedChatRoomId);
        socket.off('new-message', handleNewMessage);
        socket.off('room-updated', handleRoomUpdated);
      };
    }
  }, [selectedChatRoomId]);

  // Scroll chat messages to bottom
  useEffect(() => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, activeChatTab]);

  const sendAdminMessage = () => {
    const message = adminChatText.trim();
    if (!message || !selectedChatRoomId) return;

    const socket = getSocket();
    socket.emit('send-message', {
      roomId: selectedChatRoomId,
      message,
      type: 'text'
    }, (res: any) => {
      if (res?.error) {
        alert(res.error);
      }
    });
    setAdminChatText('');
  };

  const handleChatImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedChatRoomId) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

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
        const socket = getSocket();
        socket.emit('send-message', {
          roomId: selectedChatRoomId,
          message: data.file_url,
          type: 'image'
        }, (res: any) => {
          if (res?.error) {
            alert(res.error);
          }
        });
      }
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ');
    }
  };

  const handleApproveWithdrawal = async (tx: any) => {
    if (!window.confirm(`ยืนยันการอนุมัติการถอนเงินจำนวน ${Math.abs(tx.amount).toLocaleString()} เครดิต ใช่หรือไม่?`)) return;
    try {
      await api.approveWithdrawal(tx.id);
      alert('อนุมัติการถอนเงินสำเร็จ');
      fetchTransactions();
      fetchData();
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาด');
    }
  };

  const handleRejectWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTxModal) return;
    try {
      await api.rejectWithdrawal(rejectTxModal.id, rejectReason);
      alert('ปฏิเสธคำขอและคืนเครดิตเรียบร้อย');
      setRejectTxModal(null);
      setRejectReason('');
      fetchTransactions();
      fetchData();
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาด');
    }
  };

  const handleInspectUser = async (userId: number) => {
    try {
      const data = await api.getAdminUserDetails(userId);
      setInspectedUserDetails(data);
      setInspectorModalOpen(true);
    } catch (err: any) {
      alert(err.message || 'ไม่สามารถโหลดรายละเอียดผู้ใช้ได้');
    }
  };

  const handleResolve = async (winnerId: string) => {
    const roomId = selectedChatRoomId || selectedRoom?.id;
    if (!roomId) return;
    try {
      await api.resolveDispute(roomId, winnerId, resolveNote);
      setSelectedRoom(null);
      setResolveNote('');
      fetchData();
      if (selectedChatRoomId) {
        fetchChatRoomDetails(selectedChatRoomId);
      }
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
      if (inspectedUserDetails && inspectedUserDetails.user.id === selectedUser.id) {
        const updated = await api.getAdminUserDetails(selectedUser.id);
        setInspectedUserDetails(updated);
      }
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
      if (inspectedUserDetails && inspectedUserDetails.user.id === u.id) {
        const updated = await api.getAdminUserDetails(u.id);
        setInspectedUserDetails(updated);
      }
    } catch (err: any) {
      alert(err.message || 'เกิดข้อผิดพลาดในการตั้งค่าสถานะบัญชี');
    }
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { class: string; label: string }> = {
      waiting: { class: 'badge-waiting', label: 'รอคู่แข่งขัน' },
      ready: { class: 'badge-ready', label: 'พร้อมเริ่มแข่ง' },
      playing: { class: 'badge-playing', label: 'กำลังแข่งขัน' },
      confirming: { class: 'badge-confirming', label: 'รอยืนยันผล' },
      completed: { class: 'badge-completed', label: 'เสร็จสิ้น' },
      disputed: { class: 'badge-disputed', label: 'มีข้อพิพาท ⚠️' },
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
        <button className={`tab ${activeTab === 'livechat' ? 'active' : ''}`} onClick={() => setActiveTab('livechat')}>
          💬 สังเกตการณ์แชทสด
        </button>
        <button className={`tab ${activeTab === 'withdrawals' ? 'active' : ''}`} onClick={() => setActiveTab('withdrawals')}>
          💰 คำขอถอนเงิน ({transactions.length})
        </button>
        <button className={`tab ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
          👥 จัดการสมาชิก ({users.length})
        </button>
      </div>

      {activeTab === 'livechat' && (
        <div className="admin-workspace-grid" style={{ gridTemplateColumns: '320px 1fr' }}>
          {/* Left Room List */}
          <div className="card" style={{ maxHeight: 'calc(100vh - 280px)', overflowY: 'auto', padding: '12px' }}>
            <h3 className="card-title" style={{ marginBottom: '12px', fontSize: '1rem' }}>ห้องเดิมพันที่เปิดแชท</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {rooms.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)' }}>ไม่มีห้องเดิมพัน</div>
              ) : (
                rooms.map(r => (
                  <div 
                    key={r.id} 
                    onClick={() => {
                      setSelectedChatRoomId(r.id);
                      setActiveChatTab('chat');
                    }}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: selectedChatRoomId === r.id ? 'var(--bg-input)' : 'var(--bg-secondary)',
                      border: selectedChatRoomId === r.id ? '1px solid var(--border-accent)' : '1px solid var(--border-primary)',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span className="room-code" style={{ fontSize: '0.85rem' }}>{r.room_code}</span>
                      {getStatusBadge(r.status)}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {r.creator_username} vs {r.opponent_username || '?'}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '0.75rem' }}>
                      <span style={{ color: 'var(--accent-green)', fontWeight: 600 }}>{r.credit_amount} เครดิต</span>
                      <span style={{ color: 'var(--text-muted)' }}>{new Date(r.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right Live Chat Feed */}
          <div>
            {selectedChatRoomId && chatRoom ? (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 280px)' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border-primary)' }}>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontFamily: 'var(--font-thai)' }}>
                      ห้องเดิมพัน {chatRoom.room_code}
                      <span style={{ marginLeft: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        ({chatRoom.mode} | {chatRoom.match_type})
                      </span>
                    </h3>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', gap: '8px', marginTop: '4px' }}>
                      <span style={{ cursor: 'pointer', color: 'var(--accent-blue)', textDecoration: 'underline' }} onClick={() => handleInspectUser(chatRoom.creator_id)}>
                        👑 เจ้าของห้อง: {chatRoom.creator_username}
                      </span>
                      <span>•</span>
                      {chatRoom.opponent_id ? (
                        <span style={{ cursor: 'pointer', color: 'var(--accent-blue)', textDecoration: 'underline' }} onClick={() => handleInspectUser(chatRoom.opponent_id)}>
                          ⚔️ ผู้เข้าร่วม: {chatRoom.opponent_username}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>รอคู่แข่ง...</span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {getStatusBadge(chatRoom.status)}
                    <span style={{ background: 'rgba(0, 230, 118, 0.1)', color: 'var(--accent-green)', padding: '4px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                      💰 เดิมพัน: {chatRoom.credit_amount}
                    </span>
                  </div>
                </div>

                {/* Subtabs for Room Monitor */}
                <div className="tabs" style={{ margin: '8px 0', borderBottom: '1px solid var(--border-primary)', paddingBottom: '0' }}>
                  <button className={`tab ${activeChatTab === 'chat' ? 'active' : ''}`} onClick={() => setActiveChatTab('chat')} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                    💬 แชทเรียลไทม์
                  </button>
                  <button className={`tab ${activeChatTab === 'evidence' ? 'active' : ''}`} onClick={() => setActiveChatTab('evidence')} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                    📸 หลักฐาน ({chatEvidence.length})
                  </button>
                  <button className={`tab ${activeChatTab === 'logs' ? 'active' : ''}`} onClick={() => setActiveChatTab('logs')} style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                    📋 กติกา & ข้อมูลการส่งผล
                  </button>
                </div>

                {/* Chat Interface */}
                {activeChatTab === 'chat' && (
                  <>
                    <div className="chat-messages" style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
                      {chatMessages.length === 0 ? (
                        <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>ไม่มีประวัติการสนทนาในห้องนี้</div>
                      ) : (
                        chatMessages.map((msg, i) => {
                          const isSystem = msg.type === 'system';
                          const isSelfAdmin = msg.user_id === user?.id;
                          const isOtherAdmin = !isSelfAdmin && msg.username === 'admin';
                          const isAdmin = isSelfAdmin || isOtherAdmin;
                          
                          if (isSystem) {
                            return (
                              <div key={i} className="chat-msg system" style={{ margin: '6px 0', display: 'flex', justifyContent: 'center' }}>
                                <div className="msg-bubble" style={{ background: 'rgba(255, 193, 7, 0.08)', color: 'var(--accent-yellow)', fontSize: '0.75rem', border: '1px dashed rgba(255, 193, 7, 0.2)' }}>
                                  🔔 {msg.message}
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div key={i} className={`chat-msg ${isAdmin ? 'admin-chat-msg' : ''}`} style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexDirection: 'row' }}>
                              <div className="msg-avatar" style={{ background: isAdmin ? 'linear-gradient(135deg, var(--accent-red), var(--accent-orange))' : 'var(--bg-input)' }}>
                                {isAdmin ? '🛡️' : (msg.display_name || msg.username || '?')[0].toUpperCase()}
                              </div>
                              <div className="msg-content">
                                <div className="msg-name" style={{ color: isAdmin ? 'var(--accent-red)' : 'var(--text-secondary)', fontWeight: isAdmin ? 'bold' : 'normal', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  {msg.display_name || msg.username}
                                  {isAdmin && <span style={{ fontSize: '0.65rem', background: 'var(--accent-red)', color: '#fff', padding: '1px 4px', borderRadius: '3px' }}>ADMIN</span>}
                                </div>
                                
                                <div className="msg-bubble" style={{ 
                                  background: isAdmin ? 'rgba(244,67,54,0.08)' : 'var(--bg-secondary)', 
                                  border: isAdmin ? '1px solid rgba(244,67,54,0.2)' : '1px solid var(--border-primary)',
                                  padding: msg.type === 'image' ? '4px' : '8px 12px',
                                  maxWidth: '300px'
                                }}>
                                  {msg.type === 'image' ? (
                                    <a href={msg.message} target="_blank" rel="noreferrer" style={{ display: 'block' }}>
                                      <img src={msg.message} alt="Chat image" style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: '4px', display: 'block' }} />
                                    </a>
                                  ) : msg.message}
                                </div>
                                
                                <div className="msg-time">{new Date(msg.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</div>
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={chatMessagesEndRef} />
                    </div>

                    {/* Chat Input Bar */}
                    <div className="chat-input-bar" style={{ display: 'flex', gap: '8px', paddingTop: '10px', borderTop: '1px solid var(--border-primary)' }}>
                      <input 
                        type="file" 
                        ref={chatFileInputRef} 
                        onChange={handleChatImageUpload} 
                        accept="image/*" 
                        style={{ display: 'none' }} 
                      />
                      <button 
                        type="button" 
                        className="btn btn-outline" 
                        onClick={() => chatFileInputRef.current?.click()}
                        style={{ padding: '0 12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        🖼️
                      </button>
                      <input 
                        type="text" 
                        placeholder="พิมพ์ในฐานะแอดมิน..." 
                        className="form-input"
                        value={adminChatText}
                        onChange={e => setAdminChatText(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && sendAdminMessage()}
                        style={{ flex: 1 }}
                      />
                      <button 
                        type="button" 
                        className="btn btn-primary"
                        onClick={sendAdminMessage}
                        disabled={!adminChatText.trim()}
                      >
                        ส่ง
                      </button>
                    </div>
                  </>
                )}

                {/* Evidence Interface */}
                {activeChatTab === 'evidence' && (
                  <div style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
                    <h4 style={{ fontSize: '0.9rem', marginBottom: '12px' }}>ภาพหลักฐานการแข่งขัน ({chatEvidence.length} รูป)</h4>
                    {chatEvidence.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                        ยังไม่มีผู้เล่นส่งภาพหลักฐานเข้ามาในห้องนี้
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '16px' }}>
                        {chatEvidence.map((ev, i) => (
                          <div key={i} className="card" style={{ padding: '6px', overflow: 'hidden' }}>
                            <a href={ev.file_url} target="_blank" rel="noreferrer" style={{ display: 'block', aspectRatio: '16/9', borderRadius: '4px', overflow: 'hidden', background: '#000' }}>
                              <img src={ev.file_url} alt="Evidence" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                            </a>
                            <div style={{ marginTop: '8px', fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <strong style={{ color: 'var(--accent-blue)', cursor: 'pointer' }} onClick={() => handleInspectUser(ev.user_id)}>@{ev.username}</strong>
                              <span style={{ color: 'var(--text-muted)' }}>{new Date(ev.uploaded_at).toLocaleString('th-TH')}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Details & Disputes */}
                {activeChatTab === 'logs' && (
                  <div style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                      <div>
                        <h4 style={{ fontSize: '0.9rem', marginBottom: '8px' }}>กติกาห้องเดิมพัน</h4>
                        <table className="table" style={{ fontSize: '0.8rem', minWidth: 'auto' }}>
                          <tbody>
                            <tr><td style={{ color: 'var(--text-muted)' }}>รหัสห้อง</td><td>{chatRoom.room_code}</td></tr>
                            <tr><td style={{ color: 'var(--text-muted)' }}>โหมด / ประเภท</td><td>{chatRoom.mode} {chatRoom.match_type}</td></tr>
                            <tr><td style={{ color: 'var(--text-muted)' }}>ยอดเงินกัก</td><td>{chatRoom.credit_amount} เครดิต</td></tr>
                            <tr><td style={{ color: 'var(--text-muted)' }}>กติกาเพิ่มเติม</td><td>{chatRoom.rules || '-'}</td></tr>
                          </tbody>
                        </table>
                      </div>

                      <div>
                        <h4 style={{ fontSize: '0.9rem', marginBottom: '8px' }}>การยืนยันผลการแข่งขัน</h4>
                        <table className="table" style={{ fontSize: '0.8rem', minWidth: 'auto' }}>
                          <tbody>
                            <tr>
                              <td style={{ color: 'var(--text-muted)' }}>{chatRoom.creator_username} (เจ้าของห้อง)</td>
                              <td>
                                {chatRoom.creator_result ? (
                                  <span style={{ color: chatRoom.creator_result === 'win' ? 'var(--accent-green)' : 'var(--accent-red)', fontWeight: 'bold' }}>
                                    แจ้งว่า {chatRoom.creator_result === 'win' ? 'ชนะ' : 'แพ้'}
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>ยังไม่ได้รายงาน</span>
                                )}
                              </td>
                            </tr>
                            <tr>
                              <td style={{ color: 'var(--text-muted)' }}>{chatRoom.opponent_username || 'ผู้ร่วมเล่น'}</td>
                              <td>
                                {chatRoom.opponent_result ? (
                                  <span style={{ color: chatRoom.opponent_result === 'win' ? 'var(--accent-green)' : 'var(--accent-red)', fontWeight: 'bold' }}>
                                    แจ้งว่า {chatRoom.opponent_result === 'win' ? 'ชนะ' : 'แพ้'}
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>ยังไม่ได้รายงาน</span>
                                )}
                              </td>
                            </tr>
                            {chatRoom.status === 'disputed' && (
                              <tr>
                                <td style={{ color: 'var(--accent-red)', fontWeight: 'bold' }}>ผลลัพธ์การขัดแย้ง</td>
                                <td style={{ color: 'var(--accent-red)', fontWeight: 'bold' }}>⚠️ ข้อพิพาท (ผลสับสนไม่ตรงกัน)</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {chatRoom.status === 'disputed' && (
                      <div className="card" style={{ borderColor: 'var(--accent-red)', background: 'rgba(244,67,54,0.02)', padding: '16px' }}>
                        <h4 style={{ fontSize: '0.9rem', color: 'var(--accent-red)', marginBottom: '8px' }}>🔨 กล่องคำตัดสินข้อพิพาทของแอดมิน</h4>
                        <textarea 
                          className="form-textarea" 
                          placeholder="ระบุเหตุผลในการตัดสินให้ผู้เล่นอื่นเห็น..." 
                          value={resolveNote}
                          onChange={e => setResolveNote(e.target.value)} 
                          style={{ marginBottom: '12px', minHeight: '60px', fontSize: '0.85rem' }} 
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                          <button className="btn btn-primary" onClick={() => handleResolve(String(chatRoom.creator_id))}>
                            🏆 ให้เจ้าของห้อง ({chatRoom.creator_username}) ชนะ
                          </button>
                          {chatRoom.opponent_id && (
                            <button className="btn btn-blue" onClick={() => handleResolve(String(chatRoom.opponent_id))}>
                              🏆 ให้ผู้ร่วมเล่น ({chatRoom.opponent_username}) ชนะ
                            </button>
                          )}
                          <button className="btn btn-secondary" onClick={() => handleResolve('refund')}>
                            ↩️ โมฆะ / คืนเงินเดิมพันทั้งสองฝ่าย
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="card" style={{ textAlign: 'center', padding: '80px 20px', height: 'calc(100vh - 280px)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontSize: '3rem', marginBottom: '16px' }}>💬</div>
                <h3 style={{ color: 'var(--text-secondary)' }}>แท่นเฝ้าสังเกตการณ์ห้องแชทเรียลไทม์</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '8px', maxWidth: '400px', marginInline: 'auto' }}>
                  เลือกห้องเดิมพันด้านซ้าย เพื่อเริ่มส่องแชทผู้เล่น ดูรูปถ่ายสกอร์หลักฐาน และร่วมการคุย/แก้ไขข้อขัดแย้งได้ทันที
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'withdrawals' && (
        <div className="card">
          <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="card-title">💰 รายการคำขอถอนเงินที่รอการอนุมัติ ({transactions.length})</h3>
            <input 
              type="text" 
              placeholder="🔍 ค้นหาเลขอ้างอิง / ชื่อผู้ใช้..." 
              className="form-input" 
              value={txSearchQuery}
              onChange={e => setTxSearchQuery(e.target.value)}
              style={{ maxWidth: '240px', fontSize: '0.85rem', padding: '6px 12px' }}
            />
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>ธุรกรรม ID</th>
                  <th>ผู้ใช้</th>
                  <th>อีเมล</th>
                  <th>จำนวนเงิน (เครดิต)</th>
                  <th>บัญชีผู้รับเงิน</th>
                  <th>เลขอ้างอิง</th>
                  <th>เวลาทำรายการ</th>
                  <th>การอนุมัติ</th>
                </tr>
              </thead>
              <tbody>
                {txLoading ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: '24px' }}><span className="loading-spinner" /> กำลังโหลด...</td></tr>
                ) : transactions.filter(t => t.reference_code?.toLowerCase().includes(txSearchQuery.toLowerCase()) || t.username?.toLowerCase().includes(txSearchQuery.toLowerCase()) || t.display_name?.toLowerCase().includes(txSearchQuery.toLowerCase())).length === 0 ? (
                  <tr><td colSpan={8} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>ไม่มีคำขอถอนเงินที่ค้างอยู่</td></tr>
                ) : transactions.filter(t => t.reference_code?.toLowerCase().includes(txSearchQuery.toLowerCase()) || t.username?.toLowerCase().includes(txSearchQuery.toLowerCase()) || t.display_name?.toLowerCase().includes(txSearchQuery.toLowerCase())).map((tx: any) => (
                  <tr key={tx.id}>
                    <td><code>#{tx.id}</code></td>
                    <td>
                      <span 
                        style={{ color: 'var(--accent-blue)', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                        onClick={() => handleInspectUser(tx.user_id)}
                      >
                        {tx.display_name || tx.username} (@{tx.username})
                      </span>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>{tx.email}</td>
                    <td style={{ fontWeight: 700, color: 'var(--accent-red)' }}>{Math.abs(tx.amount).toLocaleString()} เครดิต</td>
                    <td>
                      <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--accent-orange)' }}>
                        {tx.note || '-'}
                      </span>
                    </td>
                    <td><code>{tx.reference_code}</code></td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {new Date(tx.created_at).toLocaleString('th-TH')}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button className="btn btn-sm btn-primary" onClick={() => handleApproveWithdrawal(tx)}>
                          ✓ อนุมัติการโอน
                        </button>
                        <button className="btn btn-sm btn-danger" onClick={() => { setRejectTxModal(tx); setRejectReason(''); }}>
                          ✕ ปฏิเสธ
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'rooms' && (
        <div className="admin-workspace-grid">
          <div>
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
                      <th>ผู้ร่วมเล่น</th>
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
                          <div className="player-cell" style={{ cursor: 'pointer' }} onClick={() => handleInspectUser(room.creator_id)}>
                            <div className="player-avatar">{(room.creator_display_name || room.creator_username || '?')[0]}</div>
                            <span style={{ fontSize: '0.8rem', color: 'var(--accent-blue)', textDecoration: 'underline' }}>{room.creator_username}</span>
                          </div>
                        </td>
                        <td>
                          {room.opponent_username ? (
                            <div className="player-cell" style={{ cursor: 'pointer' }} onClick={() => handleInspectUser(room.opponent_id)}>
                              <div className="player-avatar">{(room.opponent_display_name || room.opponent_username || '?')[0]}</div>
                              <span style={{ fontSize: '0.8rem', color: 'var(--accent-blue)', textDecoration: 'underline' }}>{room.opponent_username}</span>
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
                          <strong style={{ cursor: 'pointer', color: 'var(--accent-blue)' }} onClick={async () => {
                            const queryResult = users.find(u => u.username === r.creator_username);
                            if (queryResult) handleInspectUser(queryResult.id);
                          }}>{r.creator_username}</strong>
                          {r.opponent_username && <> vs <strong style={{ cursor: 'pointer', color: 'var(--accent-blue)' }} onClick={async () => {
                            const queryResult = users.find(u => u.username === r.opponent_username);
                            if (queryResult) handleInspectUser(queryResult.id);
                          }}>{r.opponent_username}</strong></>}
                          {' '}{r.room_code} • {r.credit_amount} เครดิต • {getStatusBadge(r.status)}
                        </div>
                        <div className="ai-time">{new Date(r.updated_at).toLocaleString('th-TH')}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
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
                      <div style={{ fontWeight: 600, color: 'var(--accent-blue)', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => handleInspectUser(selectedRoom.creator_id)}>{selectedRoom.creator_username}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>เจ้าของห้อง</div>
                    </div>
                    <div style={{ fontWeight: 800, color: 'var(--accent-green)', fontSize: '1.2rem' }}>{selectedRoom.credit_amount}</div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 600, color: selectedRoom.opponent_id ? 'var(--accent-blue)' : 'var(--text-muted)', cursor: selectedRoom.opponent_id ? 'pointer' : 'default', textDecoration: selectedRoom.opponent_id ? 'underline' : 'none' }} onClick={() => selectedRoom.opponent_id && handleInspectUser(selectedRoom.opponent_id)}>{selectedRoom.opponent_username || '-'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ผู้ท้า</div>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    สถานะ: {getStatusBadge(selectedRoom.status)}
                  </div>
                </div>

                {/* Evidence Inspection Section */}
                <div style={{ marginTop: '16px', marginBottom: '16px' }}>
                  <h4 style={{ fontSize: '0.9rem', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    📸 ภาพหลักฐานจบเกม ({selectedRoomEvidence.length})
                  </h4>
                  {selectedRoomDetailsLoading ? (
                    <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)' }}>
                      <span className="loading-spinner" /> กำลังดึงหลักฐาน...
                    </div>
                  ) : selectedRoomEvidence.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '16px', background: 'var(--bg-input)', borderRadius: '8px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      ยังไม่มีการส่งรูปหลักฐานเข้ามา
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      {selectedRoomEvidence.map((ev, i) => (
                        <div key={i} style={{ border: '1px solid var(--border-primary)', padding: '6px', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
                          <a href={ev.file_url} target="_blank" rel="noreferrer" style={{ display: 'block', aspectRatio: '16/9', borderRadius: '4px', overflow: 'hidden', background: '#000' }}>
                            <img src={ev.file_url} alt="Evidence" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                          </a>
                          <div style={{ marginTop: '6px', fontSize: '0.7rem', display: 'flex', flexDirection: 'column' }}>
                            <strong style={{ color: 'var(--accent-blue)', cursor: 'pointer' }} onClick={() => handleInspectUser(ev.user_id)}>
                              @{ev.username}
                            </strong>
                            <span style={{ color: 'var(--text-muted)' }}>{new Date(ev.uploaded_at).toLocaleTimeString('th-TH')}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Switch to Chat Monitor Quick Link */}
                <div style={{ marginBottom: '16px' }}>
                  <button 
                    type="button"
                    className="btn btn-outline btn-sm btn-full"
                    onClick={() => {
                      setSelectedChatRoomId(selectedRoom.id);
                      setActiveChatTab('chat');
                      setActiveTab('livechat');
                    }}
                    style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    💬 ไปหน้าส่องแชทเรียลไทม์ห้องนี้
                  </button>
                </div>

                {selectedRoom.status === 'disputed' && (
                  <>
                    <h4 style={{ fontSize: '0.9rem', marginBottom: '8px' }}>🔨 ตัดสินข้อพิพาท</h4>
                    <textarea className="form-textarea" placeholder="ระบุเหตุผลการตัดสิน..." value={resolveNote}
                      onChange={e => setResolveNote(e.target.value)} style={{ marginBottom: '12px', minHeight: '60px', fontSize: '0.85rem' }} />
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
      )}

      {activeTab === 'users' && (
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }} onClick={() => handleInspectUser(u.id)}>
                        <div className="player-avatar" style={{ width: '28px', height: '28px', fontSize: '0.75rem' }}>
                          {(u.display_name || u.username || '?')[0]}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--accent-blue)', textDecoration: 'underline' }}>{u.display_name || u.username}</div>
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
      )}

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

      {/* Reject Withdrawal Modal */}
      {rejectTxModal && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 className="modal-title">🚫 ปฏิเสธคำขอถอนเงิน #{rejectTxModal.reference_code}</h3>
              <button className="modal-close" onClick={() => setRejectTxModal(null)}>×</button>
            </div>
            <form onSubmit={handleRejectWithdrawalSubmit}>
              <div className="form-group">
                <label className="form-label">ผู้ใช้งาน: {rejectTxModal.display_name || rejectTxModal.username}</label>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  จำนวนเครดิตที่จะถูกหักและเด้งคืนกระเป๋าผู้ใช้: <strong style={{ color: 'var(--accent-green)' }}>{Math.abs(rejectTxModal.amount).toLocaleString()} เครดิต</strong>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">เหตุผลที่ปฏิเสธ / รายละเอียด</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="ระบุสาเหตุ เช่น หมายเลขบัญชีธนาคารไม่ถูกต้อง / สลิปโอนคืนเรียบร้อย" 
                  value={rejectReason} 
                  onChange={e => setRejectReason(e.target.value)} 
                  required 
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '24px' }}>
                <button className="btn btn-secondary btn-full" type="button" onClick={() => setRejectTxModal(null)}>
                  ยกเลิก
                </button>
                <button className="btn btn-danger btn-full" type="submit">
                  ยืนยันการปฏิเสธคำขอ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detailed User Inspector Modal */}
      {inspectorModalOpen && inspectedUserDetails && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: '800px', width: '90%' }}>
            <div className="modal-header">
              <h3 className="modal-title">🔍 รายละเอียดข้อมูลสมาชิก: {inspectedUserDetails.user.display_name || inspectedUserDetails.user.username}</h3>
              <button className="modal-close" onClick={() => { setInspectorModalOpen(false); setInspectedUserDetails(null); }}>×</button>
            </div>
            <div style={{ maxHeight: '70vh', overflowY: 'auto', paddingRight: '4px' }}>
              
              {/* Profile Card Summary */}
              <div className="card" style={{ background: 'var(--bg-input)', display: 'grid', gridTemplateColumns: '80px 1fr 1fr', gap: '16px', alignItems: 'center', marginBottom: '20px' }}>
                <div className="player-avatar-lg" style={{ width: '70px', height: '70px', fontSize: '2rem' }}>
                  {(inspectedUserDetails.user.display_name || inspectedUserDetails.user.username || '?')[0].toUpperCase()}
                </div>
                <div>
                  <h3 style={{ fontSize: '1.2rem', margin: 0 }}>{inspectedUserDetails.user.display_name || inspectedUserDetails.user.username}</h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>@{inspectedUserDetails.user.username} (ID: #{inspectedUserDetails.user.id})</span>
                  <div style={{ marginTop: '4px' }}>
                    {inspectedUserDetails.user.is_banned ? (
                      <span className="badge" style={{ background: 'rgba(244,67,54,0.15)', color: 'var(--accent-red)' }}>ถูกแบน</span>
                    ) : (
                      <span className="badge badge-ready">สถานะปกติ</span>
                    )}
                    <span className={`badge ${inspectedUserDetails.user.is_online ? 'badge-ready' : 'badge-waiting'}`} style={{ marginLeft: '6px' }}>
                      {inspectedUserDetails.user.is_online ? 'ออนไลน์' : 'ออฟไลน์'}
                    </span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>เครดิตคงเหลือ</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--accent-green)' }}>
                    {inspectedUserDetails.user.credits?.toLocaleString()}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>บทบาท: {inspectedUserDetails.user.role}</div>
                </div>
              </div>

              {/* User Details Fields */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                <div className="card" style={{ padding: '12px' }}>
                  <h4 style={{ fontSize: '0.9rem', marginBottom: '8px', borderBottom: '1px solid var(--border-primary)', paddingBottom: '4px' }}>ข้อมูลทั่วไป</h4>
                  <div style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div><strong>อีเมล:</strong> {inspectedUserDetails.user.email}</div>
                    <div><strong>เบอร์โทรศัพท์:</strong> {inspectedUserDetails.user.phone || '-'}</div>
                    <div><strong>สมัครเมื่อ:</strong> {new Date(inspectedUserDetails.user.created_at).toLocaleString('th-TH')}</div>
                  </div>
                </div>

                <div className="card" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'center' }}>
                  <h4 style={{ fontSize: '0.9rem', marginBottom: '4px' }}>เครื่องมือแอดมินสำหรับการจัดการผู้ใช้นี้</h4>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button 
                      className="btn btn-secondary" 
                      onClick={() => {
                        setSelectedUser(inspectedUserDetails.user);
                        setAdjustAmount('');
                        setAdjustNote('');
                        setCreditAdjustModal(true);
                      }}
                    >
                      💰 ปรับยอดเครดิต
                    </button>
                    
                    <button 
                      className={`btn ${inspectedUserDetails.user.is_banned ? 'btn-blue' : 'btn-danger'}`}
                      onClick={async () => {
                        if (window.confirm(`คุณต้องการ ${inspectedUserDetails.user.is_banned ? 'ปลดแบน' : 'แบน'} ผู้ใช้ ${inspectedUserDetails.user.username} ใช่หรือไม่?`)) {
                          await api.toggleUserBan(inspectedUserDetails.user.id);
                          const updated = await api.getAdminUserDetails(inspectedUserDetails.user.id);
                          setInspectedUserDetails(updated);
                          fetchData();
                        }
                      }}
                    >
                      {inspectedUserDetails.user.is_banned ? '🔓 ปลดแบนผู้ใช้' : '🚫 แบนผู้ใช้'}
                    </button>
                  </div>
                </div>
              </div>

              {/* User Activities splits: Transactions vs Rooms */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                {/* Transactions */}
                <div className="card" style={{ padding: '12px' }}>
                  <h4 style={{ fontSize: '0.9rem', marginBottom: '8px', borderBottom: '1px solid var(--border-primary)', paddingBottom: '4px' }}>ประวัติการเงิน (ล่าสุด 20 รายการ)</h4>
                  <div style={{ maxHeight: '300px', overflowY: 'auto', fontSize: '0.78rem' }}>
                    {inspectedUserDetails.transactions.length === 0 ? (
                      <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '12px' }}>ไม่มีรายการธุรกรรม</div>
                    ) : (
                      <table className="table" style={{ width: '100%', minWidth: 'auto' }}>
                        <thead>
                          <tr>
                            <th>ประเภท</th>
                            <th>จำนวน</th>
                            <th>เลขอ้างอิง</th>
                          </tr>
                        </thead>
                        <tbody>
                          {inspectedUserDetails.transactions.map((t: any) => (
                            <tr key={t.id}>
                              <td>
                                <span style={{ 
                                  color: t.type === 'topup' || t.type === 'payout' || t.type === 'refund' ? 'var(--accent-green)' : 'var(--accent-red)',
                                  fontWeight: 'semibold'
                                }}>{t.type}</span>
                              </td>
                              <td style={{ fontWeight: 'bold' }}>{t.amount > 0 ? `+${t.amount}` : t.amount}</td>
                              <td style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>{t.reference_code}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>

                {/* Rooms / Matches */}
                <div className="card" style={{ padding: '12px' }}>
                  <h4 style={{ fontSize: '0.9rem', marginBottom: '8px', borderBottom: '1px solid var(--border-primary)', paddingBottom: '4px' }}>ประวัติห้องแข่งขัน (ล่าสุด 20 รายการ)</h4>
                  <div style={{ maxHeight: '300px', overflowY: 'auto', fontSize: '0.78rem' }}>
                    {inspectedUserDetails.rooms.length === 0 ? (
                      <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '12px' }}>ยังไม่เคยลงแข่งห้องใด</div>
                    ) : (
                      <table className="table" style={{ width: '100%', minWidth: 'auto' }}>
                        <thead>
                          <tr>
                            <th>ห้อง</th>
                            <th>คู่แข่ง</th>
                            <th>เดิมพัน</th>
                            <th>ผลลัพธ์</th>
                          </tr>
                        </thead>
                        <tbody>
                          {inspectedUserDetails.rooms.map((r: any) => {
                            const isCreator = r.creator_id === inspectedUserDetails.user.id;
                            const opponentName = isCreator ? r.opponent_username : r.creator_username;
                            const status = r.status;
                            
                            let resultBadge = <span style={{ color: 'var(--text-muted)' }}>{status}</span>;
                            if (status === 'completed') {
                              if (r.winner_id === inspectedUserDetails.user.id) {
                                resultBadge = <span style={{ color: 'var(--accent-green)', fontWeight: 'bold' }}>ชนะ 🏆</span>;
                              } else {
                                resultBadge = <span style={{ color: 'var(--accent-red)' }}>แพ้</span>;
                              }
                            } else if (status === 'disputed') {
                              resultBadge = <span style={{ color: 'var(--accent-red)' }}>ขัดแย้ง ⚠️</span>;
                            }

                            return (
                              <tr key={r.id}>
                                <td><code>{r.room_code}</code></td>
                                <td>{opponentName || <span style={{ color: 'var(--text-muted)' }}>รอผู้เล่น</span>}</td>
                                <td>{r.credit_amount}</td>
                                <td>{resultBadge}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>

            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => { setInspectorModalOpen(false); setInspectedUserDetails(null); }}>ปิดหน้าต่าง</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
