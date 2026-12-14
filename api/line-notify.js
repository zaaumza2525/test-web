/**
 * Vercel Serverless Function: LINE Messaging API Push Notification Proxy
 * Endpoint: POST /api/line-notify
 * Sends a rich Flex Message (or text fallback) for Slip Verification / Debt Ledger updates.
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const {
      channelAccessToken,
      targetId,
      mode = 'slip', // 'slip' | 'test'
      payload = {},
    } = req.body || {};

    const token = String(channelAccessToken || process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
    const to = String(targetId || process.env.LINE_TARGET_ID || '').trim();

    if (!token) {
      return res.status(400).json({ ok: false, error: 'กรุณาระบุ LINE Channel Access Token' });
    }
    if (!to) {
      return res.status(400).json({ ok: false, error: 'กรุณาระบุ LINE User ID หรือ Group ID ปลายทาง' });
    }

    let messages;

    if (mode === 'test') {
      messages = [
        {
          type: 'flex',
          altText: 'ทดสอบการแจ้งเตือนจาก Private Ledger สำเร็จ',
          contents: {
            type: 'bubble',
            size: 'kilo',
            header: {
              type: 'box',
              layout: 'vertical',
              backgroundColor: '#06C755',
              paddingAll: '14px',
              contents: [
                {
                  type: 'text',
                  text: 'LINE MINI APP · PRIVATE LEDGER',
                  color: '#FFFFFF',
                  size: 'xxs',
                  weight: 'bold',
                },
                {
                  type: 'text',
                  text: 'เชื่อมต่อแจ้งเตือนสำเร็จ',
                  color: '#FFFFFF',
                  size: 'md',
                  weight: 'bold',
                  margin: 'xs',
                },
              ],
            },
            body: {
              type: 'box',
              layout: 'vertical',
              spacing: 'sm',
              contents: [
                {
                  type: 'text',
                  text: 'ระบบตรวจสลิปและบัญชีหนี้พร้อมส่งแจ้งเตือนเข้า LINE ของคุณแล้ว',
                  size: 'sm',
                  color: '#334155',
                  wrap: true,
                },
                {
                  type: 'text',
                  text: `เวลาทดสอบ: ${payload.timestamp || new Date().toLocaleString('th-TH')}`,
                  size: 'xs',
                  color: '#64748B',
                  margin: 'sm',
                },
              ],
            },
          },
        },
      ];
    } else {
      const isOut = payload.direction === 'transfer_out';
      const headerBg = isOut ? '#E11D48' : '#059669';
      const dirLabel = isOut ? 'เราโอนออกให้คนอื่น' : 'คนอื่นโอนเข้ามาให้';
      const statusLabel = payload.verified ? 'ตรวจสลิปแล้ว' : 'บันทึกรายการแล้ว';
      const amountStr = `฿${payload.amountFormatted || payload.amount || '0.00'}`;

      const rows = [
        { label: 'คู่รายการ', value: payload.personName || '-' },
        { label: 'ประเภท', value: dirLabel },
        { label: 'ธนาคาร', value: payload.bankName || 'ไม่ระบุ' },
        { label: 'วันเวลา', value: `${payload.date || '-'} ${payload.time || ''}`.trim() },
      ];
      if (payload.qrRef) {
        rows.push({ label: 'เลขอ้างอิง', value: String(payload.qrRef).slice(0, 28) });
      }
      if (payload.netBalanceText) {
        rows.push({ label: 'ยอดคงเหลือล่าสุด', value: payload.netBalanceText });
      }

      messages = [
        {
          type: 'flex',
          altText: `${statusLabel}: ${payload.personName || ''} ${amountStr}`,
          contents: {
            type: 'bubble',
            size: 'kilo',
            header: {
              type: 'box',
              layout: 'vertical',
              backgroundColor: headerBg,
              paddingAll: '14px',
              contents: [
                {
                  type: 'text',
                  text: statusLabel,
                  color: '#FFFFFF',
                  size: 'xs',
                  weight: 'bold',
                },
                {
                  type: 'text',
                  text: amountStr,
                  color: '#FFFFFF',
                  size: 'xxl',
                  weight: 'bold',
                  margin: 'xs',
                },
              ],
            },
            body: {
              type: 'box',
              layout: 'vertical',
              spacing: 'sm',
              contents: rows.map((r) => ({
                type: 'box',
                layout: 'baseline',
                spacing: 'sm',
                contents: [
                  {
                    type: 'text',
                    text: r.label,
                    color: '#64748B',
                    size: 'xs',
                    flex: 2,
                  },
                  {
                    type: 'text',
                    text: String(r.value),
                    color: '#0F172A',
                    size: 'xs',
                    weight: 'bold',
                    align: 'end',
                    flex: 3,
                    wrap: true,
                  },
                ],
              })),
            },
          },
        },
      ];
    }

    const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ to, messages }),
    });

    const rawText = await lineRes.text();
    let parsed = {};
    try {
      parsed = rawText ? JSON.parse(rawText) : {};
    } catch {
      parsed = { raw: rawText };
    }

    if (!lineRes.ok) {
      return res.status(lineRes.status).json({
        ok: false,
        error: parsed.message || `LINE API ตอบกลับสถานะ ${lineRes.status}`,
        details: parsed,
      });
    }

    return res.status(200).json({ ok: true, message: 'ส่งแจ้งเตือนผ่าน LINE สำเร็จ' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ LINE Messaging API',
    });
  }
}
