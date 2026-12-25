import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { formatDocumentId, formatStatementDocId, maskBankAccount } from './ledgerUtils';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFilePart(str, fallback = 'statement') {
  const cleaned = String(str || '')
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || fallback;
}

function buildCenteredPillHtml(text, { bg, color, border }) {
  return `<span style="display:inline-block;padding:1px 8px 6px 8px;border-radius:999px;font-size:10px;font-weight:700;line-height:1.1;vertical-align:middle;background:${bg};color:${color};border:1px solid ${border};box-sizing:border-box;white-space:nowrap;">${escapeHtml(
    text
  )}</span>`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error('Missing image'));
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
          // Proceed cleanly
        }
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

async function normalizeImageForPdf(src) {
  const img = await loadImage(src);
  const w = img.naturalWidth || img.width || 800;
  const h = img.naturalHeight || img.height || 800;
  const maxDim = 1400;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);
  return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), width: cw, height: ch };
}

/**
 * Generate an A4 Account Statement PDF for a single person for the selected month / period.
 */
export async function exportPersonStatementPdf({
  person,
  transactions = [],
  ownerName = '',
  monthKey = 'all',
  periodLabel = '',
  issuedAt = '',
  formatMoney,
  formatDateLabel,
  getTypeMeta,
  getTxDelta,
  lang = 'th',
}) {
  if (!person) throw new Error('Missing person data');
  const isEn = lang === 'en';
  const statementDocId = formatStatementDocId(person.name, monthKey);

  const chronoTxs = [...transactions].sort((a, b) => {
    const dtA = `${a.date || ''} ${a.time || ''}`;
    const dtB = `${b.date || ''} ${b.time || ''}`;
    if (dtA !== dtB) return dtA.localeCompare(dtB);
    return (a.createdAt || 0) - (b.createdAt || 0);
  });

  let periodOut = 0;
  let periodIn = 0;
  let running = 0;
  const enrichedRows = chronoTxs.map((tx, idx) => {
    const delta = Number(getTxDelta ? getTxDelta(tx) : 0) || 0;
    running += delta;
    if (delta > 0) periodOut += delta;
    else if (delta < 0) periodIn += Math.abs(delta);
    const meta = getTypeMeta ? getTypeMeta(tx.type, tx.isProxy, tx.offsetCategory) : { label: tx.type };
    return {
      idx: idx + 1,
      docId: formatDocumentId(tx, idx + 1),
      tx,
      delta,
      running,
      meta,
    };
  });

  const periodNet = periodOut - periodIn;
  const statusPill =
    periodNet > 0.005
      ? buildCenteredPillHtml(isEn ? 'Receivable' : 'ยอดรอรับคืน', {
          bg: '#d1fae5',
          color: '#065f46',
          border: '#a7f3d0',
        })
      : periodNet < -0.005
      ? buildCenteredPillHtml(isEn ? 'Payable' : 'ยอดรอจ่ายคืน', {
          bg: '#ffe4e6',
          color: '#be123c',
          border: '#fecdd3',
        })
      : buildCenteredPillHtml(isEn ? 'Settled' : 'ชำระครบแล้ว', {
          bg: '#f1f5f9',
          color: '#475569',
          border: '#cbd5e1',
        });

  const FIRST_PAGE_ROWS = 12;
  const NEXT_PAGE_ROWS = 20;
  const chunks = [];
  if (enrichedRows.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(enrichedRows.slice(0, FIRST_PAGE_ROWS));
    let cursor = FIRST_PAGE_ROWS;
    while (cursor < enrichedRows.length) {
      chunks.push(enrichedRows.slice(cursor, cursor + NEXT_PAGE_ROWS));
      cursor += NEXT_PAGE_ROWS;
    }
  }

  const offscreen = document.createElement('div');
  offscreen.style.cssText =
    "position:fixed;left:-10000px;top:0;width:760px;background:#ffffff;color:#0f172a;font-family:Inter,'Noto Sans Thai','Sarabun',system-ui,-apple-system,sans-serif;z-index:-1;";
  document.body.appendChild(offscreen);

  const renderPageCanvas = async (html) => {
    const block = document.createElement('div');
    block.style.cssText =
      "width:760px;min-height:1060px;padding:30px 32px;background:#ffffff;color:#0f172a;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;font-family:Inter,'Noto Sans Thai','Sarabun',system-ui,-apple-system,sans-serif;line-height:1.4;";
    block.innerHTML = html;
    offscreen.innerHTML = '';
    offscreen.appendChild(block);
    return html2canvas(block, {
      scale: 2.2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });
  };

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const totalPages = chunks.length;

    for (let pIdx = 0; pIdx < totalPages; pIdx++) {
      const pageRows = chunks[pIdx];
      const isFirst = pIdx === 0;

      const tableRowsHtml =
        pageRows.length === 0
          ? `<tr>
              <td colspan="6" style="padding:28px 12px;text-align:center;color:#64748b;font-size:13px;">
                ${isEn ? 'No transactions recorded during this period.' : 'ไม่มีรายการโอนหรือบันทึกหนี้ในช่วงเดือนที่เลือก'}
              </td>
            </tr>`
          : pageRows
              .map(({ idx, docId, tx, delta, running: rowRunning, meta }) => {
                const isOut = delta > 0;
                const amtColor = isOut ? '#be123c' : '#047857';
                const amtPrefix = isOut ? '' : '-';
                const runSign = rowRunning < -0.005 ? '-' : '';
                const bankLine = [tx.bankName, tx.qrRef ? `Ref: ${tx.qrRef.slice(-10)}` : '']
                  .filter(Boolean)
                  .join(' · ');
                const noteLine = tx.note ? escapeHtml(tx.note) : '';
                return `
                  <tr style="border-bottom:1px solid #e2e8f0;background:${idx % 2 === 0 ? '#f8fafc' : '#ffffff'};">
                    <td style="padding:8px 8px;text-align:center;font-size:10.5px;color:#64748b;vertical-align:top;font-family:monospace;">
                      <div>${idx}</div>
                      <div style="font-size:9px;color:#94a3b8;">${escapeHtml(docId)}</div>
                    </td>
                    <td style="padding:8px 8px;font-size:11.5px;color:#334155;vertical-align:top;white-space:nowrap;">
                      <div style="font-weight:600;color:#0f172a;">${escapeHtml(formatDateLabel ? formatDateLabel(tx.date) : tx.date)}</div>
                      <div style="font-size:10.5px;color:#64748b;">${escapeHtml(tx.time || '')}</div>
                    </td>
                    <td style="padding:8px 8px;font-size:12px;color:#0f172a;vertical-align:top;">
                      <div style="font-weight:700;">${escapeHtml(meta?.label || tx.type)}</div>
                      ${
                        tx.isProxy
                          ? `<div style="font-size:10.5px;color:#b45309;">${isEn ? 'Proxy:' : 'โอนแทน:'} ${escapeHtml(tx.proxyAccountName || '-')}</div>`
                          : ''
                      }
                      ${noteLine ? `<div style="font-size:10.5px;color:#64748b;">${noteLine}</div>` : ''}
                    </td>
                    <td style="padding:8px 8px;font-size:11px;color:#475569;vertical-align:top;">
                      ${escapeHtml(bankLine || '-')}
                    </td>
                    <td style="padding:8px 8px;text-align:right;font-size:12px;font-weight:700;color:${amtColor};vertical-align:top;white-space:nowrap;">
                      ${amtPrefix}฿${escapeHtml(formatMoney(Math.abs(delta)))}
                    </td>
                    <td style="padding:8px 8px;text-align:right;font-size:12px;font-weight:700;color:#0f172a;vertical-align:top;white-space:nowrap;">
                      ${runSign}฿${escapeHtml(formatMoney(Math.abs(rowRunning)))}
                    </td>
                  </tr>`;
              })
              .join('');

      const firstPageHeaderHtml = `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:16px;">
            <div>
              <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#1d4ed8;">
                ${isEn ? 'ACCOUNT STATEMENT' : 'ใบแจ้งยอดบัญชีรายบุคคล (STATEMENT)'} · ${escapeHtml(statementDocId)}
              </div>
              <h1 style="margin:4px 0 0;font-size:22px;font-weight:800;color:#0f172a;">
                ${escapeHtml(person.name)}${person.nickname ? ` (${escapeHtml(person.nickname)})` : ''}
              </h1>
              <div style="font-size:12px;color:#475569;margin-top:4px;">
                ${isEn ? 'Period:' : 'รอบเดือนที่สรุป:'} <strong style="color:#0f172a;">${escapeHtml(periodLabel)}</strong>
              </div>
            </div>
            <div style="text-align:right;font-size:11.5px;color:#475569;">
              <div style="font-weight:700;color:#0f172a;font-size:13px;">${escapeHtml(ownerName)}</div>
              <div style="margin-top:2px;">${isEn ? 'Issued:' : 'วันที่ออกเอกสาร:'} ${escapeHtml(issuedAt)}</div>
              ${
                person.bankAccount
                  ? `<div style="margin-top:2px;">${escapeHtml(person.bankName || '')} ${escapeHtml(maskBankAccount(person.bankAccount))}</div>`
                  : ''
              }
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:16px;">
            <div style="border:1px solid #fecdd3;background:#fff1f2;border-radius:12px;padding:12px;">
              <div style="font-size:11px;font-weight:600;color:#9f1239;">
                ${isEn ? 'Lent / Outgoing' : 'ยอดโอนออก / ให้ยืม'}
              </div>
              <div style="font-size:18px;font-weight:800;color:#be123c;margin-top:4px;">
                ฿${escapeHtml(formatMoney(periodOut))}
              </div>
            </div>
            <div style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:12px;padding:12px;">
              <div style="font-size:11px;font-weight:600;color:#065f46;">
                ${isEn ? 'Repaid / Offset' : 'ยอดรับคืน / หักคืน'}
              </div>
              <div style="font-size:18px;font-weight:800;color:#047857;margin-top:4px;">
                ฿${escapeHtml(formatMoney(periodIn))}
              </div>
            </div>
            <div style="border:1px solid #cbd5e1;background:#f8fafc;border-radius:12px;padding:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                <span style="font-size:11px;font-weight:600;color:#334155;">
                  ${isEn ? 'Period Net' : 'ยอดสุทธิในรอบนี้'}
                </span>
                ${statusPill}
              </div>
              <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:4px;">
                ${periodNet < -0.005 ? '-' : ''}฿${escapeHtml(formatMoney(Math.abs(periodNet)))}
              </div>
            </div>
          </div>
      `;

      const continuationHeaderHtml = `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #cbd5e1;padding-bottom:10px;margin-bottom:14px;">
            <div style="font-size:14px;font-weight:800;color:#0f172a;">
              ${escapeHtml(person.name)} — ${escapeHtml(periodLabel)}
            </div>
            <div style="font-size:11.5px;color:#64748b;">
              ${escapeHtml(ownerName)} · ${isEn ? 'Continuation' : 'รายการต่อ'}
            </div>
          </div>
      `;

      const tableHtml = `
          <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">
            ${
              isEn
                ? `Transaction Ledger (${enrichedRows.length} items)`
                : `รายละเอียดรายการเดินบัญชี (${enrichedRows.length} รายการ)`
            }
          </div>
          <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
            <thead>
              <tr style="background:#0f172a;color:#ffffff;font-size:11px;text-align:left;">
                <th style="padding:8px;width:32px;text-align:center;">#</th>
                <th style="padding:8px;width:104px;">${isEn ? 'Date / Time' : 'วันที่ / เวลา'}</th>
                <th style="padding:8px;">${isEn ? 'Description' : 'รายละเอียด'}</th>
                <th style="padding:8px;width:145px;">${isEn ? 'Bank / Ref' : 'ธนาคาร / Ref'}</th>
                <th style="padding:8px;width:96px;text-align:right;">${isEn ? 'Amount' : 'ยอดรายการ'}</th>
                <th style="padding:8px;width:100px;text-align:right;">${isEn ? 'Balance' : 'ยอดสะสม'}</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
            </tbody>
          </table>
        </div>
      `;

      const footerHtml = `
        <div style="border-top:1px dashed #cbd5e1;padding-top:10px;margin-top:16px;display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:#64748b;">
          <span>${isEn ? 'Generated by Private Debt Ledger' : 'เอกสารสรุป Statement ประจำเดือน · สมุดหนี้ส่วนตัว'}</span>
          <span>${isEn ? `Page ${pIdx + 1} of ${totalPages}` : `หน้า ${pIdx + 1} / ${totalPages}`}</span>
        </div>
      `;

      const pageHtml = `${isFirst ? firstPageHeaderHtml : continuationHeaderHtml}${tableHtml}${footerHtml}`;
      const canvas = await renderPageCanvas(pageHtml);
      if (pIdx > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, (canvas.height * 210) / canvas.width, undefined, 'FAST');
    }

    const safeName = sanitizeFilePart(person.name, 'member');
    const safePeriod = monthKey === 'all' ? '12months' : sanitizeFilePart(monthKey, 'month');
    const filename = `Statement-${safeName}-${safePeriod}.pdf`;
    pdf.save(filename);
    return { filename };
  } finally {
    if (offscreen.parentNode) {
      offscreen.parentNode.removeChild(offscreen);
    }
  }
}

/**
 * Generate a cash-receipt PDF for an individual transaction in History / Person ledger.
 */
export async function exportTransactionReceiptPdf({
  tx,
  ownerName = '',
  formatMoney,
  formatDateLabel,
  getTypeMeta,
  lang = 'th',
}) {
  if (!tx) throw new Error('Missing transaction');
  const isEn = lang === 'en';
  const meta = getTypeMeta ? getTypeMeta(tx.type, tx.isProxy, tx.offsetCategory) : { label: tx.type };

  const offscreen = document.createElement('div');
  offscreen.style.cssText =
    "position:fixed;left:-10000px;top:0;width:440px;background:#ffffff;color:#0f172a;font-family:Inter,'Noto Sans Thai','Sarabun',system-ui,-apple-system,sans-serif;z-index:-1;";
  document.body.appendChild(offscreen);

  try {
    const block = document.createElement('div');
    block.style.cssText =
      "width:440px;padding:14px 16px;background:#ffffff;color:#0f172a;box-sizing:border-box;font-family:Inter,'Noto Sans Thai','Sarabun',system-ui,-apple-system,sans-serif;line-height:1.4;";

    const badge = buildCenteredPillHtml(isEn ? 'Recorded ✓' : 'บันทึกแล้ว ✓', {
      bg: '#d1fae5',
      color: '#065f46',
      border: '#a7f3d0',
    });

    block.innerHTML = `
      <div style="text-align:center;border-bottom:1.5px dashed #94a3b8;padding-bottom:10px;margin-bottom:10px;">
        <div style="font-size:10.5px;font-weight:700;color:#64748b;letter-spacing:0.06em;">
          ${isEn ? 'TRANSACTION RECEIPT' : 'ใบเสร็จรับเงิน · บันทึกรายการ'}
        </div>
        <div style="font-size:17px;font-weight:800;color:#0f172a;margin-top:3px;">
          ${escapeHtml(tx.personName || '-')}
        </div>
        <div style="margin-top:5px;">${badge}</div>
      </div>

      <div style="border:1px solid #cbd5e1;background:#f8fafc;border-radius:10px;padding:12px;text-align:center;margin-bottom:10px;">
        <div style="font-size:11px;font-weight:600;color:#475569;">${escapeHtml(meta?.label || tx.type)}</div>
        <div style="font-size:24px;font-weight:800;color:#047857;margin-top:2px;">
          ฿${escapeHtml(formatMoney(tx.amount))}
        </div>
        <div style="font-size:11px;color:#64748b;margin-top:2px;">
          ${escapeHtml(formatDateLabel ? formatDateLabel(tx.date) : tx.date)} · ${escapeHtml(tx.time || '')}
        </div>
      </div>

      <div style="font-size:12px;line-height:1.6;border-bottom:1.5px dashed #94a3b8;padding-bottom:8px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;gap:8px;">
          <span style="color:#64748b;">${isEn ? 'From' : 'ผู้โอน / ต้นทาง'}</span>
          <span style="font-weight:700;text-align:right;">${escapeHtml(tx.senderName || '-')}</span>
        </div>
        <div style="display:flex;justify-content:space-between;gap:8px;">
          <span style="color:#64748b;">${isEn ? 'To' : 'ผู้รับ / ปลายทาง'}</span>
          <span style="font-weight:700;text-align:right;">${escapeHtml(tx.recipientName || '-')}</span>
        </div>
        ${
          tx.bankName
            ? `<div style="display:flex;justify-content:space-between;gap:8px;">
                <span style="color:#64748b;">${isEn ? 'Bank' : 'ธนาคาร'}</span>
                <span style="font-weight:600;text-align:right;">${escapeHtml(tx.bankName)}</span>
              </div>`
            : ''
        }
        ${
          tx.qrRef
            ? `<div style="display:flex;justify-content:space-between;gap:8px;">
                <span style="color:#64748b;">Ref</span>
                <span style="font-family:monospace;font-size:11px;text-align:right;">${escapeHtml(tx.qrRef)}</span>
              </div>`
            : ''
        }
        ${
          tx.note
            ? `<div style="display:flex;justify-content:space-between;gap:8px;">
                <span style="color:#64748b;">${isEn ? 'Note' : 'หมายเหตุ'}</span>
                <span style="text-align:right;">${escapeHtml(tx.note)}</span>
              </div>`
            : ''
        }
      </div>

      <div style="text-align:center;font-size:10.5px;color:#64748b;">
        ${escapeHtml(ownerName)} · ${isEn ? 'Verified Ledger Receipt' : 'ออกเอกสารโดยระบบบัญชีส่วนตัว'}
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

    if (tx.slipPreview) {
      try {
        const norm = await normalizeImageForPdf(tx.slipPreview);
        const maxW = usableW - 4;
        const maxH = 150;
        const s = Math.min(maxW / norm.width, maxH / norm.height);
        const drawW = norm.width * s;
        const drawH = norm.height * s;
        const slipPageH = Math.max(115, drawH + 18);
        pdf.addPage([pageW, slipPageH], pageW > slipPageH ? 'landscape' : 'portrait');
        pdf.setFillColor(255, 255, 255);
        pdf.rect(0, 0, pageW, slipPageH, 'F');
        pdf.setDrawColor(203, 213, 225);
        pdf.roundedRect(1.5, 1.5, pageW - 3, slipPageH - 3, 2, 2, 'S');
        pdf.addImage(norm.dataUrl, 'JPEG', (pageW - drawW) / 2, 9, drawW, drawH, undefined, 'FAST');
      } catch {
        // Ignore invalid slip image on page 2
      }
    }

    const safeName = sanitizeFilePart(tx.personName, 'receipt');
    const safeDate = sanitizeFilePart(tx.date, 'date');
    const filename = `Receipt-${safeName}-${safeDate}.pdf`;
    pdf.save(filename);
    return { filename };
  } finally {
    if (offscreen.parentNode) {
      offscreen.parentNode.removeChild(offscreen);
    }
  }
}
