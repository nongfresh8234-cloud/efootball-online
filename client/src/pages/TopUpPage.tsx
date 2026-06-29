import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { useEffect } from 'react';

export default function TopUpPage() {
  const { user, refreshUser } = useAuth();
  const [amount, setAmount] = useState(100);
  const [customAmount, setCustomAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [slipPreview, setSlipPreview] = useState<string>('');

  const amounts = [50, 100, 200, 300, 500, 1000];

  useEffect(() => {
    api.getHistory().then(data => setHistory(data.transactions)).catch(() => {});
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSlipFile(file);
      setSlipPreview(URL.createObjectURL(file));
      setMessage('');
    }
  };

  const handleTopUp = async () => {
    if (!slipFile) {
      setMessage('⚠️ กรุณาอัปโหลดรูปภาพสลิปโอนเงินก่อนทำการยืนยัน');
      return;
    }
    const finalAmount = customAmount ? parseInt(customAmount) : amount;
    setLoading(true);
    setMessage('');
    try {
      const formData = new FormData();
      formData.append('slip', slipFile);
      formData.append('amount', finalAmount.toString());

      const data = await api.verifySlip(formData);

      setMessage(`✅ ${data.message}`);
      setSlipFile(null);
      setSlipPreview('');
      await refreshUser();
      const histData = await api.getHistory();
      setHistory(histData.transactions);
    } catch (err: any) {
      setMessage(`❌ ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getTypeLabel = (type: string) => {
    const map: Record<string, { icon: string; label: string }> = {
      topup: { icon: '➕', label: 'เติมเครดิต' },
      withdraw: { icon: '➖', label: 'ถอนเครดิต' },
      escrow_lock: { icon: '🔒', label: 'หักเครดิต (เดิมพัน)' },
      escrow_release: { icon: '🔓', label: 'ปลดล็อค' },
      payout: { icon: '🏆', label: 'ชำระรางวัล' },
      refund: { icon: '↩️', label: 'คืนเครดิต' },
    };
    return map[type] || { icon: '💰', label: type };
  };

  return (
    <div className="page-container">
      <div className="page-main">
        <div style={{ marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          หน้าหลัก &gt; เติมเครดิต / กระเป๋าเงิน
        </div>
        <h1 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.5rem', marginBottom: '24px' }}>เติมเครดิต / กระเป๋าเงิน</h1>

        <div className="responsive-grid-2" style={{ marginBottom: '24px' }}>
          {/* Balance Card */}
          <div className="card card-accent-blue">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ color: 'var(--text-secondary)' }}>ยอดเครดิตคงเหลือ</span>
              <button className="btn btn-sm btn-outline" onClick={refreshUser}>🔄</button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div>
                <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--accent-green)' }}>{user?.credits.toLocaleString() || 0}</div>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>เครดิต</div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>≈ {user?.credits.toLocaleString() || 0} บาท</div>
              </div>
              <div style={{ fontSize: '3rem', marginLeft: 'auto' }}>👛</div>
            </div>
          </div>

          {/* Amount Selector */}
          <div className="card">
            <div style={{ color: 'var(--text-secondary)', marginBottom: '12px', fontSize: '0.9rem' }}>เลือกจำนวนเครดิตที่ต้องการเติม</div>
            <div className="amount-grid">
              {amounts.map(a => (
                <div key={a} className={`amount-option ${amount === a && !customAmount ? 'selected' : ''}`}
                  onClick={() => { setAmount(a); setCustomAmount(''); }}>
                  {a} <span className="unit">บาท</span>
                </div>
              ))}
            </div>
            <div className="form-input-icon" style={{ marginTop: '8px' }}>
              <input className="form-input" placeholder="ระบุจำนวนเอง" type="number" value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)} />
              <span className="icon-right" style={{ color: 'var(--text-muted)' }}>บาท</span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>1 เครดิต = 1 บาท</div>
          </div>
        </div>

        {/* Transfer Info */}
        <div className="responsive-grid-2" style={{ marginBottom: '24px' }}>
          <div className="card">
            <h3 className="card-title">โอนเงินผ่านธนาคาร / อัปโหลดสลิป</h3>
            <div style={{ margin: '16px 0' }}>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '12px' }}>
                <div className="step-num" style={{ width: '24px', height: '24px', fontSize: '0.7rem', background: 'var(--accent-blue)' }}>1</div>
                <span style={{ fontSize: '0.85rem' }}>โอนเงินเข้าบัญชีธนาคารด้านขวา ตามจำนวนที่คุณเลือก</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '12px' }}>
                <div className="step-num" style={{ width: '24px', height: '24px', fontSize: '0.7rem', background: 'var(--accent-blue)' }}>2</div>
                <span style={{ fontSize: '0.85rem' }}>อัปโหลดสลิปการโอนเงิน เพื่อให้ระบบตรวจสอบ</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <div className="step-num" style={{ width: '24px', height: '24px', fontSize: '0.7rem', background: 'var(--accent-blue)' }}>3</div>
                <span style={{ fontSize: '0.85rem' }}>ระบบจะตรวจสอบและเติมเครดิตเข้าบัญชีของคุณอัตโนมัติ</span>
              </div>
            </div>

            {/* Upload area */}
            <div 
              onClick={() => document.getElementById('slip-file-input')?.click()}
              style={{ border: '2px dashed var(--border-accent)', borderRadius: '12px', padding: '24px', textAlign: 'center', cursor: 'pointer', margin: '16px 0', background: 'rgba(33, 150, 243, 0.02)' }}
            >
              <input 
                type="file" 
                id="slip-file-input" 
                accept="image/*" 
                style={{ display: 'none' }} 
                onChange={handleFileChange} 
              />
              {slipPreview ? (
                <div style={{ position: 'relative' }}>
                  <img src={slipPreview} alt="Slip preview" style={{ maxHeight: '180px', borderRadius: '8px', margin: '0 auto', display: 'block' }} />
                  <div style={{ fontSize: '0.8rem', color: 'var(--accent-green)', marginTop: '8px', fontWeight: 600 }}>✅ เลือกสลิปแล้ว: {slipFile?.name} (คลิกเพื่อเปลี่ยน)</div>
                </div>
              ) : (
                <>
                  <div style={{ fontSize: '2rem', marginBottom: '8px' }}>☁️</div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>คลิกเพื่ออัปโหลดไฟล์สลิป</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>รองรับ JPG, PNG (ขนาดไม่เกิน 5MB)</div>
                </>
              )}
            </div>

            <div style={{ textAlign: 'center', padding: '10px', background: 'rgba(0,230,118,0.05)', borderRadius: '8px', fontSize: '0.8rem', color: 'var(--accent-green)', fontWeight: 600 }}>
              🛡️ ตรวจสอบสลิปผ่านระบบ Slip2Go อัตโนมัติ
            </div>

            {message && (
              <div style={{ marginTop: '12px', padding: '12px', background: message.includes('สำเร็จ') ? 'rgba(0,230,118,0.1)' : 'rgba(244,67,54,0.1)', borderRadius: '8px', fontSize: '0.85rem', color: message.includes('สำเร็จ') ? 'var(--accent-green)' : 'var(--accent-red)' }}>
                {message}
              </div>
            )}

            <button className="btn btn-primary btn-full btn-lg" style={{ marginTop: '16px' }} onClick={handleTopUp} disabled={loading}>
              {loading ? <span className="loading-spinner" /> : '💰'} เติมเครดิต {customAmount || amount} เครดิต
            </button>
          </div>

          <div className="card">
            <h3 className="card-title">บัญชีรับโอน (สำหรับเติมเครดิต)</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px', background: 'var(--bg-input)', borderRadius: '12px', margin: '16px 0' }}>
              <div style={{ fontSize: '2rem' }}>🏦</div>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--accent-blue)' }}>พร้อมเพย์ (PromptPay)</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>เลขบัญชี</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-green)', letterSpacing: '1px' }}>082-987-6986</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>ชื่อบัญชี: นายพงศ์พิสิฏฐ์ อาจณรงค์</div>
              </div>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>* โอนแล้วกรุณาอัปโหลดสลิปเพื่อให้เครดิตเข้าอัตโนมัติ</div>
          </div>
        </div>

        {/* Transaction History */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">ประวัติการทำรายการ</h3>
            <a href="#" style={{ color: 'var(--accent-blue)', fontSize: '0.85rem' }}>ดูทั้งหมด →</a>
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>วันที่ / เวลา</th>
                  <th>ประเภท</th>
                  <th>จำนวน</th>
                  <th>สถานะ</th>
                  <th>เลขที่อ้างอิง</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>ยังไม่มีรายการ</td></tr>
                ) : history.map(tx => {
                  const typeInfo = getTypeLabel(tx.type);
                  return (
                    <tr key={tx.id}>
                      <td>{new Date(tx.created_at).toLocaleString('th-TH')}</td>
                      <td>{typeInfo.icon} {typeInfo.label}</td>
                      <td style={{ color: tx.amount > 0 ? 'var(--accent-green)' : 'var(--accent-red)', fontWeight: 600 }}>
                        {tx.amount > 0 ? '+' : ''}{tx.amount} เครดิต
                      </td>
                      <td>
                        <span className={`badge ${tx.status === 'completed' ? 'badge-completed' : tx.status === 'pending' ? 'badge-waiting' : 'badge-cancelled'}`}>
                          <span className="badge-dot" /> {tx.status === 'completed' ? 'สำเร็จ' : tx.status === 'pending' ? 'รอดำเนินการ' : tx.status}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{tx.reference_code}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right Sidebar */}
      <div className="page-sidebar">
        <div className="card card-accent-blue">
          <h3 className="card-title" style={{ marginBottom: '16px' }}>ℹ️ ข้อมูลการเติมเครดิต</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <span style={{ fontSize: '1.2rem' }}>💰</span>
            <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>1 เครดิต = 1 บาท</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '1.2rem' }}>✅</span>
            <div>
              <div style={{ fontWeight: 600 }}>เมื่อเติมสำเร็จ</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--accent-green)' }}>เครดิตจะเข้าอัตโนมัติ</div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: '12px' }}>ช่องทางการชำระเงิน</h3>
          {[
            { icon: '🏦', name: 'โอนเงินผ่านธนาคาร', desc: 'อัปโหลดสลิป ตรวจสอบอัตโนมัติ', active: true },
            { icon: '📱', name: 'พร้อมเพย์ (QR Code)', desc: 'สแกนจ่ายด้วย Mobile Banking', active: false },
            { icon: '💳', name: 'ทรูมันนี่ วอลเล็ท', desc: 'ชำระง่าย ได้ทันที', active: false },
            { icon: '⚡', name: 'อื่นๆ', desc: 'ช่องทางเพิ่มเติมเร็วๆ นี้', active: false },
          ].map((ch, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '8px', marginBottom: '8px', border: ch.active ? '1px solid var(--accent-green)' : '1px solid var(--border-primary)', background: ch.active ? 'rgba(0,230,118,0.05)' : 'transparent', cursor: 'pointer' }}>
              <span style={{ fontSize: '1.5rem' }}>{ch.icon}</span>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{ch.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{ch.desc}</div>
              </div>
              {ch.active && <span style={{ marginLeft: 'auto', color: 'var(--accent-green)' }}>✅</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
