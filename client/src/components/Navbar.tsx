import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Fetch initial notifications
    api.getNotifications()
      .then((res) => {
        setNotifications(res.notifications || []);
        setUnreadCount(res.notifications?.filter((n: any) => !n.is_read).length || 0);
      })
      .catch(() => {});

    // Listen to real-time notifications
    const socket = getSocket();
    const handleNewNotification = (notif: any) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((prev) => prev + 1);
    };

    socket.on('new-notification', handleNewNotification);
    return () => {
      socket.off('new-notification', handleNewNotification);
    };
  }, [user]);

  const handleMarkAllRead = async () => {
    try {
      await api.markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch {}
  };

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  return (
    <nav className="navbar">
      <div className="navbar-links">
        <NavLink to="/" className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`} end>
          <span className="icon">🏠</span> หน้าหลัก
        </NavLink>
        <NavLink to="/find-room" className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">🔍</span> หาห้องเดิมพัน
        </NavLink>
        <NavLink to="/create-room" className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">🎮</span> สร้างห้อง
        </NavLink>
        <NavLink to="/history" className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">📋</span> ประวัติการเล่น
        </NavLink>
        <NavLink to="/help" className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">❓</span> ช่วยเหลือ
        </NavLink>
        <NavLink to="/fees" className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">📊</span> ค่าคอมมิชชัน
        </NavLink>
      </div>

      <div className="navbar-actions" style={{ position: 'relative' }}>
        {user ? (
          <>
            {/* Notification Bell */}
            <div style={{ position: 'relative', cursor: 'pointer', marginRight: '16px', padding: '6px' }} onClick={() => setShowDropdown(!showDropdown)}>
              <span style={{ fontSize: '1.2rem' }}>🔔</span>
              {unreadCount > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '0px',
                  right: '0px',
                  background: 'var(--accent-red)',
                  color: 'white',
                  borderRadius: '50%',
                  width: '16px',
                  height: '16px',
                  fontSize: '0.65rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  border: '2px solid var(--bg-card)'
                }}>
                  {unreadCount}
                </span>
              )}
            </div>

            {/* Dropdown Panel */}
            {showDropdown && (
              <div className="card" style={{
                position: 'absolute',
                top: '45px',
                right: '0',
                width: '320px',
                maxHeight: '400px',
                overflowY: 'auto',
                zIndex: 1000,
                boxShadow: '0 8px 30px rgba(0,0,0,0.5)',
                padding: '16px',
                border: '1px solid var(--border-accent)',
                textAlign: 'left'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-primary)', paddingBottom: '8px', marginBottom: '12px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>🔔 การแจ้งเตือน</span>
                  {unreadCount > 0 && (
                    <button style={{ background: 'none', border: 'none', color: 'var(--accent-blue)', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }} onClick={handleMarkAllRead}>
                      อ่านทั้งหมด
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {notifications.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>ไม่มีการแจ้งเตือน</div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} style={{
                        padding: '10px',
                        borderRadius: '8px',
                        background: n.is_read ? 'transparent' : 'rgba(33, 150, 243, 0.06)',
                        borderLeft: n.is_read ? '2px solid transparent' : '3px solid var(--accent-blue)',
                        borderBottom: '1px solid rgba(255,255,255,0.03)',
                        fontSize: '0.8rem'
                      }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '3px', display: 'flex', justifyContent: 'space-between' }}>
                          <span>{n.title}</span>
                          {!n.is_read && <span style={{ width: '6px', height: '6px', background: 'var(--accent-blue)', borderRadius: '50%', display: 'inline-block' }} />}
                        </div>
                        <div style={{ color: 'var(--text-secondary)', lineHeight: '1.3' }}>{n.message}</div>
                        <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                          {new Date(n.created_at).toLocaleString('th-TH')}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <span className="navbar-credit" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
              💰 {user.credits.toLocaleString()} เครดิต
            </span>
            <NavLink to="/profile" className="navbar-user" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', textDecoration: 'none' }}>
              👤 {user.display_name || user.username}
            </NavLink>
            <button className="btn btn-sm btn-outline" onClick={handleLogout}>
              ออกจากระบบ
            </button>
          </>
        ) : (
          <>
            <NavLink to="/auth" className="btn btn-sm btn-outline">
              👤 Login
            </NavLink>
            <NavLink to="/auth?tab=register" className="btn btn-sm btn-primary">
              สมัครสมาชิก
            </NavLink>
          </>
        )}
      </div>
    </nav>
  );
}
