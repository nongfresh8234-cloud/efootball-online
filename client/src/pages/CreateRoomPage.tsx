import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AssetIcon from '../components/AssetIcon';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export default function CreateRoomPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    mode: '1v1',
    match_type: 'Online Match',
    credit_amount: 10,
    room_name: '',
    rules: '',
    result_method: 'screenshot',
    allow_self_resolve: true,
  });

  const modes = [
    { value: '1v1', icon: '🎮', name: 'Online Match', label: '1v1', desc: 'ดวลตัวต่อตัว' },
  ];

  useEffect(() => {
    if (!user) return;
    if (user.credits >= 10 && form.credit_amount > user.credits) {
      setForm((current) => ({ ...current, credit_amount: user.credits }));
    }
  }, [form.credit_amount, user]);

  const handleSubmit = async () => {
    if (!user) {
      setError('กรุณาเข้าสู่ระบบก่อนสร้างห้อง');
      return;
    }
    if (!form.credit_amount || form.credit_amount < 10) {
      setError('จำนวนเครดิตขั้นต่ำ 10 เครดิต');
      return;
    }
    if (user.credits < 10) {
      setError('เครดิตไม่เพียงพอ กรุณาเติมเครดิตอย่างน้อย 10 เครดิต');
      return;
    }
    if (user.credits < form.credit_amount) {
      setError(`เครดิตไม่เพียงพอ คุณมี ${user.credits.toLocaleString()} เครดิต`);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await api.createRoom(form);
      await refreshUser();
      navigate(`/room/${data.room.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-main">
        <h1 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.5rem', marginBottom: '4px' }}>สร้างห้องเดิมพัน</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.9rem' }}>ตั้งค่ารายละเอียดห้องให้ครบถ้วน เพื่อให้ผู้เล่นที่สนใจเข้าร่วมเดิมพัน</p>

        {error && (
          <div style={{ padding: '12px 16px', background: 'rgba(244,67,54,0.1)', border: '1px solid rgba(244,67,54,0.3)', borderRadius: '8px', color: 'var(--accent-red)', marginBottom: '16px' }}>
            ⚠️ {error}
          </div>
        )}

        <div style={{ padding: '12px 16px', background: 'rgba(255,193,7,0.08)', border: '1px solid rgba(255,193,7,0.25)', borderRadius: '10px', color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.85rem', lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--accent-orange)' }}>หมายเหตุ:</strong> ชื่อ User ของคุณต้องตรงกับชื่อในเกม eFootball ก่อนสร้างห้อง เพื่อให้คู่แข่งตรวจสอบตัวตนและหลักฐานได้ถูกต้อง
        </div>

        {/* Step 1: Mode */}
        <div className="card" style={{ marginBottom: '16px' }}>
          <h3 className="card-title">1. เลือกโหมดการแข่งขัน</h3>
          <div className="mode-grid" style={{ marginTop: '16px' }}>
            {modes.map((m, i) => (
              <div key={i}
                className={`mode-card ${form.match_type === m.name ? 'selected' : ''}`}
                style={{ position: 'relative' }}
                onClick={() => setForm({ ...form, match_type: m.name, mode: m.value })}>
                <div className="mode-icon">{m.icon}</div>
                <div className="mode-name">{m.label}</div>
                <div className="mode-desc">{m.desc}</div>
                {form.match_type === m.name && <span style={{ position: 'absolute', top: '8px', right: '8px', color: 'var(--accent-green)' }}>✅</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="responsive-grid-2" style={{ marginBottom: '16px' }}>
          {/* Step 2: Credit Amount */}
          <div className="card">
            <h3 className="card-title">2. จำนวนเครดิตเดิมพัน</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '16px 0' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '10px', overflow: 'hidden' }}><AssetIcon name="credits" alt="" /></div>
              <button className="btn btn-sm btn-secondary" onClick={() => setForm({ ...form, credit_amount: Math.max(10, form.credit_amount - 10) })}>−</button>
              <input className="form-input" type="number" style={{ width: '120px', textAlign: 'center', fontSize: '1.2rem', fontWeight: 700 }}
                value={form.credit_amount} onChange={e => setForm({ ...form, credit_amount: parseInt(e.target.value) || 0 })} />
              <button className="btn btn-sm btn-secondary" onClick={() => setForm({ ...form, credit_amount: Math.min(user?.credits || form.credit_amount + 10, form.credit_amount + 10) })}>+</button>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ขั้นต่ำ 10 เครดิต / สูงสุด 100,000 เครดิต</div>
            <div style={{ marginTop: '8px', padding: '8px 12px', background: 'rgba(0,230,118,0.05)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--accent-green)' }}>
              เครดิตมี: {user?.credits.toLocaleString() || 0} เครดิต
            </div>
          </div>

          {/* Step 3: Room Name */}
          <div className="card">
            <h3 className="card-title">3. ชื่อห้องเดิมพัน</h3>
            <div className="form-input-icon" style={{ marginTop: '16px' }}>
              <span className="icon-left">✏️</span>
              <input className="form-input" placeholder="เช่น ดวลสนุก มันส์ๆ 100 เครดิต" value={form.room_name}
                onChange={e => setForm({ ...form, room_name: e.target.value })} maxLength={40} />
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>แนะนำ 5-40 ตัวอักษร</div>
          </div>
        </div>

        {/* Additional Rules */}
        <div className="card" style={{ marginBottom: '16px' }}>
          <h3 className="card-title">📋 กติกาเพิ่มเติม (ไม่บังคับ)</h3>
          <textarea className="form-textarea" placeholder="ระบุกติกาเพิ่มเติม เช่น ทีมที่ใช้ได้, ห้ามแชท, รีแมทช์, อื่นๆ"
            value={form.rules} onChange={e => setForm({ ...form, rules: e.target.value })} maxLength={300}
            style={{ marginTop: '12px' }} />
          <div style={{ textAlign: 'right', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{form.rules.length} / 300</div>
        </div>

        <div className="card" style={{ marginBottom: '16px' }}>
          <h3 className="card-title">✅ วิธีการยืนยันผลการแข่งขัน</h3>
          <div style={{ marginTop: '12px', padding: '10px 14px', background: 'var(--bg-input)', border: '1px solid var(--border-primary)', borderRadius: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            📸 สกอร์ในเกม (Screenshot)
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>แนะนำถ่ายภาพสกอร์สุดท้ายจากหน้าจอจบแมตช์</div>
        </div>

        {/* Self Resolve Toggle */}
        <div className="card" style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 className="card-title">🤝 ให้ผู้เล่นตกลงกันเอง</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>ผู้เล่นทั้งสองฝ่ายสามารถตกลงกติกา/วิธีเล่นกันเองได้ โดยระบบจะไม่บังคับ</p>
            </div>
            <label className="toggle">
              <input type="checkbox" checked={form.allow_self_resolve}
                onChange={e => setForm({ ...form, allow_self_resolve: e.target.checked })} />
              <span className="toggle-slider" />
            </label>
          </div>
        </div>

        {/* Note */}
        <div style={{ padding: '16px', background: 'rgba(33,150,243,0.05)', borderRadius: '12px', border: '1px solid var(--border-accent)', marginBottom: '24px' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '1.5rem' }}>ℹ️</span>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
              <strong>หมายเหตุ:</strong> ทีมแอดมินและระบบสามารถตรวจสอบรายละเอียดห้อง, ข้อความแชท, หลักฐาน, ธุรกรรม และชื่อ User ที่ต้องตรงกับชื่อในเกม เพื่อใช้เป็นหลักฐานในการตัดสินกรณีเกิดข้อพิพาททุกกรณี
            </div>
          </div>
        </div>

        <button className="btn btn-primary btn-lg btn-full" onClick={handleSubmit} disabled={loading || !user || (user?.credits || 0) < 10}>
          {loading ? <span className="loading-spinner" /> : '✅'} ยืนยันและสร้างห้อง
        </button>
      </div>

      {/* Right Sidebar */}
      <div className="page-sidebar">
        <div className="card card-accent-green" style={{ position: 'relative' }}>
          <h3 className="card-title" style={{ marginBottom: '16px' }}>สรุปห้องเดิมพัน (ตัวอย่าง)</h3>
          
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>เดิมพันของคุณ</div>
            <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--accent-green)' }}>{form.credit_amount}</div>
            <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>เครดิต</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>เครดิตมี: {user?.credits.toLocaleString() || 0} เครดิต</div>
          </div>

          <div style={{ padding: '12px', background: 'var(--bg-input)', borderRadius: '8px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <span style={{ width: '28px', height: '28px', borderRadius: '8px', overflow: 'hidden', display: 'inline-flex' }}><AssetIcon name="room" alt="" /></span>
              <span>คู่แข่งที่ต้องการ</span>
            </div>
            <div style={{ fontWeight: 600, color: 'var(--accent-blue)' }}>รอผู้เล่นเข้าร่วม</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ระบบจะจับคู่ให้อัตโนมัติ</div>
          </div>

          <div style={{ padding: '12px', background: 'var(--bg-input)', borderRadius: '8px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <span style={{ width: '28px', height: '28px', borderRadius: '8px', overflow: 'hidden', display: 'inline-flex' }}><AssetIcon name="security" alt="" /></span>
              <span>เครดิตที่ถูกกัก (เดิมพัน)</span>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--accent-green)' }}>{form.credit_amount} เครดิต</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>จะถูกกักเมื่อสร้างห้องสำเร็จ</div>
          </div>

          {/* Fee & Payout Preview */}
          {(() => {
            const getCommissionFee = (bet: number) => {
              if (bet >= 10 && bet <= 40) return 1;
              if (bet >= 41 && bet <= 100) return 3;
              if (bet >= 101 && bet <= 500) return 5;
              if (bet >= 501) return 10;
              return 1;
            };
            const fee = getCommissionFee(form.credit_amount);
            const payout = form.credit_amount * 2 - fee;
            return (
              <div style={{ padding: '12px', background: 'rgba(255,193,7,0.06)', border: '1px dashed rgba(255,193,7,0.2)', borderRadius: '8px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>ค่าคอมมิชชันแอดมิน:</span>
                  <span style={{ fontWeight: 600, color: 'var(--accent-orange)' }}>-{fee} เครดิต</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 700 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>เงินรางวัลสุทธิผู้ชนะ:</span>
                  <span style={{ color: 'var(--accent-green)' }}>{payout} เครดิต</span>
                </div>
              </div>
            );
          })()}

          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.8' }}>
            <div><strong>เงื่อนไขห้อง</strong></div>
            <div>🎮 โหมดการแข่งขัน: {form.mode}</div>
            <div>✅ วิธียืนยันผล: {form.result_method === 'screenshot' ? 'สกอร์ในเกม (Screenshot)' : 'แจ้งผลเอง'}</div>
            <div>🤝 ให้ผู้เล่นตกลงกันเอง: {form.allow_self_resolve ? 'เปิดใช้งาน' : 'ปิด'}</div>
            <div>📋 กติกาเพิ่มเติม: {form.rules || '-'}</div>
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center', background: 'linear-gradient(135deg, rgba(0,230,118,0.08), rgba(33,150,243,0.08))' }}>
          <div className="generated-feature-art" style={{ margin: '0 auto 8px' }}><AssetIcon name="security" alt="" /></div>
          <h4 style={{ color: 'var(--accent-green)' }}>ยืนยันและสร้างห้อง</h4>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>ระบบจะกักเครดิตทันทีเมื่อสร้างห้องสำเร็จ</p>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '8px' }}>โปร่งใส ตรวจสอบได้ • อัตโนมัติ 24 ชม.</p>
        </div>
      </div>
    </div>
  );
}
