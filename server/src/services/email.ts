import nodemailer from 'nodemailer';

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const SMTP_SECURE = process.env.SMTP_SECURE === 'true';
const SMTP_FROM = process.env.SMTP_FROM || `"E-Football Center" <noreply@efootball.center>`;

let transporter: nodemailer.Transporter | null = null;

if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
  console.log(`✉️ Mail Service: Initialized with SMTP Host: ${SMTP_HOST}`);
} else {
  console.log('✉️ Mail Service: No SMTP credentials found in environment. Running in mock/development mode.');
}

/**
 * Sends a password reset email to the user
 */
export async function sendPasswordResetEmail(email: string, code: string): Promise<boolean> {
  if (!transporter) {
    console.log(`🔑 [PASSWORD RESET MOCK EMAIL] To: ${email} | Code: ${code}`);
    return false; // Returns false to indicate it was not sent via SMTP (run in mock mode)
  }

  const mailOptions = {
    from: SMTP_FROM,
    to: email,
    subject: '🔑 รีเซ็ตรหัสผ่านใหม่ - E-Football Center',
    html: `
      <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #0d1117; color: #c9d1d9; padding: 40px; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #30363d;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #58a6ff; margin: 0; font-size: 28px; font-weight: 800; letter-spacing: 0.5px;">E-FOOTBALL CENTER</h1>
          <p style="color: #8b949e; font-size: 14px; margin-top: 5px;">ระบบคนกลางเดิมพัน eFootball อัตโนมัติ 24 ชม.</p>
        </div>
        
        <hr style="border: 0; border-top: 1px solid #21262d; margin: 20px 0;" />
        
        <p style="font-size: 16px; line-height: 1.6; color: #e6edf3;">เรียน ผู้ใช้บริการ,</p>
        <p style="font-size: 16px; line-height: 1.6; color: #e6edf3;">คุณได้รับอีเมลนี้เนื่องจากมีความพยายามในการร้องขอการรีเซ็ตรหัสผ่านใหม่สำหรับบัญชีของคุณที่ลงทะเบียนไว้กับเรา</p>
        
        <div style="background-color: #161b22; border: 1px solid #30363d; border-radius: 12px; padding: 30px; text-align: center; margin: 30px 0;">
          <p style="font-size: 14px; color: #8b949e; margin: 0 0 10px 0; text-transform: uppercase; font-weight: bold; letter-spacing: 1px;">รหัสยืนยันการรีเซ็ตรหัสผ่าน (OTP)</p>
          <div style="font-size: 36px; font-weight: 800; color: #238636; letter-spacing: 6px; padding: 10px 0; font-family: monospace;">${code}</div>
          <p style="font-size: 13px; color: #8b949e; margin: 10px 0 0 0;">(รหัส OTP นี้จะมีอายุการใช้งาน 15 นาทีนับจากเวลาที่ร้องขอ)</p>
        </div>

        <p style="font-size: 14px; line-height: 1.6; color: #8b949e; background-color: rgba(240,185,11,0.05); border-left: 4px solid #f0b90b; padding: 12px; border-radius: 0 8px 8px 0;">
          <strong>คำเตือน:</strong> หากคุณไม่ได้เป็นผู้ส่งคำขอนี้ กรุณาเพิกเฉยต่ออีเมลฉบับนี้ บัญชีของคุณยังคงปลอดภัย
        </p>

        <hr style="border: 0; border-top: 1px solid #21262d; margin: 30px 0;" />
        
        <div style="text-align: center; font-size: 12px; color: #8b949e;">
          <p>© 2026 E-Football Center. All rights reserved.</p>
          <p style="margin-top: 5px;">นี่เป็นอีเมลอัตโนมัติ กรุณาอย่าตอบกลับอีเมลฉบับนี้</p>
        </div>
      </div>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`✉️ Email sent successfully to ${email}. Message ID: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error(`❌ Failed to send password reset email to ${email}:`, error);
    return false;
  }
}
