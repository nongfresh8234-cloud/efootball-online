import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import AssetIcon from '../components/AssetIcon';

export default function WalletPage() {
  const { user, refreshUser } = useAuth();
  const [balance, setBalance] = useState(user?.credits || 0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [withdrawModal, setWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankName, setBankName] = useState(() => localStorage.getItem('withdraw_bank_name') || '');
  const [bankAccount, setBankAccount] = useState(() => localStorage.getItem('withdraw_bank_account') || '');
  const [accountName, setAccountName] = useState(() => localStorage.getItem('withdraw_account_name') || '');
  const [contactInfo, setContactInfo] = useState(() => localStorage.getItem('withdraw_contact_info') || '');
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawSuccess, setWithdrawSuccess] = useState('');

  // Saved accounts states
  const [savedAccounts, setSavedAccounts] = useState<any[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [saveAccountCheckbox, setSaveAccountCheckbox] = useState(true);

  const fetchWalletData = async () => {
    setLoading(true);
    try {
      const balanceData = await api.getBalance();
      setBalance(balanceData.credits);
      
      const historyData = await api.getHistory(page);
      setTransactions(historyData.transactions);
      setTotal(historyData.total);
      setTotalPages(historyData.totalPages);
    } catch (err: any) {
      setError(err.message || 'โหลดข้อมูลกระเป๋าเงินล้มเหลว');
    } finally {
      setLoading(false);
    }
  };

  const fetchSavedAccounts = async () => {
    try {
      const data = await api.getSavedBankAccounts();
      setSavedAccounts(data.accounts || []);
    } catch (err) {
      console.error('Error fetching saved accounts:', err);
    }
  };

  useEffect(() => {
    fetchWalletData();
  }, [page]);

  useEffect(() => {
    if (withdrawModal) {
      fetchSavedAccounts();
    }
  }, [withdrawModal]);

  const handleSelectSavedAccount = (accountIdStr: string) => {
    setSelectedAccountId(accountIdStr);
    if (!accountIdStr) return;
    const acc = savedAccounts.find(a => String(a.id) === accountIdStr);
    if (acc) {
      setBankName(acc.bank_name);
      setBankAccount(acc.bank_account);
      setAccountName(acc.account_name);
      setContactInfo(acc.contact_info);
    }
  };

  const handleDeleteSavedAccount = async (accountId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!window.confirm('คุณต้องการลบข้อมูลบัญชีที่บันทึกไว้นี้ใช่หรือไม่?')) return;
    try {
      await api.deleteBankAccount(accountId);
      fetchSavedAccounts();
      if (selectedAccountId === String(accountId)) {
        setSelectedAccountId('');
      }
    } catch (err: any) {
      alert(err.message || 'ลบไม่สำเร็จ');
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setWithdrawSuccess('');
    const amt = parseInt(withdrawAmount);
    if (!amt || amt < 10) {
      setError('ถอนขั้นต่ำ 10 เครดิต');
      return;
    }
    if (!bankName.trim() || !bankAccount.trim() || !accountName.trim() || !contactInfo.trim()) {
      setError('กรุณากรอกข้อมูลธนาคาร เลขบัญชี ชื่อบัญชี และช่องทางติดต่อให้ครบถ้วน');
      return;
    }
    setWithdrawLoading(true);
    try {
      const res = await api.withdraw(amt, bankName.trim(), bankAccount.trim(), accountName.trim(), contactInfo.trim());
      setWithdrawSuccess(res.message || 'ส่งคำขอถอนเงินแล้ว');
      
      // Save details to localStorage to remember for next time
      localStorage.setItem('withdraw_bank_name', bankName.trim());
      localStorage.setItem('withdraw_bank_account', bankAccount.trim());
      localStorage.setItem('withdraw_account_name', accountName.trim());
      localStorage.setItem('withdraw_contact_info', contactInfo.trim());
      
      // Save details to database if checked
      if (saveAccountCheckbox) {
        try {
          await api.saveBankAccount({
            bankName: bankName.trim(),
            bankAccount: bankAccount.trim(),
            accountName: accountName.trim(),
            contactInfo: contactInfo.trim()
          });
        } catch (dbErr) {
          // Ignore duplicates or other non-fatal errors
          console.error('Error saving bank account to DB:', dbErr);
        }
      }

      setWithdrawAmount('');
      setSelectedAccountId('');
      refreshUser();
      fetchWalletData();
      setTimeout(() => {
        setWithdrawModal(false);
        setWithdrawSuccess('');
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'ถอนเงินไม่สำเร็จ');
    } finally {
      setWithdrawLoading(false);
    }
  };

  const getTransactionBadge = (type: string) => {
    switch (type) {
      case 'topup':
        return <span className="badge badge-ready">ฝากเงินสำเร็จ</span>;
      case 'withdraw':
        return <span className="badge badge-playing">ถอนเงิน</span>;
      case 'escrow_lock':
        return <span className="badge badge-waiting">กักเงินเดิมพัน</span>;
      case 'payout':
      case 'escrow_release':
        return <span className="badge badge-ready">รับรางวัลชนะ</span>;
      case 'refund':
      case 'escrow_refund':
        return <span className="badge badge-confirming">คืนมัดจำ</span>;
      case 'fee':
        return <span className="badge" style={{ background: 'rgba(244,67,54,0.15)', color: 'var(--accent-red)' }}>ค่าธรรมเนียม</span>;
      default:
        return <span className="badge">{type}</span>;
    }
  };

  return (
    <div className="page-shell wallet-page">
      <div className="page-header">
        <h2 className="page-title">📁 กระเป๋าเงินอิเล็กทรอนิกส์</h2>
        <p className="page-subtitle">จัดการธุรกรรมเครดิตของคุณ วางมัดจำ และถอนเงินรางวัลได้สะดวก 24 ชม.</p>
      </div>

      {/* Balance Card */}
      <div className="wallet-balance-card">
        <div className="wallet-balance-copy">
          <div className="eyebrow-label">เครดิตคงเหลือในระบบ</div>
          <div className="wallet-balance-row">
            <div className="wallet-balance-icon"><AssetIcon name="credits" /></div>
            <div>
              <div className="wallet-balance-amount">{balance.toLocaleString()}</div>
              <div className="wallet-balance-unit">เครดิต ≈ {balance.toLocaleString()} บาท</div>
            </div>
          </div>
        </div>
        <div className="wallet-actions">
          <Link to="/topup" className="btn btn-blue btn-lg">💰 ฝากเครดิต</Link>
          <button className="btn btn-secondary btn-lg" onClick={() => setWithdrawModal(true)}>📤 ถอนเครดิต</button>
        </div>
      </div>

      {/* Transactions History */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">📋 ประวัติธุรกรรม</h3>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ทั้งหมด {total} รายการ</span>
        </div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>วันที่ทำรายการ</th>
                <th>เลขที่ธุรกรรม</th>
                <th>ประเภท</th>
                <th>รายการ</th>
                <th style={{ textAlign: 'right' }}>จำนวน</th>
                <th style={{ textAlign: 'right' }}>คงเหลือ</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '32px' }}><span className="loading-spinner" /></td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>ยังไม่มีรายการธุรกรรม</td></tr>
              ) : transactions.map((t) => (
                <tr key={t.id}>
                  <td className="muted-cell">
                    {new Date(t.created_at).toLocaleString('th-TH')}
                  </td>
                  <td><code className="table-code">{t.reference_code || `TX-${t.id}`}</code></td>
                  <td>{getTransactionBadge(t.type)}</td>
                  <td className="transaction-note">{t.note}</td>
                  <td className={`amount-cell ${t.amount > 0 ? 'positive' : 'negative'}`}>
                    {t.amount > 0 ? `+${t.amount}` : t.amount}
                  </td>
                  <td className="number-cell">{t.balance_after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="pagination" style={{ marginTop: '20px' }}>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>‹</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button key={p} className={page === p ? 'active' : ''} onClick={() => setPage(p)}>{p}</button>
            ))}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>›</button>
          </div>
        )}
      </div>

      {/* Withdrawal Modal */}
      {withdrawModal && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 className="modal-title">📤 ถอนเครดิตออกจากระบบ</h3>
              <button className="modal-close" onClick={() => setWithdrawModal(false)}>×</button>
            </div>
            <form onSubmit={handleWithdraw}>
              {error && <div style={{ color: 'var(--accent-red)', padding: '8px', background: 'rgba(244,67,54,0.1)', borderRadius: '6px', marginBottom: '12px', fontSize: '0.85rem' }}>⚠️ {error}</div>}
              {withdrawSuccess && <div style={{ color: 'var(--accent-green)', padding: '8px', background: 'rgba(0,230,118,0.1)', borderRadius: '6px', marginBottom: '12px', fontSize: '0.85rem' }}>✅ {withdrawSuccess}</div>}
              
              {savedAccounts.length > 0 && (
                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label className="form-label">📂 เลือกจากบัญชีที่เคยบันทึกไว้</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <select 
                      className="form-select" 
                      value={selectedAccountId} 
                      onChange={(e) => handleSelectSavedAccount(e.target.value)}
                      style={{ flex: 1, padding: '8px' }}
                    >
                      <option value="">-- เลือกบัญชีที่บันทึกไว้ --</option>
                      {savedAccounts.map(acc => (
                        <option key={acc.id} value={acc.id}>
                          {acc.bank_name} - {acc.bank_account} ({acc.account_name})
                        </option>
                      ))}
                    </select>
                    {selectedAccountId && (
                      <button 
                        type="button" 
                        className="btn btn-danger"
                        onClick={(e) => handleDeleteSavedAccount(Number(selectedAccountId), e)}
                        style={{ padding: '8px 12px', background: 'var(--accent-red)' }}
                        title="ลบบัญชีนี้"
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">จำนวนเครดิตที่ต้องการถอน</label>
                <input className="form-input" type="number" placeholder="ถอนขั้นต่ำ 10" value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} required disabled={withdrawLoading} />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>ถอนเป็นเครดิตทรูมันนี่วอลเล็ต หรือพร้อมเพย์ (เครดิตคงเหลือในระบบ: {balance})</span>
              </div>
              <div className="form-group">
                <label className="form-label">ธนาคาร / ทรูมันนี่วอลเล็ต / พร้อมเพย์</label>
                <input 
                  className="form-input" 
                  type="text" 
                  placeholder="ระบุธนาคาร เช่น กสิกรไทย, ทรูมันนี่, พร้อมเพย์" 
                  value={bankName} 
                  onChange={(e) => setBankName(e.target.value)} 
                  required 
                  disabled={withdrawLoading} 
                />
              </div>
              <div className="form-group">
                <label className="form-label">เลขบัญชี / เบอร์โทรศัพท์ผู้รับเงิน</label>
                <input 
                  className="form-input" 
                  type="text" 
                  placeholder="ระบุเลขบัญชีธนาคาร หรือเบอร์โทรศัพท์" 
                  value={bankAccount} 
                  onChange={(e) => setBankAccount(e.target.value)} 
                  required 
                  disabled={withdrawLoading} 
                />
              </div>
              <div className="form-group">
                <label className="form-label">ชื่อเจ้าของบัญชี (ตรงกับหน้าสมุดบัญชี)</label>
                <input 
                  className="form-input" 
                  type="text" 
                  placeholder="เช่น นาย สมศักดิ์ รักเรียน" 
                  value={accountName} 
                  onChange={(e) => setAccountName(e.target.value)} 
                  required 
                  disabled={withdrawLoading} 
                />
              </div>
              <div className="form-group">
                <label className="form-label">ช่องทางติดต่อผู้รับเงิน (เช่น เบอร์โทร, Line ID, Facebook)</label>
                <input 
                  className="form-input" 
                  type="text" 
                  placeholder="เช่น Line: somsak_line / โทร 08x-xxx-xxxx" 
                  value={contactInfo} 
                  onChange={(e) => setContactInfo(e.target.value)} 
                  required 
                  disabled={withdrawLoading} 
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '16px', marginBottom: '8px' }}>
                <input 
                  type="checkbox" 
                  id="saveAccountCheckbox" 
                  checked={saveAccountCheckbox} 
                  onChange={(e) => setSaveAccountCheckbox(e.target.checked)} 
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
                <label htmlFor="saveAccountCheckbox" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none' }}>
                  💾 บันทึกข้อมูลบัญชีนี้ไว้เพื่อใช้ครั้งต่อไป
                </label>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '20px' }}>
                <button className="btn btn-secondary btn-full" type="button" onClick={() => setWithdrawModal(false)} disabled={withdrawLoading}>ยกเลิก</button>
                <button className="btn btn-blue btn-full" type="submit" disabled={withdrawLoading}>
                  {withdrawLoading ? <span className="loading-spinner" /> : 'ยืนยันการถอน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
