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

function fmtCardMoney(num) {
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(num) || 0);
}

/**
 * Generate a crisp PNG payment card containing the user's amount, venue/payer details, QR code,
 * and a clear itemized list showing what drinks/items and treated items are included.
 */
export async function generatePaymentQrCardPng({
  venueName,
  dateLabel,
  payerName,
  memberLabel,
  amountText,
  drinks = [],
  qrImageSrc,
  lang = 'th',
  download = true,
}) {
  if (!qrImageSrc) {
    throw new Error(lang === 'en' ? 'No QR code image available' : 'ยังไม่มีรูป QR Code สำหรับสร้างรูปภาพ');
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
  const isEn = lang === 'en';

  // Normalize all items cleanly so every item & treated share renders without truncation
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  mCtx.font = `600 22px ${fontStack}`;

  const rawDrinks = Array.isArray(drinks) ? drinks : [];
  const itemRows = rawDrinks.map((d) => {
    const qtySuffix = d.qty > 1 ? ` ×${d.qty}` : '';
    let label = '';
    if (d.isTreat) {
      const target = d.treatedMemberName || d.label || '';
      const itemPart = d.itemLabel ? ` · ${d.itemLabel}${qtySuffix}` : '';
      label = isEn ? `Treat ${target}${itemPart}` : `เลี้ยง ${target}${itemPart}`;
    } else if (d.sponsorName) {
      label = isEn
        ? `${d.label}${qtySuffix} (${d.sponsorName} treats)`
        : `${d.label}${qtySuffix} (${d.sponsorName} เลี้ยง)`;
    } else {
      label = `${d.label || ''}${qtySuffix}`;
    }

    let priceStr = '';
    if (d.sponsorName) {
      priceStr = '฿0.00';
    } else if (typeof d.share === 'number') {
      priceStr = `฿${fmtCardMoney(d.share)}`;
    } else if (typeof d.amount === 'number') {
      priceStr = `฿${fmtCardMoney(d.amount)}`;
    }

    const lines = wrapCanvasText(mCtx, label, cardW - 260, 2);
    return {
      lines: lines.length > 0 ? lines : [label],
      priceStr,
      isTreat: Boolean(d.isTreat),
      isTreatedByOther: Boolean(d.sponsorName),
    };
  });

  const itemHeaderH = itemRows.length > 0 ? 48 : 0;
  const rowsTotalH = itemRows.reduce((sum, row) => sum + 20 + row.lines.length * 28, 0);
  const itemsBoxH = itemRows.length > 0 ? itemHeaderH + rowsTotalH + 16 : 0;
  const itemsSectionGap = itemRows.length > 0 ? 24 : 0;

  const footerH = 74;
  const cardH =
    bannerH +
    28 +
    amountBoxH +
    28 +
    qrFrameSize +
    itemsSectionGap +
    itemsBoxH +
    20 +
    footerH;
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
  ctx.fillText(
    `${isEn ? 'Payment QR' : 'QR รับเงิน'} · ${venueName || (isEn ? 'Split Expenses' : 'วงหารค่าใช้จ่าย')}`,
    canvasW / 2,
    cardY + 56,
    cardW - 64
  );

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `500 22px ${fontStack}`;
  const subParts = [
    dateLabel,
    payerName ? `${isEn ? 'Pay to' : 'โอนให้'} ${payerName}` : '',
  ].filter(Boolean);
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
    memberLabel
      ? isEn
        ? `Amount for ${memberLabel}`
        : `ยอดที่ ${memberLabel} ต้องจ่าย`
      : isEn
      ? 'Split Amount per Person'
      : 'ยอดโอนต่อคน',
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

  // Itemized Breakdown Box (shows exact items & shares clearly below QR)
  let nextY = qrFrameY + qrFrameSize + 20;
  if (itemRows.length > 0) {
    const itemsBoxX = cardX + 36;
    const itemsBoxY = qrFrameY + qrFrameSize + 24;
    const itemsBoxW = cardW - 72;

    ctx.fillStyle = '#F8FAFC';
    drawRoundedRect(ctx, itemsBoxX, itemsBoxY, itemsBoxW, itemsBoxH, 20);
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillText(
      isEn ? `Items Included (${itemRows.length})` : `รายการทั้งหมด (${itemRows.length} รายการ)`,
      itemsBoxX + 24,
      itemsBoxY + 36
    );

    let rowCursorY = itemsBoxY + itemHeaderH + 4;
    itemRows.forEach((row, idx) => {
      if (idx > 0) {
        ctx.save();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(itemsBoxX + 22, rowCursorY - 6);
        ctx.lineTo(itemsBoxX + itemsBoxW - 22, rowCursorY - 6);
        ctx.stroke();
        ctx.restore();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = row.isTreat || row.isTreatedByOther ? '#6B21A8' : '#334155';
      ctx.font = `600 21px ${fontStack}`;
      row.lines.forEach((ln, li) => {
        ctx.fillText(
          li === 0 ? `• ${ln}` : `  ${ln}`,
          itemsBoxX + 24,
          rowCursorY + 20 + li * 28,
          itemsBoxW - 190
        );
      });

      if (row.priceStr) {
        ctx.textAlign = 'right';
        ctx.fillStyle = row.isTreat
          ? '#7E22CE'
          : row.isTreatedByOther
          ? '#9333EA'
          : '#059669';
        ctx.font = `700 22px ${fontStack}`;
        ctx.fillText(row.priceStr, itemsBoxX + itemsBoxW - 24, rowCursorY + 20);
      }

      rowCursorY += 20 + row.lines.length * 28;
    });

    nextY = itemsBoxY + itemsBoxH + 20;
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = `600 21px ${fontStack}`;
  ctx.fillText(
    payerName
      ? `${isEn ? 'Scan QR to pay' : 'สแกน QR เพื่อโอนเงินให้'} ${payerName}`
      : isEn
      ? 'Scan QR to pay'
      : 'สแกน QR เพื่อชำระเงิน',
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

function buildCenteredPillHtml(text, { bg, color, border }) {
  return `<span style="display:inline-block;padding:1px 8px 6px 8px;border-radius:999px;font-size:9.5px;font-weight:700;line-height:1.1;vertical-align:middle;background:${bg};color:${color};border:1px solid ${border};box-sizing:border-box;white-space:nowrap;">${escapeHtml(
    text
  )}</span>`;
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
  lang = 'th',
}) {
  const isEn = lang === 'en';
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
                  ? (it.customCategory || '').trim() || (isEn ? 'Other' : 'อื่นๆ')
                  : (isEn
                      ? {
                          liquor: 'Liquor',
                          mixer: 'Mixer',
                          ice: 'Ice',
                          beer: 'Beer',
                          cocktail: 'Cocktail',
                          bucket: 'Bucket',
                        }
                      : {
                          liquor: 'ค่าเหล้า',
                          mixer: 'มิกเซอร์',
                          ice: 'น้ำแข็ง',
                          beer: 'เบียร์',
                          cocktail: 'ค็อกเทล',
                          bucket: 'บัคเก็ต',
                        })[it.category] || (isEn ? 'Liquor' : 'ค่าเหล้า');
              const consumerNames =
                Array.isArray(it.consumers) && it.consumers.length > 0
                  ? it.consumers.map((cid) => memberNameMap[cid]).filter(Boolean)
                  : [];
              const whoText =
                consumerNames.length > 0
                  ? consumerNames.join(', ')
                  : isEn
                  ? `All (${calc.people})`
                  : `ทุกคน (${calc.people} คน)`;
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
                    ${escapeHtml(catDisplay)} · ฿${escapeHtml(formatMoney(unitPrice))}/${isEn ? 'unit' : 'หน่วย'} · ${isEn ? 'Split:' : 'คนหาร:'} ${escapeHtml(whoText)}
                  </div>
                </div>`;
            })
            .join('')
        : `<div style="padding:8px 0;text-align:center;font-size:12px;color:#64748b;">${
            isEn ? 'No items recorded' : 'ไม่มีรายการค่าใช้จ่าย'
          }</div>`;

    // Non-Zero Category Subtotals
    const catSubtotalHtml =
      activeCats.length > 0
        ? `
          <div style="border-top:1.5px dashed #94a3b8;margin:8px 0;padding-top:7px;">
            <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">${
              isEn ? 'Category Subtotals' : 'สรุปเฉพาะหมวดที่มียอด'
            }</div>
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
          <span>${isEn ? `Paid (${calc.paidCount}/${payingCount})` : `โอนแล้ว (${calc.paidCount}/${payingCount} คน)`}</span>
          <span style="font-weight:700;">฿${escapeHtml(formatMoney(calc.paidTotal))}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#b45309;margin-top:2px;">
          <span>${isEn ? `Unpaid (${calc.unpaidMembers.length})` : `ยอดค้างจ่าย (${calc.unpaidMembers.length} คน)`}</span>
          <span style="font-weight:700;">฿${escapeHtml(formatMoney(calc.unpaidTotal))}</span>
        </div>`
      : `
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#047857;margin-top:4px;">
          <span>${isEn ? `Per person (${calc.people})` : `เฉลี่ยต่อคน (${calc.people} คน)`}</span>
          <span style="font-weight:700;">฿${escapeHtml(formatMoney(calc.perPerson))}</span>
        </div>`;

    // Per-Person Transfer Breakdown (supports both full treat & per-item treat)
    const memberRowsHtml = hasMembers
      ? calc.perMemberList
          .map((m, idx) => {
            const ownDrinksList = (m.drinks || []).map((d) => {
              const base = `${d.label}${d.qty > 1 ? `×${d.qty}` : ''}`;
              return d.effectiveSponsorName
                ? `${base} (${d.effectiveSponsorName} ${isEn ? 'treats' : 'เลี้ยง'})`
                : base;
            });
            const ownDrinks =
              ownDrinksList.length > 0
                ? ownDrinksList.join(', ')
                : isEn
                ? 'No items'
                : 'ไม่มีรายการ';

            const treatEntries = Array.isArray(m.treatingItems)
              ? m.treatingItems
              : Array.isArray(m.treatingList)
              ? m.treatingList.map((tr) => ({
                  ...tr,
                  isFullTreat: true,
                  itemLabel: '',
                  qty: 1,
                }))
              : [];

            const treatNotes =
              treatEntries.length > 0
                ? treatEntries
                    .map((tr) =>
                      tr.isFullTreat
                        ? isEn
                          ? `Treat ${tr.memberName} (All ฿${formatMoney(tr.amount)})`
                          : `เลี้ยง ${tr.memberName} ทั้งหมด (฿${formatMoney(tr.amount)})`
                        : isEn
                        ? `Treat ${tr.memberName}: ${tr.itemLabel}${tr.qty > 1 ? `×${tr.qty}` : ''} (฿${formatMoney(tr.amount)})`
                        : `เลี้ยง ${tr.memberName}: ${tr.itemLabel}${tr.qty > 1 ? `×${tr.qty}` : ''} (฿${formatMoney(tr.amount)})`
                    )
                    .join(', ')
                : '';

            const fullyTreated = Boolean(m.isFullyTreated ?? m.treatedByName);
            const primarySponsorName =
              m.treatedByName ||
              (m.drinks || []).find((d) => d.effectiveSponsorName)?.effectiveSponsorName ||
              '';

            const detailText = fullyTreated && m.treatedByName
              ? isEn
                ? `${ownDrinks} (Moved ฿${formatMoney(m.ownTotal)} to ${m.treatedByName})`
                : `${ownDrinks} (ย้ายยอด ฿${formatMoney(m.ownTotal)} ไปที่ ${m.treatedByName})`
              : [ownDrinks, treatNotes].filter(Boolean).join(' · ');

            const statusBadge = fullyTreated
              ? buildCenteredPillHtml(
                  isEn ? `${primarySponsorName} Treats` : `${primarySponsorName} เลี้ยง`,
                  { bg: '#f3e8ff', color: '#6b21a8', border: '#d8b4fe' }
                )
              : m.paid
              ? buildCenteredPillHtml(isEn ? 'Paid ✓' : 'โอนแล้ว ✓', {
                  bg: '#d1fae5',
                  color: '#065f46',
                  border: '#a7f3d0',
                })
              : buildCenteredPillHtml(isEn ? 'Unpaid' : 'ยังไม่โอน', {
                  bg: '#fef3c7',
                  color: '#92400e',
                  border: '#fde68a',
                });

            const amtColor = fullyTreated ? '#7e22ce' : m.paid ? '#64748b' : '#059669';

            return `
              <div style="padding:6px 0;border-bottom:1px dotted #e2e8f0;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1;">
                    <span style="font-size:12.5px;font-weight:700;color:#0f172a;line-height:1.2;">${idx + 1}. ${escapeHtml(m.name)}</span>
                    ${statusBadge}
                  </div>
                  <div style="font-size:13.5px;font-weight:800;color:${amtColor};white-space:nowrap;line-height:1.2;">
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
            <div style="font-size:12px;font-weight:700;color:#065f46;">${
              isEn ? `Split (${calc.people} people)` : `ยอดโอนต่อคน (${calc.people} คน)`
            }</div>
            <div style="font-size:10.5px;color:#047857;">${
              isEn ? 'Pay to:' : 'โอนเข้าบัญชี:'
            } ${escapeHtml(payerName)}</div>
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
          <div style="font-size:13px;font-weight:800;color:#0f172a;">${
            isEn ? 'Payment QR Code' : 'QR Code รับเงิน'
          } · ${isEn ? 'Pay' : 'โอนให้'} ${escapeHtml(payerName)}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px;">
            ${escapeHtml(group.venueName || (isEn ? 'Split Expenses' : 'วงหารค่าใช้จ่าย'))} · ${
              isEn ? 'Total' : 'ยอดรวม'
            } ฿${escapeHtml(formatMoney(calc.total))} · ${
              hasMembers
                ? `${isEn ? 'Unpaid' : 'ค้างจ่าย'} ฿${escapeHtml(formatMoney(calc.unpaidTotal))}`
                : `${isEn ? 'Per person' : 'คนละ'} ฿${escapeHtml(formatMoney(calc.perPerson))}`
            }
          </div>
        </div>`
      : '';

    const topHtml = `
      <div>
        <div style="text-align:center;padding-bottom:8px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.6px;color:#475569;">${
            isEn ? 'CASH RECEIPT · EXPENSE SPLIT' : 'บิลเงินสด · สรุปหารค่าใช้จ่าย'
          }</div>
          <div style="font-size:21px;font-weight:800;color:#0f172a;margin-top:2px;">${escapeHtml(
            group.venueName || (isEn ? 'Split Expenses' : 'วงหารค่าใช้จ่าย')
          )}</div>
        </div>

        <div style="border-top:1.5px dashed #94a3b8;padding:7px 0;font-size:11.5px;color:#334155;">
          <div style="display:flex;justify-content:space-between;padding:1.5px 0;">
            <span style="color:#64748b;">${isEn ? 'Date' : 'วันที่'}</span>
            <span style="font-weight:600;color:#0f172a;">${escapeHtml(dateLabel)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;padding:1.5px 0;">
            <span style="color:#64748b;">${isEn ? 'People' : 'จำนวนคน'}</span>
            <span style="font-weight:600;color:#0f172a;">${calc.people} ${isEn ? 'people' : 'คน'}</span>
          </div>
          <div style="display:flex;justify-content:space-between;padding:1.5px 0;">
            <span style="color:#64748b;">${isEn ? 'Paid First By' : 'คนออกเงินก่อน'}</span>
            <span style="font-weight:700;color:#0f172a;">${escapeHtml(payerName)}</span>
          </div>
        </div>

        <div style="border-top:1.5px dashed #94a3b8;padding-top:7px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;color:#475569;padding-bottom:4px;border-bottom:1px solid #cbd5e1;">
            <span style="flex:1;">${isEn ? `Items (${items.length})` : `รายการค่าใช้จ่าย (${items.length})`}</span>
            <span style="width:42px;text-align:right;">${isEn ? 'Qty' : 'จำนวน'}</span>
            <span style="width:82px;text-align:right;">${isEn ? 'Total' : 'รวม'}</span>
          </div>
          ${itemsRowsHtml}
        </div>

        ${catSubtotalHtml}

        <div style="border-top:2px solid #0f172a;margin-top:8px;padding-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;">
            <span style="font-size:14px;font-weight:800;color:#0f172a;">${
              isEn ? 'Grand Total' : 'ยอดรวมทั้งโต๊ะ'
            }</span>
            <span style="font-size:20px;font-weight:900;color:#0f172a;">฿${escapeHtml(formatMoney(calc.total))}</span>
          </div>
          ${statusLinesHtml}
        </div>

        <div style="border-top:1.5px dashed #94a3b8;margin-top:9px;padding-top:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <span style="font-size:12.5px;font-weight:800;color:#0f172a;">${
              isEn ? 'Per-Person Transfers' : 'ยอดที่ต้องโอนแยกรายคน'
            }</span>
            <span style="font-size:11px;color:#64748b;">${isEn ? 'Pay to' : 'โอนให้'} ${escapeHtml(payerName)}</span>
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
            ? `<div style="font-size:11.5px;font-weight:600;color:#334155;margin-bottom:6px;">${
                isEn ? `Scan QR to reimburse ${escapeHtml(payerName)}` : `สแกน QR นี้เพื่อโอนเงินคืน ${escapeHtml(payerName)}`
              }</div>`
            : ''
        }
        <div style="border-top:1.5px dashed #94a3b8;padding-top:8px;font-size:11px;color:#64748b;font-weight:600;">
          ${isEn ? 'Thank you · Expense Split Receipt' : 'ขอบคุณครับ · บิลสรุปหารค่าใช้จ่าย'}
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

    // Receipt-width Bank Slip Attachment Pages (drawn directly via pdf.addImage)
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

        const bankTag = slip.bankName ? ` · ${escapeHtml(slip.bankName)}` : '';
        const headerHtml = `
          <div style="text-align:center;border-bottom:1.5px dashed #94a3b8;padding-bottom:7px;">
            <div style="font-size:12.5px;font-weight:800;color:#0f172a;">${
              isEn ? `Bank Slip #${i + 1} of ${slips.length}` : `สลิปธนาคาร #${i + 1} จาก ${slips.length}`
            }</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(
              group.venueName || (isEn ? 'Split Expenses' : 'วงหารค่าใช้จ่าย')
            )} · ${escapeHtml(dateLabel)}${bankTag}</div>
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
    const filename = `สรุปหารค่าใช้จ่าย-${safeVenue}-${safeDate}.pdf`;
    pdf.save(filename);
    return { filename };
  } finally {
    if (offscreen.parentNode) {
      offscreen.parentNode.removeChild(offscreen);
    }
  }
}

/**
 * Generate an individual Thai cash-receipt style PDF for a member who has paid / scanned QR.
 */
export async function exportMemberReceiptPdf({
  group,
  member,
  ownerName,
  formatMoney,
  formatThaiDateLabel,
  lang = 'th',
}) {
  if (!group || !member) throw new Error('Missing member receipt data');
  const isEn = lang === 'en';
  const payerName = group.payerName || ownerName || '-';
  const dateLabel = formatThaiDateLabel(group.date);

  const ownPayableDrinks = (member.drinks || []).filter((d) => !d.effectiveSponsorId);
  const treatingList = Array.isArray(member.treatingItems) ? member.treatingItems : [];

  const receiptLines = [
    ...ownPayableDrinks.map((d) => ({
      title: `${d.label || '-'}${d.qty > 1 ? ` ×${d.qty}` : ''}`,
      sub: isEn ? `Shared bill` : `หารร่วมกันในวง`,
      amount: Number(d.share) || 0,
      isTreat: false,
    })),
    ...treatingList.map((tr) => ({
      title: tr.isFullTreat
        ? isEn
          ? `Treat ${tr.memberName} (All)`
          : `เลี้ยง ${tr.memberName} (ทั้งหมด)`
        : `${isEn ? 'Treat' : 'เลี้ยง'} ${tr.memberName}: ${tr.itemLabel}${tr.qty > 1 ? ` ×${tr.qty}` : ''}`,
      sub: isEn ? 'Sponsored for friend' : 'จ่ายเลี้ยงให้เพื่อน',
      amount: Number(tr.amount) || 0,
      isTreat: true,
    })),
  ];

  const offscreen = document.createElement('div');
  offscreen.style.cssText =
    'position:fixed;left:-10000px;top:0;width:440px;background:#ffffff;color:#0f172a;font-family:Inter,system-ui,-apple-system,sans-serif;z-index:-1;';
  document.body.appendChild(offscreen);

  try {
    const block = document.createElement('div');
    block.style.cssText =
      'width:440px;padding:14px 16px;background:#ffffff;color:#0f172a;box-sizing:border-box;font-family:Inter,system-ui,-apple-system,sans-serif;line-height:1.4;';

    const paidPill = buildCenteredPillHtml(isEn ? 'Paid ✓' : 'ชำระแล้ว ✓', {
      bg: '#d1fae5',
      color: '#065f46',
      border: '#a7f3d0',
    });

    const linesHtml =
      receiptLines.length > 0
        ? receiptLines
            .map(
              (line) => `
          <div style="padding:5px 0;border-bottom:1px dotted #e2e8f0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;font-weight:700;color:${line.isTreat ? '#6b21a8' : '#0f172a'};word-break:break-word;">
                ${escapeHtml(line.title)}
              </div>
              <div style="font-size:10px;color:#64748b;">${escapeHtml(line.sub)}</div>
            </div>
            <div style="font-size:12.5px;font-weight:700;color:${line.isTreat ? '#7e22ce' : '#0f172a'};white-space:nowrap;">
              ฿${escapeHtml(formatMoney(line.amount))}
            </div>
          </div>`
            )
            .join('')
        : `<div style="padding:10px 0;text-align:center;font-size:12px;color:#64748b;">${
            isEn ? 'No payable items' : 'ไม่มีรายการที่ต้องชำระ'
          }</div>`;

    block.innerHTML = `
      <div style="text-align:center;border-bottom:1.5px dashed #94a3b8;padding-bottom:10px;margin-bottom:10px;">
        <div style="font-size:10.5px;font-weight:700;color:#64748b;letter-spacing:0.06em;">
          ${isEn ? 'INDIVIDUAL RECEIPT · BAR SPLIT' : 'ใบเสร็จรับเงิน · แยกรายบุคคล'}
        </div>
        <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:3px;">
          ${escapeHtml(group.venueName || '-')}
        </div>
        <div style="margin-top:5px;">${paidPill}</div>
      </div>

      <div style="font-size:11.5px;line-height:1.55;margin-bottom:8px;padding-bottom:8px;border-bottom:1.5px dashed #94a3b8;">
        <div style="display:flex;justify-content:space-between;">
          <span style="color:#64748b;">${isEn ? 'Paid By' : 'ผู้ชำระเงิน'}</span>
          <span style="font-weight:700;">${escapeHtml(member.name)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span style="color:#64748b;">${isEn ? 'Paid To' : 'โอนเข้าบัญชี'}</span>
          <span style="font-weight:700;">${escapeHtml(payerName)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <span style="color:#64748b;">${isEn ? 'Bill Date' : 'วันที่บิล'}</span>
          <span style="font-weight:600;">${escapeHtml(dateLabel)}</span>
        </div>
      </div>

      <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">
        ${isEn ? `Paid Items (${receiptLines.length})` : `รายการที่ชำระ (${receiptLines.length} รายการ)`}
      </div>
      ${linesHtml}

      <div style="border-top:1.5px solid #0f172a;margin-top:10px;padding-top:8px;display:flex;justify-content:space-between;align-items:baseline;">
        <span style="font-size:13px;font-weight:800;color:#0f172a;">
          ${isEn ? 'TOTAL PAID' : 'ยอดชำระสุทธิ'}
        </span>
        <span style="font-size:21px;font-weight:800;color:#059669;">
          ฿${escapeHtml(formatMoney(member.total))}
        </span>
      </div>

      <div style="text-align:center;font-size:10px;color:#64748b;margin-top:10px;padding-top:8px;border-top:1px dashed #cbd5e1;">
        ${isEn ? 'Thank you · Paid in full' : 'ขอบคุณครับ · ชำระเงินเรียบร้อยแล้ว'}
      </div>
    `;

    offscreen.appendChild(block);
    const canvas = await html2canvas(block, {
      scale: 3,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });

    const pageW = 110;
    const pad = 3;
    const usableW = pageW - pad * 2;
    const contentH = (canvas.height * usableW) / canvas.width;
    const pageH = Math.max(115, contentH + pad * 2);

    const pdf = new jsPDF({
      orientation: pageW > pageH ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [pageW, pageH],
      compress: true,
    });
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageW, pageH, 'F');
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(1.5, 1.5, pageW - 3, pageH - 3, 2, 2, 'S');
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', pad, pad, usableW, contentH, undefined, 'FAST');

    const safeMember = sanitizeFilePart(member.name, 'member');
    const safeVenue = sanitizeFilePart(group.venueName, 'bill');
    const safeDate = sanitizeFilePart(group.date, 'date');
    const filename = `ใบเสร็จ-${safeMember}-${safeVenue}-${safeDate}.pdf`;
    pdf.save(filename);
    return { filename };
  } finally {
    if (offscreen.parentNode) {
      offscreen.parentNode.removeChild(offscreen);
    }
  }
}

/**
 * Generate a crisp PNG image receipt for a member who has paid / scanned QR.
 */
export async function generateMemberReceiptPng({
  group,
  member,
  ownerName,
  formatMoney,
  formatThaiDateLabel,
  lang = 'th',
  download = true,
}) {
  if (!group || !member) throw new Error('Missing member receipt data');
  const isEn = lang === 'en';
  const payerName = group.payerName || ownerName || '-';
  const dateLabel = formatThaiDateLabel(group.date);

  const ownPayableDrinks = (member.drinks || []).filter((d) => !d.effectiveSponsorId);
  const treatingList = Array.isArray(member.treatingItems) ? member.treatingItems : [];

  const rawRows = [
    ...ownPayableDrinks.map((d) => ({
      label: `${d.label || '-'}${d.qty > 1 ? ` ×${d.qty}` : ''}`,
      amount: Number(d.share) || 0,
      isTreat: false,
    })),
    ...treatingList.map((tr) => ({
      label: tr.isFullTreat
        ? isEn
          ? `Treat ${tr.memberName} (All)`
          : `เลี้ยง ${tr.memberName} (ทั้งหมด)`
        : `${isEn ? 'Treat' : 'เลี้ยง'} ${tr.memberName} · ${tr.itemLabel}${tr.qty > 1 ? ` ×${tr.qty}` : ''}`,
      amount: Number(tr.amount) || 0,
      isTreat: true,
    })),
  ];

  const fontStack = "Inter, 'Noto Sans Thai', 'Sarabun', system-ui, -apple-system, sans-serif";
  const canvasW = 840;
  const outerPad = 36;
  const cardW = canvasW - outerPad * 2;
  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d');
  mCtx.font = `600 22px ${fontStack}`;

  const measuredRows = rawRows.map((r) => ({
    ...r,
    lines: wrapCanvasText(mCtx, r.label, cardW - 240, 2),
  }));

  const rowBlockH = measuredRows.reduce((sum, r) => sum + 20 + r.lines.length * 28, 0);
  const canvasH = Math.max(520, outerPad * 2 + 132 + 140 + 70 + Math.max(56, rowBlockH) + 120);

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Outer receipt card
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, outerPad, outerPad, cardW, canvasH - outerPad * 2, 26);
  ctx.fill();
  ctx.stroke();

  // Emerald header banner
  ctx.fillStyle = '#065F46';
  drawRoundedRect(ctx, outerPad, outerPad, cardW, 132, 26, true);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 26px ${fontStack}`;
  ctx.fillText(
    `${isEn ? 'PAID RECEIPT' : 'ใบเสร็จรับเงิน'} · ${group.venueName || '-'}`,
    canvasW / 2,
    outerPad + 54,
    cardW - 60
  );
  ctx.fillStyle = '#A7F3D0';
  ctx.font = `600 19px ${fontStack}`;
  ctx.fillText(
    `${dateLabel} · ${isEn ? 'Paid to' : 'โอนให้'} ${payerName}`,
    canvasW / 2,
    outerPad + 94,
    cardW - 60
  );

  // Total Paid Hero Box
  const boxY = outerPad + 156;
  ctx.fillStyle = '#ECFDF5';
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, outerPad + 30, boxY, cardW - 60, 128, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#047857';
  ctx.font = `600 20px ${fontStack}`;
  ctx.fillText(
    isEn ? `${member.name} · PAID IN FULL ✓` : `${member.name} · ชำระเงินแล้ว ✓`,
    canvasW / 2,
    boxY + 42
  );
  ctx.fillStyle = '#059669';
  ctx.font = `800 46px ${fontStack}`;
  ctx.fillText(`฿${formatMoney(member.total)}`, canvasW / 2, boxY + 100);

  // Items List
  let curY = boxY + 154;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = `700 21px ${fontStack}`;
  ctx.fillText(
    isEn ? `Items (${measuredRows.length})` : `รายการที่ชำระ (${measuredRows.length} รายการ)`,
    outerPad + 34,
    curY
  );
  curY += 20;

  if (measuredRows.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = `500 20px ${fontStack}`;
    ctx.fillText(isEn ? 'No payable items' : 'ไม่มีรายการ', outerPad + 34, curY + 26);
    curY += 54;
  } else {
    measuredRows.forEach((row, idx) => {
      if (idx > 0) {
        ctx.save();
        ctx.strokeStyle = '#E2E8F0';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(outerPad + 34, curY);
        ctx.lineTo(canvasW - outerPad - 34, curY);
        ctx.stroke();
        ctx.restore();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = row.isTreat ? '#6B21A8' : '#0F172A';
      ctx.font = `600 21px ${fontStack}`;
      row.lines.forEach((ln, li) => {
        ctx.fillText(
          li === 0 ? `• ${ln}` : `  ${ln}`,
          outerPad + 34,
          curY + 26 + li * 28,
          cardW - 230
        );
      });
      ctx.textAlign = 'right';
      ctx.fillStyle = row.isTreat ? '#7E22CE' : '#059669';
      ctx.font = `700 21px ${fontStack}`;
      ctx.fillText(`฿${fmtCardMoney(row.amount)}`, canvasW - outerPad - 34, curY + 26);
      curY += 20 + row.lines.length * 28;
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = `600 19px ${fontStack}`;
  ctx.fillText(
    isEn ? 'Verified payment receipt' : 'ขอบคุณครับ · บันทึกการชำระเงินแล้ว',
    canvasW / 2,
    canvasH - outerPad - 32
  );

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG export failed'))),
      'image/png'
    );
  });

  const safeMember = sanitizeFilePart(member.name, 'member');
  const safeVenue = sanitizeFilePart(group.venueName, 'bill');
  const filename = `ใบเสร็จ-${safeMember}-${safeVenue}.png`;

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

  return { blob, filename };
}
