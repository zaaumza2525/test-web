import nodemailer from 'nodemailer';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildResetEmailHtml({ displayName, code }) {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px;">
      <h2 style="margin: 0 0 8px; color: #0f172a;">รีเซ็ตรหัสผ่าน Private Ledger</h2>
      <p style="color: #475569; font-size: 14px; line-height: 1.6;">
        สวัสดีคุณ <strong>${escapeHtml(displayName)}</strong>,<br/>
        คุณได้ขอรีเซ็ตรหัสผ่านสำหรับบัญชีบันทึกหนี้ส่วนตัว ใช้รหัสยืนยัน 6 หลักด้านล่างนี้ภายใน 15 นาที:
      </p>
      <div style="margin: 20px 0; padding: 16px; background: #eff6ff; border-radius: 12px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #1d4ed8;">
        ${escapeHtml(code)}
      </div>
      <p style="color: #94a3b8; font-size: 12px;">
        หากคุณไม่ได้เป็นผู้ส่งคำขอนี้ สามารถละเว้นอีเมลฉบับนี้ได้ทันที
      </p>
    </div>
  `;
}

function buildResetEmailText({ displayName, code }) {
  return [
    `สวัสดีคุณ ${displayName},`,
    '',
    `รหัสยืนยันสำหรับรีเซ็ตรหัสผ่าน Private Ledger ของคุณคือ: ${code}`,
    'กรุณาใช้รหัสนี้ภายใน 15 นาที',
    '',
    'หากคุณไม่ได้เป็นผู้ส่งคำขอนี้ สามารถละเว้นอีเมลฉบับนี้ได้ทันที',
  ].join('\n');
}

/**
 * Vercel Serverless Function: Send Password Reset OTP to User's Email
 * Priority 1: Gmail SMTP via nodemailer (GMAIL_USER + GMAIL_APP_PASSWORD — free, no custom domain needed)
 * Priority 2: Resend API (RESEND_API_KEY)
 * Otherwise falls back gracefully so users are never locked out.
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const { email, ownerName, resetCode } = req.body || {};
    const cleanEmail = String(email || '').trim();
    const code = String(resetCode || '').trim() || String(Math.floor(100000 + Math.random() * 900000));
    const displayName = String(ownerName || cleanEmail).trim() || cleanEmail;

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ ok: false, error: 'กรุณาระบุอีเมลให้ถูกต้อง' });
    }

    const subject = `[Private Ledger] รหัสยืนยันรีเซ็ตรหัสผ่าน: ${code}`;
    const html = buildResetEmailHtml({ displayName, code });
    const text = buildResetEmailText({ displayName, code });

    // Priority 1: Free Gmail SMTP (no custom domain needed)
    const gmailUser = String(process.env.GMAIL_USER || '').trim();
    const gmailPass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
    const fromName = String(process.env.RESET_FROM_NAME || 'Private Ledger').trim();

    if (gmailUser && gmailPass) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: gmailUser,
            pass: gmailPass,
          },
        });
        await transporter.sendMail({
          from: `${fromName} <${gmailUser}>`,
          to: cleanEmail,
          subject,
          text,
          html,
        });
        return res.status(200).json({
          ok: true,
          delivery: 'email',
          provider: 'gmail',
          message: `ส่งรหัสยืนยันไปที่ ${cleanEmail} เรียบร้อยแล้ว`,
        });
      } catch (smtpErr) {
        return res.status(200).json({
          ok: true,
          delivery: 'fallback',
          provider: 'gmail',
          resetCode: code,
          message: 'ส่งอีเมลผ่าน Gmail ไม่สำเร็จ แสดงรหัสยืนยันสำรองให้แทน',
          detail: String(smtpErr?.message || '').slice(0, 140),
        });
      }
    }

    // Priority 2: Resend HTTP API
    const resendKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESET_FROM_EMAIL || 'Private Ledger <onboarding@resend.dev>';

    if (resendKey) {
      const mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [cleanEmail],
          subject,
          html,
        }),
      });

      if (mailRes.ok) {
        return res.status(200).json({
          ok: true,
          delivery: 'email',
          provider: 'resend',
          message: `ส่งรหัสยืนยันไปที่ ${cleanEmail} เรียบร้อยแล้ว`,
        });
      }
      const errText = await mailRes.text().catch(() => '');
      return res.status(200).json({
        ok: true,
        delivery: 'fallback',
        provider: 'resend',
        resetCode: code,
        message: `ส่งอีเมลผ่านเซิร์ฟเวอร์ไม่สำเร็จ (${mailRes.status}) แสดงรหัสยืนยันสำรองให้แทน`,
        detail: errText.slice(0, 120),
      });
    }

    return res.status(200).json({
      ok: true,
      delivery: 'fallback',
      resetCode: code,
      message: `ระบบยังไม่ได้ตั้งค่า GMAIL_USER / GMAIL_APP_PASSWORD บนเซิร์ฟเวอร์ แสดงรหัสยืนยันสำหรับ ${cleanEmail} ให้ใช้งานได้ทันที`,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Failed to process reset email',
    });
  }
}
