/**
 * Formal financial accounting utilities:
 * - Standard Document Numbering (TX / RCP / OFS / STM)
 * - Per-person Running Balance calculation
 * - UTF-8 BOM CSV/Excel ledger export
 * - Bank account number masking for external statements
 */

export function formatDocumentId(tx, seqIndex = 1) {
  if (!tx) return 'DOC-0000';
  if (tx.docId && typeof tx.docId === 'string') return tx.docId;

  const isOffset = tx.type === 'offset_repay' || tx.type === 'offset_we_pay';
  const isReceipt = tx.type === 'transfer_in';
  const prefix = isOffset ? 'OFS' : isReceipt ? 'RCP' : 'TX';

  const dateStr = String(tx.date || '');
  let ym = '000000';
  const parts = dateStr.split('-');
  if (parts.length >= 2) {
    const y = parseInt(parts[0], 10);
    const m = String(parts[1]).padStart(2, '0');
    if (Number.isFinite(y)) {
      ym = `${y + 543}${m}`;
    }
  }
  const numPart = String(Math.max(1, Number(seqIndex) || 1)).padStart(4, '0');
  return `${prefix}-${ym}-${numPart}`;
}

export function formatStatementDocId(personName = '', monthKey = 'all') {
  const now = new Date();
  let ym = `${now.getFullYear() + 543}${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (monthKey && monthKey !== 'all' && /^\d{4}-\d{2}$/.test(monthKey)) {
    const [y, m] = monthKey.split('-');
    ym = `${parseInt(y, 10) + 543}${m}`;
  }
  let hash = 0;
  const seed = `${personName}-${ym}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9999;
  }
  return `STM-${ym}-${String(Math.abs(hash) || 1).padStart(4, '0')}`;
}

export function maskBankAccount(accountStr = '') {
  const raw = String(accountStr || '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 6) return raw;
  const visibleTail = digits.slice(-4);
  return `xxx-x-xx${visibleTail.slice(0, 3)}-${visibleTail.slice(3)}`;
}

/**
 * Compute per-person running balance after each transaction (chronological order)
 * and assign deterministic document IDs.
 */
export function computeAccountingMaps(transactions = []) {
  const list = Array.isArray(transactions) ? transactions : [];
  const chronological = [...list].sort((a, b) => {
    const keyA = `${a.date || ''} ${a.time || '00:00'} ${a.id || ''}`;
    const keyB = `${b.date || ''} ${b.time || '00:00'} ${b.id || ''}`;
    return keyA.localeCompare(keyB);
  });

  const docIdMap = {};
  const runningBalanceMap = {};
  const perPersonBalance = {};
  const seqByMonthPrefix = {};

  chronological.forEach((tx) => {
    const pName = String(tx.personName || '').trim() || 'ไม่ระบุชื่อ';
    const amt = Number(tx.amount) || 0;
    const isOut =
      tx.type === 'transfer_out' ||
      tx.type === 'debt_they_owe' ||
      tx.type === 'offset_we_pay';
    const delta = isOut ? amt : -amt;
    perPersonBalance[pName] = (perPersonBalance[pName] || 0) + delta;
    runningBalanceMap[tx.id] = perPersonBalance[pName];

    const ymKey = String(tx.date || '').slice(0, 7) || '0000-00';
    const isOffset = tx.type === 'offset_repay' || tx.type === 'offset_we_pay';
    const isReceipt = tx.type === 'transfer_in';
    const prefix = isOffset ? 'OFS' : isReceipt ? 'RCP' : 'TX';
    const bucket = `${prefix}-${ymKey}`;
    seqByMonthPrefix[bucket] = (seqByMonthPrefix[bucket] || 0) + 1;
    docIdMap[tx.id] = formatDocumentId(tx, seqByMonthPrefix[bucket]);
  });

  return { docIdMap, runningBalanceMap };
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Export transactions to Excel-compatible UTF-8 BOM CSV file.
 */
export function exportTransactionsToCsv({
  transactions = [],
  docIdMap = {},
  runningBalanceMap = {},
  getTypeLabel,
  filename = 'ledger-report.csv',
  lang = 'th',
}) {
  const headers =
    lang === 'en'
      ? [
          'Document ID',
          'Date',
          'Time',
          'Contact',
          'Type',
          'Bank',
          'Bank Ref',
          'Amount (THB)',
          'Running Balance (THB)',
          'Status',
          'Note',
        ]
      : [
          'เลขที่เอกสาร',
          'วันที่',
          'เวลา',
          'ชื่อคู่รายการ',
          'ประเภทรายการ',
          'ธนาคาร',
          'เลขที่อ้างอิงสลิป',
          'จำนวนเงิน (บาท)',
          'ยอดคงเหลือสะสม (บาท)',
          'สถานะ',
          'หมายเหตุ',
        ];

  const sorted = [...transactions].sort((a, b) =>
    `${b.date || ''} ${b.time || ''}`.localeCompare(`${a.date || ''} ${a.time || ''}`)
  );

  const rows = sorted.map((tx, idx) => {
    const isOut =
      tx.type === 'transfer_out' ||
      tx.type === 'debt_they_owe' ||
      tx.type === 'offset_we_pay';
    const signedAmt = isOut ? Number(tx.amount) || 0 : -(Number(tx.amount) || 0);
    const runBal = runningBalanceMap[tx.id];
    const docId = docIdMap[tx.id] || formatDocumentId(tx, idx + 1);
    const statusLabel = tx.qrRef || tx.slipImage
      ? lang === 'en'
        ? 'Verified Slip'
        : 'แนบสลิปแล้ว'
      : lang === 'en'
      ? 'Recorded'
      : 'บันทึกแล้ว';
    return [
      docId,
      tx.date || '',
      tx.time || '',
      tx.personName || '',
      typeof getTypeLabel === 'function' ? getTypeLabel(tx) : tx.type || '',
      tx.bankName || '',
      tx.qrRef || '',
      signedAmt.toFixed(2),
      typeof runBal === 'number' ? runBal.toFixed(2) : '',
      statusLabel,
      tx.note || '',
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Export Audit Trail logs to UTF-8 BOM CSV file.
 */
export function exportAuditLogsToCsv(auditLogs = [], lang = 'th') {
  const headers =
    lang === 'en'
      ? ['Timestamp', 'Actor', 'Action', 'Target', 'Previous Amount', 'New Amount', 'Details']
      : ['วัน-เวลา', 'ผู้ดำเนินการ', 'การกระทำ', 'รายการเป้าหมาย', 'ยอดเดิม (บาท)', 'ยอดใหม่ (บาท)', 'รายละเอียด'];

  const rows = (Array.isArray(auditLogs) ? auditLogs : []).map((log) => [
    log.timestamp ? new Date(log.timestamp).toLocaleString(lang === 'en' ? 'en-US' : 'th-TH') : '',
    log.actor || '',
    log.action || '',
    log.target || '',
    log.prevAmount != null ? Number(log.prevAmount).toFixed(2) : '',
    log.nextAmount != null ? Number(log.nextAmount).toFixed(2) : '',
    log.detail || '',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
