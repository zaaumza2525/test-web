import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFilePart(str, fallback = 'bill') {
  const cleaned = String(str || '')
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || fallback;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error('Missing image source'));
      return;
    }
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = async () => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Proceed cleanly even if decode rejects on already-loaded image
        }
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r, topOnly = false) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  if (topOnly) {
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
  } else {
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  }
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const words = raw.split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        let slice = '';
        for (const ch of word) {
          if (ctx.measureText(slice + ch).width <= maxWidth) {
            slice += ch;
          } else {
            lines.push(slice);
            slice = ch;
          }
        }
        current = slice;
      }
    }
    if (lines.length >= maxLines) break;
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (last.length > 3 && ctx.measureText(`${last}...`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}...`;
  }

  return lines.slice(0, maxLines);
}

/**
 * Generate a crisp PNG payment card containing the user's amount, venue/payer details, and QR code.
 * Supports direct download or returning a File for Web Share API.
 */
export async function generatePaymentQrCardPng({
  venueName,
  dateLabel,
  payerName,
  memberLabel,
  amountText,
  drinks = [],
  qrImageSrc,
  download = true,
}) {
  if (!qrImageSrc) {
    throw new Error('ยังไม่มีรูป QR Code สำหรับสร้างรูปภาพ');
  }

  const qrImg = await loadImage(qrImageSrc);

  const canvasW = 900;
  const outerPad = 40;
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = canvasW - outerPad * 2;
  const bannerH = 132;
  const amountBoxH = 148;
  const qrFrameSize = 540;
  const fontStack = "Inter, 'Noto Sans Thai', 'Sarabun', system-ui, -apple-system, sans-serif";

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  mCtx.font = `500 22px ${fontStack}`;
  const drinksText =
    Array.isArray(drinks) && drinks.length > 0
      ? `รายการ: ${drinks
          .map((d) => `${d.label}${d.qty > 1 ? `×${d.qty}` : ''}`)
          .join(', ')}`
      : '';
  const drinkLines = drinksText ? wrapCanvasText(mCtx, drinksText, cardW - 96, 3) : [];
  const drinkSectionH = drinkLines.length > 0 ? drinkLines.length * 30 + 22 : 0;

  const footerH = 74;
  const cardH = bannerH + 28 + amountBoxH + 28 + qrFrameSize + 20 + drinkSectionH + footerH;
  const canvasH = cardH + outerPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');

  // Outer backdrop
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle card shadow + white card container
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.stroke();

  // Top Navy Banner
  ctx.fillStyle = '#0F172A';
  drawRoundedRect(ctx, cardX, cardY, cardW, bannerH, 32, true);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 32px ${fontStack}`;
  ctx.fillText(`QR รับเงิน · ${venueName || 'วงร้านเหล้า'}`, canvasW / 2, cardY + 56, cardW - 64);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 22px ${fontStack}`;
  const subParts = [dateLabel, payerName ? `โอนให้ ${payerName}` : ''].filter(Boolean);
  ctx.fillText(subParts.join(' · '), canvasW / 2, cardY + 98, cardW - 64);

  // Highlighted Amount Box
  const amtBoxX = cardX + 36;
  const amtBoxY = cardY + bannerH + 28;
  const amtBoxW = cardW - 72;
  ctx.fillStyle = '#ECFDF5';
  drawRoundedRect(ctx, amtBoxX, amtBoxY, amtBoxW, amountBoxH, 22);
  ctx.fill();
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = `600 24px ${fontStack}`;
  ctx.fillText(
    memberLabel ? `ยอดที่ ${memberLabel} ต้องจ่าย` : 'ยอดโอนต่อคน',
    canvasW / 2,
    amtBoxY + 46,
    amtBoxW - 40
  );

  ctx.fillStyle = '#059669';
  ctx.font = `800 58px ${fontStack}`;
  ctx.fillText(`฿${amountText}`, canvasW / 2, amtBoxY + 114, amtBoxW - 40);

  // QR Image Frame (preserve full natural aspect ratio, never cropped)
  const qrFrameX = (canvasW - qrFrameSize) / 2;
  const qrFrameY = amtBoxY + amountBoxH + 28;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, 24);
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  const innerPad = 24;
  const maxQrDim = qrFrameSize - innerPad * 2;
  const natW = qrImg.naturalWidth || qrImg.width || 1;
  const natH = qrImg.naturalHeight || qrImg.height || 1;
  const scale = Math.min(maxQrDim / natW, maxQrDim / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const drawX = qrFrameX + (qrFrameSize - drawW) / 2;
  const drawY = qrFrameY + (qrFrameSize - drawH) / 2;
  ctx.drawImage(qrImg, drawX, drawY, drawW, drawH);

  // Optional Drinks Summary
  let nextY = qrFrameY + qrFrameSize + 24;
  if (drinkLines.length > 0) {
    ctx.fillStyle = '#475569';
    ctx.font = `500 21px ${fontStack}`;
    drinkLines.forEach((line, idx) => {
      ctx.fillText(line, canvasW / 2, nextY + 22 + idx * 30, cardW - 80);
    });
    nextY += drinkSectionH;
  }

  // Footer
  ctx.fillStyle = '#64748B';
  ctx.font = `600 21px ${fontStack}`;
  ctx.fillText(
    payerName ? `สแกน QR เพื่อโอนเงินให้ ${payerName}` : 'สแกน QR เพื่อชำระเงิน',
    canvasW / 2,
    nextY + 28,
    cardW - 80
  );

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('สร้างไฟล์รูปไม่สำเร็จ'))),
      'image/png'
    );
  });

  const safeMember = sanitizeFilePart(memberLabel || 'everyone', 'member');
  const safeAmt = sanitizeFilePart(String(amountText || '0').replace(/,/g, ''), '0');
  const filename = `QR-${safeMember}-${safeAmt}baht.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  if (download) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return { blob, file, filename };
}

async function normalizeImageToJpeg(src) {
  const img = await loadImage(src);
  const maxDim = 1400;
  let w = img.naturalWidth || img.width || 800;
  let h = img.naturalHeight || img.height || 1000;
  if (w > maxDim || h > maxDim) {
    const ratio = Math.min(maxDim / w, maxDim / h);
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  try {
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
      format: 'JPEG',
      width: w,
      height: h,
    };
  } catch (err) {
    if (typeof src === 'string' && /^data:image\/(jpeg|jpg);/i.test(src)) {
      return { dataUrl: src, format: 'JPEG', width: w, height: h };
    }
    if (typeof src === 'string' && /^data:image\/png;/i.test(src)) {
      return { dataUrl: src, format: 'PNG', width: w, height: h };
    }
    throw err;
  }
}

/**
 * Export a Thai restaurant cash receipt style PDF ("บิลเงินสด") fitted cleanly to the PDF borders.
 * QR and slip images are rendered directly via jsPDF addImage() so they never appear blank on iOS Safari.
 */
export async function exportBarSplitPdf({
  group,
  calc,
  ownerName,
  ownerQrImage,
  formatMoney,
  formatThaiDateLabel,
}) {
  const payerName = group.payerName || ownerName || '-';
  const dateLabel = formatThaiDateLabel(group.date);
  const qrSrc = group.payerQrImage || ownerQrImage || '';
  const slips = Array.isArray(group.slips) ? group.slips : [];
  const items = Array.isArray(group.items) ? group.items : [];
  const hasMembers = calc.members.length > 0;
  const activeCats = Array.isArray(calc.activeCategoryBreakdown)
    ? calc.activeCategoryBreakdown
    : [];

  const offscreen = document.createElement('div');
  offscreen.style.cssText =
    'position:fixed;left:-10000px;top:0;width:440px;background:#ffffff;color:#0f172a;font-family:Inter,system-ui,-apple-system,sans-serif;z-index:-1;';
  document.body.appendChild(offscreen);

  const renderReceiptCanvas = async (html) => {
    const block = document.createElement('div');
    block.style.cssText =
      'width:440px;padding:12px 14px;background:#ffffff;color:#0f172a;box-sizing:border-box;font-family:Inter,system-ui,-apple-system,sans-serif;line-height:1.4;';
    block.innerHTML = html;
    offscreen.innerHTML = '';
    offscreen.appendChild(block);
    return html2canvas(block, {
      scale: 3,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });
  };

  try {
    const pageW = 110;
    const pad = 3;
    const usableW = pageW - pad * 2;

    const memberNameMap = {};
    calc.members.forEach((m) => {
      memberNameMap[m.id] = m.name;
    });

    // Itemized Receipt Rows
    const itemsRowsHtml =
      items.length > 0
        ? items
            .map((it) => {
              const qty =
                Number.isFinite(Number(it.qty)) && Number(it.qty) >= 1
                  ? Math.round(Number(it.qty))
                  : 1;
              const unitPrice =
                Number.isFinite(Number(it.unitPrice)) && Number(it.unitPrice) > 0
                  ? Number(it.unitPrice)
                  : Number(it.amount) || 0;
              const total = unitPrice * qty;
              const catDisplay =
                it.category === 'other'
                  ? (it.customCategory || '').trim() || 'อื่นๆ'
                  : {
                      liquor: 'ค่าเหล้า',
                      mixer: 'มิกเซอร์',
                      beer: 'เบียร์',
                      cocktail: 'ค็อกเทล',
                      bucket: 'บัคเก็ต',
                    }[it.category] || 'ค่าเหล้า';
              const consumerNames =
                Array.isArray(it.consumers) && it.consumers.length > 0
                  ? it.consumers.map((cid) => memberNameMap[cid]).filter(Boolean)
                  : [];
              const whoText =
                consumerNames.length > 0 ? consumerNames.join(', ') : `ทุกคน (${calc.people} คน)`;
              return `
                <div style="padding:5px 0;border-bottom:1px dotted #e2e8f0;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div style="flex:1;min-width:0;font-size:13px;font-weight:700;color:#0f172a;word-break:break-word;">
                      ${escapeHtml(it.label || catDisplay)}
                    </div>
                    <div style="width:42px;text-align:right;font-size:12px;font-weight:600;color:#334155;white-space:nowrap;">
                      ×${qty}
                    </div>
                    <div style="width:82px;text-align:right;font-size:13px;font-weight:700;color:#0f172a;white-space:nowrap;">
                      ฿${escapeHtml(formatMoney(total))}
                    </div>
                  </div>
                  <div style="font-size:10.5px;color:#64748b;margin-top:2px;">
                    ${escapeHtml(catDisplay)} · ฿${escapeHtml(formatMoney(unitPrice))}/หน่วย · คนหาร: ${escapeHtml(whoText)}
                  </div>
                </div>`;
            })
            .join('')
        : `<div style="padding:8px 0;text-align:center;font-size:12px;color:#64748b;">ไม่มีรายการค่าใช้จ่าย</div>`;

    // Non-Zero Category Subtotals
    const catSubtotalHtml =
      activeCats.length > 0
        ? `
          <div style="border-top:1.5px dashed #94a3b8;margin:8px 0;padding-top:7px;">
            <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">สรุปเฉพาะหมวดที่มียอด</div>
            ${activeCats
              .map(
                (cat) => `
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#334155;padding:1.5px 0;">
                <span>${escapeHtml(cat.label)}</span>
                <span style="font-weight:600;color:#0f172a;">฿${escapeHtml(formatMoney(cat.total))}</span>
              </div>`
              )
              .join('')}
          </div>`
        : '';

    // Paid / Unpaid summary lines
    const payingCount = calc.payingMembersCount ?? calc.members.length;
    const statusLinesHtml = hasMembers
      ? `
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:#047857;margin-top:4px;">
          <span>โอนแล้ว (${calc.paidCount}/${payingCount} คน)</span>
          <span style="font-weight:700;">฿${escapeHtml(formatMoney(calc.paidTotal))}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#b45309;margin-top:2px;">
          <span>ยอดค้างจ่าย (${calc.unpaidMembers.length} คน)</span>
          <span style="font-weight:700;">฿${escapeHtml(formatMoney(calc.unpaidTotal))}</span>
        </div>`
      : `
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#047857;margin-top:4px;">
          <span>เฉลี่ยต่อคน (${calc.people} คน)</span>
          <span style="font-weight:700;">฿${escapeHtml(formatMoney(calc.perPerson))}</span>
        </div>`;

    // Per-Person Transfer Breakdown
    const memberRowsHtml = hasMembers
      ? calc.perMemberList
          .map((m, idx) => {
            const ownDrinks =
              m.drinks.length > 0
                ? m.drinks.map((d) => `${d.label}${d.qty > 1 ? `×${d.qty}` : ''}`).join(', ')
                : 'ไม่มีรายการ';
            const treatNotes =
              Array.isArray(m.treatingList) && m.treatingList.length > 0
                ? m.treatingList
                    .map((tr) => `+ เลี้ยง ${tr.memberName} (฿${formatMoney(tr.amount)})`)
                    .join(', ')
                : '';
            const detailText = m.treatedByName
              ? `${ownDrinks} (ย้ายยอด ฿${formatMoney(m.ownTotal)} ไปที่ ${m.treatedByName})`
              : [ownDrinks, treatNotes].filter(Boolean).join(' · ');

            const statusBadge = m.treatedByName
              ? `<span style="display:inline-block;padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:#f3e8ff;color:#6b21a8;border:1px solid #d8b4fe;">${escapeHtml(m.treatedByName)} เลี้ยง</span>`
              : m.paid
              ? `<span style="display:inline-block;padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:#d1fae5;color:#065f46;border:1px solid #a7f3d0;">โอนแล้ว ✓</span>`
              : `<span style="display:inline-block;padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:#fef3c7;color:#92400e;border:1px solid #fde68a;">ยังไม่โอน</span>`;

            const amtColor = m.treatedByName ? '#7e22ce' : m.paid ? '#64748b' : '#059669';

            return `
              <div style="padding:6px 0;border-bottom:1px dotted #e2e8f0;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;">
                    <span style="font-size:12.5px;font-weight:700;color:#0f172a;">${idx + 1}. ${escapeHtml(m.name)}</span>
                    ${statusBadge}
                  </div>
                  <div style="font-size:13.5px;font-weight:800;color:${amtColor};white-space:nowrap;">
                    ฿${escapeHtml(formatMoney(m.total))}
                  </div>
                </div>
                <div style="font-size:10.5px;color:#475569;margin-top:2px;word-break:break-word;">
                  ${escapeHtml(detailText)}
                </div>
              </div>`;
          })
          .join('')
      : `
        <div style="padding:8px 10px;border-radius:8px;background:#ecfdf5;border:1px solid #a7f3d0;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#065f46;">ยอดโอนต่อคน (${calc.people} คน)</div>
            <div style="font-size:10.5px;color:#047857;">โอนเข้าบัญชี: ${escapeHtml(payerName)}</div>
          </div>
          <div style="font-size:16px;font-weight:800;color:#059669;">฿${escapeHtml(formatMoney(calc.perPerson))}</div>
        </div>`;

    // Pre-normalize QR image BEFORE generating receipt layout (never rendered via html2canvas)
    let qrNorm = null;
    if (qrSrc) {
      try {
        qrNorm = await normalizeImageToJpeg(qrSrc);
      } catch {
        qrNorm = null;
      }
    }

    const qrHeadingHtml = qrNorm
      ? `
        <div style="border-top:1.5px dashed #94a3b8;margin-top:8px;padding-top:9px;text-align:center;">
          <div style="font-size:13px;font-weight:800;color:#0f172a;">QR Code รับเงิน · โอนให้ ${escapeHtml(payerName)}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px;">
            ${escapeHtml(group.venueName || 'วงร้านเหล้า')} · ยอดรวม ฿${escapeHtml(formatMoney(calc.total))} · ${
              hasMembers ? `ค้างจ่าย ฿${escapeHtml(formatMoney(calc.unpaidTotal))}` : `คนละ ฿${escapeHtml(formatMoney(calc.perPerson))}`
            }
          </div>
        </div>`
      : '';

    const topHtml = `
      <div>
        <div style="text-align:center;padding-bottom:8px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.6px;color:#475569;">บิลเงินสด · สรุปหารร้านเหล้า</div>
          <div style="font-size:21px;font-weight:800;color:#0f172a;margin-top:2px;">${escapeHtml(group.venueName || 'วงร้านเหล้า')}</div>
        </div>

        <div style="border-top:1.5px dashed #94a3b8;padding:7px 0;font-size:11.5px;color:#334155;">
          <div style="display:flex;justify-content:space-between;padding:1.5px 0;">
            <span style="color:#64748b;">วันที่</span>
            <span style="font-weight:600;color:#0f172a;">${escapeHtml(dateLabel)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;padding:1.5px 0;">
            <span style="color:#64748b;">จำนวนคน</span>
            <span style="font-weight:600;color:#0f172a;">${calc.people} คน</span>
          </div>
          <div style="display:flex;justify-content:space-between;padding:1.5px 0;">
            <span style="color:#64748b;">คนออกเงินก่อน</span>
            <span style="font-weight:700;color:#0f172a;">${escapeHtml(payerName)}</span>
          </div>
        </div>

        <div style="border-top:1.5px dashed #94a3b8;padding-top:7px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;color:#475569;padding-bottom:4px;border-bottom:1px solid #cbd5e1;">
            <span style="flex:1;">รายการค่าใช้จ่าย (${items.length})</span>
            <span style="width:42px;text-align:right;">จำนวน</span>
            <span style="width:82px;text-align:right;">รวม</span>
          </div>
          ${itemsRowsHtml}
        </div>

        ${catSubtotalHtml}

        <div style="border-top:2px solid #0f172a;margin-top:8px;padding-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <span style="font-size:14px;font-weight:800;color:#0f172a;">ยอดรวมทั้งโต๊ะ</span>
            <span style="font-size:20px;font-weight:900;color:#0f172a;">฿${escapeHtml(formatMoney(calc.total))}</span>
          </div>
          ${statusLinesHtml}
        </div>

        <div style="border-top:1.5px dashed #94a3b8;margin-top:9px;padding-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <span style="font-size:12.5px;font-weight:800;color:#0f172a;">ยอดที่ต้องโอนแยกรายคน</span>
            <span style="font-size:11px;color:#64748b;">โอนให้ ${escapeHtml(payerName)}</span>
          </div>
          ${memberRowsHtml}
        </div>

        ${qrHeadingHtml}
      </div>
    `;

    const footerHtml = `
      <div style="text-align:center;">
        ${
          qrNorm
            ? `<div style="font-size:11.5px;font-weight:600;color:#334155;margin-bottom:6px;">สแกน QR นี้เพื่อโอนเงินคืน ${escapeHtml(payerName)}</div>`
            : ''
        }
        <div style="border-top:1.5px dashed #94a3b8;padding-top:8px;font-size:11px;color:#64748b;font-weight:600;">
          ขอบคุณครับ · บิลสรุปหารร้านเหล้า
        </div>
      </div>
    `;

    const topCanvas = await renderReceiptCanvas(topHtml);
    const footerCanvas = await renderReceiptCanvas(footerHtml);

    const topH = (topCanvas.height * usableW) / topCanvas.width;
    const footerH = (footerCanvas.height * usableW) / footerCanvas.width;

    let qrDrawW = 0;
    let qrDrawH = 0;
    let qrBoxW = 0;
    let qrBoxH = 0;
    let qrSectionH = 0;

    if (qrNorm) {
      const maxQrW = 78;
      const maxQrH = 104;
      const fit = Math.min(maxQrW / qrNorm.width, maxQrH / qrNorm.height);
      qrDrawW = qrNorm.width * fit;
      qrDrawH = qrNorm.height * fit;
      qrBoxW = qrDrawW + 6;
      qrBoxH = qrDrawH + 6;
      qrSectionH = qrBoxH + 4;
    }

    const receiptPageH = Math.max(120, pad + topH + qrSectionH + footerH + pad);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [pageW, receiptPageH],
    });

    // Crisp white receipt page with fitted border
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageW, receiptPageH, 'F');
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(1.5, 1.5, pageW - 3, receiptPageH - 3, 2, 2, 'S');

    pdf.addImage(
      topCanvas.toDataURL('image/png'),
      'PNG',
      pad,
      pad,
      usableW,
      topH,
      undefined,
      'FAST'
    );

    if (qrNorm) {
      const qrBoxX = (pageW - qrBoxW) / 2;
      const qrBoxY = pad + topH + 1;
      pdf.setDrawColor(203, 213, 225);
      pdf.setFillColor(255, 255, 255);
      pdf.setLineWidth(0.35);
      pdf.roundedRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH, 2.5, 2.5, 'FD');
      pdf.addImage(
        qrNorm.dataUrl,
        qrNorm.format || 'JPEG',
        qrBoxX + 3,
        qrBoxY + 3,
        qrDrawW,
        qrDrawH,
        undefined,
        'FAST'
      );
    }

    pdf.addImage(
      footerCanvas.toDataURL('image/png'),
      'PNG',
      pad,
      pad + topH + qrSectionH,
      usableW,
      footerH,
      undefined,
      'FAST'
    );

    // Receipt-width Slip / Bill Attachment Pages (drawn directly via pdf.addImage)
    if (slips.length > 0) {
      for (let i = 0; i < slips.length; i += 1) {
        const slip = slips[i];
        let norm = null;
        try {
          norm = await normalizeImageToJpeg(slip.image);
        } catch {
          norm = null;
        }
        if (!norm) continue;

        const headerHtml = `
          <div style="text-align:center;border-bottom:1.5px dashed #94a3b8;padding-bottom:7px;">
            <div style="font-size:12.5px;font-weight:800;color:#0f172a;">สลิป / บิลประกอบ #${i + 1} จาก ${slips.length}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(group.venueName || 'วงร้านเหล้า')} · ${escapeHtml(dateLabel)}</div>
          </div>
        `;
        const hCanvas = await renderReceiptCanvas(headerHtml);
        const hH = (hCanvas.height * usableW) / hCanvas.width;

        const maxSlipW = usableW - 4;
        const maxSlipH = 160;
        const fitScale = Math.min(maxSlipW / norm.width, maxSlipH / norm.height);
        const drawW = norm.width * fitScale;
        const drawH = norm.height * fitScale;
        const slipPageH = Math.max(90, pad + hH + 3 + drawH + 8 + pad);

        pdf.addPage([pageW, slipPageH], 'portrait');
        pdf.setFillColor(255, 255, 255);
        pdf.rect(0, 0, pageW, slipPageH, 'F');
        pdf.setDrawColor(203, 213, 225);
        pdf.setLineWidth(0.35);
        pdf.roundedRect(1.5, 1.5, pageW - 3, slipPageH - 3, 2, 2, 'S');

        pdf.addImage(
          hCanvas.toDataURL('image/png'),
          'PNG',
          pad,
          pad,
          usableW,
          hH,
          undefined,
          'FAST'
        );

        const frameW = drawW + 4;
        const frameH = drawH + 4;
        const frameX = (pageW - frameW) / 2;
        const frameY = pad + hH + 2;
        pdf.setDrawColor(203, 213, 225);
        pdf.setFillColor(248, 250, 252);
        pdf.roundedRect(frameX, frameY, frameW, frameH, 2, 2, 'FD');

        pdf.addImage(
          norm.dataUrl,
          norm.format || 'JPEG',
          frameX + 2,
          frameY + 2,
          drawW,
          drawH,
          undefined,
          'FAST'
        );
      }
    }

    const safeVenue = sanitizeFilePart(group.venueName, 'bar-bill');
    const safeDate = sanitizeFilePart(group.date, 'bill');
    const filename = `สรุปหารเหล้า-${safeVenue}-${safeDate}.pdf`;
    pdf.save(filename);
    return { filename };
  } finally {
    if (offscreen.parentNode) {
      offscreen.parentNode.removeChild(offscreen);
    }
  }
}
