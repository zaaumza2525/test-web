import jsQR from 'jsqr';
import { THAI_BANKS } from './BankLogo';

function runJsQrWithLocation(img, sx, sy, sw, sh, targetWidth, boostContrast) {
  const canvas = document.createElement('canvas');
  const scale = targetWidth / Math.max(sw, 1);
  const cw = Math.max(64, Math.round(sw * scale));
  const ch = Math.max(64, Math.round(sh * scale));
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  const imageData = ctx.getImageData(0, 0, cw, ch);

  if (boostContrast) {
    const d = imageData.data;
    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const bw = gray < 145 ? 0 : 255;
      d[i] = bw;
      d[i + 1] = bw;
      d[i + 2] = bw;
    }
  }

  const result = jsQR(imageData.data, cw, ch, {
    inversionAttempts: 'attemptBoth',
  });
  if (!result || !result.data) return null;

  const loc = result.location;
  const mappedLocation = loc
    ? {
        topLeftCorner: { x: sx + loc.topLeftCorner.x / scale, y: sy + loc.topLeftCorner.y / scale },
        topRightCorner: { x: sx + loc.topRightCorner.x / scale, y: sy + loc.topRightCorner.y / scale },
        bottomLeftCorner: {
          x: sx + loc.bottomLeftCorner.x / scale,
          y: sy + loc.bottomLeftCorner.y / scale,
        },
        bottomRightCorner: {
          x: sx + loc.bottomRightCorner.x / scale,
          y: sy + loc.bottomRightCorner.y / scale,
        },
      }
    : null;
  return { data: result.data, location: mappedLocation };
}

function loadImageElement(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Ignore decode error on already-loaded image
        }
      }
      resolve(img);
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export async function decodeQRCodeWithLocation(dataUrl) {
  const img = await loadImageElement(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const attempts = [
    [0, 0, w, h, Math.min(w, 1200), false],
    [w * 0.1, h * 0.12, w * 0.8, h * 0.76, 1000, false],
    [w * 0.1, h * 0.12, w * 0.8, h * 0.76, 1000, true],
    [w * 0.45, h * 0.35, w * 0.55, h * 0.65, 900, false],
    [w * 0.45, h * 0.35, w * 0.55, h * 0.65, 900, true],
    [0, h * 0.45, w, h * 0.55, 1100, false],
    [0, h * 0.45, w, h * 0.55, 1100, true],
    [w * 0.5, 0, w * 0.5, h, 900, false],
    [0, 0, w, h, Math.min(w, 1800), true],
  ];

  for (const [sx, sy, sw, sh, tw, contrast] of attempts) {
    const found = runJsQrWithLocation(img, sx, sy, sw, sh, tw, contrast);
    if (found) {
      return {
        data: found.data,
        location: found.location,
        img,
        width: w,
        height: h,
      };
    }
  }

  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const barcodes = await detector.detect(img);
      if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
        const box = barcodes[0].boundingBox;
        const mappedLocation = box
          ? {
              topLeftCorner: { x: box.x, y: box.y },
              topRightCorner: { x: box.x + box.width, y: box.y },
              bottomLeftCorner: { x: box.x, y: box.y + box.height },
              bottomRightCorner: { x: box.x + box.width, y: box.y + box.height },
            }
          : null;
        return {
          data: barcodes[0].rawValue,
          location: mappedLocation,
          img,
          width: w,
          height: h,
        };
      }
    } catch {
      // Ignore native BarcodeDetector failure
    }
  }

  return null;
}

export async function decodeQRCodeUniversal(dataUrl) {
  const res = await decodeQRCodeWithLocation(dataUrl);
  return res ? res.data : null;
}

function parseTlvMap(str) {
  const tags = {};
  let idx = 0;
  let validCount = 0;
  while (idx + 4 <= str.length) {
    const tag = str.slice(idx, idx + 2);
    const lenStr = str.slice(idx + 2, idx + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenStr)) break;
    const len = parseInt(lenStr, 10);
    if (isNaN(len) || len < 0 || idx + 4 + len > str.length) break;
    tags[tag] = str.slice(idx + 4, idx + 4 + len);
    idx += 4 + len;
    validCount += 1;
  }
  return { tags, parsedLength: idx, complete: idx === str.length && validCount > 0 };
}

/**
 * Parse Thai Bank e-Slip Mini-QR / PromptPay EMVCo payload and strictly classify
 * whether it is a genuine Thai Bank transfer slip QR (excluding URLs, PromptPay receive QRs, etc.).
 */
export function parseThaiSlipQR(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  // Reject URLs, Wi-Fi QR, LINE links, plain non-TLV text immediately
  if (/^(https?:\/\/|wifi:|mailto:|tel:|line:\/\/|sms:)/i.test(cleaned)) {
    return {
      raw: cleaned,
      bankCode: '',
      bankName: '',
      refId: '',
      amount: '',
      isThaiBankSlip: false,
      isPromptPayQr: false,
    };
  }

  let bankCode = '';
  let refId = '';
  let amount = '';
  let isThaiBankSlip = false;
  let isPromptPayQr = false;

  try {
    const { tags, complete } = parseTlvMap(cleaned);

    // Detect PromptPay merchant/receive QR (NOT a transfer receipt slip)
    const tag29 = tags['29'] || '';
    const tag30 = tags['30'] || '';
    if (
      tag29.includes('A000000677010111') ||
      tag29.includes('A000000677010112') ||
      tag30.includes('A000000677010111') ||
      tag30.includes('A000000677010112')
    ) {
      isPromptPayQr = true;
    }

    if (tags['00'] && tags['00'].length >= 8) {
      const { tags: sub, complete: subComplete } = parseTlvMap(tags['00']);
      const aid = sub['00'] || '';
      const subBank = String(sub['01'] || '').trim();
      const subRef = String(sub['02'] || '').trim();
      if (subBank) bankCode = subBank.padStart(3, '0');
      if (subRef) refId = subRef;

      // Bank of Thailand / ITMX Thai e-Slip Mini-QR validation:
      // Root tag 00 contains subtag 00 = '000001' (or valid Thai bank code + >= 8-char transRef)
      // plus country/spec tag 51 = 'TH' or valid TLV completeness without PromptPay AID
      const hasKnownBank = Boolean(bankCode && THAI_BANKS[bankCode]);
      const has3DigitBank = /^\d{3}$/.test(bankCode);
      const hasBotAid = aid === '000001';
      const hasThCountry = tags['51'] === 'TH' || tags['58'] === 'TH';

      if (
        !isPromptPayQr &&
        ((hasBotAid && has3DigitBank && refId.length >= 6) ||
          (hasKnownBank && refId.length >= 8 && (subComplete || hasThCountry || complete)))
      ) {
        isThaiBankSlip = true;
      }
    }

    if (tags['54'] && !isNaN(parseFloat(tags['54']))) {
      amount = String(parseFloat(tags['54']));
    }
  } catch {
    isThaiBankSlip = false;
  }

  return {
    raw: cleaned,
    bankCode,
    bankName: THAI_BANKS[bankCode] || (bankCode ? `รหัสธนาคาร ${bankCode}` : ''),
    refId: refId || '',
    amount,
    isThaiBankSlip,
    isPromptPayQr,
  };
}

/**
 * Strictly validate whether an uploaded image is a real Thai Bank transfer slip.
 * Rejects photos, unrelated receipts without bank e-Slip QR, and non-bank QRs.
 */
export async function validateBankSlipImage(dataUrl) {
  try {
    const rawQr = await decodeQRCodeUniversal(dataUrl);
    if (!rawQr) {
      return {
        valid: false,
        reason: 'ไม่พบ QR Code ของธนาคารในรูปนี้ (ไม่ใช่สลิปธนาคาร)',
        parsed: null,
      };
    }
    const parsed = parseThaiSlipQR(rawQr);
    if (!parsed || !parsed.isThaiBankSlip) {
      return {
        valid: false,
        reason: parsed?.isPromptPayQr
          ? 'รูปนี้เป็น QR รับเงิน PromptPay ไม่ใช่สลิปโอนเงินของธนาคาร'
          : 'QR ในรูปนี้ไม่ใช่รหัสอ้างอิงสลิปโอนเงินของธนาคาร',
        parsed,
      };
    }
    return {
      valid: true,
      reason: 'ตรวจสอบพบ QR สลิปธนาคารถูกต้อง',
      parsed,
    };
  } catch (err) {
    return {
      valid: false,
      reason: err?.message || 'ไม่สามารถอ่านข้อมูลสลิปธนาคารจากรูปนี้ได้',
      parsed: null,
    };
  }
}

function cleanPossibleMerchantName(val) {
  const s = String(val || '').replace(/\s+/g, ' ').trim();
  if (!s || s.length < 2) return '';
  if (/^(na|n\/a|none|null|promptpay|thai\s*qr|thai\s*qr\s*payment|payment|merchant|ร้านค้า|ผู้รับเงิน|\*+|-+)$/i.test(s)) {
    return '';
  }
  return s;
}

function formatThaiPromptPayProxy(rawProxy) {
  const digits = String(rawProxy || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0066') && digits.length === 13) {
    const local = `0${digits.slice(4)}`;
    return `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
  }
  if (digits.length === 13) {
    return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`;
  }
  return digits;
}

/**
 * Parse Thai PromptPay / Thai QR Payment EMVCo payload (Tag 29/30/31 ITMX AID).
 * Rejects URLs and bank transfer e-Slip receipts.
 */
export function parseThaiPaymentQR(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  if (/^(https?:\/\/|wifi:|mailto:|tel:|line:\/\/|sms:)/i.test(cleaned)) {
    return {
      raw: cleaned,
      isThaiPaymentQr: false,
      isTransferSlip: false,
      qrName: '',
      proxyId: '',
      amount: '',
    };
  }

  const slipCheck = parseThaiSlipQR(cleaned);
  if (slipCheck?.isThaiBankSlip) {
    return {
      raw: cleaned,
      isThaiPaymentQr: false,
      isTransferSlip: true,
      qrName: '',
      proxyId: '',
      amount: slipCheck.amount || '',
    };
  }

  try {
    const { tags } = parseTlvMap(cleaned);
    const aidFields = [tags['29'] || '', tags['30'] || '', tags['31'] || ''];
    const hasPromptPayAid = aidFields.some((val) => /A000000677/i.test(val));
    const isEmvco = tags['00'] === '01';
    const isThai = tags['58'] === 'TH' || tags['53'] === '764' || Boolean(slipCheck?.isPromptPayQr);

    if (!(isEmvco && hasPromptPayAid && isThai)) {
      return {
        raw: cleaned,
        isThaiPaymentQr: false,
        isTransferSlip: false,
        qrName: '',
        proxyId: '',
        amount: '',
      };
    }

    let qrName = '';
    if (tags['64']) {
      const { tags: altTags } = parseTlvMap(tags['64']);
      qrName = cleanPossibleMerchantName(altTags['01']);
    }
    if (!qrName && tags['59']) {
      qrName = cleanPossibleMerchantName(tags['59']);
    }

    let proxyId = '';
    for (const field of [tags['29'], tags['30']]) {
      if (!field) continue;
      const { tags: sub } = parseTlvMap(field);
      const rawTarget = sub['01'] || sub['02'] || sub['03'] || sub['04'] || '';
      if (rawTarget) {
        proxyId = formatThaiPromptPayProxy(rawTarget) || rawTarget;
        break;
      }
    }

    const amount =
      tags['54'] && !isNaN(parseFloat(tags['54'])) ? String(parseFloat(tags['54'])) : '';

    return {
      raw: cleaned,
      isThaiPaymentQr: true,
      isTransferSlip: false,
      qrName,
      proxyId,
      amount,
    };
  } catch {
    return {
      raw: cleaned,
      isThaiPaymentQr: false,
      isTransferSlip: false,
      qrName: '',
      proxyId: '',
      amount: '',
    };
  }
}

function normalizeOcrLine(line) {
  return String(line || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[|•_~`"'“”‘’]+/g, ' ')
    .replace(/นาง\s+สาว/g, 'นางสาว')
    .replace(/น\s*\.\s*ส\s*\./g, 'น.ส.')
    .replace(/ด\s*\.\s*ช\s*\./g, 'ด.ช.')
    .replace(/ด\s*\.\s*ญ\s*\./g, 'ด.ญ.')
    .replace(/ว่า\s+ที่\s*ร\s*\.\s*ต\s*\./g, 'ว่าที่ ร.ต.')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTrailingAccountNoise(text) {
  return String(text || '')
    .replace(/(?:เบอร์|โทร|มือถือ|เลขที่|บัญชี|รหัส|พร้อมเพย์|PromptPay|Account|Mobile|Tel|xxx+|\d{3,}).*$/i, '')
    .replace(/[\-–—:,.;\s]+$/, '')
    .trim();
}

const OCR_BOILERPLATE_RE =
  /thai\s*qr|payment|prompt\s*pay|พร้อมเพย์|สแกน|โอนเงิน|เข้าบัญชี|รับเงิน|เบอร์โทรศัพท์|โทรศัพท์|มือถือ|เลขที่บัญชี|เลขบัญชี|รหัสอ้างอิง|อ้างอิง|จำนวนเงิน|ธนาคาร|กสิกร|ไทยพาณิชย์|กรุงไทย|กรุงเทพ|ออมสิน|กรุงศรี|ทีทีบี|ยูโอบี|ธกส|อาคารสงเคราะห์|mymo|k\s*plus|kbank|scb|ktb|bbl|gsb|ttb|bay|scan|mobile|account|ref\b|xxx|\d{4,}/i;

/**
 * Extract Thai/English account holder name from Tesseract OCR text around a PromptPay QR card.
 */
export function parseRecipientNameFromOcrText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  const lines = rawText
    .split(/\r?\n/)
    .map(normalizeOcrLine)
    .filter((l) => l.length >= 3);

  // Pass 1: Look for Thai or English honorific titles (highest precision)
  const titleRegex =
    /(?:ชื่อ(?:บัญชี)?\s*[:：]?\s*)?((?:นางสาว|นาง|นาย|น\.ส\.|ด\.ช\.|ด\.ญ\.|ว่าที่\s*ร\.ต\.|ผศ\.|รศ\.|ศ\.|ดร\.|นพ\.|พญ\.|ทพ\.|คุณ|MR\.?|MRS\.?|MS\.?|MISS)\s*[ก-๙A-Za-z][ก-๙A-Za-z\s.\-]{2,60})/i;

  for (const line of lines) {
    const m = line.match(titleRegex);
    if (m && m[1]) {
      const cleaned = stripTrailingAccountNoise(m[1]).replace(/\s+/g, ' ').trim();
      if (cleaned.length >= 4 && !/^(สแกน|พร้อมเพย์|ธนาคาร)/i.test(cleaned)) {
        return cleaned;
      }
    }
  }

  // Pass 2: Explicit "ชื่อ:" / "Account Name:" prefix
  for (const line of lines) {
    const m = line.match(/^(?:ชื่อบัญชี|ชื่อผู้รับ|ชื่อ|Account\s*Name|Name)\s*[:：]\s*(.+)$/i);
    if (m && m[1]) {
      const cleaned = stripTrailingAccountNoise(m[1]).replace(/\s+/g, ' ').trim();
      if (cleaned.length >= 3 && !OCR_BOILERPLATE_RE.test(cleaned)) {
        return cleaned;
      }
    }
  }

  // Pass 3: Multi-word Thai or English name line that isn't boilerplate bank copy
  for (const line of lines) {
    if (OCR_BOILERPLATE_RE.test(line)) continue;
    const cleaned = stripTrailingAccountNoise(line).replace(/\s+/g, ' ').trim();
    if (!cleaned || cleaned.length < 4 || cleaned.length > 55) continue;
    if (/[ก-๙]{2,}\s+[ก-๙]{2,}/.test(cleaned) || /^[A-Za-z]{2,}\s+[A-Za-z]{2,}(?:\s+[A-Za-z]{2,})?$/.test(cleaned)) {
      return cleaned;
    }
  }

  return '';
}

let ocrWorkerPromise = null;

async function getThaiEngOcrWorker() {
  if (!ocrWorkerPromise) {
    ocrWorkerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker(['tha', 'eng']);
      return worker;
    })().catch((err) => {
      ocrWorkerPromise = null;
      throw err;
    });
  }
  return ocrWorkerPromise;
}

function renderOcrCropCanvas(img, sx, sy, sw, sh, highContrast = false) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(2.5, Math.max(1.6, 1080 / Math.max(sw, 1)));
  const cw = Math.max(64, Math.round(sw * scale));
  const ch = Math.max(48, Math.round(sh * scale));
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);

  const imageData = ctx.getImageData(0, 0, cw, ch);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const val = highContrast
      ? Math.max(0, Math.min(255, (gray - 128) * 1.28 + 130))
      : Math.round(gray);
    d[i] = val;
    d[i + 1] = val;
    d[i + 2] = val;
    d[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

async function runOcrPass(worker, canvas, timeoutMs = 20000) {
  if (!canvas) return '';
  const ocrPromise = worker.recognize(canvas);
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('OCR timeout')), timeoutMs)
  );
  const res = await Promise.race([ocrPromise, timeoutPromise]);
  return res?.data?.text || '';
}

export async function extractRecipientNameViaOcr(img, location) {
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return '';

    const worker = await getThaiEngOcrWorker();

    let qrBottomY = Math.round(h * 0.58);
    let qrTopY = Math.round(h * 0.22);
    let cropX = 0;
    let cropW = w;

    if (location) {
      const topY = Math.min(
        location.topLeftCorner?.y ?? h * 0.25,
        location.topRightCorner?.y ?? h * 0.25
      );
      const bottomY = Math.max(
        location.bottomLeftCorner?.y ?? h * 0.6,
        location.bottomRightCorner?.y ?? h * 0.6
      );
      const leftX = Math.min(
        location.topLeftCorner?.x ?? 0,
        location.bottomLeftCorner?.x ?? 0
      );
      const rightX = Math.max(
        location.topRightCorner?.x ?? w,
        location.bottomRightCorner?.x ?? w
      );
      const qrW = Math.max(40, rightX - leftX);
      const qrCenterX = (leftX + rightX) / 2;

      qrTopY = Math.max(0, Math.round(topY));
      qrBottomY = Math.min(h - 32, Math.round(bottomY));
      const padHalf = Math.max(qrW * 1.35, w * 0.48);
      cropX = Math.max(0, Math.round(qrCenterX - padHalf));
      cropW = Math.min(w - cropX, Math.round(padHalf * 2));
    }

    // Primary crop: region below QR square (standard PromptPay layout puts Thai name right below QR)
    const belowY = Math.max(0, qrBottomY - 4);
    const belowH = h - belowY;
    if (belowH >= 32) {
      const canvas1 = renderOcrCropCanvas(img, cropX, belowY, cropW, belowH, false);
      const text1 = await runOcrPass(worker, canvas1);
      const name1 = parseRecipientNameFromOcrText(text1);
      if (name1) return name1;

      const canvas2 = renderOcrCropCanvas(img, cropX, belowY, cropW, belowH, true);
      const text2 = await runOcrPass(worker, canvas2);
      const name2 = parseRecipientNameFromOcrText(text2);
      if (name2) return name2;
    }

    // Secondary crop: region above QR square (some banks render holder name above QR)
    if (qrTopY >= 40) {
      const canvasAbove = renderOcrCropCanvas(img, cropX, 0, cropW, qrTopY + 4, false);
      const textAbove = await runOcrPass(worker, canvasAbove);
      const nameAbove = parseRecipientNameFromOcrText(textAbove);
      if (nameAbove) return nameAbove;
    }

    return '';
  } catch {
    return '';
  }
}

/**
 * Validate uploaded Payer Receiving QR image:
 * - Must contain a genuine Thai PromptPay / Thai QR Payment code (rejects unrelated photos & transfer slips)
 * - Extracts account holder name automatically from EMVCo tags or client-side Thai OCR below the QR.
 */
export async function validatePaymentQrImage(dataUrl) {
  try {
    const decoded = await decodeQRCodeWithLocation(dataUrl);
    if (!decoded || !decoded.data) {
      return {
        valid: false,
        reason: 'ไม่พบ QR Code รับเงินในรูปนี้ กรุณาอัปโหลดรูป QR PromptPay ของธนาคาร',
        parsed: null,
        recipientName: '',
        proxyId: '',
      };
    }

    const parsed = parseThaiPaymentQR(decoded.data);
    if (parsed?.isTransferSlip) {
      return {
        valid: false,
        reason: 'รูปนี้เป็นสลิปโอนเงิน ไม่ใช่ QR Code สำหรับรับโอนเงิน PromptPay',
        parsed,
        recipientName: '',
        proxyId: '',
      };
    }

    if (!parsed || !parsed.isThaiPaymentQr) {
      return {
        valid: false,
        reason: 'QR ในรูปนี้ไม่ใช่ QR รับเงิน PromptPay / ธนาคารไทย',
        parsed,
        recipientName: '',
        proxyId: '',
      };
    }

    let recipientName = parsed.qrName || '';
    if (!recipientName) {
      recipientName = await extractRecipientNameViaOcr(decoded.img, decoded.location);
    }

    return {
      valid: true,
      reason: 'ตรวจสอบพบ QR รับเงิน PromptPay ถูกต้อง',
      parsed,
      recipientName,
      proxyId: parsed.proxyId || '',
    };
  } catch (err) {
    return {
      valid: false,
      reason: err?.message || 'ไม่สามารถตรวจสอบ QR Code จากรูปนี้ได้',
      parsed: null,
      recipientName: '',
      proxyId: '',
    };
  }
}

const SLIP_MONTH_MAP = {
  'ม.ค.': 1, 'มค': 1, 'มกราคม': 1, jan: 1, january: 1,
  'ก.พ.': 2, 'กพ': 2, 'กุมภาพันธ์': 2, feb: 2, february: 2,
  'มี.ค.': 3, 'มีค': 3, 'มีนาคม': 3, mar: 3, march: 3,
  'เม.ย.': 4, 'เมย': 4, 'เมษายน': 4, apr: 4, april: 4,
  'พ.ค.': 5, 'พค': 5, 'พฤษภาคม': 5, may: 5,
  'มิ.ย.': 6, 'มิย': 6, 'มิถุนายน': 6, jun: 6, june: 6,
  'ก.ค.': 7, 'กค': 7, 'กรกฎาคม': 7, jul: 7, july: 7,
  'ส.ค.': 8, 'สค': 8, 'สิงหาคม': 8, aug: 8, august: 8,
  'ก.ย.': 9, 'กย': 9, 'กันยายน': 9, sep: 9, sept: 9, september: 9,
  'ต.ค.': 10, 'ตค': 10, 'ตุลาคม': 10, oct: 10, october: 10,
  'พ.ย.': 11, 'พย': 11, 'พฤศจิกายน': 11, nov: 11, november: 11,
  'ธ.ค.': 12, 'ธค': 12, 'ธันวาคม': 12, dec: 12, december: 12,
};

const SLIP_HONORIFIC_RE =
  /^(?:นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|ว่าที่\s*ร\.ต\.|MR\.?|MS\.?|MRS\.?|MISS)\s+(.+)$/i;

function cleanSlipPersonLine(raw) {
  let s = normalizeOcrLine(raw)
    .replace(/^(?:จาก|ผู้โอน|ไปยัง|ถึง|ผู้รับเงิน|ผู้รับ|ชื่อบัญชี|บัญชี|From|To)\s*[:：\-]?\s*/i, '')
    .trim();
  s = stripTrailingAccountNoise(s);
  s = s.replace(/^[\-–—:,.;\s]+|[\-–—:,.;\s]+$/g, '').trim();
  return s;
}

export function parseSlipDetailsFromOcrText(rawText) {
  const result = {
    senderName: '',
    recipientName: '',
    amount: '',
    date: '',
    time: '',
  };
  if (!rawText || typeof rawText !== 'string') return result;

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => normalizeOcrLine(l))
    .filter((l) => l.length >= 2);

  // 1. Extract names (sender first, recipient second)
  const nameCandidates = [];
  const pushUniqueName = (candidate, priority = 1) => {
    const clean = cleanSlipPersonLine(candidate);
    if (!clean || clean.length < 3 || clean.length > 64) return;
    if (OCR_BOILERPLATE_RE.test(clean)) return;
    const thaiCount = (clean.match(/[\u0E00-\u0E7F]/g) || []).length;
    const latinCount = (clean.match(/[A-Za-z]/g) || []).length;
    if (thaiCount + latinCount < 3) return;
    if (nameCandidates.some((c) => c.name.toLowerCase() === clean.toLowerCase())) return;
    nameCandidates.push({ name: clean, priority });
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    // Explicit From/To label on same line or next line
    const fromMatch = line.match(/^(?:จาก|ผู้โอน|From)\s*[:：\-]?\s*(.*)$/i);
    if (fromMatch) {
      const rest = (fromMatch[1] || '').trim();
      if (rest.length >= 3) pushUniqueName(rest, 3);
      else if (lines[i + 1]) pushUniqueName(lines[i + 1], 3);
      continue;
    }
    const toMatch = line.match(/^(?:ไปยัง|ถึง|ผู้รับเงิน|ผู้รับ|To)\s*[:：\-]?\s*(.*)$/i);
    if (toMatch) {
      const rest = (toMatch[1] || '').trim();
      if (rest.length >= 3) pushUniqueName(rest, 3);
      else if (lines[i + 1]) pushUniqueName(lines[i + 1], 3);
      continue;
    }

    // Honorific-prefixed names (most reliable on Thai bank slips)
    const cleanLine = cleanSlipPersonLine(line);
    if (SLIP_HONORIFIC_RE.test(cleanLine)) {
      pushUniqueName(cleanLine, 4);
      continue;
    }

    // Embedded honorific mid-line (e.g., "โอนให้ นาย สมชาย ใจดี")
    const midHonorific = line.match(
      /((?:นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|MR\.?|MS\.?|MRS\.?|MISS)\s+[\u0E00-\u0E7FA-Za-z][^\d]{2,48})/i
    );
    if (midHonorific) {
      pushUniqueName(midHonorific[1], 3);
    }
  }

  // Fallback: two-word Thai/English name lines if fewer than 2 candidates found
  if (nameCandidates.length < 2) {
    for (const line of lines) {
      const clean = cleanSlipPersonLine(line);
      if (!clean || OCR_BOILERPLATE_RE.test(clean)) continue;
      if (/\d/.test(clean)) continue;
      if (/^[\u0E00-\u0E7F]{2,}\s+[\u0E00-\u0E7F]{2,}/.test(clean) || /^[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(clean)) {
        pushUniqueName(clean, 1);
      }
      if (nameCandidates.length >= 2) break;
    }
  }

  if (nameCandidates.length >= 1) result.senderName = nameCandidates[0].name;
  if (nameCandidates.length >= 2) result.recipientName = nameCandidates[1].name;

  // 2. Extract amount (skip 0.00 fee lines)
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/ค่าธรรมเนียม|fee/i.test(line)) continue;
    const isAmountLine = /จำนวนเงิน|จำนวน|ยอดเงิน|amount|บาท|thb|฿/i.test(line);
    const amtMatch = line.match(/(\d{1,3}(?:,\d{3})*\.\d{2})/);
    if (amtMatch) {
      const num = parseFloat(amtMatch[1].replace(/,/g, ''));
      if (Number.isFinite(num) && num > 0 && (isAmountLine || !result.amount)) {
        result.amount = String(num);
        if (isAmountLine) break;
      }
    }
  }

  // 3. Extract date
  const fullText = lines.join(' ');
  const dateMatch = fullText.match(
    /(\d{1,2})\s*(ม\.?ค\.?|ก\.?พ\.?|มี\.?ค\.?|เม\.?ย\.?|พ\.?ค\.?|มิ\.?ย\.?|ก\.?ค\.?|ส\.?ค\.?|ก\.?ย\.?|ต\.?ค\.?|พ\.?ย\.?|ธ\.?ค\.?|มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s*(\d{2,4})/i
  );
  if (dateMatch) {
    const day = parseInt(dateMatch[1], 10);
    const rawMon = dateMatch[2].toLowerCase().replace(/\s+/g, '');
    const mon =
      SLIP_MONTH_MAP[rawMon] ||
      SLIP_MONTH_MAP[`${rawMon}.`] ||
      SLIP_MONTH_MAP[rawMon.replace(/\./g, '')] ||
      0;
    let yr = parseInt(dateMatch[3], 10);
    if (yr < 100) {
      // 2-digit Buddhist year (e.g. 69 -> 2569 -> 2026) vs 2-digit CE year (e.g. 26 -> 2026)
      yr = yr >= 50 ? 2500 + yr - 543 : 2000 + yr;
    } else if (yr >= 2400) {
      yr -= 543;
    }
    if (day >= 1 && day <= 31 && mon >= 1 && mon <= 12 && yr >= 2000 && yr <= 2100) {
      result.date = `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // 4. Extract time (HH:MM)
  const timeMatch = fullText.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*(?:น\.|น\b|am|pm)?/i);
  if (timeMatch) {
    result.time = `${String(parseInt(timeMatch[1], 10)).padStart(2, '0')}:${timeMatch[2]}`;
  }

  return result;
}

/**
 * Extract sender/recipient names, amount, date, and time from a Thai bank transfer slip via client-side OCR.
 */
export async function extractSlipDetailsViaOcr(dataUrl) {
  try {
    const img = await loadImageElement(dataUrl);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    const worker = await getThaiEngOcrWorker();
    // Upper 82% of slip contains date/time, sender, recipient, and amount (excludes bottom QR noise)
    const cropH = Math.max(64, Math.round(h * 0.85));
    const canvas1 = renderOcrCropCanvas(img, 0, 0, w, cropH, false);
    const text1 = await runOcrPass(worker, canvas1, 22000);
    const parsed1 = parseSlipDetailsFromOcrText(text1);
    if (parsed1.senderName && parsed1.recipientName) {
      return parsed1;
    }

    const canvas2 = renderOcrCropCanvas(img, 0, 0, w, cropH, true);
    const text2 = await runOcrPass(worker, canvas2, 22000);
    const parsed2 = parseSlipDetailsFromOcrText(text2);
    return {
      senderName: parsed1.senderName || parsed2.senderName || '',
      recipientName: parsed1.recipientName || parsed2.recipientName || '',
      amount: parsed1.amount || parsed2.amount || '',
      date: parsed1.date || parsed2.date || '',
      time: parsed1.time || parsed2.time || '',
    };
  } catch {
    return null;
  }
}

