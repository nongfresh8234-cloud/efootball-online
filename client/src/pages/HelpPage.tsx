import { Link } from 'react-router-dom';

const quickActions = [
  { label: 'เติมเครดิต', to: '/topup', icon: '💰', desc: 'อัปโหลดสลิปและตรวจสอบรายการเติมเครดิต' },
  { label: 'หาห้องเดิมพัน', to: '/find-room', icon: '🔍', desc: 'เลือกห้องที่เปิดอยู่และดูรายละเอียดก่อนเข้าร่วม' },
  { label: 'สร้างห้อง', to: '/create-room', icon: '🎮', desc: 'ตั้งค่าโหมด จำนวนเครดิต และกติกาห้อง' },
  { label: 'กระเป๋าเงิน', to: '/wallet', icon: '📁', desc: 'ดูยอดเครดิต ประวัติธุรกรรม และส่งคำขอถอนเครดิต' },
  { label: 'อัตราค่าคอม', to: '/fees', icon: '📊', desc: 'อัตราหักค่าคอมมิชชันแอดมินตามช่วงราคาเดิมพัน' },
];

const faqItems = [
  {
    question: 'ค่าธรรมเนียมหรือค่าคอมมิชชันคิดอย่างไร?',
    answer: 'ระบบจะหักค่าคอมมิชชันเฉพาะฝั่งผู้ชนะตามยอดเดิมพันต่อคน: 10-40 บาท คิด 1 บาท | 41-100 บาท คิด 3 บาท | 101-500 บาท คิด 5 บาท | 501 บาทขึ้นไป คิด 10 บาท (คืนเต็มจำนวนไม่มีหักหากยกเลิกห้อง)',
  },
  {
    question: 'เครดิตในระบบใช้อย่างไร?',
    answer: '1 เครดิตเท่ากับ 1 บาทตามหน้าระบบปัจจุบัน เครดิตใช้สำหรับสร้างห้อง เข้าร่วมห้อง และรับรางวัลเมื่อชนะการแข่งขัน',
  },
  {
    question: 'เติมเครดิตต้องทำอะไรบ้าง?',
    answer: 'ไปที่หน้าเติมเครดิต เลือกจำนวน โอนเงินตามยอด แล้วอัปโหลดรูปสลิป ระบบจะส่งสลิปไปตรวจสอบผ่านบริการตรวจสลิปที่ตั้งค่าไว้บนเซิร์ฟเวอร์ ก่อนเพิ่มเครดิตเข้าบัญชี',
  },
  {
    question: 'ถอนเครดิตทำงานแบบไหน?',
    answer: 'ไปที่หน้ากระเป๋าเงิน กดถอนเครดิต ใส่จำนวนที่ต้องการถอน ระบบจะหักเครดิตและสร้างรายการถอนสถานะรอดำเนินการ เพื่อให้ผู้ดูแลระบบตรวจสอบต่อ',
  },
  {
    question: 'สร้างห้องเดิมพันแล้วเงินหายไปไหน?',
    answer: 'เมื่อสร้างห้อง ระบบจะล็อกเครดิตของเจ้าของห้องไว้ใน escrow ทันที หากยกเลิกห้องตอนยังไม่มีผู้เข้าร่วม ระบบจะคืนเครดิตให้',
  },
  {
    question: 'เข้าร่วมห้องต้องมีเครดิตเท่าไร?',
    answer: 'ต้องมีเครดิตอย่างน้อยเท่าจำนวนเดิมพันของห้อง เมื่อเข้าร่วมสำเร็จ ระบบจะล็อกเครดิตของผู้เข้าร่วมไว้ใน escrow เช่นเดียวกับเจ้าของห้อง',
  },
  {
    question: 'หลังแข่งจบต้องยืนยันผลอย่างไร?',
    answer: 'ผู้เล่นในห้องเข้าไปที่หน้ารายละเอียดห้องแล้วส่งผล ชนะหรือแพ้ หากผลของทั้งสองฝ่ายตรงกัน ระบบจะจ่ายเครดิตให้ผู้ชนะโดยอัตโนมัติ',
  },
  {
    question: 'ถ้าผลการแข่งขันไม่ตรงกันจะเกิดอะไรขึ้น?',
    answer: 'ห้องจะเข้าสู่สถานะข้อพิพาท ผู้เล่นควรอัปโหลดหลักฐานในหน้าห้อง เช่น รูปสกอร์หรือข้อมูลที่เกี่ยวข้อง เพื่อให้แอดมินใช้ตรวจสอบและตัดสิน',
  },
  {
    question: 'อัปโหลดหลักฐานหรือรูปโปรไฟล์รองรับไฟล์แบบไหน?',
    answer: 'ระบบอัปโหลดหลักรับเฉพาะไฟล์รูปภาพ ขนาดไม่เกิน 5MB และตรวจชนิดไฟล์จริงก่อนบันทึก รองรับรูปมาตรฐานเช่น PNG, JPG, GIF และ WebP',
  },
  {
    question: 'ดูประวัติย้อนหลังได้จากที่ไหน?',
    answer: 'ประวัติการเล่นดูได้ที่หน้า ประวัติการเล่น ส่วนรายการเครดิต เติม ถอน ล็อกเงิน คืนเงิน และรับรางวัล ดูได้ที่หน้ากระเป๋าเงิน',
  },
];

const statusItems = [
  { status: 'รอผู้เล่น', detail: 'ห้องเพิ่งสร้างและกำลังรอผู้เล่นอีกฝ่ายเข้าร่วม' },
  { status: 'พร้อมแข่ง', detail: 'ผู้เล่นครบแล้ว เจ้าของห้องสามารถเริ่มการแข่งขันได้' },
  { status: 'กำลังแข่ง', detail: 'การแข่งขันเริ่มแล้ว ผู้เล่นควรเล่นตามกติกาที่ตกลงกัน' },
  { status: 'รอยืนยันผล', detail: 'มีการส่งผลแล้วและกำลังรออีกฝ่ายยืนยันหรือระบบสรุปผล' },
  { status: 'มีข้อพิพาท', detail: 'ผลไม่ตรงกัน ต้องใช้หลักฐานและการตัดสินจากแอดมิน' },
  { status: 'สำเร็จ', detail: 'ระบบสรุปผลและโอนเครดิตให้ผู้ชนะแล้ว' },
];

export default function HelpPage() {
  return (
    <div className="page-shell help-page">
      <div className="page-header help-hero">
        <div>
          <h1 className="page-title">❓ ช่วยเหลือ / FAQ</h1>
          <p className="page-subtitle">
            คู่มือใช้งานตามระบบจริงของ E-Football Center: เครดิต ห้องเดิมพัน escrow หลักฐาน และข้อพิพาท
          </p>
        </div>
        <Link to="/find-room" className="btn btn-primary">เริ่มหาห้องเดิมพัน</Link>
      </div>

      <div className="help-quick-grid">
        {quickActions.map((action) => (
          <Link key={action.to} to={action.to} className="help-action-card">
            <span className="help-action-icon">{action.icon}</span>
            <span>
              <strong>{action.label}</strong>
              <small>{action.desc}</small>
            </span>
          </Link>
        ))}
      </div>

      <div className="help-layout">
        <section className="card help-section">
          <div className="card-header">
            <h2 className="card-title">คำถามที่พบบ่อย</h2>
          </div>
          <div className="faq-list">
            {faqItems.map((item) => (
              <article key={item.question} className="faq-item">
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </article>
            ))}
          </div>
        </section>

        <aside className="help-side">
          <div className="card help-section">
            <h2 className="card-title">สถานะห้องหมายถึงอะไร</h2>
            <div className="status-help-list">
              {statusItems.map((item) => (
                <div key={item.status} className="status-help-item">
                  <strong>{item.status}</strong>
                  <p>{item.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card help-section help-note">
            <h2 className="card-title">ข้อมูลสำคัญ</h2>
            <p>
              หากเกิดข้อพิพาท ให้เก็บหลักฐานในหน้าห้องให้ครบก่อนรอแอดมินตรวจสอบ
              ข้อมูลห้อง แชท หลักฐาน และธุรกรรมจะถูกใช้ประกอบการตัดสิน
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
