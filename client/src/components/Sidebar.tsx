import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AssetIcon from './AssetIcon';

export default function Sidebar() {
  const { user } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="logo">
          <div className="logo-icon"><AssetIcon name="logo" alt="" /></div>
          <div>
            <div className="brand-name">E-FOOTBALL<br/>CENTER</div>
          </div>
        </div>
        <div className="brand-sub">เว็บคนกลางเดิมพัน<br/>eFootball อัตโนมัติ 24 ชม.</div>
      </div>

      {!user && (
        <div className="sidebar-cta">
          <NavLink to="/auth" className="btn btn-primary btn-full">
            👤 เข้าสู่ระบบ / สมัครสมาชิก
          </NavLink>
        </div>
      )}

      <nav className="sidebar-nav">
        <NavLink to="/" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} end>
          <span className="icon">🏠</span>
          หน้าหลัก
        </NavLink>
        <NavLink to="/find-room" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">🔍</span>
          หาห้องเดิมพัน
        </NavLink>
        <NavLink to="/create-room" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">➕</span>
          สร้างห้องเดิมพัน
        </NavLink>
        <NavLink to="/topup" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">💰</span>
          เติมเครดิต
        </NavLink>
        <NavLink to="/history" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">📋</span>
          ประวัติการเล่น
        </NavLink>
        <NavLink to="/wallet" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">📁</span>
          กระเป๋าเงิน
        </NavLink>
        {user && (
          <NavLink to="/profile" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <span className="icon">👤</span>
            ตั้งค่าโปรไฟล์
          </NavLink>
        )}
        <NavLink to="/help" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">❓</span>
          ช่วยเหลือ / FAQ
        </NavLink>
        <NavLink to="/fees" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
          <span className="icon">📊</span>
          อัตราค่าคอมมิชชัน
        </NavLink>
        {user?.role === 'admin' && (
          <NavLink to="/admin" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
            <span className="icon">🛡️</span>
            แผงควบคุมแอดมิน
          </NavLink>
        )}
      </nav>

      <div className="sidebar-trust">
        <div className="trust-icon"><AssetIcon name="security" alt="" /></div>
        <h4>มั่นใจ ตรวจสอบได้</h4>
        <p>ระบบคนกลางอัตโนมัติ<br/>โปร่งใส ตรวจสอบได้ทุกขั้นตอน</p>
      </div>
    </aside>
  );
}
