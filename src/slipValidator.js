import jsQR from 'jsqr';
import { THAI_BANKS } from './BankLogo';

function runJsQrOnRegion(img, sx, sy, sw, sh, targetWidth, boostContrast) {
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
  return result && result.data ? result.data : null;
}

export async function decodeQRCodeUniversal(dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  await new Promise((resolve, reject) => {
    img.onload = async () => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // Ignore decode error on already-loaded image
        }
      }
      resolve();
    };
    img.onerror = reject;
  });

  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const barcodes = await detector.detect(img);
      if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
        return barcodes[0].rawValue;
      }
    } catch {
      // Fall through to bundled jsQR
    }
  }

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const attempts = [
    [0, 0, w, h, Math.min(w, 1200), false],
    [w * 0.45, h * 0.35, w * 0.55, h * 0.65, 900, false],
    [w * 0.45, h * 0.35, w * 0.55, h * 0.65, 900, true],
    [0, h * 0.45, w, h * 0.55, 1100, false],
    [0, h * 0.45, w, h * 0.55, 1100, true],
    [w * 0.5, 0, w * 0.5, h, 900, false],
    [0, 0, w, h, Math.min(w, 1800), true],
  ];

  for (const [sx, sy, sw, sh, tw, contrast] of attempts) {
    const found = runJsQrOnRegion(img, sx, sy, sw, sh, tw, contrast);
    if (found) return found;
  }
  return null;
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
