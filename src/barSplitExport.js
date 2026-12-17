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
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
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

  // Measure drink summary lines first so canvas height fits cleanly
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

  // QR Image Frame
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
  const scale = Math.min(maxQrDim / (qrImg.width || 1), maxQrDim / (qrImg.height || 1));
  const drawW = (qrImg.width || maxQrDim) * scale;
  const drawH = (qrImg.height || maxQrDim) * scale;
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
  let w = img.width || 800;
  let h = img.height || 1000;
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
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.88),
    width: w,
    height: h,
  };
}

async function waitForImagesLoaded(container) {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.onload = () => resolve();
          img.onerror = () => resolve();
        })
    )
  );
}

function chunkArray(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

/**
 * Export a readable, Thai-safe PDF report with non-zero categories, per-person breakdown,
 * payer QR code, and attached slip images cleanly laid out across A4 pages.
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
  const hasMembers = calc.members.length > 0;
  const activeCats = Array.isArray(calc.activeCategoryBreakdown)
    ? calc.activeCategoryBreakdown
    : [];

  const offscreen = document.createElement('div');
  offscreen.style.cssText =
    'position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;color:#0f172a;font-family:Inter,system-ui,-apple-system,sans-serif;z-index:-1;';
  document.body.appendChild(offscreen);

  const renderBlockCanvas = async (html) => {
    const block = document.createElement('div');
    block.style.cssText =
      'width:794px;padding:18px 24px;background:#ffffff;color:#0f172a;box-sizing:border-box;font-family:Inter,system-ui,-apple-system,sans-serif;';
    block.innerHTML = html;
    offscreen.innerHTML = '';
    offscreen.appendChild(block);
    await waitForImagesLoaded(block);
    return html2canvas(block, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });
  };

  try {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const margin = 10;
    const usableW = 190;
    const maxY = 287;
    let cursorY = margin;

    const placeCanvasBlock = (canvas, forceNewPage = false) => {
      const imgW = usableW;
      const imgH = (canvas.height * usableW) / canvas.width;
      if (forceNewPage || (cursorY > margin && cursorY + imgH > maxY)) {
        pdf.addPage();
        cursorY = margin;
      }
      const dataUrl = canvas.toDataURL('image/png');
      pdf.addImage(dataUrl, 'PNG', margin, cursorY, imgW, imgH, undefined, 'FAST');
      cursorY += imgH + 3.5;
    };

    // 1. Header + KPI Summary + Non-Zero Category Breakdown
    const catHtml =
      activeCats.length > 0
        ? `
        <div style="margin-top:14px;">
          <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:8px;">สรุปเฉพาะหมวดที่มียอดค่าใช้จ่าย</div>
          <div style="display:grid;grid-template-columns:repeat(${Math.min(3, activeCats.length)},1fr);gap:8px;">
            ${activeCats
              .map(
                (cat) => `
              <div style="border:1px solid #e2e8f0;background:#f8fafc;border-radius:10px;padding:10px 12px;">
                <div style="font-size:11px;font-weight:600;color:#475569;">${escapeHtml(cat.label)}</div>
                <div style="font-size:16px;font-weight:700;color:#0f172a;margin-top:3px;">฿${escapeHtml(formatMoney(cat.total))}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>`
        : '';

    const kpi2Title = hasMembers
      ? `โอนแล้ว (${calc.paidCount}/${calc.payingMembersCount ?? calc.members.length} คน)`
      : `เฉลี่ยต่อคน (${calc.people} คน)`;
    const kpi2Val = hasMembers ? formatMoney(calc.paidTotal) : formatMoney(calc.perPerson);
    const kpi3Title = hasMembers
      ? `ยอดที่ยังไม่ได้จ่าย (${calc.unpaidMembers.length} คน)`
      : 'สลิป / บิลประกอบ';
    const kpi3Val = hasMembers
      ? `฿${formatMoney(calc.unpaidTotal)}`
      : `${slips.length} ใบ`;

    const headerHtml = `
      <div style="border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
        <div style="background:#0f172a;color:#ffffff;padding:18px 20px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
          <div>
            <div style="font-size:11px;color:#94a3b8;font-weight:600;letter-spacing:0.4px;">สรุปบิลหารร้านเหล้า</div>
            <div style="font-size:22px;font-weight:700;margin-top:3px;">${escapeHtml(group.venueName || 'วงร้านเหล้า')}</div>
            <div style="font-size:12px;color:#cbd5e1;margin-top:5px;">
              วันที่: ${escapeHtml(dateLabel)} · จำนวนคน: ${calc.people} คน · คนออกเงินก่อน: <strong style="color:#ffffff;">${escapeHtml(payerName)}</strong>
            </div>
          </div>
          <div style="text-align:right;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.15);border-radius:10px;padding:8px 12px;">
            <div style="font-size:10px;color:#cbd5e1;">ยอดรวมทั้งโต๊ะ</div>
            <div style="font-size:20px;font-weight:800;color:#34d399;">฿${escapeHtml(formatMoney(calc.total))}</div>
          </div>
        </div>
        <div style="padding:14px 18px;background:#ffffff;">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
            <div style="border:1px solid #e2e8f0;background:#f8fafc;border-radius:10px;padding:10px 12px;">
              <div style="font-size:11px;color:#64748b;font-weight:600;">ยอดรวมทั้งโต๊ะ</div>
              <div style="font-size:18px;font-weight:700;color:#0f172a;margin-top:3px;">฿${escapeHtml(formatMoney(calc.total))}</div>
            </div>
            <div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:10px;padding:10px 12px;">
              <div style="font-size:11px;color:#047857;font-weight:600;">${escapeHtml(kpi2Title)}</div>
              <div style="font-size:18px;font-weight:700;color:#059669;margin-top:3px;">฿${escapeHtml(kpi2Val)}</div>
            </div>
            <div style="border:1px solid ${hasMembers ? '#fde68a' : '#e2e8f0'};background:${hasMembers ? '#fffbeb' : '#f8fafc'};border-radius:10px;padding:10px 12px;">
              <div style="font-size:11px;color:${hasMembers ? '#b45309' : '#64748b'};font-weight:600;">${escapeHtml(kpi3Title)}</div>
              <div style="font-size:18px;font-weight:700;color:${hasMembers ? '#d97706' : '#0f172a'};margin-top:3px;">${escapeHtml(kpi3Val)}</div>
            </div>
          </div>
          ${catHtml}
        </div>
      </div>
    `;
    placeCanvasBlock(await renderBlockCanvas(headerHtml), false);

    // 2. Per-Person Transfer Table (chunked cleanly so rows never split mid-line)
    if (hasMembers) {
      const memberChunks = chunkArray(calc.perMemberList, 12);
      for (let cIdx = 0; cIdx < memberChunks.length; cIdx += 1) {
        const chunk = memberChunks[cIdx];
        const rowsHtml = chunk
          .map((m, i) => {
            const globalNo = cIdx * 12 + i + 1;
            const ownDrinks =
              m.drinks.length > 0
                ? m.drinks
                    .map((d) => `${d.label}${d.qty > 1 ? `×${d.qty}` : ''}`)
                    .join(', ')
                : 'ไม่มีรายการ';
            const treatNotes =
              Array.isArray(m.treatingList) && m.treatingList.length > 0
                ? m.treatingList
                    .map((tr) => `+ เลี้ยง ${tr.memberName} (฿${formatMoney(tr.amount)})`)
                    .join(', ')
                : '';
            const drinksText = m.treatedByName
              ? `${ownDrinks} (ย้ายยอด ฿${formatMoney(m.ownTotal)} ไปที่ ${m.treatedByName})`
              : [ownDrinks, treatNotes].filter(Boolean).join(' · ');

            const badge = m.treatedByName
              ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;background:#f3e8ff;color:#6b21a8;border:1px solid #d8b4fe;">${escapeHtml(m.treatedByName)} เลี้ยง</span>`
              : m.paid
              ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;background:#d1fae5;color:#065f46;border:1px solid #a7f3d0;">โอนแล้ว ✓</span>`
              : `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;background:#fef3c7;color:#92400e;border:1px solid #fde68a;">ยังไม่โอน</span>`;

            const amountColor = m.treatedByName
              ? '#7e22ce'
              : m.paid
              ? '#64748b'
              : '#059669';

            return `
              <tr style="border-top:1px solid #e2e8f0;background:${m.paid || m.treatedByName ? '#f8fafc' : '#ffffff'};">
                <td style="padding:8px 10px;font-size:11px;color:#64748b;width:30px;">${globalNo}</td>
                <td style="padding:8px 10px;font-size:12px;font-weight:700;color:#0f172a;white-space:nowrap;">${escapeHtml(m.name)}</td>
                <td style="padding:8px 10px;font-size:11px;color:#475569;">${escapeHtml(drinksText)}</td>
                <td style="padding:8px 10px;text-align:center;white-space:nowrap;">${badge}</td>
                <td style="padding:8px 10px;font-size:13px;font-weight:700;text-align:right;white-space:nowrap;color:${amountColor};">
                  ฿${escapeHtml(formatMoney(m.total))}
                </td>
              </tr>`;
          })
          .join('');

        const membersTableHtml = `
          <div style="border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
            <div style="padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:13px;font-weight:700;color:#0f172a;">ยอดที่ต้องโอนแยกรายคน ${memberChunks.length > 1 ? `(${cIdx + 1}/${memberChunks.length})` : ''}</span>
              <span style="font-size:11px;color:#475569;">โอนให้: <strong>${escapeHtml(payerName)}</strong></span>
            </div>
            <table style="width:100%;border-collapse:collapse;text-align:left;">
              <thead>
                <tr style="background:#f1f5f9;font-size:11px;color:#475569;">
                  <th style="padding:7px 10px;">#</th>
                  <th style="padding:7px 10px;">ชื่อ</th>
                  <th style="padding:7px 10px;">รายการที่กิน</th>
                  <th style="padding:7px 10px;text-align:center;">สถานะ</th>
                  <th style="padding:7px 10px;text-align:right;">ยอดโอน</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
        placeCanvasBlock(await renderBlockCanvas(membersTableHtml), false);
      }
    } else {
      const noMembersHtml = `
        <div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:14px;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#065f46;">ยอดโอนต่อคน (หารเท่ากัน ${calc.people} คน)</div>
            <div style="font-size:11px;color:#047857;margin-top:2px;">โอนเข้าบัญชี: ${escapeHtml(payerName)}</div>
          </div>
          <div style="font-size:22px;font-weight:800;color:#059669;">฿${escapeHtml(formatMoney(calc.perPerson))}</div>
        </div>
      `;
      placeCanvasBlock(await renderBlockCanvas(noMembersHtml), false);
    }

    // 3. Itemized Bill List (chunked cleanly)
    const items = Array.isArray(group.items) ? group.items : [];
    if (items.length > 0) {
      const memberNameMap = {};
      calc.members.forEach((m) => {
        memberNameMap[m.id] = m.name;
      });
      const itemChunks = chunkArray(items, 14);
      for (let cIdx = 0; cIdx < itemChunks.length; cIdx += 1) {
        const chunk = itemChunks[cIdx];
        const rowsHtml = chunk
          .map((it) => {
            const qty = Number.isFinite(Number(it.qty)) && Number(it.qty) >= 1 ? Math.round(Number(it.qty)) : 1;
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
              <tr style="border-top:1px solid #e2e8f0;">
                <td style="padding:7px 10px;font-size:11px;font-weight:600;color:#334155;white-space:nowrap;">${escapeHtml(catDisplay)}</td>
                <td style="padding:7px 10px;font-size:12px;font-weight:600;color:#0f172a;">${escapeHtml(it.label || catDisplay)}</td>
                <td style="padding:7px 10px;font-size:11px;color:#475569;text-align:right;white-space:nowrap;">${qty} × ฿${escapeHtml(formatMoney(unitPrice))}</td>
                <td style="padding:7px 10px;font-size:12px;font-weight:700;color:#0f172a;text-align:right;white-space:nowrap;">฿${escapeHtml(formatMoney(total))}</td>
                <td style="padding:7px 10px;font-size:11px;color:#475569;">${escapeHtml(whoText)}</td>
              </tr>`;
          })
          .join('');

        const itemsTableHtml = `
          <div style="border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
            <div style="padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;color:#0f172a;">
              รายละเอียดรายการค่าใช้จ่าย (${items.length} รายการ) ${itemChunks.length > 1 ? `· ${cIdx + 1}/${itemChunks.length}` : ''}
            </div>
            <table style="width:100%;border-collapse:collapse;text-align:left;">
              <thead>
                <tr style="background:#f1f5f9;font-size:11px;color:#475569;">
                  <th style="padding:7px 10px;">หมวด</th>
                  <th style="padding:7px 10px;">รายการ</th>
                  <th style="padding:7px 10px;text-align:right;">จำนวน × ราคา</th>
                  <th style="padding:7px 10px;text-align:right;">รวม</th>
                  <th style="padding:7px 10px;">คนหาร</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
        placeCanvasBlock(await renderBlockCanvas(itemsTableHtml), false);
      }
    }

    // 4. Payer QR Code Card
    if (qrSrc) {
      const qrHtml = `
        <div style="border:1px solid #e2e8f0;border-radius:16px;padding:18px;text-align:center;background:#ffffff;">
          <div style="font-size:14px;font-weight:700;color:#0f172a;">QR Code รับเงิน · โอนให้ ${escapeHtml(payerName)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:3px;">
            ${escapeHtml(group.venueName || 'วงร้านเหล้า')} · ยอดรวมทั้งโต๊ะ ฿${escapeHtml(formatMoney(calc.total))}
            ${hasMembers ? ` · ค้างจ่าย ฿${escapeHtml(formatMoney(calc.unpaidTotal))}` : ` · ตกคนละ ฿${escapeHtml(formatMoney(calc.perPerson))}`}
          </div>
          <div style="margin:14px auto 8px;display:inline-block;padding:12px;border:1px solid #cbd5e1;border-radius:14px;background:#ffffff;">
            <img src="${qrSrc}" alt="QR" style="max-height:260px;max-width:260px;display:block;object-fit:contain;" />
          </div>
          <div style="font-size:11px;color:#475569;">สแกน QR นี้เพื่อโอนเงินคืน ${escapeHtml(payerName)}</div>
        </div>
      `;
      placeCanvasBlock(await renderBlockCanvas(qrHtml), false);
    }

    // 5. Slips Appendix Pages (2x2 clean grid per page)
    if (slips.length > 0) {
      const slipPages = chunkArray(slips, 4);
      for (let pIdx = 0; pIdx < slipPages.length; pIdx += 1) {
        pdf.addPage();
        const bannerHtml = `
          <div style="border:1px solid #e2e8f0;background:#f8fafc;border-radius:12px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:14px;font-weight:700;color:#0f172a;">รูปสลิป / บิลประกอบทั้งหมด (${slips.length} ใบ)</div>
              <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(group.venueName || 'วงร้านเหล้า')} · ${escapeHtml(dateLabel)}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:11px;color:#64748b;">ยอดรวมทั้งโต๊ะ</div>
              <div style="font-size:15px;font-weight:700;color:#059669;">฿${escapeHtml(formatMoney(calc.total))}</div>
            </div>
          </div>
        `;
        const bannerCanvas = await renderBlockCanvas(bannerHtml);
        const bannerH = (bannerCanvas.height * usableW) / bannerCanvas.width;
        pdf.addImage(bannerCanvas.toDataURL('image/png'), 'PNG', margin, margin, usableW, bannerH, undefined, 'FAST');

        const topY = margin + bannerH + 5;
        const gridH = maxY - topY;
        const gap = 6;
        const cellW = (usableW - gap) / 2;
        const cellH = (gridH - gap) / 2;
        const pageSlips = slipPages[pIdx];

        for (let sIdx = 0; sIdx < pageSlips.length; sIdx += 1) {
          const slip = pageSlips[sIdx];
          const globalIdx = pIdx * 4 + sIdx;
          const col = sIdx % 2;
          const row = Math.floor(sIdx / 2);
          const x = margin + col * (cellW + gap);
          const y = topY + row * (cellH + gap);

          pdf.setDrawColor(203, 213, 225);
          pdf.setFillColor(248, 250, 252);
          pdf.roundedRect(x, y, cellW, cellH, 3, 3, 'FD');

          try {
            const norm = await normalizeImageToJpeg(slip.image);
            const availW = cellW - 6;
            const availH = cellH - 12;
            const fitScale = Math.min(availW / norm.width, availH / norm.height);
            const drawW = norm.width * fitScale;
            const drawH = norm.height * fitScale;
            const imgX = x + (cellW - drawW) / 2;
            const imgY = y + 3 + (availH - drawH) / 2;
            pdf.addImage(norm.dataUrl, 'JPEG', imgX, imgY, drawW, drawH, undefined, 'FAST');
          } catch {
            // Skip unreadable image gracefully
          }

          pdf.setFontSize(9);
          pdf.setTextColor(71, 85, 105);
          pdf.text(`#${globalIdx + 1}`, x + cellW / 2, y + cellH - 2.5, { align: 'center' });
        }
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
