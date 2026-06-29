import React from 'react';
import { Link } from 'react-router-dom';
import AssetIcon from '../components/AssetIcon';

export default function FeesPage() {
  const feeBrackets = [
    { range: '10 - 40 เครดิต (บาท)', fee: '1 เครดิต', percent: '10% - 2.5%' },
    { range: '41 - 100 เครดิต (บาท)', fee: '3 เครดิต', percent: '7.3% - 3%' },
    { range: '101 - 500 เครดิต (บาท)', fee: '5 เครดิต', percent: '4.9% - 1%' },
    { range: '501 เครดิต (บาท) ขึ้นไป', fee: '10 เครดิต', percent: '1.9% หรือต่ำกว่า' },
  ];

  return (
    <div className="page-container full-width">
      <div className="page-main" style={{ maxWidth: '800px', marginInline: 'auto' }}>
        {/* Breadcrumb */}
        <div style={{ marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          หน้าหลัก &gt; อัตราค่าคอมมิชชัน
        </div>

        <h1 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.8rem', marginBottom: '8px' }}>
          📊 อัตราค่าคอมมิชชัน (Commission Rates)
        </h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.95rem' }}>
          ระบบจัดเก็บค่าคอมมิชชันเฉพาะฝั่งผู้ชนะการแข่งขันเพื่อใช้ในการดูแล พัฒนาระบบ และให้บริการแอดมินประสานงานคนกลางตลอด 24 ชั่วโมง
        </p>

        {/* Pricing Bracket Card */}
        <div className="card" style={{ padding: '24px', marginBottom: '24px', background: 'var(--card-bg)' }}>
          <h3 style={{ fontFamily: 'var(--font-thai)', fontSize: '1.2rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            💵 ตารางค่าธรรมเนียมหักจากยอดเดิมพันผู้ชนะ
          </h3>
          <div className="table-container">
            <table className="table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>💰 ยอดเครดิตเดิมพันต่อคน</th>
                  <th style={{ textAlign: 'center' }}>⚡ ค่าคอมมิชชันที่หัก</th>
                  <th style={{ textAlign: 'center' }}>📊 คิดเป็นเปอร์เซ็นต์โดยประมาณ</th>
                </tr>
              </thead>
              <tbody>
                {feeBrackets.map((b, idx) => (
                  <tr key={idx} style={{ transition: 'background-color 0.2s' }}>
                    <td style={{ fontWeight: 600 }}>{b.range}</td>
                    <td style={{ textAlign: 'center', color: 'var(--accent-orange)', fontWeight: 700 }}>
                      {b.fee}
                    </td>
                    <td style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{b.percent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Informative Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', marginBottom: '24px' }}>
          <div className="card" style={{ borderLeft: '4px solid var(--accent-blue)' }}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-blue)' }}>
              🤝 ปลอดภัยด้วยระบบ Escrow
            </h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px', lineHeight: 1.6 }}>
              เครดิตเดิมพันของทั้งสองฝ่ายจะถูกกักไว้ในระบบส่วนกลาง (Escrow) ตลอดการแข่งขัน และจะโอนจ่ายให้ผู้ชนะโดยหักค่าคอมมิชชันตามตารางด้านบนทันทีที่ผลการแข่งขันได้รับการอนุมัติ
            </p>
          </div>
          <div className="card" style={{ borderLeft: '4px solid var(--accent-green)' }}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-green)' }}>
              ⚙️ คืนเครดิตเต็มจำนวน
            </h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px', lineHeight: 1.6 }}>
              ในกรณีที่ห้องแข่งขันหมดเวลาและยังไม่มีผู้เล่นอื่นเข้าร่วม หรือห้องถูกยกเลิกด้วยความยินยอมของทั้งสองฝ่าย ระบบจะทำการคืนเครดิตเดิมพันเข้ากระเป๋าของท่านเต็มจำนวน **โดยไม่มีการหักค่าคอมมิชชันใดๆ ทั้งสิ้น**
            </p>
          </div>
        </div>

        {/* Rules/Notes */}
        <div className="card" style={{ background: 'linear-gradient(135deg, rgba(255,193,7,0.05), rgba(244,67,54,0.05))', borderColor: 'rgba(255,193,7,0.2)' }}>
          <h4 style={{ color: 'var(--accent-orange)' }}>⚠️ หมายเหตุและข้อตกลงการบริการ</h4>
          <ul style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', paddingLeft: '20px', marginTop: '8px', lineHeight: 1.8 }}>
            <li>ค่าคอมมิชชันจะหักจากยอดรวมเงินกองกลางของผู้ชนะโดยอัตโนมัติเมื่อสิ้นสุดเกม</li>
            <li>ในกรณีเกิดข้อพิพาทและแอดมินเข้ามาตัดสินชี้ขาด คำตัดสินของแอดมินถือเป็นที่สุด</li>
            <li>หากผู้เล่นทำการแจ้งผลเท็จ ส่งรูปหลักฐานปลอม หรือพยายามโกงระบบ บัญชีผู้เล่นจะถูกแบนถาวรและกักเครดิตทั้งหมดทันที</li>
          </ul>
        </div>

        <div style={{ marginTop: '24px', textAlign: 'center' }}>
          <Link to="/create-room" className="btn btn-blue" style={{ marginRight: '12px' }}>
            สร้างห้องเดิมพันใหม่
          </Link>
          <Link to="/find-room" className="btn btn-secondary">
            ค้นหาห้องเล่นเกม
          </Link>
        </div>
      </div>
    </div>
  );
}
