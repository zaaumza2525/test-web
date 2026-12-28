import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Lock,
  Unlock,
  ShieldCheck,
  ShieldAlert,
  ScanLine,
  QrCode,
  Upload,
  ArrowUpRight,
  ArrowDownLeft,
  Users,
  History,
  LayoutDashboard,
  Settings,
  Plus,
  Search,
  Check,
  X,
  AlertTriangle,
  UserCheck,
  User,
  Calendar,
  Clock,
  FileText,
  Tag,
  RefreshCw,
  Download,
  Copy,
  Cloud,
  Smartphone,
  Monitor,
  Tablet,
  Trash2,
  Edit3,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Moon,
  Sun,
  KeyRound,
  CheckCircle2,
  Wallet,
  Scale,
  Eye,
  EyeOff,
  Building2,
  Receipt,
  Image as ImageIcon,
  Delete,
  Keyboard,
  Grid,
  Code2,
  SlidersHorizontal,
  ArrowRight,
  Activity,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  MessageCircle,
  Send,
  Camera,
  Pin,
  CreditCard,
  Mail,
  Phone,
  Banknote,
  LogOut,
  Wine,
  Menu,
  Globe,
  Sunset,
  Repeat,
  Link2,
  Table2,
  ClipboardList,
} from 'lucide-react';
import { THAI_FESTIVAL_THEMES } from './thaiFestivals';
import {
  THAI_BANK_LIST,
  THAI_BANKS,
  findThaiBank,
  BankLogo,
} from './BankLogo';
import {
  decodeQRCodeUniversal,
  parseThaiSlipQR,
  validateBankSlipImage,
  extractSlipDetailsViaOcr,
} from './slipValidator';
import {
  LANG_STORAGE_KEY,
  createTranslator,
  formatLocalizedDate,
} from './i18n';
import {
  THEME_MODE_STORAGE_KEY,
  getThailandSunTimes,
  getLunarPhaseInfo,
  MoonPhaseSvg,
  ThemeTransitionOverlay,
} from './ThemeTransitionOverlay';
import BarSplitTab, {
  compressImageToDataUrl,
  computeBarSplitMonthlyCycle,
} from './BarSplitTab';
import DashboardChart from './DashboardChart';
import AdminPanel from './AdminPanel';
import SubscriptionsTab, {
  getDueMonthsForSubscription,
  getBillingDateForMonth,
  computeSubscriptionsCycleSummary,
} from './SubscriptionsTab';
import {
  exportPersonStatementPdf,
  exportTransactionReceiptPdf,
} from './statementExport';
import {
  computeAccountingMaps,
  formatStatementDocId,
  exportTransactionsToCsv,
  exportAuditLogsToCsv,
} from './ledgerUtils';
import {
  translateSystemText,
  translateDomToEnglish,
  restoreDomFromEnglish,
} from './enUiDict';

const DEFAULT_OWNER_NAME = 'กฤตยะ ปั๋นแก้ว';
const DEFAULT_OWNER_ID = 'krittaya';
const DEFAULT_ADMIN_ID = 'admin';
const DEFAULT_PIN = '000000';
const DEFAULT_ADMIN = {
  id: DEFAULT_ADMIN_ID,
  name: 'ผู้ดูแลระบบ (Admin)',
  username: 'admin',
  email: 'admin@ledger.local',
  phone: '0000000000',
  number: '0000000000',
  password: 'admin1234',
  pin: 'admin1234',
  role: 'admin',
  isDefault: true,
};
const DEFAULT_OWNER = {
  id: DEFAULT_OWNER_ID,
  name: DEFAULT_OWNER_NAME,
  username: 'krittaya',
  email: '',
  phone: '',
  number: '',
  password: DEFAULT_PIN,
  pin: DEFAULT_PIN,
  role: 'user',
  isDefault: true,
};

function ensureBuiltInOwners(list) {
  const arr = Array.isArray(list) ? list : [];
  const normalized = arr.map((o) => {
    const phoneVal = String(o?.phone ?? o?.number ?? '');
    return {
      ...o,
      phone: phoneVal,
      number: phoneVal,
      role: o?.role === 'admin' || o?.id === DEFAULT_ADMIN_ID ? 'admin' : 'user',
    };
  });
  const hasAdmin = normalized.some((o) => o.id === DEFAULT_ADMIN_ID);
  const hasDefaultOwner = normalized.some((o) => o.id === DEFAULT_OWNER_ID);
  const out = [...normalized];
  if (!hasDefaultOwner) out.unshift({ ...DEFAULT_OWNER });
  if (!hasAdmin) out.unshift({ ...DEFAULT_ADMIN });
  return out;
}

const STORAGE_KEY = 'krittaya_private_ledger_v1';
const OWNERS_STORAGE_KEY = 'krittaya_owners_registry_v1';
const UNLOCK_SESSION_KEY = 'krittaya_unlocked_session_v1';
const REMEMBER_LOGIN_KEY = 'krittaya_remember_login_v1';
const ADMIN_SESSION_PASS_KEY = 'krittaya_admin_session_pass_v1';
const TRASH_RETENTION_DAYS = 15;
const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

function pruneExpiredTrash(items) {
  if (!Array.isArray(items)) return [];
  const cutoff = Date.now() - TRASH_RETENTION_MS;
  return items.filter((item) => {
    const ts = Number(item?.deletedAt) || Date.now();
    return ts > cutoff;
  });
}

function getTrashDaysLeft(deletedAt) {
  const ts = Number(deletedAt) || Date.now();
  const remainingMs = ts + TRASH_RETENTION_MS - Date.now();
  return Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

function getStorageKeyForOwner(ownerId) {
  const clean = String(ownerId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean || clean === DEFAULT_OWNER_ID) return STORAGE_KEY;
  return `${STORAGE_KEY}_${clean}`;
}

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const INITIAL_PEOPLE = {};

const INITIAL_TRANSACTIONS = [];

function formatMoney(num) {
  const val = Number(num) || 0;
  const absVal = Math.abs(val) < 0.005 ? 0 : Math.abs(val);
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absVal);
}

function formatThaiDateLabel(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || 'ไม่ระบุวันที่';
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const beYear = y < 2400 ? y + 543 : y;
  const monthName = THAI_MONTHS_SHORT[Math.max(0, Math.min(11, m - 1))] || '';
  return `${d} ${monthName} ${beYear}`;
}

function getMonogram(name, nickname) {
  const src = (nickname || name || '?')
    .trim()
    .replace(/^(นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|MR\.?|MS\.?|MRS\.?|MISS)\s*/i, '');
  if (!src) return '?';
  const chars = Array.from(src);
  // Prefer Thai consonant (ก-ฮ) or Latin letter/digit, skipping Thai vowels (เ แ โ ใ ไ ะ า ำ etc.) & tone marks
  const primary = chars.find((ch) => /[\u0E01-\u0E2EA-Za-z0-9]/.test(ch));
  if (primary) return primary.toUpperCase();
  const fallback = chars.find(
    (ch) => !/[\u0E30-\u0E3A\u0E40-\u0E4E\s\p{P}]/u.test(ch)
  );
  return (fallback || chars[0] || '?').toUpperCase();
}

function compressAvatarSquareToDataUrl(file, size = 200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const side = Math.min(w, h);
        const sx = Math.max(0, Math.floor((w - side) / 2));
        const sy = Math.max(0, Math.floor((h - side) / 2));
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(String(reader.result || ''));
        }
      };
      img.onerror = () => resolve(String(reader.result || ''));
      img.src = String(reader.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function getTodayDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNowTime() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function levenshtein(a, b) {
  const s = (a || '').toLowerCase();
  const t = (b || '').toLowerCase();
  const m = s.length;
  const n = t.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function stripNamePrefix(rawName) {
  let s = (rawName || '').trim().replace(/\s+/g, ' ');
  if (!s) return '';
  const prefixRe =
    /^(?:นาย|นางสาว|นาง|น\.ส\.|น\.ส|ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง|คุณ|ดร\.|ผศ\.|รศ\.|ศ\.|พ\.ต\.ท\.|พ\.ต\.อ\.|พ\.ต\.ต\.|ร\.ต\.อ\.|ร\.ต\.ท\.|ร\.ต\.ต\.|MR\.?|MRS\.?|MS\.?|MISS|DR\.?|KHUN)(?:\s+|(?=\S))/i;
  let prev = '';
  while (s && s !== prev) {
    prev = s;
    s = s.replace(prefixRe, '').trim();
  }
  return s.replace(/\s+/g, ' ').trim();
}

function isOwnerName(name, ownerName = DEFAULT_OWNER_NAME) {
  const n = stripNamePrefix(name);
  const cleanOwner = stripNamePrefix(ownerName || DEFAULT_OWNER_NAME);
  if (!n) return false;
  if (n.toLowerCase() === cleanOwner.toLowerCase()) return true;
  if (cleanOwner === DEFAULT_OWNER_NAME) {
    if (
      n === 'กฤตยะ ป' ||
      n === 'กฤตยะ ป.' ||
      n.startsWith('กฤตยะ ปั๋น') ||
      n.startsWith('กฤตยะ ปัน') ||
      n.startsWith('กฤตยะ ป')
    ) {
      return true;
    }
    const firstWord = n.split(' ')[0] || '';
    if (firstWord.length >= 4 && levenshtein(firstWord, 'กฤตยะ') <= 1) {
      return true;
    }
  }
  return false;
}

function matchKnownPersonName(rawName, knownNames, ownerName = DEFAULT_OWNER_NAME) {
  const cleaned = stripNamePrefix(rawName);
  const cleanOwner = stripNamePrefix(ownerName || DEFAULT_OWNER_NAME);
  if (!cleaned) return '';
  if (isOwnerName(cleaned, cleanOwner)) return cleanOwner;
  let best = '';
  let bestRatio = 0;
  for (const kn of knownNames || []) {
    const cleanKn = stripNamePrefix(kn);
    if (!cleanKn || cleanKn === cleanOwner) continue;
    if (cleanKn.toLowerCase() === cleaned.toLowerCase()) return cleanKn;
    const dist = levenshtein(cleaned, cleanKn);
    const maxLen = Math.max(cleaned.length, cleanKn.length, 1);
    const ratio = 1 - dist / maxLen;
    if (ratio >= 0.72 && ratio > bestRatio) {
      bestRatio = ratio;
      best = cleanKn;
    }
  }
  return best || cleaned;
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const loadedScripts = {};
function loadExternalScript(src) {
  if (loadedScripts[src]) return loadedScripts[src];
  loadedScripts[src] = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load ' + src));
    document.head.appendChild(script);
  });
  return loadedScripts[src];
}

function normalizeSlipApiResponse(json, fallbackQr) {
  const d = json?.data || json || {};

  const senderName =
    d?.sender?.account?.name?.th ||
    d?.sender?.displayName ||
    d?.sender?.name ||
    d?.sender?.account?.name?.en ||
    d?.senderName ||
    '';

  const recipientName =
    d?.receiver?.account?.name?.th ||
    d?.receiver?.displayName ||
    d?.receiver?.name ||
    d?.receiver?.account?.name?.en ||
    d?.receiverName ||
    d?.recipientName ||
    '';

  const rawAmt = typeof d?.amount === 'object' ? d?.amount?.amount : d?.amount;
  const amount =
    rawAmt !== undefined && rawAmt !== null && !isNaN(Number(rawAmt))
      ? String(Number(rawAmt))
      : '';

  let date = '';
  let time = '';
  if (typeof d?.date === 'string' && d.date.includes('T')) {
    const isoMatch = d.date.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (isoMatch) {
      date = isoMatch[1];
      time = isoMatch[2];
    }
  }
  if (!date && typeof d?.transDate === 'string') {
    const digits = d.transDate.replace(/\D/g, '');
    if (digits.length === 8) {
      date = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(d.transDate)) {
      date = d.transDate;
    }
  }
  if (!time && typeof d?.transTime === 'string' && d.transTime.length >= 5) {
    time = d.transTime.slice(0, 5);
  }
  if (!date && typeof d?.transTimestamp === 'string') {
    const isoMatch = d.transTimestamp.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (isoMatch) {
      date = isoMatch[1];
      time = isoMatch[2];
    }
  }

  const bankCode = String(
    d?.sendingBank || d?.sender?.bank?.id || fallbackQr?.bankCode || ''
  ).padStart(3, '0');
  const bankName =
    (bankCode !== '000' && THAI_BANKS[bankCode]) ||
    d?.sender?.bank?.name ||
    d?.bankName ||
    fallbackQr?.bankName ||
    '';

  const qrRef = d?.transRef || d?.ref || d?.transactionRef || fallbackQr?.refId || '';

  return {
    senderName: String(senderName || '').trim(),
    recipientName: String(recipientName || '').trim(),
    amount,
    date,
    time,
    bankName: String(bankName || '').trim(),
    qrRef: String(qrRef || '').trim(),
    rawJson: d,
  };
}

async function verifySlipViaApi({ provider, apiUrl, apiKey, rawQr, parsedQr }) {
  const key = (apiKey || '').trim();
  const customUrl = (apiUrl || '').trim();

  if (provider === 'easyslip') {
    if (!key) throw new Error('กรุณาระบุ EasySlip Access Token ในหน้า ตั้งค่า');
    const url = `https://developer.easyslip.com/api/v1/verify?payload=${encodeURIComponent(rawQr)}`;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${key}` },
      });
      const json = await res.json();
      if (!res.ok || (json.status && json.status !== 200)) {
        throw new Error(json?.message || `EasySlip API Error (${res.status})`);
      }
      return normalizeSlipApiResponse(json, parsedQr);
    } catch (err) {
      throw new Error(
        err?.message || 'เชื่อมต่อ EasySlip ไม่สำเร็จ (อาจติด CORS — แนะนำใช้เซิร์ฟเวอร์ Python ในแพ็กเกจ)'
      );
    }
  }

  if (provider === 'slipok') {
    if (!customUrl.startsWith('https://')) {
      throw new Error('กรุณาระบุ SlipOK API URL (พร้อม Branch ID) ในหน้า ตั้งค่า');
    }
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (key) headers['x-authorization'] = key;
      const res = await fetch(customUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ data: rawQr, log: false }),
      });
      const json = await res.json();
      if (!res.ok || json.success === false) {
        throw new Error(json?.message || `SlipOK API Error (${res.status})`);
      }
      return normalizeSlipApiResponse(json, parsedQr);
    } catch (err) {
      throw new Error(err?.message || 'เชื่อมต่อ SlipOK ไม่สำเร็จ กรุณาตรวจสอบ API URL และ Key');
    }
  }

  if (!customUrl.startsWith('https://')) {
    throw new Error('กรุณาระบุ HTTPS Endpoint ของ API ตรวจสลิปในหน้า ตั้งค่า');
  }
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (key) {
      headers['Authorization'] = `Bearer ${key}`;
      headers['x-authorization'] = key;
    }
    const res = await fetch(customUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        payload: rawQr,
        data: rawQr,
        transRef: parsedQr?.refId || '',
        bankCode: parsedQr?.bankCode || '',
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || `API Error (${res.status})`);
    }
    return normalizeSlipApiResponse(json, parsedQr);
  } catch (err) {
    throw new Error(err?.message || 'เชื่อมต่อ Custom Bank API ไม่สำเร็จ');
  }
}

const OFFSET_CATEGORIES = [
  { id: 'food', label: 'ค่าอาหาร', color: '#F97316' },
  { id: 'alcohol', label: 'ค่าเหล้า', color: '#8B5CF6' },
  { id: 'drinks', label: 'ค่าน้ำ', color: '#0EA5E9' },
  { id: 'clothes', label: 'ค่าชุด', color: '#EC4899' },
  { id: 'other', label: 'ค่าอื่นๆ', color: '#64748B' },
];

function DebtDonutChart({ lent = 0, repaid = 0, size = 104, strokeWidth = 10, darkMode = false, lang = 'th' }) {
  const isEn = lang === 'en';
  const safeLent = Math.max(0, Number(lent) || 0);
  const safeRepaid = Math.max(0, Number(repaid) || 0);
  const total = safeLent + safeRepaid;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const repaidFrac = total > 0 ? safeRepaid / total : 0;
  const lentFrac = total > 0 ? safeLent / total : 0;
  const repaidLen = circumference * repaidFrac;
  const lentLen = circumference * lentFrac;
  const pctRepaid =
    safeLent > 0
      ? Math.min(100, Math.round((safeRepaid / safeLent) * 100))
      : safeRepaid > 0
      ? 100
      : 0;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 select-none"
      style={{ width: size, height: size }}
      aria-label={
        isEn
          ? `Lent ${formatMoney(safeLent)} THB, Must Return ${formatMoney(safeRepaid)} THB`
          : `ให้ยืม ${formatMoney(safeLent)} บาท ต้องคืน ${formatMoney(safeRepaid)} บาท`
      }
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        {/* Background Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={darkMode ? '#1E293B' : '#E2E8F0'}
          strokeWidth={strokeWidth}
        />
        {total > 0 && lentLen > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#10B981"
            strokeWidth={strokeWidth}
            strokeDasharray={`${lentLen} ${circumference}`}
            strokeDashoffset={0}
            strokeLinecap={repaidLen > 0 ? 'butt' : 'round'}
            style={{ transition: 'stroke-dasharray 380ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        )}
        {total > 0 && repaidLen > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E11D48"
            strokeWidth={strokeWidth}
            strokeDasharray={`${repaidLen} ${circumference}`}
            strokeDashoffset={-lentLen}
            strokeLinecap={lentLen > 0 ? 'butt' : 'round'}
            style={{ transition: 'stroke-dasharray 380ms cubic-bezier(0.16, 1, 0.3, 1), stroke-dashoffset 380ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span
          className={`font-bold tabular-nums ${
            size >= 90 ? 'text-base' : 'text-[11px]'
          } ${
            pctRepaid >= 100
              ? darkMode
                ? 'text-emerald-400'
                : 'text-emerald-600'
              : darkMode
              ? 'text-slate-100'
              : 'text-slate-900'
          }`}
        >
          {pctRepaid}%
        </span>
        {size >= 90 && (
          <span className={`text-[10px] mt-1 font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {isEn ? 'Return %' : 'สัดส่วนคืน'}
          </span>
        )}
      </div>
    </div>
  );
}

function getTxDelta(tx) {
  const amt = Number(tx.amount) || 0;
  if (tx.type === 'transfer_out' || tx.type === 'debt_they_owe' || tx.type === 'offset_we_pay') {
    return amt;
  }
  if (tx.type === 'transfer_in' || tx.type === 'debt_i_owe' || tx.type === 'offset_repay') {
    return -amt;
  }
  return 0;
}

function getTypeMeta(type, isProxy, offsetCategory = '', lang = 'th', txContext = null) {
  const isEn = lang === 'en';
  // Dynamic contextual label when we owe them (balBefore < 0) and pay back vs lend again
  if (txContext && (type === 'transfer_out' || type === 'debt_they_owe' || type === 'offset_we_pay')) {
    const { balBefore = 0, balAfter = 0 } = txContext;
    if (balBefore < 0 && balAfter <= 0) {
      return {
        label: isEn
          ? isProxy
            ? 'Repaid (via proxy)'
            : 'Repaid'
          : isProxy
          ? 'คืน (โอนผ่านบัญชีคนอื่น)'
          : 'คืน',
        short: isEn ? 'Repaid' : 'คืน',
        direction: 'out',
        badgeTone: 'red',
      };
    }
    if (balBefore < 0 && balAfter > 0) {
      return {
        label: isEn ? 'Repaid + Lent' : 'คืน + ให้ยืม',
        short: isEn ? 'Repaid+Lent' : 'คืน+ให้ยืม',
        direction: 'out',
        badgeTone: 'red',
      };
    }
    if (type === 'transfer_out') {
      return {
        label: isEn
          ? isProxy
            ? 'Lent (via proxy)'
            : 'Lent'
          : isProxy
          ? 'ให้ยืม (โอนผ่านบัญชีคนอื่น)'
          : 'ให้ยืม',
        short: isEn ? 'Lent' : 'ให้ยืม',
        direction: 'out',
        badgeTone: 'red',
      };
    }
  }

  switch (type) {
    case 'transfer_out':
      return {
        label: isEn
          ? isProxy
            ? 'Transfer Out (via proxy)'
            : 'Lent / Transfer Out'
          : isProxy
          ? 'ให้ยืม (โอนผ่านบัญชีคนอื่น)'
          : 'ให้ยืม',
        short: isEn ? 'Lent' : 'ให้ยืม',
        direction: 'out',
        badgeTone: 'red',
      };
    case 'transfer_in':
      return {
        label: isEn
          ? isProxy
            ? 'Transfer In (via proxy)'
            : 'Transfer In'
          : isProxy
          ? 'โอนเข้า (โอนผ่านบัญชีคนอื่น)'
          : 'โอนเข้า',
        short: isEn ? 'Received' : 'รับโอน',
        direction: 'in',
        badgeTone: 'green',
      };
    case 'debt_they_owe':
      return {
        label: isEn ? 'Debt (They owe you)' : 'ให้ยืม (เขาติดเรา)',
        short: isEn ? 'Owes you' : 'ให้ยืม',
        direction: 'out',
        badgeTone: 'red',
      };
    case 'debt_i_owe':
      return {
        label: isEn ? 'Debt (You owe them)' : 'ยืมมา (เราติดเขา)',
        short: isEn ? 'You owe' : 'เราติดเขา',
        direction: 'in',
        badgeTone: 'green',
      };
    case 'offset_repay':
      return {
        label: isEn
          ? offsetCategory
            ? `Offset ${offsetCategory} as repayment`
            : 'Expense offset repayment'
          : offsetCategory
          ? `หัก${offsetCategory}แทนคืนเงิน`
          : 'หักค่าใช้จ่ายแทนคืนเงิน',
        short: isEn ? 'Offset' : offsetCategory ? `หัก${offsetCategory}` : 'หักแทนคืน',
        direction: 'in',
        badgeTone: 'green',
      };
    case 'offset_we_pay':
      return {
        label: isEn
          ? offsetCategory
            ? `Paid ${offsetCategory} as repayment`
            : 'Paid expense as repayment'
          : offsetCategory
          ? `เราจ่าย${offsetCategory}แทนคืน`
          : 'เราจ่ายแทนคืนเงิน',
        short: isEn ? 'Paid offset' : offsetCategory ? `จ่าย${offsetCategory}` : 'จ่ายแทนคืน',
        direction: 'out',
        badgeTone: 'red',
      };
    default:
      return { label: isEn ? 'Record' : 'รายการ', short: isEn ? 'Record' : 'รายการ', direction: 'out', badgeTone: 'red' };
  }
}

// Architectural Motion & Surface CSS (Emil Kowalski timing, GPU-only transform/opacity, prefers-reduced-motion)
const MOTION_STYLES = `
  @keyframes ledgerViewEnter {
    from { opacity: 0.01; }
    to { opacity: 1; }
  }
  @keyframes ledgerModalEnter {
    from { opacity: 0; transform: scale(0.965) translateY(8px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
  }
  @keyframes ledgerBackdropEnter {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes ledgerToastEnter {
    from { opacity: 0; transform: translate(-50%, -12px) scale(0.96); }
    to { opacity: 1; transform: translate(-50%, 0) scale(1); }
  }
  @keyframes ledgerDropdownEnter {
    from { opacity: 0; transform: translateY(-4px) scale(0.99); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes pinShake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-7px); }
    40% { transform: translateX(6px); }
    60% { transform: translateX(-4px); }
    80% { transform: translateX(3px); }
  }
  @keyframes scanSweep {
    0% { transform: translateY(0%); opacity: 0.15; }
    50% { opacity: 0.95; }
    100% { transform: translateY(100%); opacity: 0.15; }
  }
  .anim-view {
    animation: ledgerViewEnter 130ms ease-out backwards;
  }
  .anim-stagger-1 {
    animation: ledgerViewEnter 150ms ease-out 25ms backwards;
  }
  .anim-stagger-2 {
    animation: ledgerViewEnter 170ms ease-out 45ms backwards;
  }
  .anim-modal {
    animation: ledgerModalEnter 210ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .anim-backdrop {
    animation: ledgerBackdropEnter 150ms ease-out both;
  }
  .anim-toast {
    animation: ledgerToastEnter 200ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .anim-dropdown {
    animation: ledgerDropdownEnter 150ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .anim-pin-shake {
    animation: pinShake 320ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
  }
  .anim-scan-line {
    animation: scanSweep 1.35s cubic-bezier(0.4, 0, 0.2, 1) infinite alternate;
  }
  .notch-pill {
    transition: transform 250ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .sliding-pill {
    transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
    will-change: transform;
  }
  .folding-stage {
    perspective: 1400px;
    perspective-origin: left center;
  }
  .folding-drawer {
    transform-origin: left center;
    transition:
      transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 220ms cubic-bezier(0.16, 1, 0.3, 1),
      box-shadow 320ms cubic-bezier(0.22, 1, 0.36, 1);
    will-change: transform, opacity;
  }
  .folding-drawer-open {
    transform: translateX(0);
    opacity: 1;
    box-shadow: 0 0 0 rgba(0, 0, 0, 0);
  }
  .folding-drawer-closed {
    transform: translateX(-100%);
    opacity: 0;
    pointer-events: none;
    box-shadow: 24px 0 48px rgba(0, 0, 0, 0.28);
  }
  .folding-content-shift {
    transition: padding-left 340ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .vault-grid-light {
    background-image: radial-gradient(rgba(24, 24, 27, 0.09) 1px, transparent 1px);
    background-size: 20px 20px;
  }
  .vault-grid-dark {
    background-image: radial-gradient(rgba(244, 244, 245, 0.08) 1px, transparent 1px);
    background-size: 20px 20px;
  }
  .vault-hero-grid {
    position: relative;
  }
  .vault-hero-grid::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background-image: linear-gradient(to right, rgba(255, 255, 255, 0.06) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(255, 255, 255, 0.06) 1px, transparent 1px);
    background-size: 28px 28px;
  }
  .bar-fill {
    transition: width 360ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  @media (prefers-reduced-motion: reduce) {
    .anim-view, .anim-stagger-1, .anim-stagger-2, .anim-modal, .anim-backdrop,
    .anim-toast, .anim-dropdown, .anim-pin-shake, .anim-scan-line {
      animation: none !important;
    }
    .notch-pill, .sliding-pill, .folding-drawer, .folding-content-shift, .bar-fill {
      transition-duration: 0.01ms !important;
    }
  }
`;

export default function App() {
  const [owners, setOwners] = useState(() => {
    try {
      const raw = window.localStorage.getItem(OWNERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return ensureBuiltInOwners(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
    return ensureBuiltInOwners([]);
  });

  const [loggedInOwnerId, setLoggedInOwnerId] = useState(() => {
    try {
      const remembered = window.localStorage.getItem(REMEMBER_LOGIN_KEY);
      if (remembered && remembered !== '1') return remembered;
      const sess = window.sessionStorage.getItem(UNLOCK_SESSION_KEY);
      if (sess && sess !== '1') return sess;
    } catch {
      // ignore storage errors
    }
    return DEFAULT_OWNER_ID;
  });

  const [adminManagingOwnerId, setAdminManagingOwnerId] = useState(null);
  const [loggedInPassword, setLoggedInPassword] = useState(() => {
    try {
      return window.sessionStorage.getItem(ADMIN_SESSION_PASS_KEY) || '';
    } catch {
      return '';
    }
  });

  const loggedInOwnerObj = useMemo(
    () => owners.find((o) => o.id === loggedInOwnerId) || owners[0] || DEFAULT_OWNER,
    [owners, loggedInOwnerId]
  );
  const isLoggedInAdmin =
    loggedInOwnerObj?.role === 'admin' || loggedInOwnerObj?.id === DEFAULT_ADMIN_ID;
  const activeOwnerId =
    isLoggedInAdmin && adminManagingOwnerId ? adminManagingOwnerId : loggedInOwnerId;
  const activeOwnerObj = useMemo(
    () => owners.find((o) => o.id === activeOwnerId) || loggedInOwnerObj || DEFAULT_OWNER,
    [owners, activeOwnerId, loggedInOwnerObj]
  );
  const isAdminManagingOther = Boolean(
    isLoggedInAdmin && adminManagingOwnerId && adminManagingOwnerId !== loggedInOwnerId
  );
  const OWNER_NAME = activeOwnerObj.name;

  const activeOwnerIdRef = useRef(activeOwnerId);
  useEffect(() => {
    activeOwnerIdRef.current = activeOwnerId;
  }, [activeOwnerId]);

  const [lang, setLang] = useState(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'en' ? 'en' : 'th';
    } catch {
      return 'th';
    }
  });
  const t = useMemo(() => createTranslator(lang), [lang]);
  const formatDateLabel = (isoDate) => formatLocalizedDate(isoDate, lang);
  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage error
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const [themeMode, setThemeMode] = useState(() => {
    try {
      const saved = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'sunset' || saved === 'system') {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'system';
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [sunNow, setSunNow] = useState(() => new Date());

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(mq.matches);
    const onChange = (e) => setSystemPrefersDark(Boolean(e.matches));
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setSunNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  const sunTimes = useMemo(() => getThailandSunTimes(sunNow), [sunNow]);
  const todayLunar = useMemo(() => getLunarPhaseInfo(sunNow), [sunNow]);

  const darkMode = useMemo(() => {
    if (themeMode === 'dark') return true;
    if (themeMode === 'light') return false;
    if (themeMode === 'sunset') return sunTimes.isNight;
    return systemPrefersDark;
  }, [themeMode, sunTimes.isNight, systemPrefersDark]);

  const [celestialAnimSeq, setCelestialAnimSeq] = useState(0);
  const prevDarkModeRef = useRef(darkMode);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', darkMode);
      document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light';
    }
    if (prevDarkModeRef.current !== darkMode) {
      prevDarkModeRef.current = darkMode;
      setCelestialAnimSeq((s) => s + 1);
    }
  }, [darkMode]);

  const selectThemeMode = (nextMode) => {
    try {
      window.localStorage.setItem(THEME_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage error
    }
    const resolvedNextDark =
      nextMode === 'dark'
        ? true
        : nextMode === 'light'
        ? false
        : nextMode === 'sunset'
        ? sunTimes.isNight
        : systemPrefersDark;
    if (resolvedNextDark === darkMode && (nextMode === 'light' || nextMode === 'dark')) {
      setCelestialAnimSeq((s) => s + 1);
    }
    setThemeMode(nextMode);
  };

  const toggleQuickTheme = () => {
    selectThemeMode(darkMode ? 'light' : 'dark');
  };
  const [isUnlocked, setIsUnlocked] = useState(() => {
    try {
      const remembered = window.localStorage.getItem(REMEMBER_LOGIN_KEY);
      if (remembered) return true;
      const sess = window.sessionStorage.getItem(UNLOCK_SESSION_KEY);
      return Boolean(sess);
    } catch {
      return false;
    }
  });
  const [authView, setAuthView] = useState('login'); // 'login' | 'register' | 'forgot'
  const [loginForm, setLoginForm] = useState({
    identifier: '',
    password: '',
    remember: true,
    showPassword: false,
  });
  const [registerForm, setRegisterForm] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [forgotForm, setForgotForm] = useState({
    email: '',
    step: 'request', // 'request' | 'verify'
    codeInput: '',
    expectedCode: '',
    targetOwnerId: '',
    sentMessage: '',
    fallbackCode: '',
    newPassword: '',
    confirmPassword: '',
    isSending: false,
  });
  const [ownerProfileForm, setOwnerProfileForm] = useState({
    username: activeOwnerObj.username || '',
    email: activeOwnerObj.email || '',
    phone: activeOwnerObj.phone || '',
  });
  const [adminPin, setAdminPin] = useState(() => activeOwnerObj.password || activeOwnerObj.pin || DEFAULT_PIN);
  const [pinError, setPinError] = useState('');
  const [personPickerContext, setPersonPickerContext] = useState(null); // 'debt' | 'slip' | null
  const [personPickerSearch, setPersonPickerSearch] = useState('');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showDebtAdvanced, setShowDebtAdvanced] = useState(false);

  // Lock vertical scrolling on mobile login screen (< 1024px)
  useEffect(() => {
    const updateLock = () => {
      const isMobile = window.innerWidth < 1024;
      const shouldLock = !isUnlocked && isMobile;
      document.documentElement.classList.toggle('mobile-auth-locked', shouldLock);
      document.body.classList.toggle('mobile-auth-locked', shouldLock);
      if (shouldLock) {
        window.scrollTo(0, 0);
      }
    };
    updateLock();
    window.addEventListener('resize', updateLock);

    const onTouchMove = (e) => {
      if (isUnlocked || window.innerWidth >= 1024) return;
      if (authView === 'login') {
        e.preventDefault();
        return;
      }
      const scrollable = e.target?.closest?.('[data-auth-scrollable="true"]');
      if (!scrollable || scrollable.scrollHeight <= scrollable.clientHeight) {
        e.preventDefault();
      }
    };

    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      window.removeEventListener('resize', updateLock);
      document.removeEventListener('touchmove', onTouchMove);
      document.documentElement.classList.remove('mobile-auth-locked');
      document.body.classList.remove('mobile-auth-locked');
    };
  }, [isUnlocked, authView]);

  // Lock background page scroll while mobile slide-out drawer is open
  useEffect(() => {
    if (!mobileDrawerOpen || window.innerWidth >= 1024) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileDrawerOpen]);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [isSavingSlip, setIsSavingSlip] = useState(false);
  const [showManualSlipForm, setShowManualSlipForm] = useState(false);
  const [historyDateRange, setHistoryDateRange] = useState('all'); // 'all' | 'this_month' | 'last_month'
  const [showAdvancedApi, setShowAdvancedApi] = useState(false);
  const [isTestingApi, setIsTestingApi] = useState(false);

  // Saved Bank Accounts Book & Modal
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [showAccountsModal, setShowAccountsModal] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState(null);
  const [accountForm, setAccountForm] = useState(() => ({
    ownerLabel: OWNER_NAME,
    bankName: 'ธนาคารกสิกรไทย (KBANK)',
    accountNumber: '',
    note: '',
    isMine: true,
  }));

  // Trash Bin (Recycle Bin for accidentally deleted transactions & people)
  const [trashItems, setTrashItems] = useState([]);
  const [isExportingStatementPdf, setIsExportingStatementPdf] = useState(false);
  const [isExportingTxReceipt, setIsExportingTxReceipt] = useState(false);

  // Expense Split, Monthly Subscriptions, Audit Trail, Pending Debtor Submissions & Owner QR Code
  const [barSplits, setBarSplits] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [pendingSubmissions, setPendingSubmissions] = useState([]);
  const [showAuditLogModal, setShowAuditLogModal] = useState(false);
  const [peopleViewMode, setPeopleViewMode] = useState('cards'); // 'cards' | 'table'
  const [isCreatingShareLink, setIsCreatingShareLink] = useState(false);
  const [ownerQrImage, setOwnerQrImage] = useState('');
  const [showOwnerQrModal, setShowOwnerQrModal] = useState(false);
  const ownerQrInputRef = useRef(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [personQrViewer, setPersonQrViewer] = useState(null); // { name, qrImage }
  const personQrInputRef = useRef(null);
  const personAvatarInputRef = useRef(null);
  const [isScanningSlipOcr, setIsScanningSlipOcr] = useState(false);

  // Mobile Pull-to-Refresh State
  const [pullDistance, setPullDistance] = useState(0);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const pullStartYRef = useRef(null);
  const pullDistanceRef = useRef(0);

  // iOS Edge-Swipe Back State
  const navHistoryRef = useRef([]);
  const prevOwnerIdForResetRef = useRef(null);
  const [swipeBackPx, setSwipeBackPx] = useState(0);

  const ACTIVE_VIEW_STORAGE_KEY = 'krittaya_active_view_v1';
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(ACTIVE_VIEW_STORAGE_KEY) || '{}');
      const validTabs = [
        'dashboard',
        'people',
        'scan',
        'bar',
        'subscriptions',
        'history',
        'trash',
        'sync',
        ...(isLoggedInAdmin ? ['admin'] : []),
      ];
      if (saved?.activeTab && validTabs.includes(saved.activeTab)) {
        return saved.activeTab;
      }
    } catch {
      // ignore
    }
    return isLoggedInAdmin && !adminManagingOwnerId ? 'admin' : 'dashboard';
  });
  const [settingsSection, setSettingsSection] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(ACTIVE_VIEW_STORAGE_KEY) || '{}');
      const sec = saved?.settingsSection || null;
      if (!isLoggedInAdmin && ['line', 'api', 'sync'].includes(sec)) return null;
      return sec;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!isLoggedInAdmin && ['line', 'api', 'sync'].includes(settingsSection)) {
      setSettingsSection(null);
    }
  }, [isLoggedInAdmin, settingsSection]);
  const [transactions, setTransactions] = useState(INITIAL_TRANSACTIONS);
  const [peopleMap, setPeopleMap] = useState(INITIAL_PEOPLE);

  const [selectedPerson, setSelectedPerson] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(ACTIVE_VIEW_STORAGE_KEY) || '{}');
      return saved?.selectedPerson || null;
    } catch {
      return null;
    }
  });
  const [personSheetMonth, setPersonSheetMonth] = useState(() => getTodayDate().slice(0, 7)); // 'all' (last 12 months) or 'YYYY-MM'
  const [editingPerson, setEditingPerson] = useState(null);

  // Persist current tab/view so refreshing stays on the same page
  useEffect(() => {
    try {
      window.localStorage.setItem(
        ACTIVE_VIEW_STORAGE_KEY,
        JSON.stringify({ activeTab, selectedPerson, settingsSection })
      );
    } catch {
      // ignore
    }
  }, [activeTab, selectedPerson, settingsSection]);

  const [peopleSearchInput, setPeopleSearchInput] = useState('');
  const [peopleSearch, setPeopleSearch] = useState('');
  const [peopleFilter, setPeopleFilter] = useState('all');
  const [peopleSort, setPeopleSort] = useState('latest'); // 'latest' | 'az' | 'za' | 'newest' | 'oldest'
  const [historySearchInput, setHistorySearchInput] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState('all');
  const [historyPersonFilter, setHistoryPersonFilter] = useState('all');
  const [historySort, setHistorySort] = useState('latest'); // 'latest' | 'az' | 'za' | 'newest' | 'oldest'

  const [toast, setToast] = useState(null);

  // Bank Dropdown state
  const [bankDropdownOpen, setBankDropdownOpen] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const bankDropdownRef = useRef(null);
  const [activeSuggestField, setActiveSuggestField] = useState(null);

  // Manual Debt Modal
  const [showDebtModal, setShowDebtModal] = useState(false);
  const [debtForm, setDebtForm] = useState({
    mode: 'debt_they_owe',
    paymentMethod: 'transfer', // 'transfer' | 'cash'
    personName: '',
    nickname: '',
    amount: '',
    date: getTodayDate(),
    time: getNowTime(),
    dueDate: '',
    note: '',
  });

  // Offset Expense Modal (หักค่าอาหาร/ค่าเหล้า/ค่าน้ำ/ค่าชุด/ค่าอื่นๆ แทนการคืนเงิน)
  const [offsetModalPerson, setOffsetModalPerson] = useState(null);
  const [offsetForm, setOffsetForm] = useState({
    mode: 'offset_repay', // 'offset_repay' | 'offset_we_pay'
    category: 'ค่าอาหาร',
    amount: '',
    date: getTodayDate(),
    time: getNowTime(),
    note: '',
  });

  // Slip Scanner & Transfer Form state
  const [slipForm, setSlipForm] = useState({
    direction: 'transfer_out',
    paymentMethod: 'transfer', // 'transfer' | 'cash'
    targetPersonName: '', // '' = auto from slip name, or existing person name
    senderName: OWNER_NAME,
    recipientName: '',
    amount: '',
    date: getTodayDate(),
    time: getNowTime(),
    nickname: '',
    note: '',
    bankName: '',
    qrRef: '',
    qrStatus: 'idle',
    qrRaw: '',
    slipPreview: '',
    isProxyConfirmed: false,
  });
  const fileInputRef = useRef(null);

  const [viewingTx, setViewingTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletePersonTarget, setDeletePersonTarget] = useState(null);
  const [showRawJson, setShowRawJson] = useState(false);

  // Sync & Slip API settings
  const [cloudUrl, setCloudUrl] = useState('');
  const [slipApiProvider, setSlipApiProvider] = useState('slipok');
  const [slipApiUrl, setSlipApiUrl] = useState('');
  const [slipApiKey, setSlipApiKey] = useState('');
  const [apiVerifyStatus, setApiVerifyStatus] = useState('idle');
  const [apiVerifyMessage, setApiVerifyMessage] = useState('');
  const [lastApiJson, setLastApiJson] = useState(null);

  // LINE MINI App (LIFF) & LINE Messaging API Notification state
  const [lineLiffId, setLineLiffId] = useState('');
  const [lineChannelToken, setLineChannelToken] = useState('');
  const [lineTargetId, setLineTargetId] = useState('');
  const [lineAutoNotify, setLineAutoNotify] = useState(true);
  const [liffState, setLiffState] = useState({
    status: 'idle', // 'idle' | 'ready' | 'error'
    inClient: false,
    profile: null,
    error: '',
  });
  const [isSendingLine, setIsSendingLine] = useState(false);

  const [cloudStatus, setCloudStatus] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncCodeInput, setSyncCodeInput] = useState('');
  const [newPinForm, setNewPinForm] = useState({ current: '', next: '', confirm: '' });
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Built-in Automatic Cloud Sync (Phone <-> PC via Vercel Blob /api/sync)
  const [autoSyncState, setAutoSyncState] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'offline'
  const cloudHydratedRef = useRef(false);
  const suppressNextAutoPushRef = useRef(false);
  const lastSyncedAtRef = useRef(0);

  useEffect(() => {
    if (!showOwnerQrModal || typeof document === 'undefined' || typeof window === 'undefined') {
      return undefined;
    }
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyTouchAction = body.style.touchAction;

    html.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    body.style.touchAction = 'none';

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;
      body.style.overflow = prevBodyOverflow;
      body.style.touchAction = prevBodyTouchAction;
      window.scrollTo(0, scrollY);
    };
  }, [showOwnerQrModal]);

  // Auto-initialize LINE MINI App (LIFF SDK) when LIFF ID is configured
  useEffect(() => {
    const trimmedId = lineLiffId.trim();
    if (!trimmedId) {
      setLiffState({ status: 'idle', inClient: false, profile: null, error: '' });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        await loadExternalScript('https://static.line-scdn.net/liff/edge/2/sdk.js');
        if (cancelled || !window.liff) return;
        await window.liff.init({ liffId: trimmedId });
        const inClient = Boolean(window.liff.isInClient?.());
        let profile = null;
        if (window.liff.isLoggedIn?.()) {
          try {
            profile = await window.liff.getProfile();
            if (profile?.userId) {
              setLineTargetId((prev) => prev || profile.userId);
            }
          } catch {
            // Ignore profile scope errors
          }
        }
        if (!cancelled) {
          setLiffState({ status: 'ready', inClient, profile, error: '' });
        }
      } catch (err) {
        if (!cancelled) {
          setLiffState({
            status: 'error',
            inClient: false,
            profile: null,
            error: err?.message || 'เชื่อมต่อ LIFF ไม่สำเร็จ',
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lineLiffId]);

  // Close bank dropdown on outside click
  useEffect(() => {
    if (!bankDropdownOpen) return;
    const handleClickOutside = (e) => {
      if (bankDropdownRef.current && !bankDropdownRef.current.contains(e.target)) {
        setBankDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [bankDropdownOpen]);

  // Keep ownerProfileForm synced when activeOwnerObj changes
  useEffect(() => {
    setOwnerProfileForm({
      username: activeOwnerObj.username || '',
      email: activeOwnerObj.email || '',
      phone: activeOwnerObj.phone || '',
    });
  }, [activeOwnerObj.id, activeOwnerObj.username, activeOwnerObj.email, activeOwnerObj.phone]);

  // Escape key closes active modal, drawer, or dropdown
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (mobileDrawerOpen) setMobileDrawerOpen(false);
      else if (personPickerContext) setPersonPickerContext(null);
      else if (deletePersonTarget) setDeletePersonTarget(null);
      else if (deleteTarget) setDeleteTarget(null);
      else if (showAccountsModal) setShowAccountsModal(false);
      else if (viewingTx) setViewingTx(null);
      else if (editingPerson) setEditingPerson(null);
      else if (offsetModalPerson) setOffsetModalPerson(null);
      else if (showDebtModal) setShowDebtModal(false);
      else if (bankDropdownOpen) setBankDropdownOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileDrawerOpen, personPickerContext, deletePersonTarget, deleteTarget, showAccountsModal, viewingTx, editingPerson, offsetModalPerson, showDebtModal, bankDropdownOpen]);

  const saveOwnersList = async (nextOwners) => {
    const normalized = ensureBuiltInOwners(nextOwners);
    setOwners(normalized);
    try {
      window.localStorage.setItem(OWNERS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore storage errors
    }
  };

  // Sync owners metadata from Cloud (/api/owners) on mount without wiping cached offline passwords
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/owners', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const serverOwners = json?.data?.owners;
        if (Array.isArray(serverOwners) && serverOwners.length > 0) {
          setOwners((prev) => {
            const prevById = {};
            prev.forEach((o) => {
              prevById[o.id] = o;
            });
            const merged = ensureBuiltInOwners(
              serverOwners.map((so) => {
                const old = prevById[so.id];
                const pass = so.password || old?.password || old?.pin || '';
                return {
                  ...so,
                  phone: so.phone ?? so.number ?? old?.phone ?? '',
                  number: so.number ?? so.phone ?? old?.number ?? '',
                  ...(pass ? { password: pass, pin: pass } : {}),
                };
              })
            );
            try {
              window.localStorage.setItem(OWNERS_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      } catch {
        // ignore offline
      }
    })();
  }, []);

  // Automatic Version Update Checker (auto-reloads seamlessly when a new production build is deployed)
  useEffect(() => {
    const getCurrentBundleSrc = () => {
      const s = document.querySelector('script[type="module"][src*="/assets/index-"]');
      return s ? s.getAttribute('src') || '' : '';
    };
    const initialSrc = getCurrentBundleSrc();
    if (!initialSrc) return; // skip in Vite dev mode

    let reloading = false;
    const checkForUpdate = async () => {
      if (reloading) return;
      try {
        const res = await fetch(`/index.html?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const html = await res.text();
        const m = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
        if (m && m[1] && m[1] !== initialSrc) {
          reloading = true;
          showToastMessage('พบอัปเดตเวอร์ชันใหม่ กำลังอัปเดตอัตโนมัติ...', 'success');
          setTimeout(() => {
            window.location.reload();
          }, 1200);
        }
      } catch {
        // ignore offline
      }
    };

    const interval = setInterval(checkForUpdate, 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkForUpdate();
    };
    window.addEventListener('focus', checkForUpdate);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkForUpdate);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const applyCloudPayload = (data, ownerNameForMap = OWNER_NAME) => {
    if (!data || typeof data !== 'object') return;
    suppressNextAutoPushRef.current = true;
    if (Array.isArray(data.transactions)) {
      setTransactions(
        data.transactions.map((tx) => ({
          ...tx,
          personName: stripNamePrefix(tx.personName || ''),
          senderName: isOwnerName(tx.senderName, ownerNameForMap)
            ? ownerNameForMap
            : stripNamePrefix(tx.senderName || ''),
          recipientName: isOwnerName(tx.recipientName, ownerNameForMap)
            ? ownerNameForMap
            : stripNamePrefix(tx.recipientName || ''),
        }))
      );
    }
    if (data.peopleMap && typeof data.peopleMap === 'object') {
      const mergedPeople = {};
      Object.values(data.peopleMap).forEach((p) => {
        const cleanName = stripNamePrefix(p?.name || '');
        if (!cleanName || cleanName === ownerNameForMap) return;
        const prevP = mergedPeople[cleanName];
        mergedPeople[cleanName] = {
          name: cleanName,
          nickname: p?.nickname || prevP?.nickname || '',
          isNicknameOnly: Boolean(p?.isNicknameOnly ?? prevP?.isNicknameOnly),
          note: p?.note || prevP?.note || '',
          dueDate: p?.dueDate || prevP?.dueDate || '',
          pinned: Boolean(p?.pinned || prevP?.pinned),
          bankName: p?.bankName || prevP?.bankName || '',
          bankAccount: p?.bankAccount || prevP?.bankAccount || '',
          qrImage: p?.qrImage || prevP?.qrImage || '',
          avatarImage: p?.avatarImage || prevP?.avatarImage || '',
        };
      });
      setPeopleMap(mergedPeople);
    }
    if (Array.isArray(data.savedAccounts)) {
      setSavedAccounts(data.savedAccounts);
    }
    if (Array.isArray(data.trashItems)) {
      setTrashItems(pruneExpiredTrash(data.trashItems));
    }
    if (Array.isArray(data.barSplits)) {
      setBarSplits(data.barSplits);
    }
    if (Array.isArray(data.subscriptions)) {
      setSubscriptions(data.subscriptions);
    }
    if (Array.isArray(data.auditLogs)) {
      setAuditLogs(data.auditLogs);
    }
    if (Array.isArray(data.pendingSubmissions)) {
      setPendingSubmissions(data.pendingSubmissions);
    }
    if (typeof data.ownerQrImage === 'string') {
      setOwnerQrImage(data.ownerQrImage);
    }
    if (typeof data.adminPin === 'string' && data.adminPin.length >= 6) {
      setAdminPin(data.adminPin);
    }
    if (data.updatedAt) {
      lastSyncedAtRef.current = Number(data.updatedAt) || Date.now();
    }
  };

  const pullFromBuiltInCloud = async (showFeedback = false, targetOwnerId = activeOwnerId) => {
    try {
      setAutoSyncState('syncing');
      const res = await fetch(`/api/sync?ownerId=${encodeURIComponent(targetOwnerId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Sync failed');
      if (targetOwnerId !== activeOwnerIdRef.current) return null;
      const serverData = json.data;
      if (serverData) {
        const serverUpdatedAt = Number(serverData.updatedAt) || 0;
        const targetOwnerName =
          owners.find((o) => o.id === targetOwnerId)?.name || OWNER_NAME;
        if (showFeedback || serverUpdatedAt > lastSyncedAtRef.current) {
          applyCloudPayload(serverData, targetOwnerName);
        }
      }
      setAutoSyncState('synced');
      if (showFeedback) {
        showToastMessage('ซิงค์ข้อมูลล่าสุดระหว่างมือถือและคอมแล้ว', 'success');
      }
      return serverData;
    } catch {
      setAutoSyncState('offline');
      if (showFeedback) {
        showToastMessage('เชื่อมต่อเซิร์ฟเวอร์ซิงค์ไม่สำเร็จ กำลังใช้ข้อมูลในเครื่อง', 'error');
      }
      return null;
    }
  };

  const pushToBuiltInCloud = async (payload) => {
    try {
      setAutoSyncState('syncing');
      const oid = payload.ownerId || activeOwnerId;
      const res = await fetch(`/api/sync?ownerId=${encodeURIComponent(oid)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, ownerId: oid }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.ok) {
        lastSyncedAtRef.current = Number(json.updatedAt) || payload.updatedAt;
        setAutoSyncState('synced');
      }
    } catch {
      setAutoSyncState('offline');
    }
  };

  // Load persisted data for activeOwnerId from localStorage + sync with Vercel Cloud (/api/sync?ownerId=...)
  useEffect(() => {
    let cancelled = false;
    cloudHydratedRef.current = false;
    suppressNextAutoPushRef.current = true;
    if (prevOwnerIdForResetRef.current && prevOwnerIdForResetRef.current !== activeOwnerId) {
      setSelectedPerson(null);
    }
    prevOwnerIdForResetRef.current = activeOwnerId;
    setEditingPerson(null);
    setViewingTx(null);

    const ownerRecord = owners.find((o) => o.id === activeOwnerId) || DEFAULT_OWNER;
    const ownerNameForLoad = ownerRecord.name;
    const ownerStorageKey = getStorageKeyForOwner(activeOwnerId);

    let localUpdatedAt = 0;
    let localTxs = [];
    let localPeople = {};
    let localAccounts = [];
    let localTrash = [];
    let localBarSplits = [];
    let localSubscriptions = [];
    let localOwnerQr = '';
    let localPin = ownerRecord.password || ownerRecord.pin || DEFAULT_PIN;

    try {
      const raw = window.localStorage.getItem(ownerStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        localUpdatedAt = Number(parsed.updatedAt) || 0;
        if (Array.isArray(parsed.transactions)) {
          localTxs = parsed.transactions.map((tx) => ({
            ...tx,
            personName: stripNamePrefix(tx.personName || ''),
            senderName: isOwnerName(tx.senderName, ownerNameForLoad)
              ? ownerNameForLoad
              : stripNamePrefix(tx.senderName || ''),
            recipientName: isOwnerName(tx.recipientName, ownerNameForLoad)
              ? ownerNameForLoad
              : stripNamePrefix(tx.recipientName || ''),
          }));
        }
        if (parsed.peopleMap && typeof parsed.peopleMap === 'object') {
          const mergedPeople = {};
          Object.values(parsed.peopleMap).forEach((p) => {
            const cleanName = stripNamePrefix(p?.name || '');
            if (!cleanName || cleanName === ownerNameForLoad) return;
            const prevP = mergedPeople[cleanName];
            mergedPeople[cleanName] = {
              name: cleanName,
              nickname: p?.nickname || prevP?.nickname || '',
              isNicknameOnly: Boolean(p?.isNicknameOnly ?? prevP?.isNicknameOnly),
              note: p?.note || prevP?.note || '',
              dueDate: p?.dueDate || prevP?.dueDate || '',
              pinned: Boolean(p?.pinned || prevP?.pinned),
              bankName: p?.bankName || prevP?.bankName || '',
              bankAccount: p?.bankAccount || prevP?.bankAccount || '',
              qrImage: p?.qrImage || prevP?.qrImage || '',
              avatarImage: p?.avatarImage || prevP?.avatarImage || '',
            };
          });
          localPeople = mergedPeople;
        }
        if (Array.isArray(parsed.savedAccounts)) {
          localAccounts = parsed.savedAccounts;
        }
        if (Array.isArray(parsed.trashItems)) {
          localTrash = pruneExpiredTrash(parsed.trashItems);
        }
        if (Array.isArray(parsed.barSplits)) {
          localBarSplits = parsed.barSplits;
        }
        if (Array.isArray(parsed.subscriptions)) {
          localSubscriptions = parsed.subscriptions;
        }
        if (Array.isArray(parsed.auditLogs)) {
          setAuditLogs(parsed.auditLogs);
        } else {
          setAuditLogs([]);
        }
        if (Array.isArray(parsed.pendingSubmissions)) {
          setPendingSubmissions(parsed.pendingSubmissions);
        } else {
          setPendingSubmissions([]);
        }
        if (typeof parsed.ownerQrImage === 'string') {
          localOwnerQr = parsed.ownerQrImage;
        }
        if (typeof parsed.adminPin === 'string' && parsed.adminPin.length >= 6) {
          localPin = ownerRecord.password || ownerRecord.pin || parsed.adminPin;
        }
        try {
          if (!window.localStorage.getItem(THEME_MODE_STORAGE_KEY)) {
            if (typeof parsed.themeMode === 'string') setThemeMode(parsed.themeMode);
            else if (typeof parsed.darkMode === 'boolean') setThemeMode(parsed.darkMode ? 'dark' : 'light');
          }
          if (!window.localStorage.getItem(LANG_STORAGE_KEY) && (parsed.lang === 'th' || parsed.lang === 'en')) {
            setLang(parsed.lang);
          }
        } catch {
          // Ignore storage read errors
        }
        if (typeof parsed.cloudUrl === 'string') setCloudUrl(parsed.cloudUrl);
        if (typeof parsed.slipApiProvider === 'string') setSlipApiProvider(parsed.slipApiProvider);
        if (typeof parsed.slipApiUrl === 'string') setSlipApiUrl(parsed.slipApiUrl);
        if (typeof parsed.slipApiKey === 'string') setSlipApiKey(parsed.slipApiKey);
        if (typeof parsed.lineLiffId === 'string') setLineLiffId(parsed.lineLiffId);
        if (typeof parsed.lineChannelToken === 'string') setLineChannelToken(parsed.lineChannelToken);
        if (typeof parsed.lineTargetId === 'string') setLineTargetId(parsed.lineTargetId);
        if (typeof parsed.lineAutoNotify === 'boolean') setLineAutoNotify(parsed.lineAutoNotify);
      }
    } catch {
      // Ignore storage errors
    }

    setTransactions(localTxs);
    setPeopleMap(localPeople);
    setSavedAccounts(localAccounts);
    setTrashItems(localTrash);
    setBarSplits(localBarSplits);
    setSubscriptions(localSubscriptions);
    setOwnerQrImage(localOwnerQr);
    setAdminPin(localPin);
    setSlipForm((prev) => ({
      ...prev,
      senderName: prev.direction === 'transfer_out' ? ownerNameForLoad : prev.senderName,
      recipientName: prev.direction === 'transfer_in' ? ownerNameForLoad : prev.recipientName,
    }));

    lastSyncedAtRef.current = localUpdatedAt;

    // Initial cloud sync check for activeOwnerId
    (async () => {
      try {
        setAutoSyncState('syncing');
        const res = await fetch(`/api/sync?ownerId=${encodeURIComponent(activeOwnerId)}`, {
          cache: 'no-store',
        });
        if (cancelled) return;
        if (res.ok) {
          const json = await res.json();
          const serverData = json?.data || null;
          const serverUpdatedAt = Number(serverData?.updatedAt) || 0;
          const serverTxsCount = Array.isArray(serverData?.transactions)
            ? serverData.transactions.length
            : 0;

          if (
            serverData &&
            (serverUpdatedAt > localUpdatedAt || (localTxs.length === 0 && serverTxsCount > 0))
          ) {
            applyCloudPayload(serverData, ownerNameForLoad);
          } else if (
            (localTxs.length > 0 || localAccounts.length > 0 || localTrash.length > 0 || localBarSplits.length > 0 || localSubscriptions.length > 0 || Boolean(localOwnerQr)) &&
            (!serverData || localUpdatedAt > serverUpdatedAt)
          ) {
            await pushToBuiltInCloud({
              ownerId: activeOwnerId,
              owner: ownerNameForLoad,
              transactions: localTxs,
              peopleMap: localPeople,
              savedAccounts: localAccounts,
              trashItems: localTrash,
              barSplits: localBarSplits,
              subscriptions: localSubscriptions,
              ownerQrImage: localOwnerQr,
              adminPin: localPin,
              updatedAt: localUpdatedAt || Date.now(),
            });
          }
          setAutoSyncState('synced');
        } else {
          setAutoSyncState('offline');
        }
      } catch {
        if (!cancelled) setAutoSyncState('offline');
      } finally {
        if (!cancelled) cloudHydratedRef.current = true;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeOwnerId]);

  // Auto-record monthly subscriptions month-by-month (idempotent by deterministic tx id & billedMonths)
  useEffect(() => {
    if (!cloudHydratedRef.current || !Array.isArray(subscriptions) || subscriptions.length === 0) {
      return;
    }
    const nowDate = new Date();
    const newTxs = [];
    let subsChanged = false;

    const updatedSubs = subscriptions.map((sub) => {
      const dueList = getDueMonthsForSubscription(sub, nowDate);
      if (dueList.length === 0) return sub;
      subsChanged = true;
      const nextBilled = [...(Array.isArray(sub.billedMonths) ? sub.billedMonths : [])];
      dueList.forEach(({ monthKey, date }) => {
        if (!nextBilled.includes(monthKey)) nextBilled.push(monthKey);
        const txId = `tx-sub-${sub.id}-${monthKey}`;
        const personClean = stripNamePrefix(sub.personName || '');
        if (!personClean || personClean === OWNER_NAME) return;
        newTxs.push({
          id: txId,
          type: sub.direction || 'debt_they_owe',
          paymentMethod: 'transfer',
          personName: personClean,
          nickname: peopleMap[personClean]?.nickname || '',
          senderName: (sub.direction || 'debt_they_owe') === 'debt_they_owe' ? OWNER_NAME : personClean,
          recipientName: (sub.direction || 'debt_they_owe') === 'debt_they_owe' ? personClean : OWNER_NAME,
          amount: Number(sub.amount) || 0,
          date: date || getTodayDate(),
          time: '09:00',
          note: `[รายเดือน ${monthKey}] ${sub.serviceName}${sub.note ? ` · ${sub.note}` : ''}`,
          subscriptionId: sub.id,
          subscriptionMonth: monthKey,
          createdAt: Date.now(),
        });
      });
      return { ...sub, billedMonths: nextBilled };
    });

    if (!subsChanged) return;

    if (newTxs.length > 0) {
      setTransactions((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const toAdd = newTxs.filter((t) => !existingIds.has(t.id));
        return toAdd.length > 0 ? [...toAdd, ...prev] : prev;
      });
    }
    setSubscriptions(updatedSubs);
  }, [subscriptions, activeOwnerId, OWNER_NAME]);

  // Save data safely to per-owner localStorage + auto-push to Vercel Cloud (/api/sync?ownerId=...)
  useEffect(() => {
    if (!cloudHydratedRef.current) return;
    const nowTs = Date.now();
    const ownerStorageKey = getStorageKeyForOwner(activeOwnerId);
    try {
      window.localStorage.setItem(
        ownerStorageKey,
        JSON.stringify({
          ownerId: activeOwnerId,
          owner: OWNER_NAME,
          transactions,
          peopleMap,
          savedAccounts,
          trashItems,
          barSplits,
          subscriptions,
          auditLogs,
          pendingSubmissions,
          ownerQrImage,
          adminPin,
          darkMode,
          themeMode,
          lang,
          cloudUrl,
          slipApiProvider,
          slipApiUrl,
          slipApiKey,
          lineLiffId,
          lineChannelToken,
          lineTargetId,
          lineAutoNotify,
          updatedAt: nowTs,
        })
      );
    } catch {
      // Ignore storage errors
    }

    if (suppressNextAutoPushRef.current) {
      suppressNextAutoPushRef.current = false;
      return;
    }

    const timer = setTimeout(() => {
      pushToBuiltInCloud({
        ownerId: activeOwnerId,
        owner: OWNER_NAME,
        transactions,
        peopleMap,
        savedAccounts,
        trashItems,
        barSplits,
        subscriptions,
        auditLogs,
        pendingSubmissions,
        ownerQrImage,
        adminPin,
        updatedAt: nowTs,
      });
    }, 650);

    return () => clearTimeout(timer);
  }, [
    activeOwnerId,
    OWNER_NAME,
    transactions,
    peopleMap,
    savedAccounts,
    trashItems,
    barSplits,
    subscriptions,
    auditLogs,
    pendingSubmissions,
    ownerQrImage,
    adminPin,
    darkMode,
    themeMode,
    lang,
    cloudUrl,
    slipApiProvider,
    slipApiUrl,
    slipApiKey,
    lineLiffId,
    lineChannelToken,
    lineTargetId,
    lineAutoNotify,
  ]);

  // Verify existing stored slipPreview images and strip any non-bank photos automatically
  const validatedTxSlipsRef = useRef(new Set());
  useEffect(() => {
    const candidates = transactions.filter(
      (tx) => tx?.slipPreview && !validatedTxSlipsRef.current.has(`${tx.id}:${tx.slipPreview.slice(0, 48)}`)
    );
    if (candidates.length === 0) return;

    let cancelled = false;
    (async () => {
      const invalidIds = [];
      for (const tx of candidates) {
        const key = `${tx.id}:${tx.slipPreview.slice(0, 48)}`;
        validatedTxSlipsRef.current.add(key);
        try {
          const check = await validateBankSlipImage(tx.slipPreview);
          if (!check.valid) invalidIds.push(tx.id);
        } catch {
          invalidIds.push(tx.id);
        }
      }
      if (!cancelled && invalidIds.length > 0) {
        const invalidSet = new Set(invalidIds);
        setTransactions((prev) =>
          prev.map((tx) => (invalidSet.has(tx.id) ? { ...tx, slipPreview: '' } : tx))
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [transactions]);

  // Mobile Pull-to-Refresh gesture (when scrolled to top and pulled down -> sync & full page refresh)
  useEffect(() => {
    if (!isUnlocked) return;
    const THRESHOLD = 68;

    const onTouchStart = (e) => {
      if (window.innerWidth >= 1024 || isPullRefreshing || mobileDrawerOpen) return;
      if (window.scrollY <= 2 && e.touches && e.touches.length === 1) {
        pullStartYRef.current = e.touches[0].clientY;
      } else {
        pullStartYRef.current = null;
      }
    };

    const onTouchMove = (e) => {
      if (pullStartYRef.current === null || isPullRefreshing || mobileDrawerOpen) return;
      if (window.scrollY > 2) {
        pullStartYRef.current = null;
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }
      const dy = e.touches[0].clientY - pullStartYRef.current;
      if (dy > 8) {
        const damped = Math.min(108, Math.round((dy - 8) * 0.55));
        pullDistanceRef.current = damped;
        setPullDistance(damped);
      } else if (pullDistanceRef.current > 0) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
    };

    const onTouchEnd = async () => {
      if (pullStartYRef.current === null) return;
      const pulled = pullDistanceRef.current;
      pullStartYRef.current = null;
      if (pulled >= THRESHOLD && !isPullRefreshing) {
        setIsPullRefreshing(true);
        setPullDistance(54);
        try {
          await pullFromBuiltInCloud(false, activeOwnerId);
        } finally {
          setTimeout(() => {
            window.location.reload();
          }, 260);
        }
      } else {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [isUnlocked, isPullRefreshing, mobileDrawerOpen, activeOwnerId]);

  // Auto-pull latest data when returning to tab or every 12s while unlocked
  useEffect(() => {
    if (!isUnlocked) return;
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        pullFromBuiltInCloud(false, activeOwnerId);
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        pullFromBuiltInCloud(false, activeOwnerId);
      }
    }, 12000);

    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
      clearInterval(interval);
    };
  }, [isUnlocked, activeOwnerId, OWNER_NAME]);

  // Send slip/test notification via LINE Messaging API (/api/line-notify) or LIFF sendMessages
  const sendLineNotification = async ({ mode = 'slip', payload = {}, silent = false }) => {
    const hasMessagingApi = Boolean(lineChannelToken.trim() && lineTargetId.trim());
    const canLiffChat = Boolean(liffState.inClient && window.liff?.sendMessages);

    if (!hasMessagingApi && !canLiffChat) {
      if (!silent) {
        showToastMessage('กรุณาตั้งค่า LINE Messaging API หรือเปิดผ่าน LINE MINI App ก่อนส่งแจ้งเตือน', 'error');
      }
      return false;
    }

    setIsSendingLine(true);
    try {
      if (hasMessagingApi) {
        const res = await fetch('/api/line-notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channelAccessToken: lineChannelToken.trim(),
            targetId: lineTargetId.trim(),
            mode,
            payload,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `ส่งแจ้งเตือน LINE ไม่สำเร็จ (${res.status})`);
        }
        if (!silent) {
          showToastMessage(
            mode === 'test' ? 'ส่งข้อความทดสอบเข้า LINE สำเร็จ' : 'ส่งแจ้งเตือนสลิปเข้า LINE เรียบร้อยแล้ว',
            'success'
          );
        }
        return true;
      }

      // Fallback when opened inside LINE MINI App without Messaging API token
      const dirText = payload.direction === 'transfer_out' ? 'เราโอนออก' : 'คนอื่นโอนเข้า';
      const msgText =
        mode === 'test'
          ? `ทดสอบการเชื่อมต่อ LINE MINI App (${OWNER_NAME}) สำเร็จ`
          : `ตรวจสลิปแล้ว: ${dirText}\nคู่รายการ: ${payload.personName || '-'}\nยอดเงิน: ฿${payload.amountFormatted || '0.00'}\nธนาคาร: ${payload.bankName || '-'}\nวันเวลา: ${payload.date || '-'} ${payload.time || ''}`;
      await window.liff.sendMessages([{ type: 'text', text: msgText }]);
      if (!silent) {
        showToastMessage('ส่งสรุปสลิปเข้าห้องแชท LINE สำเร็จ', 'success');
      }
      return true;
    } catch (err) {
      if (!silent) {
        showToastMessage(err?.message || 'ส่งแจ้งเตือนผ่าน LINE ไม่สำเร็จ', 'error');
      }
      return false;
    } finally {
      setIsSendingLine(false);
    }
  };

  // Scan QR Code directly using LINE MINI App built-in camera scanner (liff.scanCodeV2)
  const handleLiffQrScan = async () => {
    if (!window.liff || !liffState.inClient || typeof window.liff.scanCodeV2 !== 'function') {
      showToastMessage(
        'ปุ่มกล้อง LINE ใช้งานเมื่อเปิดผ่าน LINE MINI App — หากใช้บนเว็บให้กดแนบรูปสลิปด้านล่างแทน',
        'neutral'
      );
      return;
    }
    try {
      const result = await window.liff.scanCodeV2();
      const rawQr = result?.value;
      if (!rawQr) return;
      const parsed = parseThaiSlipQR(rawQr);
      if (!parsed || !parsed.isThaiBankSlip) {
        showToastMessage(
          lang === 'en'
            ? 'Not a valid Thai bank transfer slip QR code'
            : 'QR Code นี้ไม่ใช่สลิปโอนเงินของธนาคาร ไม่สามารถนำเข้าได้',
          'error'
        );
        return;
      }
      setSlipForm((prev) => ({
        ...prev,
        qrStatus: 'success',
        qrRaw: rawQr,
        qrRef: parsed.refId || prev.qrRef,
        bankName: parsed.bankName || prev.bankName,
        amount: parsed.amount || prev.amount,
      }));
      setShowManualSlipForm(true);
      showToastMessage(
        lang === 'en' ? 'Scanned Thai bank slip QR via LINE camera' : 'สแกน QR สลิปธนาคารผ่านกล้อง LINE สำเร็จ',
        'success'
      );
      if (isLoggedInAdmin) {
        await runSlipApiVerification(rawQr, parsed);
      }
    } catch {
      showToastMessage('ยกเลิกหรือไม่สามารถเปิดกล้องสแกนของ LINE ได้', 'error');
    }
  };

  const showToastMessage = (message, tone = 'neutral') => {
    const localized = lang === 'en' ? translateSystemText(String(message || ''), 'en') : message;
    setToast({ message: localized, tone, id: Date.now() });
  };

  useEffect(() => {
    if (lang !== 'en') {
      restoreDomFromEnglish();
      return undefined;
    }
    const root = document.getElementById('root') || document.body;
    let rafId = null;
    const run = () => {
      rafId = null;
      translateDomToEnglish(root);
    };
    run();
    const observer = new MutationObserver(() => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(run);
      }
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [lang, activeTab, isUnlocked, selectedPerson]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Filtered Thai banks for dropdown
  const filteredThaiBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    if (!q) return THAI_BANK_LIST;
    return THAI_BANK_LIST.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.abbr.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q)
    );
  }, [bankSearch]);

  // Compute per-person ledger & overall summary
  const ledgerSummary = useMemo(() => {
    const map = {};

    Object.values(peopleMap).forEach((p) => {
      const cleanName = stripNamePrefix(p.name);
      if (!cleanName || cleanName === OWNER_NAME) return;
      const existing = map[cleanName];
      map[cleanName] = {
        name: cleanName,
        nickname: p.nickname || existing?.nickname || '',
        isNicknameOnly: Boolean(p.isNicknameOnly ?? existing?.isNicknameOnly),
        note: p.note || existing?.note || '',
        dueDate: p.dueDate || existing?.dueDate || '',
        pinned: Boolean(p.pinned || existing?.pinned),
        bankName: p.bankName || existing?.bankName || '',
        bankAccount: p.bankAccount || existing?.bankAccount || '',
        qrImage: p.qrImage || existing?.qrImage || '',
        avatarImage: p.avatarImage || existing?.avatarImage || '',
        netBalance: 0,
        totalOut: 0,
        totalIn: 0,
        totalLent: 0,
        totalRepaid: 0,
        totalOffset: 0,
        offsetByCategory: {},
        txCount: 0,
        lastDate: '',
        firstDate: '',
        transactions: [],
      };
    });

    const sortedTxs = [...transactions].sort((a, b) => {
      const dtA = `${a.date} ${a.time}`;
      const dtB = `${b.date} ${b.time}`;
      if (dtA !== dtB) return dtB.localeCompare(dtA);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    // Chronological running balance per person to determine contextual คืน vs ให้ยืม
    const chronologicalTxs = [...sortedTxs].reverse();
    const runningBalByPerson = {};
    const txContextMap = {};
    chronologicalTxs.forEach((tx) => {
      const name = stripNamePrefix(tx.personName || '');
      if (!name || name === OWNER_NAME) return;
      const balBefore = runningBalByPerson[name] || 0;
      const balAfter = balBefore + getTxDelta(tx);
      runningBalByPerson[name] = balAfter;
      txContextMap[tx.id] = { balBefore, balAfter };
    });

    sortedTxs.forEach((tx) => {
      const name = stripNamePrefix(tx.personName || '');
      if (!name || name === OWNER_NAME) return;

      if (!map[name]) {
        map[name] = {
          name,
          nickname: tx.nickname || '',
          isNicknameOnly: false,
          note: '',
          dueDate: '',
          pinned: false,
          bankName: '',
          bankAccount: '',
          qrImage: '',
          avatarImage: '',
          netBalance: 0,
          totalOut: 0,
          totalIn: 0,
          totalLent: 0,
          totalRepaid: 0,
          totalOffset: 0,
          offsetByCategory: {},
          txCount: 0,
          lastDate: '',
          firstDate: '',
          transactions: [],
        };
      }

      const entry = map[name];
      const amt = Number(tx.amount) || 0;
      entry.netBalance += getTxDelta(tx);
      if (tx.type === 'transfer_out') entry.totalOut += amt;
      if (tx.type === 'transfer_in') entry.totalIn += amt;
      if (tx.type === 'transfer_out' || tx.type === 'debt_they_owe' || tx.type === 'offset_we_pay') {
        entry.totalLent += amt;
      }
      if (tx.type === 'transfer_in' || tx.type === 'debt_i_owe' || tx.type === 'offset_repay') {
        entry.totalRepaid += amt;
      }
      if (tx.type === 'offset_repay' || tx.type === 'offset_we_pay') {
        entry.totalOffset += amt;
        const cat = tx.offsetCategory || 'ค่าอื่นๆ';
        entry.offsetByCategory[cat] = (entry.offsetByCategory[cat] || 0) + amt;
      }
      entry.txCount += 1;
      entry.transactions.push(tx);

      const txDateStr = `${tx.date} ${tx.time}`;
      if (!entry.lastDate || txDateStr > entry.lastDate) entry.lastDate = txDateStr;
      if (!entry.firstDate || txDateStr < entry.firstDate) entry.firstDate = txDateStr;
      if (!entry.nickname && tx.nickname) entry.nickname = tx.nickname;
    });

    Object.values(map).forEach((entry) => {
      const dueDates = [
        entry.dueDate,
        ...(entry.transactions || []).map((t) => t.dueDate),
      ]
        .filter(Boolean)
        .sort();
      entry.earliestDue = dueDates[0] || '';
    });

    const peopleList = Object.values(map).sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      const absDiff = Math.abs(b.netBalance) - Math.abs(a.netBalance);
      if (absDiff !== 0) return absDiff;
      return b.lastDate.localeCompare(a.lastDate);
    });

    let totalReceivable = 0;
    let totalPayable = 0;
    let peopleOwingMe = 0;
    let peopleIOwe = 0;
    let settledCount = 0;

    peopleList.forEach((p) => {
      if (p.netBalance > 0) {
        totalReceivable += p.netBalance;
        peopleOwingMe += 1;
      } else if (p.netBalance < 0) {
        totalPayable += Math.abs(p.netBalance);
        peopleIOwe += 1;
      } else {
        settledCount += 1;
      }
    });

    const totalVolume = totalReceivable + totalPayable;
    const receivableRatio = totalVolume > 0 ? Math.round((totalReceivable / totalVolume) * 100) : 50;
    const maxAbsBalance = peopleList.reduce((acc, p) => Math.max(acc, Math.abs(p.netBalance)), 0);

    return {
      peopleList,
      peopleByName: map,
      sortedTxs,
      txContextMap,
      totalReceivable,
      totalPayable,
      netPosition: totalReceivable - totalPayable,
      peopleOwingMe,
      peopleIOwe,
      settledCount,
      receivableRatio,
      maxAbsBalance,
    };
  }, [transactions, peopleMap]);

  const filteredPeople = useMemo(() => {
    const q = peopleSearch.trim().toLowerCase();
    const list = ledgerSummary.peopleList.filter((p) => {
      if (peopleFilter === 'owed_to_me' && p.netBalance <= 0) return false;
      if (peopleFilter === 'i_owe' && p.netBalance >= 0) return false;
      if (peopleFilter === 'settled' && p.netBalance !== 0) return false;
      if (!q && peopleFilter === 'all' && (p.txCount || 0) === 0 && p.netBalance === 0) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.nickname || '').toLowerCase().includes(q) ||
        (p.note || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (peopleSort === 'az') {
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'th'));
    } else if (peopleSort === 'za') {
      sorted.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'th'));
    } else if (peopleSort === 'newest') {
      sorted.sort((a, b) => (b.lastDate || '').localeCompare(a.lastDate || ''));
    } else if (peopleSort === 'oldest') {
      sorted.sort((a, b) => (a.firstDate || '9999').localeCompare(b.firstDate || '9999'));
    } else {
      // 'latest': pinned first, then latest activity
      sorted.sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return (b.lastDate || '').localeCompare(a.lastDate || '');
      });
    }
    return sorted;
  }, [ledgerSummary.peopleList, peopleSearch, peopleFilter, peopleSort]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    const now = new Date();
    const thisMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthPrefix = `${lastMonthDate.getFullYear()}-${String(
      lastMonthDate.getMonth() + 1
    ).padStart(2, '0')}`;

    const list = ledgerSummary.sortedTxs.filter((tx) => {
      if (historyPersonFilter !== 'all' && tx.personName !== historyPersonFilter) return false;
      if (historyDateRange === 'this_month' && !(tx.date || '').startsWith(thisMonthPrefix)) {
        return false;
      }
      if (historyDateRange === 'last_month' && !(tx.date || '').startsWith(lastMonthPrefix)) {
        return false;
      }
      if (historyFilter === 'transfer_out' && tx.type !== 'transfer_out') return false;
      if (historyFilter === 'transfer_in' && tx.type !== 'transfer_in') return false;
      if (historyFilter === 'debt' && tx.type !== 'debt_they_owe' && tx.type !== 'debt_i_owe') {
        return false;
      }
      if (historyFilter === 'proxy' && !tx.isProxy) return false;
      if (!q) return true;
      return (
        (tx.personName || '').toLowerCase().includes(q) ||
        (tx.nickname || '').toLowerCase().includes(q) ||
        (tx.note || '').toLowerCase().includes(q) ||
        (tx.qrRef || '').toLowerCase().includes(q) ||
        (tx.bankName || '').toLowerCase().includes(q) ||
        (tx.proxyAccountName || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (historySort === 'az') {
      sorted.sort(
        (a, b) =>
          (a.personName || '').localeCompare(b.personName || '', 'th') ||
          `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
      );
    } else if (historySort === 'za') {
      sorted.sort(
        (a, b) =>
          (b.personName || '').localeCompare(a.personName || '', 'th') ||
          `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
      );
    } else if (historySort === 'oldest') {
      sorted.sort((a, b) => {
        const dtA = `${a.date} ${a.time}`;
        const dtB = `${b.date} ${b.time}`;
        if (dtA !== dtB) return dtA.localeCompare(dtB);
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
    } else if (historySort === 'newest') {
      sorted.sort((a, b) => {
        const dtA = `${a.date} ${a.time}`;
        const dtB = `${b.date} ${b.time}`;
        if (dtA !== dtB) return dtB.localeCompare(dtA);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    } else {
      // 'latest': by createdAt desc then date desc
      sorted.sort((a, b) => {
        const cDiff = (b.createdAt || 0) - (a.createdAt || 0);
        if (cDiff !== 0) return cDiff;
        return `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
      });
    }
    return sorted;
  }, [ledgerSummary.sortedTxs, historySearch, historyFilter, historyPersonFilter, historyDateRange, historySort]);

  // Group filtered history by date (or by person when sorted A-Z / Z-A)
  const groupedHistory = useMemo(() => {
    const groups = [];
    if (historySort === 'az' || historySort === 'za') {
      const byPerson = {};
      filteredHistory.forEach((tx) => {
        const key = tx.personName || 'unknown';
        if (!byPerson[key]) {
          byPerson[key] = { date: key, label: key, items: [] };
          groups.push(byPerson[key]);
        }
        byPerson[key].items.push(tx);
      });
      return groups;
    }
    const byDate = {};
    filteredHistory.forEach((tx) => {
      const key = tx.date || 'unknown';
      if (!byDate[key]) {
        byDate[key] = { date: key, label: formatDateLabel(key), items: [] };
        groups.push(byDate[key]);
      }
      byDate[key].items.push(tx);
    });
    return groups;
  }, [filteredHistory, historySort, lang]);

  const effectiveAdminPin =
    (activeOwnerObj?.password && activeOwnerObj.password.length >= 6 ? activeOwnerObj.password : null) ||
    (activeOwnerObj?.pin && activeOwnerObj.pin.length >= 6 ? activeOwnerObj.pin : null) ||
    (adminPin && adminPin.length >= 6 ? adminPin : DEFAULT_PIN);

  const lockVault = () => {
    try {
      window.sessionStorage.removeItem(UNLOCK_SESSION_KEY);
      window.sessionStorage.removeItem(ADMIN_SESSION_PASS_KEY);
      window.localStorage.removeItem(REMEMBER_LOGIN_KEY);
    } catch {
      // ignore storage errors
    }
    setAdminManagingOwnerId(null);
    setLoggedInPassword('');
    setMobileDrawerOpen(false);
    setIsUnlocked(false);
    setAuthView('login');
    setLoginForm((prev) => ({ ...prev, password: '' }));
    setPinError('');
  };

  const completeLogin = async (matchedOwner, rawPass) => {
    const cleanUser = {
      ...matchedOwner,
      phone: matchedOwner.phone ?? matchedOwner.number ?? '',
      number: matchedOwner.phone ?? matchedOwner.number ?? '',
      role:
        matchedOwner.role === 'admin' || matchedOwner.id === DEFAULT_ADMIN_ID ? 'admin' : 'user',
    };
    const mergedOwners = ensureBuiltInOwners(
      owners.some((o) => o.id === cleanUser.id)
        ? owners.map((o) => (o.id === cleanUser.id ? { ...o, ...cleanUser } : o))
        : [...owners, cleanUser]
    );
    await saveOwnersList(mergedOwners);

    setLoggedInOwnerId(cleanUser.id);
    setAdminManagingOwnerId(null);
    setLoggedInPassword(rawPass);
    setAdminPin(cleanUser.password || cleanUser.pin || rawPass);

    try {
      if (loginForm.remember) {
        window.localStorage.setItem(REMEMBER_LOGIN_KEY, cleanUser.id);
        window.sessionStorage.setItem(UNLOCK_SESSION_KEY, cleanUser.id);
      } else {
        window.localStorage.removeItem(REMEMBER_LOGIN_KEY);
        window.sessionStorage.setItem(UNLOCK_SESSION_KEY, cleanUser.id);
      }
      if (cleanUser.role === 'admin') {
        window.sessionStorage.setItem(ADMIN_SESSION_PASS_KEY, rawPass);
      } else {
        window.sessionStorage.removeItem(ADMIN_SESSION_PASS_KEY);
      }
    } catch {
      // ignore storage errors
    }

    setSelectedPerson(null);
    setSettingsSection(null);
    setActiveTab(cleanUser.role === 'admin' ? 'admin' : 'dashboard');
    setIsUnlocked(true);
    setPinError('');
    setLoginForm((prev) => ({ ...prev, password: '' }));
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const rawId = loginForm.identifier.trim();
    const rawPass = loginForm.password;
    if (!rawId) {
      setPinError('กรุณากรอก Username, อีเมล หรือเบอร์โทรศัพท์');
      return;
    }
    if (!rawPass) {
      setPinError('กรุณากรอกรหัสผ่าน');
      return;
    }

    try {
      const res = await fetch('/api/owners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          identifier: rawId,
          password: rawPass,
        }),
      });
      const isJsonApi = (res.headers.get('content-type') || '').includes('application/json');
      const json = isJsonApi ? await res.json().catch(() => ({})) : {};
      if (res.ok && isJsonApi && json.ok && json.user) {
        await completeLogin(json.user, rawPass);
        return;
      }
      if (isJsonApi && (res.status === 400 || res.status === 401)) {
        setPinError(json.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
        return;
      }
    } catch {
      // offline fallback below
    }

    const idLower = rawId.toLowerCase();
    const idDigits = rawId.replace(/\D/g, '');
    const candidateOwners = ensureBuiltInOwners(owners);
    const matchedOwner = candidateOwners.find((o) => {
      const u = (o.username || '').trim().toLowerCase();
      const em = (o.email || '').trim().toLowerCase();
      const ph = (o.phone || o.number || '').replace(/\D/g, '');
      const nm = (o.name || '').trim().toLowerCase();
      if (u && u === idLower) return true;
      if (em && em === idLower) return true;
      if (idDigits.length >= 8 && ph && ph === idDigits) return true;
      if (nm && nm === idLower) return true;
      return false;
    });

    if (!matchedOwner) {
      setPinError('ไม่พบบัญชีผู้ใช้ กรุณาตรวจสอบ Username / อีเมล / เบอร์โทร');
      return;
    }

    const expectedPass = matchedOwner.password || matchedOwner.pin || DEFAULT_PIN;
    if (rawPass !== expectedPass) {
      setPinError('รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง');
      return;
    }

    await completeLogin(matchedOwner, rawPass);
  };

  const handleRegisterOwner = async (e) => {
    e.preventDefault();
    const cleanName = registerForm.name.trim();
    const cleanUsername = registerForm.username.trim();
    const cleanEmail = registerForm.email.trim().toLowerCase();
    const cleanPhone = registerForm.phone.trim();
    const password = registerForm.password;
    const confirmPassword = registerForm.confirmPassword;

    if (!cleanName) {
      setPinError('กรุณาระบุชื่อ-นามสกุล');
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      setPinError('กรุณาตั้ง Username อย่างน้อย 3 ตัวอักษร');
      return;
    }
    if (owners.some((o) => (o.username || '').trim().toLowerCase() === cleanUsername.toLowerCase())) {
      setPinError('Username นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setPinError('กรุณากรอกอีเมลให้ถูกต้อง (ใช้รับรหัสกู้คืนตอนลืมรหัสผ่าน)');
      return;
    }
    if (owners.some((o) => (o.email || '').trim().toLowerCase() === cleanEmail)) {
      setPinError('อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบหรือใช้ลืมรหัสผ่าน');
      return;
    }
    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 9) {
      setPinError('กรุณากรอกเบอร์โทรศัพท์ให้ครบถ้วน');
      return;
    }
    if (!password || password.length < 6) {
      setPinError('กรุณาตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (password !== confirmPassword) {
      setPinError('ยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    let createdUser = null;
    try {
      const res = await fetch('/api/owners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register',
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          phone: cleanPhone,
          number: cleanPhone,
          password,
        }),
      });
      const isJsonApi = (res.headers.get('content-type') || '').includes('application/json');
      const json = isJsonApi ? await res.json().catch(() => ({})) : {};
      if (res.ok && isJsonApi && json.ok && json.user) {
        createdUser = json.user;
      } else if (!res.ok && isJsonApi && res.status !== 404 && res.status !== 503) {
        setPinError(json.error || 'สมัครสมาชิกไม่สำเร็จ');
        return;
      }
    } catch {
      // offline fallback below
    }

    const newOwner = createdUser || {
      id: `owner-${Date.now().toString(36)}`,
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      phone: cleanPhone,
      number: cleanPhone,
      password,
      pin: password,
      role: 'user',
      createdAt: Date.now(),
    };

    const nextOwners = ensureBuiltInOwners([...owners, newOwner]);
    await saveOwnersList(nextOwners);
    setLoggedInOwnerId(newOwner.id);
    setAdminManagingOwnerId(null);
    setLoggedInPassword(password);
    setAdminPin(password);
    try {
      window.localStorage.setItem(REMEMBER_LOGIN_KEY, newOwner.id);
      window.sessionStorage.setItem(UNLOCK_SESSION_KEY, newOwner.id);
      window.sessionStorage.removeItem(ADMIN_SESSION_PASS_KEY);
    } catch {
      // ignore
    }
    setRegisterForm({
      name: '',
      username: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    });
    setPinError('');
    setAuthView('login');
    setActiveTab('dashboard');
    setIsUnlocked(true);
    showToastMessage(`สร้างบัญชี "${cleanName}" และเข้าสู่ระบบเรียบร้อยแล้ว`, 'success');
  };

  const handleSendResetEmail = async (e) => {
    e.preventDefault();
    const cleanEmail = forgotForm.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setPinError('กรุณากรอกอีเมลที่สมัครไว้ให้ถูกต้อง');
      return;
    }

    const targetOwner = owners.find(
      (o) => (o.email || '').trim().toLowerCase() === cleanEmail
    );
    if (!targetOwner) {
      setPinError('ไม่พบอีเมลนี้ในระบบ (หากเป็นบัญชีเดิม กรุณาเพิ่มอีเมลในตั้งค่าความปลอดภัยก่อน)');
      return;
    }

    const resetCode = String(Math.floor(100000 + Math.random() * 900000));
    setPinError('');
    setForgotForm((prev) => ({ ...prev, isSending: true }));

    try {
      const res = await fetch('/api/send-reset-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          ownerName: targetOwner.name,
          resetCode,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'ส่งอีเมลไม่สำเร็จ');
      }

      setForgotForm((prev) => ({
        ...prev,
        step: 'otp',
        codeInput: '',
        expectedCode: resetCode,
        targetOwnerId: targetOwner.id,
        sentMessage:
          json.delivery === 'email'
            ? `ส่งรหัสยืนยัน 6 หลักไปยัง ${cleanEmail} แล้ว กรุณาตรวจสอบกล่องจดหมาย (และโฟลเดอร์สแปม)`
            : json.message || 'ระบบยังไม่ได้ตั้งค่าอีเมลผู้ส่ง (GMAIL_USER / GMAIL_APP_PASSWORD) จึงแสดงรหัสยืนยันด้านล่างเพื่อให้รีเซ็ตได้ทันที',
        fallbackCode: json.delivery === 'fallback' ? String(json.resetCode || resetCode) : '',
        isSending: false,
      }));
    } catch (err) {
      setForgotForm((prev) => ({ ...prev, isSending: false }));
      setPinError(err?.message || 'ส่งอีเมลรีเซ็ตรหัสผ่านไม่สำเร็จ กรุณาลองใหม่');
    }
  };

  const handleVerifyResetPassword = async (e) => {
    e.preventDefault();
    if (forgotForm.codeInput.trim() !== forgotForm.expectedCode) {
      setPinError('รหัสยืนยัน 6 หลักไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    if (!forgotForm.newPassword || forgotForm.newPassword.length < 6) {
      setPinError('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (forgotForm.newPassword !== forgotForm.confirmPassword) {
      setPinError('ยืนยันรหัสผ่านใหม่ไม่ตรงกัน');
      return;
    }

    const targetOwner = owners.find((o) => o.id === forgotForm.targetOwnerId);
    if (!targetOwner) {
      setPinError('ไม่พบบัญชีผู้ใช้ กรุณาเริ่มใหม่อีกครั้ง');
      return;
    }

    try {
      const res = await fetch('/api/owners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset_password',
          userId: targetOwner.id,
          email: targetOwner.email || forgotForm.email.trim().toLowerCase(),
          newPassword: forgotForm.newPassword,
        }),
      });
      const isJsonApi = (res.headers.get('content-type') || '').includes('application/json');
      const json = isJsonApi ? await res.json().catch(() => ({})) : {};
      if (!res.ok && isJsonApi && res.status !== 404 && res.status !== 503) {
        setPinError(json.error || 'รีเซ็ตรหัสผ่านไม่สำเร็จ');
        return;
      }
    } catch {
      // offline fallback continues
    }

    const nextOwners = owners.map((o) =>
      o.id === targetOwner.id
        ? { ...o, password: forgotForm.newPassword, pin: forgotForm.newPassword }
        : o
    );
    await saveOwnersList(nextOwners);
    setLoggedInOwnerId(targetOwner.id);
    setAdminManagingOwnerId(null);
    setAdminPin(forgotForm.newPassword);
    setLoginForm((prev) => ({
      ...prev,
      identifier: targetOwner.email || targetOwner.username || targetOwner.name,
      password: '',
    }));
    setForgotForm({
      email: '',
      step: 'request',
      codeInput: '',
      expectedCode: '',
      targetOwnerId: '',
      sentMessage: '',
      fallbackCode: '',
      newPassword: '',
      confirmPassword: '',
      isSending: false,
    });
    setPinError('');
    setAuthView('login');
    showToastMessage(`รีเซ็ตรหัสผ่านของ "${targetOwner.name}" เรียบร้อยแล้ว กรุณาเข้าสู่ระบบด้วยรหัสใหม่`, 'success');
  };

  const handleUpdateOwnerProfile = async (e) => {
    e.preventDefault();
    const cleanUsername = ownerProfileForm.username.trim();
    const cleanEmail = ownerProfileForm.email.trim().toLowerCase();
    const cleanPhone = ownerProfileForm.phone.trim();

    if (cleanUsername && cleanUsername.length < 3) {
      showToastMessage('Username ต้องมีอย่างน้อย 3 ตัวอักษร', 'error');
      return;
    }
    if (
      cleanUsername &&
      owners.some(
        (o) => o.id !== activeOwnerId && (o.username || '').trim().toLowerCase() === cleanUsername.toLowerCase()
      )
    ) {
      showToastMessage('Username นี้ถูกใช้งานแล้ว', 'error');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToastMessage('รูปแบบอีเมลไม่ถูกต้อง', 'error');
      return;
    }
    if (
      cleanEmail &&
      owners.some(
        (o) => o.id !== activeOwnerId && (o.email || '').trim().toLowerCase() === cleanEmail
      )
    ) {
      showToastMessage('อีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว', 'error');
      return;
    }

    try {
      if (isAdminManagingOther) {
        const res = await fetch('/api/admin', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-id': loggedInOwnerObj?.id || '',
            'x-admin-password': loggedInPassword || loggedInOwnerObj?.password || '',
          },
          body: JSON.stringify({
            userId: activeOwnerId,
            username: cleanUsername,
            email: cleanEmail,
            phone: cleanPhone,
            number: cleanPhone,
          }),
        });
        const isJsonApi = (res.headers.get('content-type') || '').includes('application/json');
        const json = isJsonApi ? await res.json().catch(() => ({})) : {};
        if (!res.ok && isJsonApi && res.status !== 404 && res.status !== 503) {
          showToastMessage(json.error || 'บันทึกข้อมูลบัญชีไม่สำเร็จ', 'error');
          return;
        }
      } else {
        const res = await fetch('/api/owners', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_self',
            userId: activeOwnerId,
            currentPassword: loggedInPassword || effectiveAdminPin,
            updates: {
              username: cleanUsername,
              email: cleanEmail,
              phone: cleanPhone,
              number: cleanPhone,
            },
          }),
        });
        const isJsonApi = (res.headers.get('content-type') || '').includes('application/json');
        const json = isJsonApi ? await res.json().catch(() => ({})) : {};
        if (!res.ok && isJsonApi && res.status !== 404 && res.status !== 503) {
          showToastMessage(json.error || 'บันทึกข้อมูลบัญชีไม่สำเร็จ', 'error');
          return;
        }
      }
    } catch {
      // offline fallback continues
    }

    const nextOwners = owners.map((o) =>
      o.id === activeOwnerId
        ? { ...o, username: cleanUsername, email: cleanEmail, phone: cleanPhone, number: cleanPhone }
        : o
    );
    await saveOwnersList(nextOwners);
    showToastMessage('บันทึกข้อมูลบัญชี (Username / อีเมล / เบอร์โทร) เรียบร้อยแล้ว', 'success');
  };

  const activeFestivalTheme = THAI_FESTIVAL_THEMES.default;

  const handleSlipDirectionChange = (dir) => {
    setSlipForm((prev) => ({
      ...prev,
      direction: dir,
      senderName:
        dir === 'transfer_out'
          ? OWNER_NAME
          : prev.recipientName === OWNER_NAME
          ? ''
          : prev.recipientName,
      recipientName:
        dir === 'transfer_in'
          ? OWNER_NAME
          : prev.senderName === OWNER_NAME
          ? ''
          : prev.senderName,
      isProxyConfirmed: false,
    }));
  };

  const handleSlipCounterpartyChange = (field, value) => {
    const existing = ledgerSummary.peopleByName[stripNamePrefix(value)];
    setSlipForm((prev) => ({
      ...prev,
      [field]: value,
      nickname: existing && existing.nickname ? existing.nickname : prev.nickname,
      isProxyConfirmed: false,
    }));
  };

  const applyVerifiedBankData = (verified) => {
    const knownNames = Object.keys(ledgerSummary.peopleByName);
    const rawSender = verified.senderName || '';
    const rawRecipient = verified.recipientName || '';

    let nextDir = slipForm.direction;
    let finalSender = rawSender;
    let finalRecipient = rawRecipient;

    if (isOwnerName(rawSender, OWNER_NAME)) {
      nextDir = 'transfer_out';
      finalSender = OWNER_NAME;
      finalRecipient = matchKnownPersonName(rawRecipient, knownNames);
    } else if (isOwnerName(rawRecipient, OWNER_NAME)) {
      nextDir = 'transfer_in';
      finalSender = matchKnownPersonName(rawSender, knownNames);
      finalRecipient = OWNER_NAME;
    } else if (rawSender || rawRecipient) {
      finalSender = matchKnownPersonName(rawSender, knownNames);
      finalRecipient = matchKnownPersonName(rawRecipient, knownNames);
    }

    const counterparty = nextDir === 'transfer_out' ? finalRecipient : finalSender;
    const existingPerson = ledgerSummary.peopleByName[(counterparty || '').trim()];

    setSlipForm((prev) => ({
      ...prev,
      direction: nextDir,
      senderName: finalSender || prev.senderName,
      recipientName: finalRecipient || prev.recipientName,
      nickname: existingPerson?.nickname || prev.nickname,
      amount: verified.amount || prev.amount,
      date: verified.date || prev.date,
      time: verified.time || prev.time,
      bankName: verified.bankName || prev.bankName,
      qrRef: verified.qrRef || prev.qrRef,
      isProxyConfirmed: false,
    }));
    setLastApiJson(verified.rawJson || null);
  };

  const runSlipApiVerification = async (rawQrOverride, parsedQrOverride) => {
    const rawQr = rawQrOverride || slipForm.qrRaw;
    if (!rawQr) {
      showToastMessage(
        lang === 'en' ? 'No QR code found. Please attach a slip with a QR code.' : 'ไม่พบข้อมูล QR Code กรุณาแนบภาพสลิปที่มี QR',
        'error'
      );
      return false;
    }
    const parsedQr = parsedQrOverride || parseThaiSlipQR(rawQr);

    const hasConfig =
      (slipApiProvider === 'easyslip' && slipApiKey.trim().length > 0) ||
      (slipApiProvider !== 'easyslip' && slipApiUrl.trim().startsWith('https://'));

    if (!hasConfig) {
      setApiVerifyStatus('no_config');
      setApiVerifyMessage(
        lang === 'en'
          ? 'QR reference read. Configure SlipOK / EasySlip API Key in Settings for direct bank lookup.'
          : 'อ่าน QR ได้รหัสอ้างอิงแล้ว ตั้งค่า API Key (SlipOK / EasySlip / Bank API) ในหน้า ตั้งค่า เพื่อดึงชื่อและยอดจากธนาคารโดยตรง'
      );
      return false;
    }

    setApiVerifyStatus('verifying');
    setApiVerifyMessage(
      lang === 'en' ? 'Verifying QR with bank API...' : 'กำลังส่งรหัส QR ตรวจสอบกับ API ธนาคาร...'
    );
    try {
      const verified = await verifySlipViaApi({
        provider: slipApiProvider,
        apiUrl: slipApiUrl,
        apiKey: slipApiKey,
        rawQr,
        parsedQr,
      });
      applyVerifiedBankData(verified);
      setApiVerifyStatus('verified');
      setApiVerifyMessage(
        lang === 'en'
          ? 'Slip verified via bank API (name, amount & time matched)'
          : 'ยืนยันสลิปจากข้อมูลธนาคารโดยตรงสำเร็จ (ชื่อ ยอด และเวลาตรง 100%)'
      );
      showToastMessage(
        lang === 'en' ? 'Bank slip data loaded from API' : 'ดึงข้อมูลสลิปจากธนาคารผ่าน API สำเร็จ',
        'success'
      );
      return true;
    } catch (err) {
      setApiVerifyStatus('error');
      setApiVerifyMessage(
        err?.message ||
          (lang === 'en'
            ? 'Could not connect to bank verification API'
            : 'ไม่สามารถเชื่อมต่อ API ตรวจสลิปได้ กรุณาตรวจสอบ Key หรือ CORS')
      );
      showToastMessage(
        lang === 'en'
          ? 'Bank API verification failed'
          : 'ตรวจสลิปผ่าน API ไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า API',
        'error'
      );
      return false;
    }
  };

  const handleSlipImageUpload = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      setSlipForm((prev) => ({
        ...prev,
        slipPreview: dataUrl,
        qrStatus: 'scanning',
        qrRaw: '',
        qrRef: '',
        bankName: '',
        isProxyConfirmed: false,
      }));
      setApiVerifyStatus('idle');
      setApiVerifyMessage('');
      setLastApiJson(null);
      setShowRawJson(false);

      try {
        const check = await validateBankSlipImage(dataUrl);
        if (check.valid && check.parsed) {
          const parsed = check.parsed;
          setSlipForm((prev) => ({
            ...prev,
            qrStatus: 'success',
            qrRaw: parsed.raw,
            qrRef: parsed.refId || prev.qrRef,
            bankName: parsed.bankName || prev.bankName,
            amount: parsed.amount || prev.amount,
          }));
          showToastMessage(
            lang === 'en'
              ? `Verified bank slip QR (${parsed.bankName || 'Thai Bank'})`
              : `ตรวจพบสลิปธนาคารจริง (${parsed.bankName || 'ธนาคารไทย'}) สำเร็จ`,
            'success'
          );

          let filledByApi = false;
          if (isLoggedInAdmin) {
            filledByApi = Boolean(await runSlipApiVerification(parsed.raw, parsed));
          }

          // Auto-extract sender/recipient names, amount, date, time from slip image via client-side OCR
          if (!filledByApi) {
            setIsScanningSlipOcr(true);
            try {
              const ocrData = await extractSlipDetailsViaOcr(dataUrl);
              if (
                ocrData &&
                (ocrData.senderName || ocrData.recipientName || ocrData.amount || ocrData.date || ocrData.time)
              ) {
                applyVerifiedBankData({
                  senderName: ocrData.senderName || '',
                  recipientName: ocrData.recipientName || '',
                  amount: ocrData.amount || parsed.amount || '',
                  date: ocrData.date || '',
                  time: ocrData.time || '',
                  bankName: parsed.bankName || '',
                  qrRef: parsed.refId || '',
                });
                if (ocrData.senderName || ocrData.recipientName) {
                  showToastMessage(
                    lang === 'en'
                      ? 'Auto-filled names & details from slip'
                      : 'อ่านชื่อและข้อมูลจากสลิปกรอกให้อัตโนมัติแล้ว',
                    'success'
                  );
                }
              }
            } finally {
              setIsScanningSlipOcr(false);
            }
          }
        } else {
          setSlipForm((prev) => ({
            ...prev,
            slipPreview: '',
            qrStatus: 'idle',
            qrRaw: '',
            qrRef: '',
            bankName: '',
            isProxyConfirmed: false,
          }));
          setApiVerifyStatus('idle');
          setApiVerifyMessage('');
          if (fileInputRef.current) fileInputRef.current.value = '';
          showToastMessage(
            check.reason ||
              (lang === 'en'
                ? 'Not a valid Thai bank slip image. Removed automatically.'
                : 'ภาพนี้ไม่ใช่สลิปโอนเงินของธนาคาร ระบบนำรูปออกแล้ว'),
            'error'
          );
        }
      } catch {
        setSlipForm((prev) => ({
          ...prev,
          slipPreview: '',
          qrStatus: 'idle',
          qrRaw: '',
          qrRef: '',
          bankName: '',
        }));
        if (fileInputRef.current) fileInputRef.current.value = '';
        showToastMessage(
          lang === 'en'
            ? 'Unable to verify bank slip QR code. Image removed.'
            : 'ไม่สามารถตรวจสอบ QR สลิปธนาคารได้ ระบบนำรูปออกแล้ว',
          'error'
        );
      }
    };
    reader.readAsDataURL(file);
  };


  const simulateBankApiResponse = () => {
    const simulatedJson = {
      data: {
        transRef: slipForm.qrRef || '0463465o9e833q7j5tfX',
        sendingBank: '004',
        receivingBank: '004',
        transDate: '20261212',
        transTime: '22:34:00',
        amount: 200,
        sender: {
          displayName: 'นาย กฤตยะ ปั๋นแก้ว',
          bank: { id: '004', name: 'ธนาคารกสิกรไทย (KBANK)' },
        },
        receiver: {
          displayName: 'น.ส. พัชรินทร์ จิตนาน',
          bank: { id: '004', name: 'ธนาคารกสิกรไทย (KBANK)' },
        },
      },
    };
    const verified = normalizeSlipApiResponse(simulatedJson, parseThaiSlipQR(slipForm.qrRaw));
    applyVerifiedBankData(verified);
    setApiVerifyStatus('verified');
    setApiVerifyMessage('จำลองการรับ JSON จาก API ธนาคารสำเร็จ (เมื่อใส่ API Key จริงจะดึงแบบนี้ทันที)');
    showToastMessage('ดึงข้อมูลจาก JSON ธนาคารเข้าฟอร์มแล้ว', 'success');
  };

  const slipOwnerCheck = useMemo(() => {
    if (slipForm.direction === 'transfer_in') {
      const target = slipForm.recipientName.trim();
      const matchesOwner = isOwnerName(target, OWNER_NAME);
      return {
        matchesOwner,
        needsProxy: target.length > 0 && !matchesOwner,
        proxyAccount: matchesOwner ? '' : target,
        counterparty: stripNamePrefix(slipForm.targetPersonName) || stripNamePrefix(slipForm.senderName),
      };
    } else {
      const source = slipForm.senderName.trim();
      const matchesOwner = isOwnerName(source, OWNER_NAME);
      return {
        matchesOwner,
        needsProxy: source.length > 0 && !matchesOwner,
        proxyAccount: matchesOwner ? '' : source,
        counterparty: stripNamePrefix(slipForm.targetPersonName) || stripNamePrefix(slipForm.recipientName),
      };
    }
  }, [slipForm.direction, slipForm.senderName, slipForm.recipientName, slipForm.targetPersonName, OWNER_NAME]);

  const slipImpactPreview = useMemo(() => {
    const person = slipOwnerCheck.counterparty;
    const amt = parseFloat(slipForm.amount);
    if (!person || isNaN(amt) || amt <= 0) return null;

    const currentBal = ledgerSummary.peopleByName[person]?.netBalance || 0;
    const delta = slipForm.direction === 'transfer_out' ? amt : -amt;
    const nextBal = currentBal + delta;

    let explanation = '';
    if (slipForm.direction === 'transfer_out') {
      if (currentBal < 0) {
        if (nextBal < 0) {
          explanation = `หักออกจากยอดที่เราติดอยู่ ${formatMoney(amt)} บาท`;
        } else if (nextBal === 0) {
          explanation = 'หักยอดที่เราติดอยู่จนครบ เคลียร์หนี้เป็น 0.00 บาท';
        } else {
          explanation = `ล้างยอดที่เราติด ${formatMoney(Math.abs(currentBal))} บาท และเพิ่มเป็นต้องได้คืน ${formatMoney(nextBal)} บาท`;
        }
      } else {
        explanation = `ไม่มีหนี้ค้างที่ต้องจ่าย จึงเพิ่มเป็นยอดต้องได้คืน +${formatMoney(amt)} บาท`;
      }
    } else {
      if (currentBal > 0) {
        if (nextBal > 0) {
          explanation = `หักออกจากยอดที่ ${person} ติดอยู่ ${formatMoney(amt)} บาท`;
        } else if (nextBal === 0) {
          explanation = `${person} โอนคืนครบตามยอดแล้ว`;
        } else {
          explanation = `หักหนี้ที่ติดจนหมด และเหลือเป็นยอดที่เราติดกลับ ${formatMoney(Math.abs(nextBal))} บาท`;
        }
      } else {
        explanation = `บันทึกยอดโอนเข้า เพิ่มยอดที่เราติด ${person} เป็น ${formatMoney(Math.abs(nextBal))} บาท`;
      }
    }

    return { person, currentBal, nextBal, explanation };
  }, [slipOwnerCheck.counterparty, slipForm.amount, slipForm.direction, ledgerSummary.peopleByName]);

  const handleSaveSlip = (e) => {
    e.preventDefault();
    if (isSavingSlip) return;

    const person = slipOwnerCheck.counterparty || slipForm.nickname.trim();
    const amt = parseFloat(slipForm.amount);

    if (!person) {
      showToastMessage('กรุณาระบุชื่อคู่รายการ หรือเลือกรายชื่อที่ต้องการบันทึกเข้า', 'error');
      return;
    }
    if (isOwnerName(person, OWNER_NAME)) {
      showToastMessage(`ชื่อคู่รายการต้องไม่ใช่ชื่อเจ้าของ (${OWNER_NAME})`, 'error');
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      showToastMessage('กรุณาระบุจำนวนเงินที่มากกว่า 0', 'error');
      return;
    }
    if (slipOwnerCheck.needsProxy && !slipForm.isProxyConfirmed) {
      showToastMessage(`ชื่อบัญชีไม่ตรงกับ ${OWNER_NAME} กรุณากดยืนยันปุ่ม "บัญชีนี้โอนแทนให้"`, 'error');
      return;
    }

    const snapshot = { ...slipForm };
    const isProxyFlag = slipOwnerCheck.needsProxy && snapshot.isProxyConfirmed;
    const proxyAccountName = slipOwnerCheck.needsProxy ? slipOwnerCheck.proxyAccount : '';

    setIsSavingSlip(true);

    setTimeout(() => {
      const newTx = {
        id: `tx-${Date.now()}`,
        type: snapshot.direction,
        paymentMethod: snapshot.paymentMethod || 'transfer',
        personName: person,
        senderName: isOwnerName(snapshot.senderName, OWNER_NAME)
          ? OWNER_NAME
          : stripNamePrefix(snapshot.senderName) || OWNER_NAME,
        recipientName: isOwnerName(snapshot.recipientName, OWNER_NAME)
          ? OWNER_NAME
          : stripNamePrefix(snapshot.recipientName) || OWNER_NAME,
        amount: amt,
        date: snapshot.date || getTodayDate(),
        time: snapshot.time || getNowTime(),
        nickname: snapshot.nickname.trim(),
        note: snapshot.note.trim(),
        isProxy: isProxyFlag,
        proxyAccountName,
        qrRef: snapshot.qrRef.trim(),
        bankName: snapshot.paymentMethod === 'cash' ? '' : snapshot.bankName.trim(),
        slipPreview: snapshot.slipPreview,
        createdAt: Date.now(),
      };

      setTransactions((prev) => [newTx, ...prev]);

      setPeopleMap((prev) => {
        const existing = prev[person] || { name: person, nickname: '', note: '' };
        return {
          ...prev,
          [person]: {
            ...existing,
            name: person,
            nickname: snapshot.nickname.trim() || existing.nickname || '',
            note: existing.note || '',
          },
        };
      });

      setSlipForm({
        direction: 'transfer_out',
        paymentMethod: 'transfer',
        targetPersonName: '',
        senderName: OWNER_NAME,
        recipientName: '',
        amount: '',
        date: getTodayDate(),
        time: getNowTime(),
        nickname: '',
        note: '',
        bankName: '',
        qrRef: '',
        qrStatus: 'idle',
        qrRaw: '',
        slipPreview: '',
        isProxyConfirmed: false,
      });
      setApiVerifyStatus('idle');
      setApiVerifyMessage('');
      setLastApiJson(null);
      setShowRawJson(false);
      setShowManualSlipForm(false);
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (lineAutoNotify && ((lineChannelToken.trim() && lineTargetId.trim()) || liffState.inClient)) {
        const nextNetText = slipImpactPreview
          ? `${slipImpactPreview.nextBal < 0 ? '-' : ''}฿${formatMoney(
              slipImpactPreview.nextBal
            )}`
          : '';
        sendLineNotification({
          mode: 'slip',
          silent: true,
          payload: {
            personName: person,
            direction: snapshot.direction,
            amountFormatted: formatMoney(amt),
            bankName: snapshot.bankName.trim(),
            date: formatThaiDateLabel(newTx.date),
            time: newTx.time,
            qrRef: newTx.qrRef,
            verified: apiVerifyStatus === 'verified',
            netBalanceText: nextNetText,
          },
        });
      }

      setIsSavingSlip(false);
      showToastMessage(`บันทึกรายการของ ${person} เรียบร้อยแล้ว`, 'success');
      setActiveTab('history');
    }, 650);
  };

  const handleSaveManualDebt = (e) => {
    e.preventDefault();
    const rawPerson = stripNamePrefix(debtForm.personName);
    const rawNick = debtForm.nickname.trim();
    const person = rawPerson || rawNick;
    const amt = parseFloat(debtForm.amount);
    if (!person || isOwnerName(person, OWNER_NAME)) {
      showToastMessage('กรุณาระบุชื่อบุคคลหรือชื่อเล่นอย่างน้อย 1 ช่อง', 'error');
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      showToastMessage('กรุณาระบุยอดเงินที่มากกว่า 0', 'error');
      return;
    }

    const newTx = {
      id: `tx-${Date.now()}`,
      type: debtForm.mode,
      paymentMethod: debtForm.paymentMethod || 'transfer',
      personName: person,
      senderName: debtForm.mode === 'debt_they_owe' ? OWNER_NAME : person,
      recipientName: debtForm.mode === 'debt_they_owe' ? person : OWNER_NAME,
      amount: amt,
      date: debtForm.date || getTodayDate(),
      time: debtForm.time || getNowTime(),
      dueDate: debtForm.dueDate || '',
      nickname: rawPerson ? rawNick : '',
      note: debtForm.note.trim(),
      isProxy: false,
      proxyAccountName: '',
      qrRef: '',
      bankName: '',
      slipPreview: '',
      createdAt: Date.now(),
    };

    setTransactions((prev) => [newTx, ...prev]);
    setPeopleMap((prev) => {
      const existing = prev[person] || { name: person, nickname: '', note: '' };
      return {
        ...prev,
        [person]: {
          ...existing,
          name: person,
          nickname: rawNick || existing.nickname || '',
          isNicknameOnly: rawPerson ? false : (existing.isNicknameOnly ?? true),
          note: existing.note || '',
        },
      };
    });

    setShowDebtModal(false);
    setDebtForm({
      mode: 'debt_they_owe',
      paymentMethod: 'transfer',
      personName: '',
      nickname: '',
      amount: '',
      date: getTodayDate(),
      time: getNowTime(),
      dueDate: '',
      note: '',
    });
    showToastMessage(`บันทึกยอดหนี้ของ ${person} สำเร็จ`, 'success');
  };

  const openOffsetModal = (personObj) => {
    if (!personObj) return;
    setOffsetModalPerson(personObj);
    setOffsetForm({
      mode: personObj.netBalance < 0 ? 'offset_we_pay' : 'offset_repay',
      category: 'ค่าอาหาร',
      amount: '',
      date: getTodayDate(),
      time: getNowTime(),
      note: '',
    });
  };

  const handleSaveOffsetExpense = (e) => {
    e.preventDefault();
    if (!offsetModalPerson) return;
    const amt = parseFloat(offsetForm.amount);
    if (isNaN(amt) || amt <= 0) {
      showToastMessage('กรุณาระบุจำนวนเงินที่ต้องการหักให้มากกว่า 0', 'error');
      return;
    }

    const person = offsetModalPerson.name;
    const isRepay = offsetForm.mode === 'offset_repay';
    const newTx = {
      id: `tx-${Date.now()}`,
      type: offsetForm.mode,
      personName: person,
      senderName: isRepay ? person : OWNER_NAME,
      recipientName: isRepay ? OWNER_NAME : person,
      amount: amt,
      date: offsetForm.date || getTodayDate(),
      time: offsetForm.time || getNowTime(),
      nickname: offsetModalPerson.nickname || '',
      offsetCategory: offsetForm.category,
      note: offsetForm.note.trim() || `หัก${offsetForm.category}แทนการคืนเงิน`,
      isProxy: false,
      proxyAccountName: '',
      qrRef: '',
      bankName: '',
      slipPreview: '',
      createdAt: Date.now(),
    };

    setTransactions((prev) => [newTx, ...prev]);
    setOffsetModalPerson(null);
    showToastMessage(
      `หัก${offsetForm.category} ฿${formatMoney(amt)} ของ ${person} เรียบร้อยแล้ว`,
      'success'
    );
  };

  const openEditPersonModal = (person, focusDueDate = false) => {
    const currentDue = person.dueDate || person.earliestDue || '';
    const looksNicknameOnly = Boolean(
      person.isNicknameOnly ||
        (person.nickname && person.nickname === person.name) ||
        (!person.nickname && person.name && !person.name.includes(' ') && person.name.length <= 12)
    );
    setEditingPerson({
      originalName: person.name,
      name: person.name,
      realName: person.isNicknameOnly ? '' : person.name,
      nickname: person.nickname || (person.isNicknameOnly ? person.name : ''),
      isNicknameOnly: Boolean(person.isNicknameOnly),
      looksNicknameOnly,
      note: person.note || '',
      dueDate: currentDue,
      initialDueDate: currentDue,
      pinned: Boolean(person.pinned),
      bankName: person.bankName || '',
      bankAccount: person.bankAccount || '',
      qrImage: person.qrImage || '',
      avatarImage: person.avatarImage || '',
      focusDueDate,
    });
  };

  const handleSavePersonEdit = (e) => {
    e.preventDefault();
    if (!editingPerson) return;
    const origName = editingPerson.originalName || editingPerson.name;
    const cleanReal = stripNamePrefix(editingPerson.realName || '');
    const cleanNick = (editingPerson.nickname || '').trim();
    const nextKey = cleanReal || cleanNick || origName;
    const nextIsNicknameOnly = !cleanReal && Boolean(cleanNick);
    const nameChanged = nextKey !== origName;

    if (isOwnerName(nextKey, OWNER_NAME)) {
      showToastMessage(
        lang === 'en'
          ? `Person name cannot be the owner name (${OWNER_NAME})`
          : `ชื่อบุคคลต้องไม่ใช่ชื่อเจ้าของ (${OWNER_NAME})`,
        'error'
      );
      return;
    }

    const nextDue = (editingPerson.dueDate || '').trim();
    const dueChanged = nextDue !== (editingPerson.initialDueDate || '');

    setPeopleMap((prev) => {
      const existingOrig = prev[origName] || {};
      const existingTarget = nameChanged ? prev[nextKey] || {} : {};
      const nextMap = { ...prev };
      if (nameChanged) {
        delete nextMap[origName];
      }
      nextMap[nextKey] = {
        ...existingTarget,
        ...existingOrig,
        name: nextKey,
        nickname: cleanNick,
        isNicknameOnly: nextIsNicknameOnly,
        note: editingPerson.note.trim(),
        dueDate: nextDue,
        pinned: Boolean(editingPerson.pinned ?? existingOrig.pinned ?? existingTarget.pinned),
        bankName: (editingPerson.bankName || '').trim(),
        bankAccount: (editingPerson.bankAccount || '').trim(),
        qrImage: editingPerson.qrImage ?? existingOrig.qrImage ?? existingTarget.qrImage ?? '',
        avatarImage: editingPerson.avatarImage ?? existingOrig.avatarImage ?? existingTarget.avatarImage ?? '',
      };
      return nextMap;
    });

    if (nameChanged || dueChanged) {
      setTransactions((prev) =>
        prev.map((t) => {
          const isMatch = stripNamePrefix(t.personName || '') === origName;
          if (!isMatch) return t;
          const updated = { ...t };
          if (nameChanged) {
            updated.personName = nextKey;
            if (stripNamePrefix(updated.senderName || '') === origName) {
              updated.senderName = nextKey;
            }
            if (stripNamePrefix(updated.recipientName || '') === origName) {
              updated.recipientName = nextKey;
            }
          }
          if (cleanNick) {
            updated.nickname = cleanNick;
          }
          if (dueChanged && updated.dueDate) {
            updated.dueDate = nextDue;
          }
          return updated;
        })
      );
    }

    if (nameChanged && selectedPerson === origName) {
      setSelectedPerson(nextKey);
    }

    setEditingPerson(null);
    showToastMessage(
      nextDue
        ? lang === 'en'
          ? `Saved due date ${formatDateLabel(nextDue)} and contact info`
          : `บันทึกวันครบชำระ ${formatThaiDateLabel(nextDue)} และข้อมูลเรียบร้อยแล้ว`
        : lang === 'en'
        ? 'Contact updated successfully'
        : 'อัปเดตข้อมูลบุคคลเรียบร้อยแล้ว',
      'success'
    );
  };

  const handleUploadPersonQr = async (personName, file) => {
    if (!personName || !file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 900, 0.85);
      setPeopleMap((prev) => {
        const existing = prev[personName] || { name: personName };
        return { ...prev, [personName]: { ...existing, name: personName, qrImage: dataUrl } };
      });
      setPersonQrViewer((prev) => (prev && prev.name === personName ? { ...prev, qrImage: dataUrl } : prev));
      showToastMessage(
        lang === 'en' ? `Saved QR Code for ${personName}` : `บันทึก QR Code ของ ${personName} แล้ว`,
        'success'
      );
    } catch {
      showToastMessage(
        lang === 'en' ? 'Failed to upload QR Code' : 'อัปโหลด QR Code ไม่สำเร็จ',
        'error'
      );
    }
  };

  const handleRemovePersonQr = (personName) => {
    if (!personName) return;
    setPeopleMap((prev) => {
      const existing = prev[personName] || { name: personName };
      return { ...prev, [personName]: { ...existing, name: personName, qrImage: '' } };
    });
    setPersonQrViewer(null);
    showToastMessage(
      lang === 'en' ? `Removed QR Code for ${personName}` : `ลบ QR Code ของ ${personName} แล้ว`,
      'neutral'
    );
  };

  const handleUploadPersonAvatar = async (personName, file) => {
    if (!personName || !file) return;
    try {
      const dataUrl = await compressAvatarSquareToDataUrl(file, 200, 0.82);
      setPeopleMap((prev) => {
        const existing = prev[personName] || { name: personName };
        return { ...prev, [personName]: { ...existing, name: personName, avatarImage: dataUrl } };
      });
      showToastMessage(
        lang === 'en' ? `Updated profile photo for ${personName}` : `บันทึกรูปโปรไฟล์ของ ${personName} แล้ว`,
        'success'
      );
    } catch {
      showToastMessage(
        lang === 'en' ? 'Failed to upload profile photo' : 'อัปโหลดรูปโปรไฟล์ไม่สำเร็จ',
        'error'
      );
    }
  };

  const handleRemovePersonAvatar = (personName) => {
    if (!personName) return;
    setPeopleMap((prev) => {
      const existing = prev[personName] || { name: personName };
      return { ...prev, [personName]: { ...existing, name: personName, avatarImage: '' } };
    });
    showToastMessage(
      lang === 'en' ? `Removed profile photo for ${personName}` : `ลบรูปโปรไฟล์ของ ${personName} แล้ว`,
      'neutral'
    );
  };

  const handleManualRecordSubscriptionMonth = (sub, monthKey) => {
    if (!sub || !monthKey) return;
    const personClean = stripNamePrefix(sub.personName || '');
    if (!personClean || personClean === OWNER_NAME) {
      showToastMessage(
        lang === 'en' ? 'Invalid person name' : 'ชื่อบุคคลไม่ถูกต้อง',
        'error'
      );
      return;
    }
    const txId = `tx-sub-${sub.id}-${monthKey}`;
    const billDate = getBillingDateForMonth(monthKey, sub.billingDay) || getTodayDate();
    const newTx = {
      id: txId,
      type: sub.direction || 'debt_they_owe',
      paymentMethod: 'transfer',
      personName: personClean,
      nickname: peopleMap[personClean]?.nickname || '',
      senderName: (sub.direction || 'debt_they_owe') === 'debt_they_owe' ? OWNER_NAME : personClean,
      recipientName: (sub.direction || 'debt_they_owe') === 'debt_they_owe' ? personClean : OWNER_NAME,
      amount: Number(sub.amount) || 0,
      date: billDate,
      time: getNowTime(),
      note: `[รายเดือน ${monthKey}] ${sub.serviceName}${sub.note ? ` · ${sub.note}` : ''}`,
      subscriptionId: sub.id,
      subscriptionMonth: monthKey,
      createdAt: Date.now(),
    };
    setTransactions((prev) => (prev.some((t) => t.id === txId) ? prev : [newTx, ...prev]));
    setSubscriptions((prev) =>
      prev.map((s) =>
        s.id === sub.id
          ? {
              ...s,
              billedMonths: Array.isArray(s.billedMonths)
                ? s.billedMonths.includes(monthKey)
                  ? s.billedMonths
                  : [...s.billedMonths, monthKey]
                : [monthKey],
            }
          : s
      )
    );
    showToastMessage(
      lang === 'en'
        ? `Recorded ${sub.serviceName} (${monthKey}) for ${personClean}`
        : `บันทึก ${sub.serviceName} (${monthKey}) ให้ ${personClean} แล้ว`,
      'success'
    );
  };

  const handleClearPersonBankAccount = (personName) => {
    if (!personName) return;
    setPeopleMap((prev) => {
      const existing = prev[personName] || { name: personName };
      return {
        ...prev,
        [personName]: {
          ...existing,
          name: personName,
          bankName: '',
          bankAccount: '',
        },
      };
    });
    showToastMessage(`ล้างเลขบัญชีของ "${personName}" เรียบร้อยแล้ว`, 'neutral');
  };

  const handleTogglePinPerson = (person) => {
    if (!person?.name) return;
    const nextPinned = !person.pinned;
    setPeopleMap((prev) => {
      const existing = prev[person.name] || {
        name: person.name,
        nickname: person.nickname || '',
        isNicknameOnly: Boolean(person.isNicknameOnly),
        note: person.note || '',
        dueDate: person.dueDate || '',
        bankName: person.bankName || '',
        bankAccount: person.bankAccount || '',
      };
      return {
        ...prev,
        [person.name]: {
          ...existing,
          name: person.name,
          pinned: nextPinned,
        },
      };
    });
    showToastMessage(
      nextPinned ? `ปักหมุดรายชื่อ "${person.name}" ไว้บนสุดแล้ว` : `เลิกปักหมุด "${person.name}" แล้ว`,
      nextPinned ? 'success' : 'neutral'
    );
  };

  const handleCopyBankAccount = async (accountNumber, label = '') => {
    const clean = String(accountNumber || '').trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      showToastMessage(`คัดลอกเลขบัญชี${label ? ` (${label})` : ''}: ${clean}`, 'success');
    } catch {
      showToastMessage(`เลขบัญชี: ${clean}`, 'neutral');
    }
  };

  const handleSaveBankAccount = (e) => {
    e.preventDefault();
    const ownerLabel = accountForm.ownerLabel.trim();
    const accountNumber = accountForm.accountNumber.trim();
    if (!ownerLabel || !accountNumber) {
      showToastMessage('กรุณาระบุชื่อเจ้าของบัญชีและเลขบัญชี', 'error');
      return;
    }
    if (editingAccountId) {
      setSavedAccounts((prev) =>
        prev.map((acc) =>
          acc.id === editingAccountId
            ? {
                ...acc,
                ownerLabel,
                bankName: accountForm.bankName || 'ธนาคารกสิกรไทย (KBANK)',
                accountNumber,
                note: accountForm.note.trim(),
                isMine: Boolean(accountForm.isMine),
              }
            : acc
        )
      );
      setEditingAccountId(null);
      showToastMessage('อัปเดตเลขบัญชีเรียบร้อยแล้ว', 'success');
    } else {
      const nextAcc = {
        id: `acc-${Date.now()}`,
        ownerLabel,
        bankName: accountForm.bankName || 'ธนาคารกสิกรไทย (KBANK)',
        accountNumber,
        note: accountForm.note.trim(),
        isMine: Boolean(accountForm.isMine),
        createdAt: Date.now(),
      };
      setSavedAccounts((prev) => [nextAcc, ...prev]);
      showToastMessage(`บันทึกเลขบัญชี "${ownerLabel}" เรียบร้อยแล้ว`, 'success');
    }
    setAccountForm({
      ownerLabel: OWNER_NAME,
      bankName: 'ธนาคารกสิกรไทย (KBANK)',
      accountNumber: '',
      note: '',
      isMine: true,
    });
  };

  const handleDeleteBankAccount = (id) => {
    setSavedAccounts((prev) => prev.filter((a) => a.id !== id));
    if (editingAccountId === id) {
      setEditingAccountId(null);
      setAccountForm({ ownerLabel: OWNER_NAME, bankName: 'ธนาคารกสิกรไทย (KBANK)', accountNumber: '', note: '', isMine: true });
    }
    showToastMessage(
      lang === 'en' ? 'Bank account removed' : 'ลบเลขบัญชีออกจากสมุดแล้ว',
      'neutral'
    );
  };

  const appendAuditLog = ({ action, target, prevAmount = null, nextAmount = null, detail = '' }) => {
    const entry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      actor: loggedInOwnerObj?.name || OWNER_NAME || 'User',
      action: String(action || 'UPDATE'),
      target: String(target || ''),
      prevAmount: prevAmount != null ? Number(prevAmount) : null,
      nextAmount: nextAmount != null ? Number(nextAmount) : null,
      detail: String(detail || ''),
    };
    setAuditLogs((prev) => [entry, ...(Array.isArray(prev) ? prev : [])].slice(0, 300));
  };

  const accountingMaps = useMemo(
    () => computeAccountingMaps(transactions),
    [transactions]
  );

  const handleExportCsvReport = (txList, filenameBase = 'ledger-report') => {
    exportTransactionsToCsv({
      transactions: txList,
      docIdMap: accountingMaps.docIdMap,
      runningBalanceMap: accountingMaps.runningBalanceMap,
      getTypeLabel: (tx) =>
        getTypeMeta(tx.type, tx.isProxy, tx.offsetCategory, lang, ledgerSummary.txContextMap?.[tx.id] || null)
          .label,
      filename: `${filenameBase}-${getTodayDate()}.csv`,
      lang,
    });
    showToastMessage(
      lang === 'en' ? 'Exported CSV accounting report' : 'ส่งออกรายงานบัญชี CSV (Excel) เรียบร้อยแล้ว',
      'success'
    );
  };

  const handleCreateShareStatementLink = async (person) => {
    if (!person || isCreatingShareLink) return;
    setIsCreatingShareLink(true);
    try {
      const personTxs = transactions
        .filter((t) => stripNamePrefix(t.personName || '') === person.name)
        .sort((a, b) => `${b.date || ''} ${b.time || ''}`.localeCompare(`${a.date || ''} ${a.time || ''}`))
        .map((tx) => ({
          id: tx.id,
          docId: accountingMaps.docIdMap[tx.id] || '',
          date: tx.date,
          time: tx.time,
          type: tx.type,
          typeLabel: getTypeMeta(tx.type, tx.isProxy, tx.offsetCategory, lang).label,
          amount: Number(tx.amount) || 0,
          runningBalance: accountingMaps.runningBalanceMap[tx.id],
          note: tx.note || '',
        }));
      const myAccount = savedAccounts.find((a) => a.isMine) || savedAccounts[0] || null;
      const docId = formatStatementDocId(person.name, personSheetMonth || 'all');

      const res = await fetch('/api/statement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          ownerId: activeOwnerId,
          docId,
          creditorName: OWNER_NAME,
          personName: person.name,
          netBalance: person.netBalance,
          totalLent: person.totalLent,
          totalRepaid: person.totalRepaid,
          ownerQrImage: ownerQrImage || '',
          bankName: myAccount?.bankName || '',
          bankAccount: myAccount?.accountNumber || '',
          transactions: personTxs,
          expiresDays: 7,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.token) {
        throw new Error(json.error || 'สร้างลิงก์ไม่สำเร็จ');
      }
      const shareUrl = `${window.location.origin}/?statement=${encodeURIComponent(json.token)}`;
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      appendAuditLog({
        action: 'SHARE_LINK',
        target: person.name,
        nextAmount: person.netBalance,
        detail: `สร้างลิงก์ใบแจ้งยอดอ่านอย่างเดียว (${docId}) ใช้ได้ 7 วัน`,
      });
      showToastMessage(
        lang === 'en'
          ? `Copied 7-day statement link for ${person.name}`
          : `คัดลอกลิงก์ใบแจ้งยอดของ "${person.name}" (ใช้ได้ 7 วัน) เรียบร้อยแล้ว`,
        'success'
      );
    } catch (err) {
      showToastMessage(
        err?.message || (lang === 'en' ? 'Failed to create statement link' : 'สร้างลิงก์ใบแจ้งยอดไม่สำเร็จ'),
        'error'
      );
    } finally {
      setIsCreatingShareLink(false);
    }
  };

  const handleApprovePendingSubmission = (subm) => {
    if (!subm) return;
    const nowDate = getTodayDate();
    const nowTime = getCurrentTime();
    const newTx = {
      id: `tx-subm-${Date.now()}`,
      personName: subm.personName || subm.senderName || 'ไม่ระบุชื่อ',
      type: 'transfer_in',
      amount: Number(subm.amount) || 0,
      date: nowDate,
      time: nowTime,
      bankName: subm.bankName || '',
      qrRef: subm.qrRef || '',
      slipImage: subm.slipImage || '',
      note: subm.note ? `${subm.note} (ยืนยันจากลิงก์ลูกหนี้)` : 'รับชำระคืน (ยืนยันสลิปจากลิงก์ลูกหนี้)',
      createdAt: Date.now(),
    };
    setTransactions((prev) => [newTx, ...prev]);
    setPendingSubmissions((prev) => prev.filter((x) => x.id !== subm.id));
    appendAuditLog({
      action: 'APPROVE_SLIP',
      target: newTx.personName,
      nextAmount: newTx.amount,
      detail: `อนุมัติสลิปจากลิงก์ลูกหนี้ ${subm.bankName || ''} ${subm.qrRef ? `Ref:${subm.qrRef.slice(-8)}` : ''}`.trim(),
    });
    showToastMessage(
      lang === 'en'
        ? `Approved ฿${formatMoney(newTx.amount)} from ${newTx.personName}`
        : `อนุมัติและตัดยอด ฿${formatMoney(newTx.amount)} ของ "${newTx.personName}" เรียบร้อยแล้ว`,
      'success'
    );
  };

  const handleRejectPendingSubmission = (subm) => {
    if (!subm) return;
    setPendingSubmissions((prev) => prev.filter((x) => x.id !== subm.id));
    appendAuditLog({
      action: 'REJECT_SLIP',
      target: subm.personName || subm.senderName || '',
      prevAmount: Number(subm.amount) || 0,
      detail: 'ปฏิเสธสลิปที่ส่งผ่านลิงก์ลูกหนี้',
    });
    showToastMessage(
      lang === 'en' ? 'Rejected pending slip' : 'ปฏิเสธสลิปดังกล่าวเรียบร้อยแล้ว',
      'neutral'
    );
  };

  const confirmDeleteTx = () => {
    if (!deleteTarget) return;
    const deletedTx = { ...deleteTarget };
    setTransactions((prev) => prev.filter((t) => t.id !== deletedTx.id));
    setTrashItems((prev) => [
      {
        id: `trash-tx-${Date.now()}`,
        kind: 'tx',
        deletedAt: Date.now(),
        tx: deletedTx,
      },
      ...prev,
    ]);
    appendAuditLog({
      action: 'DELETE_TX',
      target: deletedTx.personName || 'รายการ',
      prevAmount: Number(deletedTx.amount) || 0,
      detail: `ย้ายรายการ (${deletedTx.date || '-'}) ไปถังขยะ`,
    });
    setDeleteTarget(null);
    setViewingTx(null);
    showToastMessage('ย้ายรายการไปที่ถังขยะแล้ว (กู้คืนได้ในถังขยะ)', 'neutral');
  };

  const confirmDeletePerson = () => {
    if (!deletePersonTarget) return;
    const targetName = deletePersonTarget.name;
    const deletedTxs = transactions.filter(
      (t) => stripNamePrefix(t.personName || '') === targetName
    );
    const deletedProfile = peopleMap[targetName] || {
      name: targetName,
      nickname: deletePersonTarget.nickname || '',
      isNicknameOnly: Boolean(deletePersonTarget.isNicknameOnly),
      note: deletePersonTarget.note || '',
      dueDate: deletePersonTarget.dueDate || '',
      pinned: Boolean(deletePersonTarget.pinned),
      bankName: deletePersonTarget.bankName || '',
      bankAccount: deletePersonTarget.bankAccount || '',
    };

    setTrashItems((prev) => [
      {
        id: `trash-person-${Date.now()}`,
        kind: 'person',
        deletedAt: Date.now(),
        personName: targetName,
        personData: deletedProfile,
        transactions: deletedTxs,
      },
      ...prev,
    ]);

    setTransactions((prev) =>
      prev.filter((t) => stripNamePrefix(t.personName || '') !== targetName)
    );
    setPeopleMap((prev) => {
      const next = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (stripNamePrefix(k) !== targetName && stripNamePrefix(v?.name || '') !== targetName) {
          next[k] = v;
        }
      });
      return next;
    });
    if (selectedPerson === targetName) {
      setSelectedPerson(null);
    }
    setDeletePersonTarget(null);
    showToastMessage(`ย้ายรายชื่อ "${targetName}" ไปที่ถังขยะแล้ว (กู้คืนได้)`, 'neutral');
  };

  const handleRestoreTrashItem = (item) => {
    if (!item) return;
    if (item.kind === 'person' && item.personName) {
      const pName = item.personName;
      if (item.personData) {
        setPeopleMap((prev) => ({
          ...prev,
          [pName]: {
            ...(prev[pName] || {}),
            ...item.personData,
            name: pName,
          },
        }));
      }
      if (Array.isArray(item.transactions) && item.transactions.length > 0) {
        setTransactions((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const toAdd = item.transactions.filter((t) => !existingIds.has(t.id));
          return [...toAdd, ...prev];
        });
      }
      setTrashItems((prev) => prev.filter((x) => x.id !== item.id));
      showToastMessage(`กู้คืนรายชื่อ "${pName}" และรายการทั้งหมดเรียบร้อยแล้ว`, 'success');
      return;
    }
    const txObj = item.tx || item.data || (item.personName || item.amount != null ? item : null);
    if (txObj) {
      const restoredTx = {
        ...txObj,
        id: txObj.id && !String(txObj.id).startsWith('trash-') ? txObj.id : `tx-${Date.now()}`,
      };
      setTransactions((prev) => {
        if (prev.some((t) => t.id === restoredTx.id)) return prev;
        return [restoredTx, ...prev];
      });
      const pName = stripNamePrefix(restoredTx.personName || '');
      if (pName && !peopleMap[pName]) {
        setPeopleMap((prev) => ({
          ...prev,
          [pName]: {
            name: pName,
            nickname: restoredTx.nickname || '',
            note: '',
          },
        }));
      }
      setTrashItems((prev) => prev.filter((x) => x.id !== item.id));
      showToastMessage(`กู้คืนรายการของ "${restoredTx.personName || 'รายการ'}" เรียบร้อยแล้ว`, 'success');
    }
  };

  const handlePermanentDeleteTrashItem = (id) => {
    setTrashItems((prev) => prev.filter((x) => x.id !== id));
    showToastMessage('ลบออกจากถังขยะถาวรแล้ว', 'neutral');
  };

  const handleEmptyTrash = () => {
    setTrashItems([]);
    showToastMessage('ล้างถังขยะทั้งหมดเรียบร้อยแล้ว', 'neutral');
  };

  const getNameSuggestions = (query, includeOwner = false) => {
    const q = stripNamePrefix(query).toLowerCase();
    const pool = ledgerSummary.peopleList.map((p) => ({
      name: p.name,
      nickname: p.nickname || '',
      isOwner: false,
    }));
    if (includeOwner) {
      pool.unshift({ name: OWNER_NAME, nickname: 'เจ้าของบัญชี', isOwner: true });
    }
    if (!q) return pool.slice(0, 6);
    const scored = [];
    for (const item of pool) {
      const nl = item.name.toLowerCase();
      const nick = item.nickname.toLowerCase();
      if (nl.startsWith(q)) scored.push({ ...item, rank: 1 });
      else if (nick && nick.startsWith(q)) scored.push({ ...item, rank: 2 });
      else if (nl.includes(q) || (nick && nick.includes(q))) scored.push({ ...item, rank: 3 });
    }
    scored.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'th'));
    return scored.slice(0, 6);
  };

  const last12MonthOptions = useMemo(() => {
    const thaiMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const opts = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const key = `${yyyy}-${mm}`;
      opts.push({
        key,
        label: `${thaiMonthsShort[d.getMonth()]} ${yyyy + 543}`,
      });
    }
    return opts;
  }, []);

  const getPersonTransactionsForMonth = (person, monthKey) => {
    if (!person || !Array.isArray(person.transactions)) return [];
    const allowedMonths = new Set(last12MonthOptions.map((m) => m.key));
    return person.transactions.filter((tx) => {
      const ym = String(tx.date || '').slice(0, 7);
      if (!allowedMonths.has(ym)) return false;
      if (monthKey === 'all') return true;
      return ym === monthKey;
    });
  };

  const handleExportTxReceiptPdf = async (tx) => {
    if (!tx || isExportingTxReceipt) return;
    setIsExportingTxReceipt(true);
    try {
      await exportTransactionReceiptPdf({
        tx,
        ownerName: OWNER_NAME,
        formatMoney,
        formatDateLabel: formatThaiDateLabel,
        getTypeMeta,
        lang,
      });
      showToastMessage(
        lang === 'en'
          ? `Exported receipt PDF for ${tx.personName || ''}`
          : `สร้างใบเสร็จ PDF รายการของ ${tx.personName || ''} เรียบร้อยแล้ว`,
        'success'
      );
    } catch (err) {
      showToastMessage(
        lang === 'en' ? 'Failed to export receipt PDF' : 'สร้างใบเสร็จ PDF ไม่สำเร็จ กรุณาลองใหม่',
        'error'
      );
    } finally {
      setIsExportingTxReceipt(false);
    }
  };

  const handleExportPersonStatementPdf = async (person, monthKey = personSheetMonth) => {
    if (!person || isExportingStatementPdf) return;
    setIsExportingStatementPdf(true);
    try {
      const filteredTxs = getPersonTransactionsForMonth(person, monthKey);
      const periodLabel =
        monthKey === 'all'
          ? lang === 'en'
            ? 'Last 12 Months'
            : 'ย้อนหลัง 12 เดือนล่าสุด'
          : last12MonthOptions.find((m) => m.key === monthKey)?.label || monthKey;

      await exportPersonStatementPdf({
        person,
        transactions: filteredTxs,
        ownerName: OWNER_NAME,
        monthKey,
        periodLabel,
        issuedAt: `${formatThaiDateLabel(getTodayDate())} ${getNowTime()}`,
        formatMoney,
        formatDateLabel: formatThaiDateLabel,
        getTypeMeta,
        getTxDelta,
        lang,
      });

      showToastMessage(
        lang === 'en'
          ? `Exported PDF Statement for ${person.name} (${periodLabel})`
          : `สร้าง PDF Statement ของ ${person.name} (${periodLabel}) เรียบร้อยแล้ว`,
        'success'
      );
    } catch (err) {
      showToastMessage(
        lang === 'en' ? 'Failed to create PDF Statement' : 'สร้าง PDF Statement ไม่สำเร็จ กรุณาลองใหม่',
        'error'
      );
    } finally {
      setIsExportingStatementPdf(false);
    }
  };

  const openSlipForPerson = (person, defaultDir) => {
    setSlipForm({
      direction: defaultDir,
      senderName: defaultDir === 'transfer_out' ? OWNER_NAME : person.name,
      recipientName: defaultDir === 'transfer_out' ? person.name : OWNER_NAME,
      amount: person.netBalance !== 0 ? String(Math.abs(person.netBalance)) : '',
      date: getTodayDate(),
      time: getNowTime(),
      nickname: person.nickname || '',
      note: '',
      bankName: '',
      qrRef: '',
      qrStatus: 'idle',
      qrRaw: '',
      slipPreview: '',
      isProxyConfirmed: false,
    });
    setApiVerifyStatus('idle');
    setApiVerifyMessage('');
    setLastApiJson(null);
    setShowRawJson(false);
    setSelectedPerson(null);
    setActiveTab('scan');
  };

  const handleCopySyncCode = () => {
    const payload = JSON.stringify({
      owner: OWNER_NAME,
      transactions,
      peopleMap,
      exportedAt: new Date().toISOString(),
    });
    const encoded = btoa(unescape(encodeURIComponent(payload)));
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(encoded);
      } else {
        const ta = document.createElement('textarea');
        ta.value = encoded;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToastMessage('คัดลอกรหัสซิงค์ข้ามอุปกรณ์แล้ว นำไปวางบนเครื่องอื่นได้ทันที', 'success');
    } catch {
      showToastMessage('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาใช้ปุ่มส่งออกไฟล์ JSON', 'error');
    }
  };

  const handleImportSyncCode = () => {
    if (!syncCodeInput.trim()) return;
    try {
      const decoded = decodeURIComponent(escape(atob(syncCodeInput.trim())));
      const parsed = JSON.parse(decoded);
      if (parsed.owner !== OWNER_NAME) {
        showToastMessage(`ข้อมูลนี้ไม่ใช่ของ ${OWNER_NAME}`, 'error');
        return;
      }
      if (Array.isArray(parsed.transactions)) setTransactions(parsed.transactions);
      if (parsed.peopleMap) setPeopleMap(parsed.peopleMap);
      setSyncCodeInput('');
      showToastMessage('นำเข้าข้อมูลจากรหัสซิงค์เรียบร้อยแล้ว', 'success');
    } catch {
      showToastMessage('รหัสซิงค์ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง', 'error');
    }
  };

  const handleExportJSON = () => {
    const payload = JSON.stringify(
      {
        owner: OWNER_NAME,
        transactions,
        peopleMap,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledger-${getTodayDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToastMessage('ดาวน์โหลดไฟล์สำรองข้อมูล JSON แล้ว', 'success');
  };

  const handleImportJSONFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (parsed.owner && parsed.owner !== OWNER_NAME) {
          showToastMessage(`ไฟล์นี้ไม่ได้เป็นของ ${OWNER_NAME}`, 'error');
          return;
        }
        if (Array.isArray(parsed.transactions)) setTransactions(parsed.transactions);
        if (parsed.peopleMap) setPeopleMap(parsed.peopleMap);
        showToastMessage('นำเข้าข้อมูลจากไฟล์ JSON สำเร็จ', 'success');
      } catch {
        showToastMessage('ไฟล์ JSON ไม่ถูกต้อง', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleCloudSync = async (action) => {
    const url = cloudUrl.trim();
    if (!url.startsWith('https://')) {
      setCloudStatus('กรุณากรอก Cloud Endpoint ที่ขึ้นต้นด้วย https:// เท่านั้น');
      return;
    }
    setIsSyncing(true);
    setCloudStatus('');
    try {
      if (action === 'push') {
        const res = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            owner: OWNER_NAME,
            transactions,
            peopleMap,
            updatedAt: Date.now(),
          }),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        setCloudStatus('ส่งข้อมูลขึ้น Cloud สำเร็จ พร้อมเปิดดูบนมือถือและคอมได้ทันที');
        showToastMessage('ซิงค์ขึ้น Cloud เรียบร้อย', 'success');
      } else {
        const res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (data && Array.isArray(data.transactions)) {
          setTransactions(data.transactions);
          if (data.peopleMap) setPeopleMap(data.peopleMap);
          setCloudStatus('ดึงข้อมูลล่าสุดจาก Cloud สำเร็จ');
          showToastMessage('อัปเดตข้อมูลจาก Cloud แล้ว', 'success');
        } else {
          setCloudStatus('ไม่พบข้อมูลในปลายทาง Cloud นี้');
        }
      }
    } catch {
      setCloudStatus('เชื่อมต่อ Cloud ไม่สำเร็จ กรุณาตรวจสอบ URL และสิทธิ์ CORS ของฐานข้อมูล');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleChangePin = async (e) => {
    e.preventDefault();
    if (!isAdminManagingOther && newPinForm.current !== effectiveAdminPin) {
      showToastMessage('รหัสผ่านเดิมไม่ถูกต้อง', 'error');
      return;
    }
    if (!newPinForm.next || newPinForm.next.length < 6) {
      showToastMessage('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร', 'error');
      return;
    }
    if (newPinForm.next !== newPinForm.confirm) {
      showToastMessage('ยืนยันรหัสผ่านใหม่ไม่ตรงกัน', 'error');
      return;
    }

    try {
      if (isAdminManagingOther) {
        const res = await fetch('/api/admin', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-id': loggedInOwnerObj?.id || '',
            'x-admin-password': loggedInPassword || loggedInOwnerObj?.password || '',
          },
          body: JSON.stringify({
            userId: activeOwnerId,
            password: newPinForm.next,
          }),
        });
        const isJsonApi = (res.headers.get('content-type') || '').includes('application/json');
        const json = isJsonApi ? await res.json().catch(() => ({})) : {};
        if (!res.ok && isJsonApi && res.status !== 404 && res.status !== 503) {
          showToastMessage(json.error || 'บันทึกรหัสผ่านใหม่ไม่สำเร็จ', 'error');
          return;
        }
      } else {
        const res = await fetch('/api/owners', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_self',
            userId: activeOwnerId,
            currentPassword: newPinForm.current,
            updates: { newPassword: newPinForm.next },
          }),
        });
        const isJsonApi = (res.headers.get('content-type') || '').includes('application/json');
        const json = isJsonApi ? await res.json().catch(() => ({})) : {};
        if (!res.ok && isJsonApi && res.status !== 404 && res.status !== 503) {
          showToastMessage(json.error || 'บันทึกรหัสผ่านใหม่ไม่สำเร็จ', 'error');
          return;
        }
      }
    } catch {
      // offline fallback continues below
    }

    setAdminPin(newPinForm.next);
    if (!isAdminManagingOther) {
      setLoggedInPassword(newPinForm.next);
      if (isLoggedInAdmin) {
        try {
          window.sessionStorage.setItem(ADMIN_SESSION_PASS_KEY, newPinForm.next);
        } catch {
          // ignore
        }
      }
    }
    const nextOwners = owners.map((o) =>
      o.id === activeOwnerId ? { ...o, password: newPinForm.next, pin: newPinForm.next } : o
    );
    await saveOwnersList(nextOwners);
    setNewPinForm({ current: '', next: '', confirm: '' });
    showToastMessage('เปลี่ยนรหัสผ่านใหม่เรียบร้อยแล้ว', 'success');
  };

  // Navigate to tab — clicking the already-active tab resets its sub-view/filters back to its home screen
  const handleNavClick = (tabId) => {
    if (tabId === 'trash') {
      setTrashItems((prev) => pruneExpiredTrash(prev));
    }
    setMobileDrawerOpen(false);
    const isReclick = activeTab === tabId;
    if (!isReclick && activeTab) {
      navHistoryRef.current = [...navHistoryRef.current.slice(-15), activeTab];
    }
    setSelectedPerson(null);
    setSettingsSection(null);
    if (tabId === 'people' && isReclick) {
      setPeopleSearchInput('');
      setPeopleSearch('');
      setPeopleFilter('all');
    } else if (tabId === 'history' && isReclick) {
      setHistorySearchInput('');
      setHistorySearch('');
      setHistoryFilter('all');
      setHistoryPersonFilter('all');
      setHistoryDateRange('all');
    } else if (tabId === 'scan' && isReclick) {
      setShowManualSlipForm(false);
    }
    setActiveTab(tabId);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  // iOS Edge-Swipe Back Gesture (swipe right from left edge to go back)
  useEffect(() => {
    if (!isUnlocked) return;
    let startX = null;
    let startY = null;
    let tracking = false;

    const handleGoBack = () => {
      if (showLogoutConfirm) { setShowLogoutConfirm(false); return; }
      if (personQrViewer) { setPersonQrViewer(null); return; }
      if (mobileDrawerOpen) { setMobileDrawerOpen(false); return; }
      if (personPickerContext) { setPersonPickerContext(null); return; }
      if (deletePersonTarget) { setDeletePersonTarget(null); return; }
      if (deleteTarget) { setDeleteTarget(null); return; }
      if (showAccountsModal) { setShowAccountsModal(false); return; }
      if (showOwnerQrModal) { setShowOwnerQrModal(false); return; }
      if (viewingTx) { setViewingTx(null); return; }
      if (editingPerson) { setEditingPerson(null); return; }
      if (offsetModalPerson) { setOffsetModalPerson(null); return; }
      if (showDebtModal) { setShowDebtModal(false); return; }
      if (activeTab === 'people' && selectedPerson) { setSelectedPerson(null); return; }
      if (activeTab === 'sync' && settingsSection) { setSettingsSection(null); return; }
      if (navHistoryRef.current.length > 0) {
        const prevTab = navHistoryRef.current.pop();
        if (prevTab && prevTab !== activeTab) {
          setSelectedPerson(null);
          setSettingsSection(null);
          setActiveTab(prevTab);
          return;
        }
      }
      if (activeTab !== 'dashboard') {
        setSelectedPerson(null);
        setSettingsSection(null);
        setActiveTab('dashboard');
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.clientX <= 36) {
        startX = t.clientX;
        startY = t.clientY;
        tracking = true;
      } else {
        tracking = false;
      }
    };

    const onTouchMove = (e) => {
      if (!tracking || startX === null || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = Math.abs(t.clientY - startY);
      if (dy > 45 && dx < dy) {
        tracking = false;
        setSwipeBackPx(0);
        return;
      }
      if (dx > 12 && dx > dy * 1.3) {
        setSwipeBackPx(Math.min(90, dx));
      }
    };

    const onTouchEnd = (e) => {
      if (!tracking || startX === null) {
        setSwipeBackPx(0);
        return;
      }
      const t = e.changedTouches && e.changedTouches[0];
      const dx = t ? t.clientX - startX : 0;
      const dy = t ? Math.abs(t.clientY - startY) : 999;
      tracking = false;
      startX = null;
      startY = null;
      setSwipeBackPx(0);
      if (dx >= 65 && dx > dy * 1.4) {
        handleGoBack();
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [
    isUnlocked,
    activeTab,
    selectedPerson,
    settingsSection,
    showLogoutConfirm,
    personQrViewer,
    mobileDrawerOpen,
    personPickerContext,
    deletePersonTarget,
    deleteTarget,
    showAccountsModal,
    showOwnerQrModal,
    viewingTx,
    editingPerson,
    offsetModalPerson,
    showDebtModal,
  ]);

  // Desktop Keyboard Shortcuts (1-6 tabs, N new debt, L lock vault)
  useEffect(() => {
    if (!isUnlocked) return;
    const handleKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }
      const tabKeys = {
        '1': 'dashboard',
        '2': 'people',
        '3': 'scan',
        '4': 'bar',
        '5': 'subscriptions',
        '6': 'history',
        '7': 'sync',
      };
      if (tabKeys[e.key]) {
        e.preventDefault();
        handleNavClick(tabKeys[e.key]);
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setShowDebtModal(true);
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setShowLogoutConfirm(true);
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        setDesktopSidebarOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isUnlocked, activeTab]);

  // Modern Fintech + Thai Calendar Festival Color System
  const bgPage = darkMode
    ? 'bg-[#0B1120] text-slate-100'
    : 'bg-[#F4F7FB] text-slate-900';
  const bgCard = darkMode
    ? 'bg-[#111827]/90 backdrop-blur-md border-slate-700/80 text-slate-100 shadow-[0_8px_24px_-8px_rgba(2,6,23,0.45),0_1px_0_0_rgba(148,163,184,0.08)_inset]'
    : 'bg-white/85 backdrop-blur-md border-slate-200/85 text-slate-900 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.07)]';
  const bgModal = darkMode
    ? 'bg-[#111827] border-slate-700 text-slate-100 shadow-2xl'
    : 'bg-white border-slate-200 text-slate-900 shadow-2xl';
  const bgSubtle = darkMode
    ? 'bg-slate-900/90 border-slate-700/80 text-slate-100'
    : 'bg-slate-100/90 border-slate-200/85 text-slate-800';
  const textMuted = darkMode ? 'text-slate-300/85' : 'text-slate-500';
  const inputCls = darkMode
    ? 'bg-[#0F172A] border-slate-600/85 text-slate-100 placeholder-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30'
    : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15';
  const btnPrimary = activeFestivalTheme.btnPrimary;
  const pillActive = activeFestivalTheme.pillActive;
  const receivableText = darkMode ? 'text-emerald-400' : 'text-emerald-600';
  const payableText = darkMode ? 'text-rose-400' : 'text-rose-600';
  const receivableBadge = darkMode
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
    : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  const payableBadge = darkMode
    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
    : 'bg-rose-50 text-rose-700 border-rose-200';

  const handleOwnerQrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const dataUrl = await compressImageToDataUrl(file, 900, 0.85);
      setOwnerQrImage(dataUrl);
      showToastMessage(
        lang === 'en' ? 'Owner QR Code saved' : 'บันทึก QR Code เจ้าของระบบเรียบร้อยแล้ว',
        'success'
      );
    } catch {
      showToastMessage(
        lang === 'en' ? 'Failed to upload QR Code' : 'อัปโหลด QR Code ไม่สำเร็จ กรุณาลองใหม่',
        'error'
      );
    }
  };

  const navItems = [
    ...(isLoggedInAdmin
      ? [{ id: 'admin', label: t('nav_admin'), mobileLabel: t('nav_admin_mobile'), icon: ShieldCheck, shortcut: '0' }]
      : []),
    { id: 'dashboard', label: t('nav_dashboard'), icon: LayoutDashboard, shortcut: '1' },
    { id: 'people', label: t('nav_people'), icon: Users, shortcut: '2' },
    { id: 'scan', label: t('nav_scan'), icon: QrCode, shortcut: '3' },
    { id: 'bar', label: t('nav_bar'), mobileLabel: t('nav_bar_mobile'), icon: Wine, shortcut: '4' },
    { id: 'subscriptions', label: t('nav_subscriptions'), mobileLabel: t('nav_subscriptions_mobile'), icon: Repeat, shortcut: '5' },
    { id: 'history', label: t('nav_history'), icon: History, shortcut: '6' },
    { id: 'trash', label: t('nav_trash'), icon: Trash2 },
    { id: 'sync', label: t('nav_sync'), icon: Settings, shortcut: '7' },
  ];
  const activeNavIndex = navItems.findIndex((item) => item.id === activeTab);
  const activeNavLabel = navItems.find((item) => item.id === activeTab)?.label || t('nav_dashboard');

  // ==========================
  // AUTH SCREEN (LOGIN / REGISTER / EMAIL PASSWORD RESET)
  // ==========================
  if (!isUnlocked) {
    return (
      <div
        className={`fixed isolate inset-0 h-[100dvh] overflow-hidden overscroll-none lg:static lg:h-auto lg:min-h-screen lg:overflow-auto flex flex-col items-center justify-center p-4 sm:p-6 transition-colors duration-700 ${bgPage}`}
        style={{ fontFamily: 'Inter, system-ui, -apple-system, sans-serif' }}
      >
        <style>{MOTION_STYLES}</style>
        <ThemeTransitionOverlay darkMode={darkMode} date={sunNow} animSeq={celestialAnimSeq} />

        {/* Top-Right Viewport Language Switcher */}
        <div
          className="fixed top-4 right-4 z-40"
          style={{ top: 'max(1rem, env(safe-area-inset-top, 0px))' }}
        >
          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'th' ? 'en' : 'th'))}
            className={`h-9 px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer ${bgCard}`}
            aria-label="เปลี่ยนภาษา / Switch Language"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'EN' : 'ไทย'}</span>
          </button>
        </div>

        <div
          data-auth-scrollable={authView !== 'login' ? 'true' : undefined}
          className={`w-full max-w-[420px] rounded-2xl border shadow-sm anim-modal relative z-30 backdrop-blur-md transition-colors duration-500 ${
            authView !== 'login'
              ? 'max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain lg:max-h-none lg:overflow-visible'
              : 'overflow-hidden'
          } ${
            darkMode
              ? 'bg-[#111827]/95 border-slate-700/80'
              : 'bg-white border-slate-200/90 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.08)]'
          }`}
        >
          <div className="p-5 sm:p-7">
            {/* Header */}
            <div className="flex items-center gap-3 mb-5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${activeFestivalTheme.brandIcon}`}
              >
                <Wallet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-semibold tracking-tight truncate">{t('appTitle')}</h1>
                <p className={`text-[11px] truncate ${textMuted}`}>
                  {lang === 'en' ? 'Account & Expense Ledger' : 'ระบบบริหารบัญชีหนี้และหารค่าใช้จ่าย'}
                </p>
              </div>
            </div>

            {/* Mode Switcher Tabs */}
            {authView !== 'forgot' && (
              <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border mb-5 ${bgSubtle}`}>
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('login');
                    setPinError('');
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    authView === 'login' ? pillActive : textMuted
                  }`}
                >
                  {t('auth_login_tab')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('register');
                    setPinError('');
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    authView === 'register' ? pillActive : textMuted
                  }`}
                >
                  {t('auth_register_tab')}
                </button>
              </div>
            )}

            {authView === 'register' ? (
              <form onSubmit={handleRegisterOwner} className="space-y-3">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    ชื่อ-นามสกุล
                  </label>
                  <input
                    type="text"
                    required
                    value={registerForm.name}
                    onChange={(e) => {
                      setRegisterForm((p) => ({ ...p, name: e.target.value }));
                      setPinError('');
                    }}
                    placeholder="ชื่อ-นามสกุล"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={registerForm.username}
                      onChange={(e) => {
                        setRegisterForm((p) => ({ ...p, username: e.target.value.replace(/\s/g, '') }));
                        setPinError('');
                      }}
                      placeholder="ชื่อผู้ใช้"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      เบอร์โทรศัพท์
                    </label>
                    <input
                      type="tel"
                      required
                      autoComplete="tel"
                      value={registerForm.phone}
                      onChange={(e) => {
                        setRegisterForm((p) => ({ ...p, phone: e.target.value }));
                        setPinError('');
                      }}
                      placeholder="081-234-5678"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    อีเมล
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={registerForm.email}
                    onChange={(e) => {
                      setRegisterForm((p) => ({ ...p, email: e.target.value }));
                      setPinError('');
                    }}
                    placeholder="you@example.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      รหัสผ่าน
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={registerForm.password}
                      onChange={(e) => {
                        setRegisterForm((p) => ({ ...p, password: e.target.value }));
                        setPinError('');
                      }}
                      placeholder="อย่างน้อย 6 ตัว"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      ยืนยันรหัสผ่าน
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={registerForm.confirmPassword}
                      onChange={(e) => {
                        setRegisterForm((p) => ({ ...p, confirmPassword: e.target.value }));
                        setPinError('');
                      }}
                      placeholder="กรอกซ้ำอีกครั้ง"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>
                </div>

                {pinError && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    {pinError}
                  </p>
                )}

                <button
                  type="submit"
                  className={`w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer transition-all ${btnPrimary}`}
                >
                  สมัครสมาชิก
                </button>
              </form>
            ) : authView === 'forgot' ? (
              forgotForm.step === 'request' ? (
                <form onSubmit={handleSendResetEmail} className="space-y-3.5">
                  <div>
                    <h2 className="text-sm font-semibold">รีเซ็ตรหัสผ่านทางอีเมล</h2>
                    <p className={`text-xs mt-0.5 ${textMuted}`}>
                      กรอกอีเมลที่สมัครไว้เพื่อรับรหัสยืนยัน 6 หลัก
                    </p>
                  </div>

                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      อีเมล
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={forgotForm.email}
                      onChange={(e) => {
                        setForgotForm((p) => ({ ...p, email: e.target.value }));
                        setPinError('');
                      }}
                      placeholder="you@example.com"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>

                  {pinError && (
                    <p className="text-xs text-red-500 font-medium flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      {pinError}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthView('login');
                        setPinError('');
                      }}
                      className={`min-h-[42px] px-4 rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
                    >
                      กลับ
                    </button>
                    <button
                      type="submit"
                      disabled={forgotForm.isSending}
                      className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60 ${btnPrimary}`}
                    >
                      {forgotForm.isSending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>กำลังส่ง...</span>
                        </>
                      ) : (
                        <span>ส่งรหัสยืนยันไปที่อีเมล</span>
                      )}
                    </button>
                  </div>
                </form>
              ) : forgotForm.step === 'otp' ? (
                <div className="space-y-3">
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      darkMode
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    <p className="font-semibold">
                      {lang === 'en' ? 'Enter 6-Digit Verification Code (OTP)' : 'กรอกรหัสยืนยัน 6 หลัก (OTP)'}
                    </p>
                    <p className="text-[11px] mt-0.5 opacity-90">{forgotForm.sentMessage}</p>
                    {forgotForm.fallbackCode && (
                      <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-black/10 dark:bg-white/10 font-mono text-sm font-bold tracking-widest">
                        <span>{lang === 'en' ? 'Code:' : 'รหัสยืนยัน:'}</span>
                        <span>{forgotForm.fallbackCode}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      {lang === 'en'
                        ? '6-Digit OTP (auto-verifies when complete)'
                        : 'รหัสยืนยัน 6 หลัก (กรอกครบแล้วไปหน้าเปลี่ยนรหัสอัตโนมัติ)'}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      maxLength={6}
                      value={forgotForm.codeInput}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                        if (digits.length === 6) {
                          if (digits === forgotForm.expectedCode) {
                            setForgotForm((p) => ({
                              ...p,
                              codeInput: digits,
                              step: 'reset',
                            }));
                            setPinError('');
                          } else {
                            setForgotForm((p) => ({ ...p, codeInput: digits }));
                            setPinError(
                              lang === 'en'
                                ? 'Incorrect 6-digit OTP code. Please try again.'
                                : 'รหัสยืนยัน 6 หลักไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง'
                            );
                          }
                        } else {
                          setForgotForm((p) => ({ ...p, codeInput: digits }));
                          setPinError('');
                        }
                      }}
                      placeholder="000000"
                      className={`w-full px-3.5 py-3 rounded-xl border text-lg tracking-[0.35em] font-bold text-center tabular-nums outline-none ${inputCls}`}
                    />
                  </div>

                  {pinError && (
                    <p className="text-xs text-red-500 font-medium flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      {pinError}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotForm((p) => ({ ...p, step: 'request', codeInput: '' }));
                        setPinError('');
                      }}
                      className={`w-full min-h-[42px] px-4 rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
                    >
                      {lang === 'en' ? 'Back' : 'ย้อนกลับ'}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleVerifyResetPassword} className="space-y-3">
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
                      darkMode
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                    <div>
                      <p className="font-semibold">
                        {lang === 'en' ? 'OTP Verified! Set your new password' : 'ยืนยันรหัส OTP สำเร็จ! ตั้งรหัสผ่านใหม่'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                        {lang === 'en' ? 'New Password' : 'รหัสผ่านใหม่'}
                      </label>
                      <input
                        type="password"
                        autoFocus
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={forgotForm.newPassword}
                        onChange={(e) => {
                          setForgotForm((p) => ({ ...p, newPassword: e.target.value }));
                          setPinError('');
                        }}
                        placeholder={lang === 'en' ? 'At least 6 characters' : 'อย่างน้อย 6 ตัว'}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                        {lang === 'en' ? 'Confirm New Password' : 'ยืนยันรหัสผ่านใหม่'}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={forgotForm.confirmPassword}
                        onChange={(e) => {
                          setForgotForm((p) => ({ ...p, confirmPassword: e.target.value }));
                          setPinError('');
                        }}
                        placeholder={lang === 'en' ? 'Re-enter password' : 'กรอกซ้ำอีกครั้ง'}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                      />
                    </div>
                  </div>

                  {pinError && (
                    <p className="text-xs text-red-500 font-medium flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      {pinError}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotForm((p) => ({ ...p, step: 'otp', codeInput: '', newPassword: '', confirmPassword: '' }));
                        setPinError('');
                      }}
                      className={`min-h-[42px] px-4 rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
                    >
                      {lang === 'en' ? 'Back' : 'ย้อนกลับ'}
                    </button>
                    <button
                      type="submit"
                      className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer transition-all ${btnPrimary}`}
                    >
                      {lang === 'en' ? 'Confirm New Password' : 'ยืนยันเปลี่ยนรหัสผ่าน'}
                    </button>
                  </div>
                </form>
              )
            ) : (
              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    {t('auth_identifier_label')}
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={loginForm.identifier}
                    onChange={(e) => {
                      setLoginForm((p) => ({ ...p, identifier: e.target.value }));
                      setPinError('');
                    }}
                    placeholder={
                      lang === 'en'
                        ? 'Enter username, email, or phone'
                        : 'กรอกชื่อผู้ใช้ อีเมล หรือเบอร์โทรศัพท์'
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>

                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    รหัสผ่าน
                  </label>
                  <div className="relative">
                    <input
                      type={loginForm.showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginForm.password}
                      onChange={(e) => {
                        setLoginForm((p) => ({ ...p, password: e.target.value }));
                        setPinError('');
                      }}
                      placeholder="กรอกรหัสผ่าน"
                      className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setLoginForm((p) => ({ ...p, showPassword: !p.showPassword }))
                      }
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg cursor-pointer ${textMuted}`}
                      aria-label={loginForm.showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    >
                      {loginForm.showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={loginForm.remember}
                      onChange={(e) =>
                        setLoginForm((p) => ({ ...p, remember: e.target.checked }))
                      }
                      className="w-4 h-4 rounded border-slate-300 accent-[#1D4ED8] cursor-pointer"
                    />
                    <span className="text-xs font-medium">จดจำการเข้าระบบ</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotForm((p) => ({
                        ...p,
                        step: 'request',
                        codeInput: '',
                        fallbackCode: '',
                        sentMessage: '',
                      }));
                      setAuthView('forgot');
                      setPinError('');
                    }}
                    className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    ลืมรหัสผ่าน?
                  </button>
                </div>

                {pinError && (
                  <p className="text-xs text-red-500 font-medium flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    {pinError}
                  </p>
                )}

                <button
                  type="submit"
                  className={`w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer transition-all ${btnPrimary}`}
                >
                  {t('auth_submit_login')}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activePersonObj = selectedPerson ? ledgerSummary.peopleByName[selectedPerson] : null;
  const todayIso = getTodayDate();
  const overdueOrLongStandingPeople = ledgerSummary.peopleList
    .filter((p) => p.netBalance !== 0)
    .map((p) => {
      const earliestDue = p.earliestDue || '';
      const isOverdue = Boolean(earliestDue && earliestDue < todayIso);
      const refDate = earliestDue || p.lastDate || todayIso;
      const diffDays = Math.floor(
        (new Date(todayIso).getTime() - new Date(refDate).getTime()) / (1000 * 60 * 60 * 24)
      );
      return { ...p, earliestDue, isOverdue, diffDays };
    })
    .sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      if (Boolean(a.earliestDue) !== Boolean(b.earliestDue)) return a.earliestDue ? -1 : 1;
      if (a.earliestDue && b.earliestDue) return a.earliestDue.localeCompare(b.earliestDue);
      return b.diffDays - a.diffDays;
    })
    .slice(0, 5);

  // ==========================
  // MAIN FLAGSHIP APPLICATION
  // ==========================
  return (
    <div
      className={`relative isolate min-h-screen overflow-x-clip pb-8 lg:pb-10 transition-colors duration-700 ${bgPage}`}
      style={{ fontFamily: 'Inter, system-ui, -apple-system, sans-serif' }}
    >
      <style>{MOTION_STYLES}</style>
      <ThemeTransitionOverlay darkMode={darkMode} date={sunNow} animSeq={celestialAnimSeq} />

      {/* iOS Edge-Swipe Back Indicator */}
      {swipeBackPx > 12 && (
        <div
          className="fixed left-0 top-1/2 -translate-y-1/2 z-[90] pointer-events-none transition-opacity"
          style={{
            transform: `translate3d(${Math.min(28, swipeBackPx * 0.35)}px, -50%, 0)`,
            opacity: Math.min(1, swipeBackPx / 65),
          }}
        >
          <div className="w-9 h-9 rounded-full bg-slate-900/85 dark:bg-white/90 text-white dark:text-slate-900 shadow-lg flex items-center justify-center backdrop-blur-md">
            <ChevronLeft className="w-5 h-5" />
          </div>
        </div>
      )}

      {/* Toast Notification (positioned cleanly below mobile navbar & iOS safe-area) */}
      {toast && (
        <div
          key={toast.id}
          className={`fixed top-[calc(env(safe-area-inset-top,0px)+4.75rem)] lg:top-5 left-1/2 ${
            desktopSidebarOpen ? 'lg:left-[calc(50%+132px)]' : 'lg:left-1/2'
          } z-[80] pointer-events-none px-4 py-2.5 rounded-2xl shadow-2xl border flex items-center gap-2.5 text-xs sm:text-sm font-medium max-w-[92vw] anim-toast backdrop-blur-xl transition-[left] duration-300 ${
            toast.tone === 'error'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-50'
              : 'bg-slate-900/95 border-blue-500/30 text-white'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="truncate">{toast.message}</span>
        </div>
      )}

      {/* ========================================= */}
      {/* DESKTOP FOLDING SCREEN DRAWER (>= 1024px) */}
      {/* ========================================= */}
      <div className="hidden lg:block lg:fixed lg:inset-y-0 lg:left-0 lg:w-[264px] lg:z-30 folding-stage pointer-events-none">
        <aside
          aria-label="แถบนำทางเดสก์ท็อป"
          aria-hidden={!desktopSidebarOpen}
          className={`h-full w-[264px] flex flex-col border-r folding-drawer pointer-events-auto relative backdrop-blur-md transition-colors duration-500 ${
            desktopSidebarOpen ? 'folding-drawer-open' : 'folding-drawer-closed'
          } ${
            darkMode
              ? 'bg-[#0F172A]/95 border-slate-800/85 text-slate-100'
              : 'bg-white/90 border-slate-200/85 text-slate-900'
          }`}
        >
          {/* Subtle Hinge Shadow Strip along right edge */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 right-0 w-3 transition-opacity duration-300 ${
              desktopSidebarOpen ? 'opacity-0' : 'opacity-100'
            } ${
              darkMode
                ? 'bg-gradient-to-l from-black/60 to-transparent'
                : 'bg-gradient-to-l from-black/15 to-transparent'
            }`}
          />

          {/* Sidebar Brand Header */}
          <div
            className={`h-16 px-4 border-b flex items-center justify-between gap-2 shrink-0 ${
              darkMode ? 'border-zinc-800/80' : 'border-zinc-200/80'
            }`}
          >
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-active:scale-95 ${activeFestivalTheme.brandIcon}`}
              >
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold tracking-tight truncate">{OWNER_NAME}</span>
                </div>
              </div>
            </button>
          </div>

          {/* Sidebar Vertical Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badgeCount =
                item.id === 'people'
                  ? ledgerSummary.peopleList.length
                  : item.id === 'history'
                  ? transactions.length
                  : item.id === 'trash'
                  ? trashItems.length
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full min-h-[42px] px-3 rounded-xl text-[13px] font-medium flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? activeFestivalTheme.sidebarActive
                      : darkMode
                      ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={isActive ? 2.2 : 1.85} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md shrink-0 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : item.id === 'trash'
                          ? 'bg-rose-500 text-white'
                          : darkMode
                          ? 'bg-slate-800 text-slate-300'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sidebar Bottom Controls */}
          <div
            className={`p-4 border-t shrink-0 ${
              darkMode ? 'border-zinc-800/80' : 'border-zinc-200/80'
            }`}
          >
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={toggleQuickTheme}
                className={`min-h-[38px] px-2.5 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${bgSubtle}`}
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{darkMode ? t('theme_mode_light') : t('theme_mode_dark')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                className={`min-h-[38px] px-2.5 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  darkMode
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                    : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
                }`}
                title={lang === 'en' ? 'Log Out (Shortcut L)' : 'ออกจากระบบ (คีย์ลัด L)'}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('btn_logout')}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* ========================================= */}
      {/* CONTENT COLUMN (Offset for Sidebar on lg) */}
      {/* ========================================= */}
      <div
        className={`relative z-[5] min-h-screen flex flex-col folding-content-shift ${
          desktopSidebarOpen ? 'lg:pl-[264px]' : 'lg:pl-0'
        }`}
      >
        {/* Desktop Sticky Workspace Topbar (>= 1024px ONLY) */}
        <header
          className={`hidden lg:flex sticky top-0 z-20 h-16 border-b backdrop-blur-md px-8 items-center justify-between gap-4 transition-colors duration-500 ${
            darkMode ? 'bg-[#0B1120]/90 border-slate-800/85' : 'bg-white/85 border-slate-200/85'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((o) => !o)}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${bgSubtle} ${
                darkMode ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'
              }`}
              aria-label={desktopSidebarOpen ? 'พับแถบเมนูด้านข้าง' : 'กางแถบเมนูด้านข้าง'}
              title={desktopSidebarOpen ? 'พับแถบเมนู (B)' : 'กางแถบเมนู (B)'}
            >
              {desktopSidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
            <h1 className="text-base font-semibold tracking-tight truncate">
              {activePersonObj && activeTab === 'people'
                ? `${activeNavLabel} / ${activePersonObj.name}`
                : activeNavLabel}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLoggedInAdmin && (
            <button
              type="button"
              onClick={() => pullFromBuiltInCloud(true)}
              disabled={autoSyncState === 'syncing'}
              title={lang === 'en' ? 'Sync data across devices' : 'กดเพื่อซิงค์ข้อมูลล่าสุดระหว่างมือถือและคอม'}
              className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                autoSyncState === 'synced'
                  ? darkMode
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100/80'
                  : bgSubtle
              }`}
            >
              {autoSyncState === 'syncing' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-500" />
                  <span>{t('btn_syncing')}</span>
                </>
              ) : autoSyncState === 'synced' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span>{t('btn_synced')}</span>
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{t('btn_sync')}</span>
                </>
              )}
            </button>
            )}
            {activeTab !== 'scan' && activeTab !== 'admin' && (
              <button
                type="button"
                onClick={() => setShowDebtModal(true)}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${btnPrimary}`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('btn_add_debt')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'th' ? 'en' : 'th'))}
              className={`h-9 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer ${bgSubtle}`}
              aria-label="เปลี่ยนภาษา / Switch Language"
              title="เปลี่ยนภาษา / Switch Language"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'EN' : 'ไทย'}</span>
            </button>
          </div>
        </header>

        {/* Mobile Fixed Top Toolbar (< 1024px ONLY — compact so owner name is always readable) */}
        <header
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
          className={`lg:hidden fixed top-0 inset-x-0 z-40 border-b backdrop-blur-md transition-colors duration-500 ${
            darkMode ? 'bg-[#0B1120]/90 border-slate-800/85' : 'bg-white/90 border-slate-200/85'
          }`}
        >
          <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2 relative">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${bgSubtle}`}
                aria-label="เปิดเมนูนำทาง"
                title="เปิดเมนูนำทาง"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => handleNavClick(isLoggedInAdmin && !isAdminManagingOther ? 'admin' : 'dashboard')}
                className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-active:scale-95 ${activeFestivalTheme.brandIcon}`}
                >
                  <Wallet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm font-semibold tracking-tight truncate leading-tight">
                    {isLoggedInAdmin && !isAdminManagingOther
                      ? lang === 'en'
                        ? 'Admin'
                        : 'แอดมิน'
                      : OWNER_NAME}
                  </h1>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isLoggedInAdmin && (
                <button
                  type="button"
                  onClick={() => pullFromBuiltInCloud(true)}
                  disabled={autoSyncState === 'syncing'}
                  className={`relative w-9 h-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                    autoSyncState === 'synced'
                      ? darkMode
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : bgSubtle
                  }`}
                  aria-label="ซิงค์ข้อมูล"
                  title="ซิงค์ข้อมูล"
                >
                  {autoSyncState === 'syncing' ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                  ) : (
                    <>
                      <Cloud className="w-4 h-4" />
                      {autoSyncState === 'synced' && (
                        <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      )}
                    </>
                  )}
                </button>
              )}
              {activeTab !== 'scan' && activeTab !== 'admin' && (
                <button
                  type="button"
                  onClick={() => setShowDebtModal(true)}
                  className={`min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${btnPrimary}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('btn_add_debt')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'th' ? 'en' : 'th'))}
                className={`h-9 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer ${bgSubtle}`}
                aria-label="เปลี่ยนภาษา / Switch Language"
                title="เปลี่ยนภาษา / Switch Language"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'EN' : 'ไทย'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Fixed Toolbar Safe-Area Spacer */}
        <div
          className="lg:hidden shrink-0"
          style={{ height: 'calc(3.5rem + env(safe-area-inset-top, 0px))' }}
        />

        {/* Mobile Pull-to-Refresh Indicator */}
        {(pullDistance > 0 || isPullRefreshing) && (
          <div
            className="lg:hidden flex items-center justify-center overflow-hidden transition-[height] duration-150"
            style={{ height: `${Math.max(isPullRefreshing ? 52 : 0, pullDistance)}px` }}
          >
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold shadow-sm ${bgCard}`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isPullRefreshing ? 'animate-spin text-blue-500' : ''
                }`}
                style={
                  !isPullRefreshing
                    ? { transform: `rotate(${Math.min(360, pullDistance * 4)}deg)` }
                    : undefined
                }
              />
              <span>
                {isPullRefreshing
                  ? 'กำลังรีเฟรชหน้าทั้งหมด...'
                  : pullDistance >= 68
                  ? 'ปล่อยเพื่อรีเฟรชหน้าทั้งหมด'
                  : 'ดึงลงอีกนิดเพื่อรีเฟรช'}
              </span>
            </div>
          </div>
        )}

        {/* Pending Debtor Slip Verification Banner */}
        {pendingSubmissions.length > 0 && activeTab !== 'admin' && (
          <div className="w-full max-w-5xl lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3">
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 space-y-2.5 ${
                darkMode
                  ? 'bg-blue-500/10 border-blue-500/35 text-slate-100'
                  : 'bg-blue-50 border-blue-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                  <p className="text-xs sm:text-sm font-semibold truncate">
                    {lang === 'en'
                      ? `Pending Debtor Slip Verifications (${pendingSubmissions.length})`
                      : `รอตรวจสอบสลิปจากลูกหนี้ (${pendingSubmissions.length} รายการ)`}
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {pendingSubmissions.map((subm) => (
                  <div
                    key={subm.id}
                    className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${bgCard}`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold truncate">
                        {subm.personName} ·{' '}
                        <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                          ฿{formatMoney(subm.amount)}
                        </span>
                      </p>
                      <p className={`text-[11px] truncate ${textMuted}`}>
                        {subm.bankName || (lang === 'en' ? 'Bank Transfer' : 'โอนธนาคาร')}
                        {subm.qrRef ? ` · Ref: ${String(subm.qrRef).slice(-8)}` : ''}
                        {subm.note ? ` · ${subm.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApprovePendingSubmission(subm)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${btnPrimary}`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? 'Approve & Settle' : 'อนุมัติ & ตัดยอด'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectPendingSubmission(subm)}
                        className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          darkMode
                            ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                            : 'bg-rose-50 border-rose-200 text-rose-600'
                        }`}
                      >
                        {lang === 'en' ? 'Reject' : 'ปฏิเสธ'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Admin Impersonation Banner */}
        {isAdminManagingOther && (
          <div className="w-full max-w-5xl lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-3">
            <div className="rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
                <p className="text-xs sm:text-sm font-semibold truncate">
                  โหมดแอดมิน: กำลังดูและแก้ไขข้อมูลของ &ldquo;{OWNER_NAME}&rdquo; (@
                  {activeOwnerObj.username || activeOwnerId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedPerson(null);
                  setSettingsSection(null);
                  setAdminManagingOwnerId(null);
                  setActiveTab('admin');
                }}
                className="min-h-[32px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>กลับหน้าภาพรวมแอดมิน</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Content Container */}
        <main className="w-full max-w-5xl lg:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:py-6 flex-1">
          {/* ========================== */}
          {/* TAB 1: FLAGSHIP DASHBOARD  */}
          {/* ========================== */}
          {activeTab === 'dashboard' && (
            <div key="tab-dashboard" className="space-y-4 lg:space-y-5 anim-view">
              {/* Top Row: Compact Hero (full width when no overdue items, 8+4 cols when overdue items exist) */}
              <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-stretch">
                {/* Compact Hero Net Balance Card */}
                <section
                  className={`${
                    overdueOrLongStandingPeople.length > 0 ? 'lg:col-span-8' : 'lg:col-span-12'
                  } rounded-[22px] border p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between transition-colors duration-500 ${
                    darkMode ? activeFestivalTheme.heroDark : activeFestivalTheme.heroLight
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 relative z-10">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            !darkMode && activeFestivalTheme.id === 'default'
                              ? 'text-slate-600'
                              : 'text-white/75'
                          }`}
                        >
                          <Scale className="w-3.5 h-3.5" />
                          {t('net_balance_label')}
                        </span>
                      </div>
                      <p
                        className={`text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums leading-none ${
                          !darkMode && activeFestivalTheme.id === 'default'
                            ? 'text-slate-900'
                            : 'text-white'
                        }`}
                      >
                        {ledgerSummary.netPosition < 0 ? '-' : ''}
                        ฿{formatMoney(ledgerSummary.netPosition)}
                      </p>
                      <p
                        className={`text-[11px] mt-1.5 tabular-nums ${
                          !darkMode && activeFestivalTheme.id === 'default'
                            ? 'text-slate-500'
                            : 'text-white/65'
                        }`}
                      >
                        {lang === 'en'
                          ? `${ledgerSummary.peopleList.length} people · ${transactions.length} records`
                          : `${ledgerSummary.peopleList.length} บุคคล · ${transactions.length} รายการ`}
                      </p>
                    </div>
                  </div>

                  {/* Compact Dual KPI Strip */}
                  <div
                    className={`mt-4 pt-3.5 border-t grid grid-cols-2 gap-2.5 sm:gap-3 relative z-10 ${
                      !darkMode && activeFestivalTheme.id === 'default'
                        ? 'border-slate-200/75'
                        : 'border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPeopleFilter('owed_to_me');
                        setSelectedPerson(null);
                        setActiveTab('people');
                      }}
                      className={`rounded-xl border p-3 sm:p-3.5 text-left transition-colors cursor-pointer group ${
                        !darkMode && activeFestivalTheme.id === 'default'
                          ? 'bg-white/60 hover:bg-white/80 border-white/90 shadow-sm'
                          : 'bg-white/[0.06] hover:bg-white/[0.1] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`text-[11px] font-medium flex items-center gap-1 truncate ${
                            !darkMode && activeFestivalTheme.id === 'default'
                              ? 'text-slate-600'
                              : 'text-slate-300'
                          }`}
                        >
                          <ArrowDownLeft
                            className={`w-3.5 h-3.5 shrink-0 ${
                              !darkMode && activeFestivalTheme.id === 'default'
                                ? 'text-emerald-600'
                                : 'text-emerald-400'
                            }`}
                          />
                          <span className="truncate">{t('they_owe_us')}</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                      </div>
                      <p
                        className={`text-lg sm:text-2xl font-semibold tracking-tight tabular-nums ${
                          !darkMode && activeFestivalTheme.id === 'default'
                            ? 'text-slate-900'
                            : 'text-white'
                        }`}
                      >
                        ฿{formatMoney(ledgerSummary.totalReceivable)}
                      </p>
                      <p
                        className={`text-[10px] mt-0.5 ${
                          !darkMode && activeFestivalTheme.id === 'default'
                            ? 'text-slate-500'
                            : 'text-slate-400'
                        }`}
                      >
                        {lang === 'en'
                          ? `${ledgerSummary.peopleOwingMe} owing you`
                          : `${ledgerSummary.peopleOwingMe} คนค้างคืน`}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPeopleFilter('i_owe');
                        setSelectedPerson(null);
                        setActiveTab('people');
                      }}
                      className={`rounded-xl border p-3 sm:p-3.5 text-left transition-colors cursor-pointer group ${
                        !darkMode && activeFestivalTheme.id === 'default'
                          ? 'bg-white/60 hover:bg-white/80 border-white/90 shadow-sm'
                          : 'bg-white/[0.06] hover:bg-white/[0.1] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`text-[11px] font-medium flex items-center gap-1 truncate ${
                            !darkMode && activeFestivalTheme.id === 'default'
                              ? 'text-slate-600'
                              : 'text-slate-300'
                          }`}
                        >
                          <ArrowUpRight
                            className={`w-3.5 h-3.5 shrink-0 ${
                              !darkMode && activeFestivalTheme.id === 'default'
                                ? 'text-rose-600'
                                : 'text-rose-400'
                            }`}
                          />
                          <span className="truncate">{t('we_owe_them')}</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                      </div>
                      <p
                        className={`text-lg sm:text-2xl font-semibold tracking-tight tabular-nums ${
                          !darkMode && activeFestivalTheme.id === 'default'
                            ? 'text-slate-900'
                            : 'text-white'
                        }`}
                      >
                        ฿{formatMoney(ledgerSummary.totalPayable)}
                      </p>
                      <p
                        className={`text-[10px] mt-0.5 ${
                          !darkMode && activeFestivalTheme.id === 'default'
                            ? 'text-slate-500'
                            : 'text-slate-400'
                        }`}
                      >
                        {lang === 'en'
                          ? `${ledgerSummary.peopleIOwe} you owe`
                          : `${ledgerSummary.peopleIOwe} คนที่เราติด`}
                      </p>
                    </button>
                  </div>
                </section>

                {/* Desktop Right Card: Overdue / Long-standing Debt Alerts (shown only when items exist) */}
                {overdueOrLongStandingPeople.length > 0 && (
                  <section
                    className={`hidden lg:flex lg:col-span-4 rounded-[22px] border p-5 flex-col justify-between anim-stagger-1 ${bgCard}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3.5">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-amber-500" />
                          <h2 className="text-sm font-semibold tracking-tight">
                            {lang === 'en' ? 'Overdue / Due Soon' : 'ค้างนาน / ครบกำหนด'}
                          </h2>
                        </div>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${bgSubtle}`}>
                          {overdueOrLongStandingPeople.length} {lang === 'en' ? 'items' : 'รายการ'}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {overdueOrLongStandingPeople.map((person) => (
                          <button
                            key={person.name}
                            type="button"
                            onClick={() => {
                              setSelectedPerson(person.name);
                              setActiveTab('people');
                            }}
                            className={`w-full rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                              darkMode
                                ? 'bg-zinc-900/60 border-zinc-800 hover:bg-zinc-900'
                                : 'bg-zinc-50/80 border-zinc-200/80 hover:bg-zinc-100/80'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{person.name}</p>
                              <p className={`text-[10px] truncate mt-0.5 ${person.isOverdue ? 'text-red-500 font-semibold' : textMuted}`}>
                                {person.isOverdue
                                  ? lang === 'en'
                                    ? `Overdue ${Math.max(1, person.diffDays)}d (${formatDateLabel(person.earliestDue)})`
                                    : `เกินกำหนด ${Math.max(1, person.diffDays)} วัน (${formatThaiDateLabel(person.earliestDue)})`
                                  : person.earliestDue
                                  ? lang === 'en'
                                    ? `Due ${formatDateLabel(person.earliestDue)}`
                                    : `ครบกำหนด ${formatThaiDateLabel(person.earliestDue)}`
                                  : person.diffDays > 0
                                  ? lang === 'en'
                                    ? `Pending ${person.diffDays}d`
                                    : `ค้างมาแล้ว ${person.diffDays} วัน`
                                  : lang === 'en'
                                  ? 'Updated today'
                                  : 'อัปเดตวันนี้'}
                              </p>
                            </div>
                            <span className="text-xs font-semibold tabular-nums shrink-0">
                              {person.netBalance < 0 ? '-' : ''}฿{formatMoney(person.netBalance)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>
                )}
              </div>

              {/* Overview Summary Chart with Person/Total Dropdown */}
              <DashboardChart
                transactions={transactions}
                peopleList={ledgerSummary.peopleList}
                darkMode={darkMode}
                bgCard={bgCard}
                bgSubtle={bgSubtle}
                textMuted={textMuted}
                inputCls={inputCls}
                formatMoney={formatMoney}
                receivableText={receivableText}
                payableText={payableText}
                title={lang === 'en' ? 'Overview Summary Chart' : 'กราฟสรุปภาพรวม'}
                dropdownAllLabel={lang === 'en' ? 'All People (Total)' : 'รวมทั้งหมด (ทุกคน)'}
                lang={lang}
              />

              {/* Overview Cycles: หารค่าใช้จ่าย (เดือนนี้) & สมัครพรีรายเดือน */}
              {(() => {
                const curYm = getTodayDate().slice(0, 7);
                const splitCycle = computeBarSplitMonthlyCycle(barSplits, curYm, 'all');
                const subCycle = computeSubscriptionsCycleSummary(subscriptions, 'all');

                const donutSize = 86;
                const donutStroke = 10;
                const donutRadius = (donutSize - donutStroke) / 2;
                const donutCirc = 2 * Math.PI * donutRadius;

                const buildSegments = (rows, total) => {
                  let acc = 0;
                  return rows.map((row) => {
                    const len = total > 0 ? donutCirc * (row.amount / total) : 0;
                    const seg = { ...row, len, offset: -acc };
                    acc += len;
                    return seg;
                  });
                };

                const splitSegments = buildSegments(splitCycle.activeRows, splitCycle.grandTotal);
                const subSegments = buildSegments(subCycle.rows, subCycle.grandTotal);

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Cycle 1: หารค่าใช้จ่าย (เดือนนี้) */}
                    <section className={`rounded-[22px] border p-4 space-y-3 ${bgCard}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Wine className="w-4 h-4 text-amber-500 shrink-0" />
                          <div className="min-w-0">
                            <h3 className="text-xs sm:text-sm font-semibold truncate">
                              {lang === 'en' ? 'Expense Split (This Month)' : 'ภาพรวมหารค่าใช้จ่าย (เดือนนี้)'}
                            </h3>
                            <p className={`text-[10px] truncate ${textMuted}`}>
                              {splitCycle.matchedGroupCount} {lang === 'en' ? 'groups' : 'วง'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleNavClick('bar')}
                          className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0 cursor-pointer hover:underline"
                        >
                          {lang === 'en' ? 'View all →' : 'ดูทั้งหมด →'}
                        </button>
                      </div>

                      {splitCycle.activeRows.length === 0 ? (
                        <p className={`text-[11px] text-center py-4 ${textMuted}`}>
                          {lang === 'en'
                            ? 'No split expenses this month'
                            : 'ยังไม่มียอดหารค่าใช้จ่ายในเดือนนี้'}
                        </p>
                      ) : (
                        <div className="flex items-center gap-3.5">
                          <div className="relative inline-flex items-center justify-center shrink-0">
                            <svg
                              width={donutSize}
                              height={donutSize}
                              viewBox={`0 0 ${donutSize} ${donutSize}`}
                              className="-rotate-90"
                            >
                              <circle
                                cx={donutSize / 2}
                                cy={donutSize / 2}
                                r={donutRadius}
                                fill="none"
                                stroke={darkMode ? '#1E293B' : '#E2E8F0'}
                                strokeWidth={donutStroke}
                              />
                              {splitSegments.map((seg) => (
                                <circle
                                  key={seg.id}
                                  cx={donutSize / 2}
                                  cy={donutSize / 2}
                                  r={donutRadius}
                                  fill="none"
                                  stroke={seg.color.stroke}
                                  strokeWidth={donutStroke}
                                  strokeDasharray={`${seg.len} ${donutCirc}`}
                                  strokeDashoffset={seg.offset}
                                />
                              ))}
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1.5 leading-tight">
                              <span className="text-[11px] font-bold tabular-nums truncate max-w-[64px]">
                                ฿{formatMoney(splitCycle.grandTotal)}
                              </span>
                              <span className={`text-[9px] font-medium ${textMuted}`}>
                                {lang === 'en' ? 'Month' : 'เดือนนี้'}
                              </span>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            {splitCycle.activeRows.map((row) => {
                              const pct =
                                splitCycle.grandTotal > 0
                                  ? Math.round((row.amount / splitCycle.grandTotal) * 100)
                                  : 0;
                              const RowIcon = row.icon;
                              return (
                                <div
                                  key={row.id}
                                  className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] ${bgSubtle}`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <RowIcon className={`w-3.5 h-3.5 shrink-0 ${row.color.text}`} />
                                    <span className="font-semibold truncate">
                                      {lang === 'en' ? row.labelEn : row.label}
                                    </span>
                                    <span
                                      className={`text-[9px] font-semibold px-1 rounded tabular-nums ${bgCard} ${textMuted}`}
                                    >
                                      {pct}%
                                    </span>
                                  </div>
                                  <span className={`font-bold tabular-nums shrink-0 ${row.color.text}`}>
                                    ฿{formatMoney(row.amount)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </section>

                    {/* Cycle 2: ค่าบริการรายเดือน */}
                    <section className={`rounded-2xl border p-4 space-y-3 ${bgCard}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Repeat className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                          <div className="min-w-0">
                            <h3 className="text-xs sm:text-sm font-semibold truncate">
                              {lang === 'en' ? 'Monthly Subscriptions' : 'ภาพรวมค่าบริการรายเดือน'}
                            </h3>
                            <p className={`text-[10px] truncate ${textMuted}`}>
                              {subCycle.activeCount} {lang === 'en' ? 'active' : 'รายการ'} ·{' '}
                              {lang === 'en' ? 'Collect' : 'รอรับคืน'} ฿{formatMoney(subCycle.totalReceivable)} ·{' '}
                              {lang === 'en' ? 'Pay' : 'รอจ่ายคืน'} ฿{formatMoney(subCycle.totalPayable)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleNavClick('subscriptions')}
                          className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0 cursor-pointer hover:underline"
                        >
                          {lang === 'en' ? 'View all →' : 'ดูทั้งหมด →'}
                        </button>
                      </div>

                      {subCycle.rows.length === 0 ? (
                        <p className={`text-[11px] text-center py-4 ${textMuted}`}>
                          {lang === 'en'
                            ? 'No active monthly subscriptions'
                            : 'ยังไม่มียอดค่าบริการรายเดือนที่ใช้งานอยู่'}
                        </p>
                      ) : (
                        <div className="flex items-center gap-3.5">
                          <div className="relative inline-flex items-center justify-center shrink-0">
                            <svg
                              width={donutSize}
                              height={donutSize}
                              viewBox={`0 0 ${donutSize} ${donutSize}`}
                              className="-rotate-90"
                            >
                              <circle
                                cx={donutSize / 2}
                                cy={donutSize / 2}
                                r={donutRadius}
                                fill="none"
                                stroke={darkMode ? '#1E293B' : '#E2E8F0'}
                                strokeWidth={donutStroke}
                              />
                              {subSegments.map((seg) => (
                                <circle
                                  key={seg.id}
                                  cx={donutSize / 2}
                                  cy={donutSize / 2}
                                  r={donutRadius}
                                  fill="none"
                                  stroke={seg.color.stroke}
                                  strokeWidth={donutStroke}
                                  strokeDasharray={`${seg.len} ${donutCirc}`}
                                  strokeDashoffset={seg.offset}
                                />
                              ))}
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1.5 leading-tight">
                              <span className="text-[11px] font-bold tabular-nums truncate max-w-[64px]">
                                ฿{formatMoney(subCycle.grandTotal)}
                              </span>
                              <span className={`text-[9px] font-medium ${textMuted}`}>
                                {lang === 'en' ? '/ mo' : 'ต่อเดือน'}
                              </span>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            {subCycle.rows.slice(0, 5).map((row) => {
                              const pct =
                                subCycle.grandTotal > 0
                                  ? Math.round((row.amount / subCycle.grandTotal) * 100)
                                  : 0;
                              return (
                                <div
                                  key={row.id}
                                  className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] ${bgSubtle}`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className={`w-2 h-2 rounded-full shrink-0 ${row.color.dot}`}
                                    />
                                    <span className="font-semibold truncate">{row.label}</span>
                                    <span
                                      className={`text-[9px] font-semibold px-1 rounded tabular-nums ${bgCard} ${textMuted}`}
                                    >
                                      {pct}%
                                    </span>
                                  </div>
                                  <span className={`font-bold tabular-nums shrink-0 ${row.color.text}`}>
                                    ฿{formatMoney(row.amount)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </section>
                  </div>
                );
              })()}
            </div>
          )}

        {/* ========================== */}
        {/* TAB 2: PEOPLE LEDGER       */}
        {/* ========================== */}
        {activeTab === 'people' && (
          <div key="tab-people" className="space-y-4 anim-view">
            {activePersonObj ? (
              /* Person Detail View */
              <div className="space-y-4 anim-view">
                {/* Mobile-only Organized Person Detail Top Toolbar (< 1024px) */}
                <div className="lg:hidden space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPerson(null)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${bgCard}`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>กลับไปรายชื่อ</span>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePinPerson(activePersonObj)}
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                          activePersonObj.pinned
                            ? darkMode
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                              : 'bg-amber-50 border-amber-300 text-amber-700'
                            : bgCard
                        }`}
                        aria-label={activePersonObj.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}
                        title={activePersonObj.pinned ? 'เลิกปักหมุด' : 'ปักหมุดรายชื่อไว้บนสุด'}
                      >
                        <Pin className={`w-4 h-4 ${activePersonObj.pinned ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPersonModal(activePersonObj, false)}
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${bgCard}`}
                        aria-label="แก้ไขรายชื่อ"
                        title="แก้ไขรายชื่อ"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletePersonTarget(activePersonObj)}
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                          darkMode
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                            : 'bg-rose-50 border-rose-200 text-rose-600'
                        }`}
                        aria-label="ลบรายชื่อ"
                        title="ลบรายชื่อและประวัติหนี้ทั้งหมดของคนนี้"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditPersonModal(activePersonObj, true)}
                    className={`w-full min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      activePersonObj.earliestDue
                        ? activePersonObj.earliestDue < todayIso
                          ? darkMode
                            ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
                          : darkMode
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                          : 'bg-amber-50 border-amber-200 text-amber-700'
                        : bgCard
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {activePersonObj.earliestDue
                        ? `ครบกำหนด ${formatThaiDateLabel(activePersonObj.earliestDue)}`
                        : 'เพิ่มวันครบชำระ'}
                    </span>
                  </button>

                  <div className="flex items-center gap-2">
                    <select
                      value={personSheetMonth}
                      onChange={(e) => setPersonSheetMonth(e.target.value)}
                      aria-label="เลือกเดือนย้อนหลังสูงสุด 1 ปี"
                      className={`flex-1 min-w-0 min-h-[38px] px-3 rounded-xl border text-xs font-semibold outline-none cursor-pointer ${inputCls}`}
                    >
                      <option value="all">ทุกเดือน (1 ปีล่าสุด)</option>
                      {last12MonthOptions.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isCreatingShareLink}
                      onClick={() => handleCreateShareStatementLink(activePersonObj)}
                      className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-60 ${bgCard}`}
                      title={lang === 'en' ? 'Share statement link' : 'สร้างลิงก์แจ้งยอดให้ลูกหนี้'}
                    >
                      {isCreatingShareLink ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                      )}
                      <span>{lang === 'en' ? 'Link' : 'ลิงก์'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isExportingStatementPdf}
                      onClick={() => handleExportPersonStatementPdf(activePersonObj, personSheetMonth)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${btnPrimary} ${
                        isExportingStatementPdf ? 'opacity-75 cursor-not-allowed' : ''
                      }`}
                    >
                      {isExportingStatementPdf ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isExportingStatementPdf
                          ? lang === 'en'
                            ? 'Creating...'
                            : 'กำลังสร้าง...'
                          : lang === 'en'
                          ? 'Statement PDF'
                          : 'PDF สรุปเดือน'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Desktop Single-Row Person Detail Top Toolbar (>= 1024px) */}
                <div className="hidden lg:flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedPerson(null)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${bgCard}`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>กลับไปรายชื่อทั้งหมด</span>
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={personSheetMonth}
                      onChange={(e) => setPersonSheetMonth(e.target.value)}
                      aria-label="เลือกเดือนย้อนหลังสูงสุด 1 ปี"
                      className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold outline-none cursor-pointer ${inputCls}`}
                    >
                      <option value="all">ทุกเดือน (1 ปีล่าสุด)</option>
                      {last12MonthOptions.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isCreatingShareLink}
                      onClick={() => handleCreateShareStatementLink(activePersonObj)}
                      className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 ${bgCard}`}
                      title={
                        lang === 'en'
                          ? 'Create 7-day read-only statement link for debtor'
                          : 'สร้างลิงก์ใบแจ้งยอดอ่านอย่างเดียว (ใช้ได้ 7 วัน) ให้ลูกหนี้เปิดดูและแนบสลิป'
                      }
                    >
                      {isCreatingShareLink ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                      )}
                      <span>{lang === 'en' ? 'Share Link' : 'ลิงก์แจ้งยอด'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isExportingStatementPdf}
                      onClick={() => handleExportPersonStatementPdf(activePersonObj, personSheetMonth)}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${btnPrimary} ${
                        isExportingStatementPdf ? 'opacity-75 cursor-not-allowed' : ''
                      }`}
                    >
                      {isExportingStatementPdf ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isExportingStatementPdf
                          ? lang === 'en'
                            ? 'Creating PDF...'
                            : 'กำลังสร้าง PDF...'
                          : lang === 'en'
                          ? 'PDF Statement'
                          : 'ใบแจ้งยอด (PDF)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePinPerson(activePersonObj)}
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                        activePersonObj.pinned
                          ? darkMode
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                            : 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                          : bgCard
                      }`}
                      aria-label={activePersonObj.pinned ? 'เลิกปักหมุดรายชื่อนี้' : 'ปักหมุดรายชื่อนี้ไว้บนสุด'}
                      title={activePersonObj.pinned ? 'เลิกปักหมุดรายชื่อนี้' : 'ปักหมุดรายชื่อนี้ไว้บนสุด'}
                    >
                      <Pin className={`w-4 h-4 ${activePersonObj.pinned ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditPersonModal(activePersonObj, true)}
                      className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        activePersonObj.earliestDue
                          ? activePersonObj.earliestDue < todayIso
                            ? darkMode
                              ? 'px-3 bg-rose-500/15 border-rose-500/35 text-rose-300 hover:bg-rose-500/25'
                              : 'px-3 bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                            : darkMode
                            ? 'px-3 bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                            : 'px-3 bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                          : `w-10 ${bgCard}`
                      }`}
                      aria-label={
                        activePersonObj.earliestDue
                          ? `ครบกำหนด ${formatThaiDateLabel(activePersonObj.earliestDue)}`
                          : 'ตั้งวันครบชำระ'
                      }
                      title={
                        activePersonObj.earliestDue
                          ? `ครบกำหนด ${formatThaiDateLabel(activePersonObj.earliestDue)}`
                          : 'ตั้งวันครบชำระ'
                      }
                    >
                      <Calendar className="w-4 h-4" />
                      {activePersonObj.earliestDue && (
                        <span>{formatThaiDateLabel(activePersonObj.earliestDue)}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditPersonModal(activePersonObj, false)}
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${bgCard}`}
                      aria-label="แก้ไขรายชื่อ"
                      title="แก้ไขรายชื่อ"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletePersonTarget(activePersonObj)}
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                        darkMode
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                          : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                      }`}
                      aria-label="ลบรายชื่อและประวัติหนี้ทั้งหมดของคนนี้"
                      title="ลบรายชื่อและประวัติหนี้ทั้งหมดของคนนี้"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Person Summary Hero with Avatar, Donut Chart & QR */}
                <div className={`rounded-[28px] border p-5 sm:p-6 ${bgCard}`}>
                  <input
                    ref={personAvatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) handleUploadPersonAvatar(activePersonObj.name, file);
                    }}
                  />
                  <input
                    ref={personQrInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) handleUploadPersonQr(activePersonObj.name, file);
                    }}
                  />
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="flex items-center gap-4 min-w-0">
                      <DebtDonutChart
                        lent={activePersonObj.totalLent}
                        repaid={activePersonObj.totalRepaid}
                        size={104}
                        strokeWidth={11}
                        darkMode={darkMode}
                        lang={lang}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => personAvatarInputRef.current?.click()}
                            title={lang === 'en' ? 'Tap to set profile photo' : 'แตะเพื่อเปลี่ยนรูปโปรไฟล์'}
                            className={`relative w-11 h-11 rounded-2xl overflow-hidden flex items-center justify-center font-bold text-sm shrink-0 border cursor-pointer group ${
                              activePersonObj.netBalance > 0
                                ? darkMode
                                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : activePersonObj.netBalance < 0
                                ? darkMode
                                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                                  : 'bg-rose-50 border-rose-200 text-rose-700'
                                : bgSubtle
                            }`}
                          >
                            {activePersonObj.avatarImage ? (
                              <img
                                src={activePersonObj.avatarImage}
                                alt={activePersonObj.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span>{getMonogram(activePersonObj.name, activePersonObj.nickname)}</span>
                            )}
                            <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Camera className="w-4 h-4 text-white" />
                            </span>
                          </button>
                          <h2 className="text-lg sm:text-xl font-semibold tracking-tight truncate">
                            {activePersonObj.name}
                          </h2>
                          {activePersonObj.nickname && activePersonObj.nickname !== activePersonObj.name && (
                            <span className={`text-xs px-2.5 py-0.5 rounded-full border ${bgSubtle}`}>
                              {activePersonObj.nickname}
                            </span>
                          )}
                        </div>
                        {activePersonObj.note && (
                          <p className={`text-xs mt-1 ${textMuted}`}>
                            {activePersonObj.note}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
                            <span className={textMuted}>
                              {activePersonObj.netBalance < 0
                                ? lang === 'en'
                                  ? 'Repaid'
                                  : 'คืน'
                                : lang === 'en'
                                ? 'Lent'
                                : 'ให้ยืม'}
                            </span>
                            <span className={payableText}>฿{formatMoney(activePersonObj.totalLent)}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                            <span className={textMuted}>
                              {activePersonObj.netBalance < 0
                                ? lang === 'en'
                                  ? 'Borrowed'
                                  : 'ยืมมา'
                                : lang === 'en'
                                ? 'Received'
                                : 'ได้คืน'}
                            </span>
                            <span className={receivableText}>฿{formatMoney(activePersonObj.totalRepaid)}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="md:text-right shrink-0">
                      <p className={`text-[11px] font-semibold ${textMuted}`}>
                        {activePersonObj.netBalance > 0
                          ? t('they_owe_us')
                          : activePersonObj.netBalance < 0
                          ? t('we_owe_them')
                          : t('settled_up')}
                      </p>
                      <p
                        className={`text-3xl font-semibold tracking-tight tabular-nums mt-0.5 ${
                          activePersonObj.netBalance > 0
                            ? receivableText
                            : activePersonObj.netBalance < 0
                            ? payableText
                            : ''
                        }`}
                      >
                        {activePersonObj.netBalance < 0 ? '-' : ''}
                        ฿{formatMoney(activePersonObj.netBalance)}
                      </p>
                    </div>
                  </div>

                  {/* Offset Categories Summary Chips */}
                  {activePersonObj.totalOffset > 0 && (
                    <div
                      className={`mt-4 pt-3.5 border-t flex flex-wrap items-center gap-2 text-[11px] ${
                        darkMode ? 'border-slate-800' : 'border-slate-200/80'
                      }`}
                    >
                      <span className={`font-semibold ${textMuted}`}>
                        {lang === 'en'
                          ? `Total expense offset ฿${formatMoney(activePersonObj.totalOffset)}:`
                          : `หักแทนคืนเงินรวม ฿${formatMoney(activePersonObj.totalOffset)}:`}
                      </span>
                      {OFFSET_CATEGORIES.filter((c) => (activePersonObj.offsetByCategory?.[c.label] || 0) > 0).map((cat) => (
                        <span
                          key={cat.id}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold tabular-nums ${bgSubtle}`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span>{cat.label}</span>
                          <span>฿{formatMoney(activePersonObj.offsetByCategory[cat.label])}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Saved Bank Account, Profile Photo & Person QR Strip */}
                  <div
                    className={`mt-4 pt-3.5 border-t flex flex-wrap items-center gap-2 text-xs ${
                      activePersonObj.bankAccount ? 'justify-between' : 'justify-end'
                    } ${
                      darkMode ? 'border-slate-800' : 'border-slate-200/80'
                    }`}
                  >
                    {activePersonObj.bankAccount && (
                      <div className="flex items-center gap-2.5 min-w-0 max-w-full">
                        <BankLogo bankName={activePersonObj.bankName || 'พร้อมเพย์'} size="sm" />
                        <div className="min-w-0">
                          <p className={`text-[10px] font-medium truncate ${textMuted}`}>
                            {activePersonObj.bankName || (lang === 'en' ? 'Bank / PromptPay' : 'บัญชีธนาคาร / พร้อมเพย์')}
                          </p>
                          <p className="text-xs sm:text-sm font-semibold font-mono tracking-wide truncate">
                            {activePersonObj.bankAccount}
                          </p>
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                      {activePersonObj.bankAccount && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyBankAccount(activePersonObj.bankAccount, activePersonObj.name)
                            }
                            className={`min-h-[32px] px-3 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              darkMode
                                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            <Copy className="w-3 h-3" />
                            <span>{lang === 'en' ? 'Copy Account' : 'คัดลอกเลขบัญชี'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClearPersonBankAccount(activePersonObj.name)}
                            className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              darkMode
                                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                                : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                            }`}
                            title={lang === 'en' ? 'Clear bank account' : 'ล้างเลขบัญชีของคนนี้'}
                          >
                            <X className="w-3 h-3" />
                            <span>{lang === 'en' ? 'Clear' : 'ล้างเลขบัญชี'}</span>
                          </button>
                        </>
                      )}
                      {activePersonObj.qrImage ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPersonQrViewer({
                              name: activePersonObj.name,
                              qrImage: activePersonObj.qrImage,
                            })
                          }
                          className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            darkMode
                              ? 'bg-blue-500/15 border-blue-500/30 text-blue-300 hover:bg-blue-500/25'
                              : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                          }`}
                        >
                          <QrCode className="w-3 h-3" />
                          <span>{lang === 'en' ? 'View QR' : 'ดู QR คนนี้'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => personQrInputRef.current?.click()}
                          className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${bgSubtle}`}
                        >
                          <QrCode className="w-3 h-3" />
                          <span>{lang === 'en' ? '+ Add QR' : '+ เพิ่ม QR'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => personAvatarInputRef.current?.click()}
                        className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${bgSubtle}`}
                      >
                        <Camera className="w-3 h-3" />
                        <span>
                          {activePersonObj.avatarImage
                            ? lang === 'en'
                              ? 'Change Photo'
                              : 'เปลี่ยนรูป'
                            : lang === 'en'
                            ? '+ Photo'
                            : '+ ใส่รูป'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPersonModal(activePersonObj, false)}
                        className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${bgSubtle}`}
                      >
                        <CreditCard className="w-3 h-3" />
                        <span>
                          {activePersonObj.bankAccount
                            ? lang === 'en'
                              ? 'Edit Account'
                              : 'แก้เลขบัญชี'
                            : lang === 'en'
                            ? '+ Bank Account'
                            : '+ เพิ่มเลขบัญชี'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Actions: Primary (แนบสลิปโอนเข้า) + Secondary (โอนออก/คืน / หักค่าใช้จ่าย) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => openSlipForPerson(activePersonObj, 'transfer_in')}
                      className={`min-h-[42px] rounded-2xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${btnPrimary}`}
                    >
                      <ArrowDownLeft className="w-4 h-4" />
                      <span>{lang === 'en' ? 'Attach Incoming Slip' : 'แนบสลิปโอนเข้า'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSlipForPerson(activePersonObj, 'transfer_out')}
                      className={`min-h-[42px] rounded-2xl border px-3.5 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${bgSubtle}`}
                    >
                      <ArrowUpRight className="w-4 h-4 text-rose-500" />
                      <span>
                        {activePersonObj.netBalance < 0
                          ? lang === 'en'
                            ? 'Transfer Repayment'
                            : 'โอนคืนให้คนนี้'
                          : lang === 'en'
                          ? 'Transfer Out (Lend)'
                          : 'โอนออกให้คนนี้'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openOffsetModal(activePersonObj)}
                      className={`min-h-[42px] rounded-2xl border px-3.5 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${bgSubtle}`}
                    >
                      <Receipt className="w-4 h-4 text-blue-500" />
                      <span>{lang === 'en' ? 'Offset Debt' : 'หักกลบยอดหนี้ (Offset)'}</span>
                    </button>
                  </div>
                </div>

                {/* Person Transactions (filtered by selected month, up to 1 year lookback) */}
                {(() => {
                  const monthlyTxs = getPersonTransactionsForMonth(activePersonObj, personSheetMonth);
                  const monthTitle =
                    personSheetMonth === 'all'
                      ? lang === 'en'
                        ? 'Past 1 Year'
                        : 'ย้อนหลัง 1 ปี'
                      : last12MonthOptions.find((m) => m.key === personSheetMonth)?.label || personSheetMonth;
                  return (
                    <div className={`rounded-[26px] border p-5 ${bgCard}`}>
                      <div className="flex items-center justify-between gap-2 mb-3.5">
                        <h3 className="text-sm font-semibold">
                          {lang === 'en'
                            ? `Transaction History (${monthlyTxs.length}) · ${monthTitle}`
                            : `ประวัติรายการ (${monthlyTxs.length}) · ${monthTitle}`}
                        </h3>
                      </div>
                      {monthlyTxs.length === 0 ? (
                        <div className={`rounded-2xl border p-6 text-center ${bgSubtle}`}>
                          <p className="text-xs font-medium">
                            {lang === 'en' ? 'No transactions in selected month' : 'ไม่มีรายการในเดือนที่เลือก'}
                          </p>
                        </div>
                      ) : (
                      <div className="space-y-2.5">
                        {monthlyTxs.map((tx) => {
                      const meta = getTypeMeta(
                        tx.type,
                        tx.isProxy,
                        tx.offsetCategory,
                        lang,
                        ledgerSummary.txContextMap?.[tx.id] || null
                      );
                      return (
                        <button
                          key={tx.id}
                          type="button"
                          onClick={() => setViewingTx(tx)}
                          className={`w-full rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${bgSubtle}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                                meta.direction === 'out'
                                  ? darkMode
                                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                    : 'bg-rose-50 text-rose-600 border-rose-200'
                                  : darkMode
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                  : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                              }`}
                            >
                              {meta.direction === 'out' ? (
                                <ArrowUpRight className="w-4 h-4" />
                              ) : (
                                <ArrowDownLeft className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p
                                  className={`text-xs sm:text-sm font-semibold truncate ${
                                    meta.direction === 'out' ? payableText : ''
                                  }`}
                                >
                                  {meta.label}
                                </p>
                                {tx.paymentMethod === 'cash' && (
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 ${bgCard}`}
                                  >
                                    💵 {lang === 'en' ? 'Cash' : 'เงินสด'}
                                  </span>
                                )}
                              </div>
                              <p className={`text-[11px] flex items-center gap-1.5 flex-wrap ${textMuted}`}>
                                <span>
                                  {formatDateLabel(tx.date)} {tx.time}
                                </span>
                                {tx.bankName && (
                                  <span className="inline-flex items-center gap-1">
                                    <span>•</span>
                                    <BankLogo bankName={tx.bankName} size="xs" />
                                    <span>{tx.bankName}</span>
                                  </span>
                                )}
                                {tx.note && <span>• {tx.note}</span>}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-semibold tabular-nums">
                              {meta.direction === 'out' ? '' : '-'}฿{formatMoney(tx.amount)}
                            </p>
                            {tx.qrRef && (
                              <p className={`text-[10px] font-mono ${textMuted}`}>
                                Ref: {tx.qrRef.slice(-8)}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                      </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* People List View */
              <>
                <div className={`rounded-[22px] border p-4 sm:p-5 space-y-3 ${bgCard}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="text-base font-semibold tracking-tight">
                      {t('people_title')}
                    </h2>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setPeopleSearch(peopleSearchInput);
                        }}
                        className="relative flex-1 sm:w-64"
                      >
                        <button
                          type="submit"
                          aria-label={lang === 'en' ? 'Search' : 'ค้นหา'}
                          className={`absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted}`}
                        >
                          <Search className="w-4 h-4" />
                        </button>
                        <input
                          type="text"
                          value={peopleSearchInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPeopleSearchInput(val);
                            if (val === '') setPeopleSearch('');
                          }}
                          enterKeyHint="search"
                          placeholder={t('people_search_placeholder')}
                          className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs sm:text-sm outline-none transition-all ${inputCls}`}
                        />
                        {peopleSearchInput && (
                          <button
                            type="button"
                            onClick={() => {
                              setPeopleSearchInput('');
                              setPeopleSearch('');
                            }}
                            className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted}`}
                            aria-label={lang === 'en' ? 'Clear search' : 'ล้างคำค้นหา'}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </form>
                      <select
                        value={peopleSort}
                        onChange={(e) => setPeopleSort(e.target.value)}
                        aria-label={lang === 'en' ? 'Sort people' : 'เรียงลำดับรายชื่อ'}
                        className={`py-2 px-2.5 rounded-xl border text-xs font-semibold outline-none cursor-pointer shrink-0 ${inputCls}`}
                      >
                        <option value="latest">{t('sort_latest')}</option>
                        <option value="az">{t('sort_az')}</option>
                        <option value="za">{t('sort_za')}</option>
                        <option value="newest">{t('sort_newest')}</option>
                        <option value="oldest">{t('sort_oldest')}</option>
                      </select>
                      <div className={`hidden lg:inline-flex p-0.5 rounded-xl border shrink-0 ${bgSubtle}`}>
                        <button
                          type="button"
                          onClick={() => setPeopleViewMode('cards')}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            peopleViewMode === 'cards' ? pillActive : textMuted
                          }`}
                          title={lang === 'en' ? 'Card View' : 'มุมมองการ์ด'}
                        >
                          <Grid className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Cards' : 'การ์ด'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPeopleViewMode('table')}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            peopleViewMode === 'table' ? pillActive : textMuted
                          }`}
                          title={lang === 'en' ? 'Accounting Table View' : 'มุมมองตารางบัญชี'}
                        >
                          <Table2 className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Table' : 'ตารางบัญชี'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Single-row scrollable filter pills */}
                  <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 no-scrollbar">
                    {[
                      { id: 'all', label: t('people_filter_all'), count: ledgerSummary.peopleList.length },
                      { id: 'i_owe', label: t('people_filter_i_owe'), count: ledgerSummary.peopleIOwe },
                      { id: 'owed_to_me', label: t('people_filter_owed_to_me'), count: ledgerSummary.peopleOwingMe },
                      { id: 'settled', label: t('people_filter_settled'), count: ledgerSummary.settledCount },
                    ].map((f) => {
                      const active = peopleFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setPeopleFilter(f.id)}
                          className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                            active ? pillActive : `${bgSubtle} hover:opacity-90`
                          }`}
                        >
                          <span>{f.label}</span>
                          {f.count > 0 && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-md tabular-nums shrink-0 leading-none ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : darkMode
                                  ? 'bg-slate-800 text-slate-300'
                                  : 'bg-slate-200/80 text-slate-600'
                              }`}
                            >
                              {f.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filteredPeople.length === 0 ? (
                  <div className={`rounded-2xl border p-10 text-center ${bgCard}`}>
                    <p className="text-sm font-medium">{t('people_empty')}</p>
                    <p className={`text-xs mt-1 ${textMuted}`}>
                      {t('people_empty_sub')}
                    </p>
                  </div>
                ) : peopleViewMode === 'table' ? (
                  <div className={`rounded-2xl border overflow-hidden ${bgCard}`}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr
                            className={`border-b text-[11px] font-semibold ${
                              darkMode
                                ? 'border-slate-800 bg-slate-900/60 text-slate-400'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            <th className="py-3 px-4">{lang === 'en' ? 'Contact' : 'ชื่อคู่รายการ'}</th>
                            <th className="py-3 px-3">{lang === 'en' ? 'Due Date' : 'วันครบกำหนด'}</th>
                            <th className="py-3 px-3 text-right">{lang === 'en' ? 'Lent' : 'ให้ยืม'}</th>
                            <th className="py-3 px-3 text-right">{lang === 'en' ? 'Repaid' : 'รับคืน/ยืมมา'}</th>
                            <th className="py-3 px-3 text-right">{lang === 'en' ? 'Net Balance' : 'ยอดคงค้างสุทธิ'}</th>
                            <th className="py-3 px-4 text-right">{lang === 'en' ? 'Status' : 'สถานะ'}</th>
                          </tr>
                        </thead>
                        <tbody
                          className={`divide-y text-xs sm:text-sm ${
                            darkMode ? 'divide-slate-800/80' : 'divide-slate-200/70'
                          }`}
                        >
                          {filteredPeople.map((person) => {
                            const isReceivable = person.netBalance > 0;
                            const isPayable = person.netBalance < 0;
                            return (
                              <tr
                                key={person.name}
                                onClick={() => setSelectedPerson(person.name)}
                                className={`cursor-pointer transition-colors ${
                                  darkMode ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="py-3 px-4 font-semibold">
                                  <div className="flex items-center gap-1.5">
                                    {person.pinned && (
                                      <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                                    )}
                                    <span>{person.name}</span>
                                    {person.nickname && person.nickname !== person.name && (
                                      <span className={`text-[10px] px-1.5 py-0.5 rounded border ${bgSubtle}`}>
                                        {person.nickname}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className={`py-3 px-3 text-xs tabular-nums ${textMuted}`}>
                                  {person.earliestDue ? formatDateLabel(person.earliestDue) : '-'}
                                </td>
                                <td className="py-3 px-3 text-right tabular-nums">
                                  ฿{formatMoney(person.totalLent)}
                                </td>
                                <td className="py-3 px-3 text-right tabular-nums">
                                  ฿{formatMoney(person.totalRepaid)}
                                </td>
                                <td
                                  className={`py-3 px-3 text-right font-bold tabular-nums ${
                                    isReceivable ? receivableText : isPayable ? payableText : textMuted
                                  }`}
                                >
                                  {isPayable ? '-' : ''}฿{formatMoney(person.netBalance)}
                                </td>
                                <td className="py-3 px-4 text-right text-xs">
                                  <span className={`px-2 py-0.5 rounded-md border font-semibold ${bgSubtle}`}>
                                    {isReceivable
                                      ? t('people_filter_owed_to_me')
                                      : isPayable
                                      ? t('people_filter_i_owe')
                                      : t('people_filter_settled')}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr
                            className={`border-t-2 font-bold text-xs sm:text-sm ${
                              darkMode
                                ? 'border-slate-700 bg-slate-900/80'
                                : 'border-slate-300 bg-slate-50'
                            }`}
                          >
                            <td className="py-3 px-4" colSpan={2}>
                              {lang === 'en'
                                ? `Total (${filteredPeople.length} contacts)`
                                : `รวมทั้งหมด (${filteredPeople.length} รายชื่อ)`}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              ฿{formatMoney(filteredPeople.reduce((s, p) => s + (p.totalLent || 0), 0))}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              ฿{formatMoney(filteredPeople.reduce((s, p) => s + (p.totalRepaid || 0), 0))}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              {(() => {
                                const totalNet = filteredPeople.reduce((s, p) => s + (p.netBalance || 0), 0);
                                return `${totalNet < 0 ? '-' : ''}฿${formatMoney(totalNet)}`;
                              })()}
                            </td>
                            <td className="py-3 px-4" />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {filteredPeople.map((person) => {
                      const isReceivable = person.netBalance > 0;
                      const isPayable = person.netBalance < 0;
                      return (
                        <div
                          key={person.name}
                          onClick={() => setSelectedPerson(person.name)}
                          className={`rounded-[24px] border p-4 sm:p-5 transition-all cursor-pointer group ${bgCard} ${
                            person.pinned
                              ? darkMode
                                ? 'border-amber-500/45 ring-1 ring-amber-500/20 hover:border-amber-400/60'
                                : 'border-amber-300 ring-1 ring-amber-200/70 hover:border-amber-400'
                              : darkMode
                              ? 'hover:border-zinc-700'
                              : 'hover:border-zinc-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-11 h-11 rounded-2xl overflow-hidden flex items-center justify-center font-bold text-sm shrink-0 border ${
                                  isReceivable
                                    ? darkMode
                                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : isPayable
                                    ? darkMode
                                      ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                                      : 'bg-rose-50 border-rose-200 text-rose-700'
                                    : bgSubtle
                                }`}
                              >
                                {person.avatarImage ? (
                                  <img
                                    src={person.avatarImage}
                                    alt={person.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  getMonogram(person.name, person.nickname)
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  {person.pinned && (
                                    <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                                  )}
                                  <h3 className="text-sm font-semibold truncate">{person.name}</h3>
                                  {person.nickname && person.nickname !== person.name && (
                                    <span
                                      className={`text-[10px] px-1.5 py-0.5 rounded-md border shrink-0 ${bgSubtle}`}
                                    >
                                      {person.nickname}
                                    </span>
                                  )}
                                  {person.qrImage && (
                                    <QrCode className="w-3 h-3 text-blue-500 shrink-0" title="QR Saved" />
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-medium tabular-nums">
                                  <span className="inline-flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                                    <span className={textMuted}>
                                      {isPayable
                                        ? lang === 'en'
                                          ? 'Repaid'
                                          : 'คืน'
                                        : lang === 'en'
                                        ? 'Lent'
                                        : 'ให้ยืม'}
                                    </span>
                                    <span className={payableText}>฿{formatMoney(person.totalLent)}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    <span className={textMuted}>
                                      {isPayable
                                        ? lang === 'en'
                                          ? 'Borrowed'
                                          : 'ยืมมา'
                                        : lang === 'en'
                                        ? 'Received'
                                        : 'คืน'}
                                    </span>
                                    <span className={receivableText}>฿{formatMoney(person.totalRepaid)}</span>
                                  </span>
                                  {person.earliestDue && (
                                    <span
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border font-semibold ${
                                        person.earliestDue < todayIso
                                          ? darkMode
                                            ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                                            : 'bg-rose-50 border-rose-200 text-rose-700'
                                          : darkMode
                                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                          : 'bg-amber-50 border-amber-200 text-amber-700'
                                      }`}
                                    >
                                      <Calendar className="w-2.5 h-2.5" />
                                      <span>{formatDateLabel(person.earliestDue)}</span>
                                    </span>
                                  )}
                                </div>
                                {person.bankAccount && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCopyBankAccount(person.bankAccount, person.name);
                                    }}
                                    className={`mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-mono cursor-pointer transition-colors ${bgSubtle}`}
                                    title={lang === 'en' ? 'Tap to copy account number' : 'แตะเพื่อคัดลอกเลขบัญชี'}
                                  >
                                    <BankLogo bankName={person.bankName || 'พร้อมเพย์'} size="xs" />
                                    <span className="truncate max-w-[130px]">{person.bankAccount}</span>
                                    <Copy className="w-2.5 h-2.5 shrink-0 opacity-70" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <p
                                className={`text-[10px] font-semibold ${textMuted}`}
                              >
                                {isReceivable
                                  ? t('people_filter_owed_to_me')
                                  : isPayable
                                  ? t('people_filter_i_owe')
                                  : t('people_filter_settled')}
                              </p>
                              <p className={`text-base font-semibold tabular-nums mt-0.5 ${isReceivable ? receivableText : isPayable ? payableText : textMuted}`}>
                                {isPayable ? '-' : ''}฿
                                {formatMoney(person.netBalance)}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ========================== */}
        {/* TAB 3: QR -> API SCANNER   */}
        {/* ========================== */}
        {activeTab === 'scan' && (
          <div key="tab-scan" className="space-y-5 anim-view">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Slip Uploader & QR API Status */}
              <div className="lg:col-span-5 space-y-4">
                <div className={`rounded-2xl border p-5 ${bgCard}`}>
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2">
                      <ScanLine className="w-4 h-4" />
                      <h2 className="text-sm font-semibold">แนบสลิปโอนเงิน</h2>
                    </div>
                    {apiVerifyStatus !== 'idle' && (
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          apiVerifyStatus === 'verified'
                            ? darkMode
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : apiVerifyStatus === 'error'
                            ? darkMode
                              ? 'bg-red-500/15 border-red-500/30 text-red-300'
                              : 'bg-red-50 border-red-200 text-red-700'
                            : bgSubtle
                        }`}
                      >
                        {apiVerifyStatus === 'verified'
                          ? 'ตรวจแล้ว'
                          : apiVerifyStatus === 'verifying'
                          ? 'กำลังตรวจ...'
                          : 'ตรวจไม่ผ่าน'}
                      </span>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSlipImageUpload}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    className={`w-full rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition-colors cursor-pointer relative overflow-hidden ${
                      darkMode
                        ? 'border-zinc-700 hover:border-zinc-500 bg-zinc-900/40'
                        : 'border-zinc-300 hover:border-zinc-500 bg-zinc-50/70'
                    }`}
                  >
                    {slipForm.slipPreview ? (
                      <div className="w-full relative">
                        <img
                          src={slipForm.slipPreview}
                          alt="ตัวอย่างสลิป"
                          className="max-h-72 mx-auto rounded-xl object-contain shadow-sm"
                        />
                        {slipForm.qrStatus === 'scanning' && (
                          <div className="absolute inset-0 overflow-hidden rounded-xl pointer-events-none">
                            <div className="w-full h-0.5 bg-zinc-950 dark:bg-white anim-scan-line" />
                          </div>
                        )}
                        <p className={`text-xs mt-3 font-medium ${textMuted}`}>
                          แตะเพื่อเปลี่ยนรูปสลิปใหม่
                        </p>
                      </div>
                    ) : (
                      <div className="py-8">
                        <div
                          className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto mb-3 ${bgSubtle}`}
                        >
                          <Upload className="w-5 h-5" />
                        </div>
                        <p className="text-sm font-semibold">เลือกรูปสลิปธนาคาร</p>
                        <p className={`text-xs mt-1 ${textMuted}`}>
                          รองรับสลิปทุกธนาคาร
                        </p>
                      </div>
                    )}
                  </button>

                  {/* QR Status Strip (shown only after slip upload) */}
                  {(slipForm.slipPreview || slipForm.qrStatus !== 'idle') && (
                    <div className={`mt-3.5 rounded-xl border p-3 text-xs space-y-2 ${bgSubtle}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={textMuted}>สถานะการอ่าน QR</span>
                        <span className="font-semibold">
                          {slipForm.qrStatus === 'scanning' && 'กำลังถอดรหัส QR...'}
                          {slipForm.qrStatus === 'success' && 'อ่าน QR สำเร็จ'}
                          {slipForm.qrStatus === 'not_found' && 'ไม่พบ QR บนภาพ'}
                          {slipForm.qrStatus === 'unsupported' && 'โหลดตัวอ่าน QR ไม่สำเร็จ'}
                        </span>
                      </div>
                      {slipForm.qrRef && (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800">
                          <span className={textMuted}>เลขอ้างอิง</span>
                          <span className="font-mono text-[11px] font-semibold truncate max-w-[200px]">
                            {slipForm.qrRef}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Slip API Verification Panel (Admin-only when slip is uploaded or verified) */}
                  {isLoggedInAdmin && (slipForm.slipPreview || apiVerifyStatus !== 'idle' || slipForm.qrRaw) && (
                    <div className={`mt-2.5 rounded-xl border p-3 text-xs space-y-2 ${bgSubtle}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold flex items-center gap-1.5">
                          <ShieldCheck className={`w-4 h-4 shrink-0 ${darkMode ? 'text-blue-400' : 'text-[#1D4ED8]'}`} />
                          ตรวจข้อมูลจากธนาคาร
                        </span>
                        <span className={`text-[11px] font-semibold ${textMuted}`}>
                          {apiVerifyStatus === 'verified'
                            ? 'ตรวจแล้ว'
                            : apiVerifyStatus === 'verifying'
                            ? 'กำลังตรวจ...'
                            : apiVerifyStatus === 'error'
                            ? 'ตรวจไม่ผ่าน'
                            : 'รอตรวจ'}
                        </span>
                      </div>

                      {apiVerifyMessage && (
                        <p className={`text-[11px] leading-relaxed ${textMuted}`}>
                          {apiVerifyMessage}
                        </p>
                      )}

                      {slipForm.qrRaw && (
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => runSlipApiVerification()}
                            disabled={apiVerifyStatus === 'verifying'}
                            className={`min-h-[34px] px-3 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${btnPrimary}`}
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                apiVerifyStatus === 'verifying' ? 'animate-spin' : ''
                              }`}
                            />
                            <span>ตรวจกับธนาคารอีกครั้ง</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Single Manual Entry Toggle when no slip is uploaded */}
                  {!slipForm.slipPreview && !showManualSlipForm && (
                    <button
                      type="button"
                      onClick={() => setShowManualSlipForm(true)}
                      className={`mt-3 w-full min-h-[40px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${bgSubtle}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'en'
                          ? 'Record Cash / No Bank Slip'
                          : 'บันทึกรายการเงินสด / ไม่มีสลิปธนาคาร'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Recent Scanned Slips when idle, or Extracted Summary / Manual Form */}
              {!slipForm.slipPreview &&
              !showManualSlipForm &&
              !slipForm.amount &&
              !slipForm.recipientName &&
              slipForm.qrStatus === 'idle' ? (
                <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-4 ${bgCard}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                      <h3 className="text-sm font-semibold">
                        {lang === 'en' ? 'Recent Bank Slip Records' : 'สลิปธนาคารที่บันทึกล่าสุด'}
                      </h3>
                    </div>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${bgSubtle}`}>
                      {transactions.filter((tx) => tx.qrRef || tx.slipImage || tx.bankName).length}{' '}
                      {lang === 'en' ? 'slips' : 'รายการ'}
                    </span>
                  </div>

                  {(() => {
                    const recentSlips = transactions
                      .filter((tx) => tx.qrRef || tx.slipImage || tx.bankName)
                      .slice(0, 5);
                    if (recentSlips.length === 0) {
                      return (
                        <div className={`rounded-xl border p-6 text-center ${bgSubtle}`}>
                          <p className="text-xs font-semibold">
                            {lang === 'en' ? 'No scanned slips yet' : 'ยังไม่มีประวัติการสแกนสลิป'}
                          </p>
                          <p className={`text-[11px] mt-1 ${textMuted}`}>
                            {lang === 'en'
                              ? 'Upload a Thai bank e-Slip on the left to auto-verify QR reference and detect duplicates.'
                              : 'อัปโหลดรูปสลิปธนาคารด้านซ้าย ระบบจะอ่าน QR อ้างอิง ตรวจสลิปซ้ำ และลงบัญชีอัตโนมัติ'}
                          </p>
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-2">
                        {recentSlips.map((tx) => {
                          const isOut =
                            tx.type === 'transfer_out' ||
                            tx.type === 'debt_they_owe' ||
                            tx.type === 'offset_we_pay';
                          return (
                            <button
                              key={tx.id}
                              type="button"
                              onClick={() => setViewingTx(tx)}
                              className={`w-full rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${bgSubtle}`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold truncate">{tx.personName}</p>
                                <p className={`text-[11px] truncate flex items-center gap-1.5 mt-0.5 ${textMuted}`}>
                                  {tx.bankName && <BankLogo bankName={tx.bankName} size="xs" />}
                                  <span>{tx.bankName || (lang === 'en' ? 'Bank Transfer' : 'โอนธนาคาร')}</span>
                                  <span>·</span>
                                  <span>{formatDateLabel(tx.date)}</span>
                                  {tx.qrRef && <span className="font-mono">· {String(tx.qrRef).slice(-8)}</span>}
                                </p>
                              </div>
                              <span
                                className={`text-xs font-bold tabular-nums shrink-0 ${
                                  isOut ? payableText : receivableText
                                }`}
                              >
                                {isOut ? '' : '-'}฿{formatMoney(tx.amount)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              ) : slipForm.slipPreview && !showManualSlipForm && slipForm.amount && slipOwnerCheck.counterparty ? (
                /* Summary Card + Confirm Button after Slip is Read */
                <div className={`lg:col-span-7 rounded-[22px] border p-5 sm:p-6 space-y-4 anim-view ${bgCard}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold tracking-tight">สรุปข้อมูลจากสลิป</h3>
                      <p className={`text-xs mt-0.5 ${textMuted}`}>ตรวจสอบความถูกต้องแล้วกดยืนยันเพื่อบันทึก</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowManualSlipForm(true)}
                      className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${bgSubtle}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>แก้ไข</span>
                    </button>
                  </div>

                  <div className={`rounded-2xl border p-4 space-y-2.5 text-sm ${bgSubtle}`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs ${textMuted}`}>ประเภท</span>
                      <span className={`font-semibold ${slipForm.direction === 'transfer_out' ? payableText : receivableText}`}>
                        {slipForm.direction === 'transfer_out' ? 'เราโอนออกให้คนอื่น' : 'คนอื่นโอนเข้ามาให้'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs ${textMuted}`}>คู่รายการ</span>
                      <span className="font-semibold">{slipOwnerCheck.counterparty}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs ${textMuted}`}>ยอดเงิน</span>
                      <span className="text-lg font-semibold tabular-nums">
                        ฿{formatMoney(slipForm.amount)}
                      </span>
                    </div>
                    {slipForm.bankName && (
                      <div className="flex items-center justify-between">
                        <span className={`text-xs ${textMuted}`}>ธนาคาร</span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-xs">
                          <BankLogo bankName={slipForm.bankName} size="xs" />
                          <span>{slipForm.bankName}</span>
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className={`text-xs ${textMuted}`}>วันเวลา</span>
                      <span className="text-xs font-medium tabular-nums">
                        {formatThaiDateLabel(slipForm.date)} · {slipForm.time}
                      </span>
                    </div>
                  </div>

                  {slipOwnerCheck.needsProxy && !slipForm.isProxyConfirmed && (
                    <div className={`rounded-2xl border p-3.5 space-y-2 ${bgSubtle}`}>
                      <p className="text-xs font-semibold">ไม่พบชื่อ {OWNER_NAME} บนสลิปนี้</p>
                      <button
                        type="button"
                        onClick={() => setSlipForm((p) => ({ ...p, isProxyConfirmed: true }))}
                        className={`w-full min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
                      >
                        ยืนยันว่าบัญชีนี้โอนผ่านบัญชีคนอื่นแทนให้
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSaveSlip} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
                          บันทึกเข้าในรายชื่อของ
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setPersonPickerSearch('');
                            setPersonPickerContext('slip');
                          }}
                          className={`w-full min-h-[38px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 text-left cursor-pointer transition-all hover:border-blue-500/60 ${inputCls}`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Users className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                            <span className="truncate">
                              {slipForm.targetPersonName
                                ? `${slipForm.targetPersonName}${ledgerSummary.peopleByName[slipForm.targetPersonName]?.nickname ? ` (${ledgerSummary.peopleByName[slipForm.targetPersonName].nickname})` : ''}`
                                : `ใช้ชื่อตามสลิป (${stripNamePrefix(slipForm.direction === 'transfer_in' ? slipForm.senderName : slipForm.recipientName) || 'รายชื่อใหม่'})`}
                            </span>
                          </span>
                          <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${textMuted}`} />
                        </button>
                      </div>
                      <div>
                        <label className={`block text-[11px] font-semibold mb-1 ${textMuted}`}>
                          ช่องทางชำระ
                        </label>
                        <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${bgSubtle}`}>
                          <button
                            type="button"
                            onClick={() => setSlipForm((p) => ({ ...p, paymentMethod: 'transfer' }))}
                            className={`min-h-[30px] rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                              slipForm.paymentMethod !== 'cash' ? pillActive : textMuted
                            }`}
                          >
                            <Building2 className="w-3 h-3" />
                            <span>โอนเงิน</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSlipForm((p) => ({ ...p, paymentMethod: 'cash' }))}
                            className={`min-h-[30px] rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                              slipForm.paymentMethod === 'cash' ? pillActive : textMuted
                            }`}
                          >
                            <Banknote className="w-3 h-3" />
                            <span>เงินสด</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingSlip}
                      aria-busy={isSavingSlip}
                      className={`w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                        isSavingSlip ? 'opacity-85 cursor-not-allowed' : 'cursor-pointer'
                      } ${btnPrimary}`}
                    >
                      {isSavingSlip ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>กำลังบันทึกรายการ...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>ยืนยันและบันทึก</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              ) : (
              /* Full Slip Details Form (Manual or Edit Mode) */
              <form
                onSubmit={handleSaveSlip}
                className={`lg:col-span-7 rounded-[26px] border p-5 sm:p-6 space-y-4 anim-view ${bgCard}`}
              >
                <div>
                  <label className={`block text-xs font-semibold mb-2 ${textMuted}`}>
                    ประเภทรายการโอน
                  </label>
                  <div
                    className={`relative grid grid-cols-2 p-1.5 rounded-2xl border ${bgSubtle}`}
                  >
                    {/* Gliding Sliding Pill */}
                    <div
                      aria-hidden="true"
                      className="absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-6px)] pointer-events-none sliding-pill"
                      style={{
                        transform: `translateX(${
                          slipForm.direction === 'transfer_in' ? '100%' : '0%'
                        })`,
                      }}
                    >
                      <div
                        className={`w-full h-full rounded-xl shadow-sm transition-colors duration-200 ${
                          slipForm.direction === 'transfer_in'
                            ? 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-600/25'
                            : 'bg-gradient-to-r from-rose-600 to-red-600 shadow-rose-600/25'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSlipDirectionChange('transfer_out')}
                      className={`relative z-10 min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer ${
slipForm.direction === 'transfer_out' ? 'text-white' : textMuted
                      }`}
                    >
                      <ArrowUpRight className="w-4 h-4" />
                      <span>เราโอนออกให้คนอื่น</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSlipDirectionChange('transfer_in')}
                      className={`relative z-10 min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer ${
slipForm.direction === 'transfer_in' ? 'text-white' : textMuted
                      }`}
                    >
                      <ArrowDownLeft className="w-4 h-4" />
                      <span>คนอื่นโอนเข้ามาให้</span>
                    </button>
                  </div>
                </div>

                {/* Sender & Recipient with Live Name Autocomplete */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="relative min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      ชื่อบัญชีผู้โอน
                    </label>
                    <div className="relative">
                      <User
                        className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`}
                      />
                      <input
                        type="text"
                        value={slipForm.senderName}
                        onFocus={() => setActiveSuggestField('slip_sender')}
                        onBlur={() => setTimeout(() => setActiveSuggestField((f) => (f === 'slip_sender' ? null : f)), 160)}
                        onChange={(e) => handleSlipCounterpartyChange('senderName', e.target.value)}
                        placeholder="ระบุชื่อผู้โอน"
                        className={`w-full min-w-0 pl-8 pr-2.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-all ${inputCls}`}
                      />
                    </div>
                    {activeSuggestField === 'slip_sender' &&
                      getNameSuggestions(slipForm.senderName, true).length > 0 && (
                        <div
                          className={`absolute left-0 right-0 mt-1 z-40 rounded-xl border shadow-xl overflow-hidden anim-dropdown ${
                            darkMode ? 'bg-[#151519] border-zinc-700' : 'bg-white border-zinc-200'
                          }`}
                        >
                          <div className="max-h-44 overflow-y-auto p-1 space-y-0.5">
                            {getNameSuggestions(slipForm.senderName, true).map((item) => (
                              <button
                                key={`sender-${item.name}`}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSlipCounterpartyChange('senderName', item.name);
                                  setActiveSuggestField(null);
                                }}
                                className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                                  darkMode ? 'hover:bg-zinc-800 text-zinc-100' : 'hover:bg-zinc-100 text-zinc-900'
                                }`}
                              >
                                <span className="truncate font-medium">{item.name}</span>
                                {item.nickname && (
                                  <span className={`text-[10px] shrink-0 ${textMuted}`}>
                                    {item.nickname}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>

                  <div className="relative min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      ชื่อบัญชีปลายทาง
                    </label>
                    <div className="relative">
                      <User
                        className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`}
                      />
                      <input
                        type="text"
                        value={slipForm.recipientName}
                        onFocus={() => setActiveSuggestField('slip_recipient')}
                        onBlur={() => setTimeout(() => setActiveSuggestField((f) => (f === 'slip_recipient' ? null : f)), 160)}
                        onChange={(e) =>
                          handleSlipCounterpartyChange('recipientName', e.target.value)
                        }
                        placeholder="ระบุชื่อปลายทาง"
                        className={`w-full min-w-0 pl-8 pr-2.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-all ${inputCls}`}
                      />
                    </div>
                    {activeSuggestField === 'slip_recipient' &&
                      getNameSuggestions(slipForm.recipientName, true).length > 0 && (
                        <div
                          className={`absolute left-0 right-0 mt-1 z-40 rounded-xl border shadow-xl overflow-hidden anim-dropdown ${
                            darkMode ? 'bg-[#151519] border-zinc-700' : 'bg-white border-zinc-200'
                          }`}
                        >
                          <div className="max-h-44 overflow-y-auto p-1 space-y-0.5">
                            {getNameSuggestions(slipForm.recipientName, true).map((item) => (
                              <button
                                key={`recip-${item.name}`}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSlipCounterpartyChange('recipientName', item.name);
                                  setActiveSuggestField(null);
                                }}
                                className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                                  darkMode ? 'hover:bg-zinc-800 text-zinc-100' : 'hover:bg-zinc-100 text-zinc-900'
                                }`}
                              >
                                <span className="truncate font-medium">{item.name}</span>
                                {item.nickname && (
                                  <span className={`text-[10px] shrink-0 ${textMuted}`}>
                                    {item.nickname}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                </div>

                <datalist id="known-people-datalist">
                  {ledgerSummary.peopleList.map((p) => (
                    <option key={p.name} value={p.name} />
                  ))}
                </datalist>

                {/* Owner Account Guard & Proxy Confirmation */}
                {slipOwnerCheck.needsProxy && (
                  <div
                    className={`rounded-2xl border p-4 space-y-3 ${
                      slipForm.isProxyConfirmed
                        ? darkMode
                          ? 'bg-zinc-900 border-zinc-600'
                          : 'bg-zinc-100 border-zinc-400'
                        : darkMode
                        ? 'bg-zinc-900/90 border-zinc-700'
                        : 'bg-zinc-50 border-zinc-300'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                      <div className="text-xs leading-relaxed">
                        <p className="font-semibold">
                          ชื่อบัญชีไม่ตรงกับเจ้าของระบบ ({OWNER_NAME})
                        </p>
                        <p className={textMuted}>
                          {slipForm.direction === 'transfer_in'
                            ? `สลิปนี้โอนเข้าบัญชี "${slipOwnerCheck.proxyAccount}" ซึ่งไม่ใช่ "${OWNER_NAME}"`
                            : `สลิปนี้โอนออกจากบัญชี "${slipOwnerCheck.proxyAccount}" ซึ่งไม่ใช่ "${OWNER_NAME}"`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSlipForm((prev) => ({
                          ...prev,
                          isProxyConfirmed: !prev.isProxyConfirmed,
                        }))
                      }
                      className={`w-full min-h-[44px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        slipForm.isProxyConfirmed
                          ? darkMode
                            ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                            : 'bg-zinc-950 text-white border-zinc-950'
                          : darkMode
                          ? 'bg-zinc-950 text-zinc-100 border-zinc-700 hover:bg-zinc-800'
                          : 'bg-white text-zinc-950 border-zinc-300 hover:bg-zinc-100'
                      }`}
                    >
                      {slipForm.isProxyConfirmed ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>ยืนยันแล้ว: บัญชีนี้โอนแทนให้ {OWNER_NAME}</span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-4 h-4" />
                          <span>ยืนยันสำหรับเจ้าของ: บัญชีนี้โอนแทนให้</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Amount & Ref ID (compact pair) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      ยอดเงิน (บาท)
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      enterKeyHint="done"
                      step="0.01"
                      min="0"
                      value={slipForm.amount}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                      }}
                      onChange={(e) => setSlipForm((p) => ({ ...p, amount: e.target.value }))}
                      placeholder="0.00"
                      className={`w-full min-w-0 max-w-full box-border px-3 py-2.5 rounded-xl border text-sm font-semibold tabular-nums outline-none transition-all ${inputCls}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      เลขอ้างอิง (Ref)
                    </label>
                    <div className="relative">
                      <Receipt
                        className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`}
                      />
                      <input
                        type="text"
                        value={slipForm.qrRef}
                        onChange={(e) => setSlipForm((p) => ({ ...p, qrRef: e.target.value }))}
                        placeholder="จาก QR"
                        className={`w-full min-w-0 pl-8 pr-2.5 py-2.5 rounded-xl border text-xs sm:text-sm font-mono outline-none transition-all ${inputCls}`}
                      />
                    </div>
                  </div>
                </div>

                {/* Date & Time (compact pair, iOS-safe) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0 overflow-hidden">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      วันที่โอน
                    </label>
                    <input
                      type="date"
                      value={slipForm.date}
                      onChange={(e) => setSlipForm((p) => ({ ...p, date: e.target.value }))}
                      className={`w-full min-w-0 max-w-full box-border appearance-none px-2.5 py-2.5 rounded-xl border text-xs sm:text-sm tabular-nums outline-none transition-all ${inputCls}`}
                    />
                  </div>
                  <div className="min-w-0 overflow-hidden">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      เวลาโอน
                    </label>
                    <input
                      type="time"
                      value={slipForm.time}
                      onChange={(e) => setSlipForm((p) => ({ ...p, time: e.target.value }))}
                      className={`w-full min-w-0 max-w-full box-border appearance-none px-2.5 py-2.5 rounded-xl border text-xs sm:text-sm tabular-nums outline-none transition-all ${inputCls}`}
                    />
                  </div>
                </div>

                {/* Searchable Animated Dropdown for All 28 Real Thai Banks */}
                <div ref={bankDropdownRef} className="relative">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    ธนาคาร (เรียงตามความนิยมในไทย)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setBankDropdownOpen((o) => !o);
                      setBankSearch('');
                    }}
                    className={`w-full min-h-[42px] px-3 py-2.5 rounded-xl border text-sm text-left flex items-center justify-between gap-2 outline-none transition-all cursor-pointer ${inputCls}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {slipForm.bankName ? (
                        <BankLogo bankName={slipForm.bankName} size="sm" />
                      ) : (
                        <Building2 className={`w-4 h-4 shrink-0 ${textMuted}`} />
                      )}
                      <span className={`truncate ${slipForm.bankName ? '' : textMuted}`}>
                        {slipForm.bankName || 'เลือกธนาคาร...'}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform duration-150 ${textMuted} ${
                        bankDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {bankDropdownOpen && (
                    <div
                      className={`absolute left-0 right-0 mt-1.5 z-40 rounded-2xl border shadow-2xl overflow-hidden anim-dropdown ${
                        darkMode
                          ? 'bg-[#151519] border-zinc-700/90'
                          : 'bg-white border-zinc-200/95'
                      }`}
                    >
                      <div
                        className={`p-2.5 border-b ${
                          darkMode ? 'border-zinc-800' : 'border-zinc-200/80'
                        }`}
                      >
                        <div className="relative">
                          <Search
                            className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`}
                          />
                          <input
                            type="text"
                            value={bankSearch}
                            onChange={(e) => setBankSearch(e.target.value)}
                            placeholder="ค้นหาชื่อธนาคาร หรือตัวย่อ (KBANK, SCB...)"
                            autoFocus
                            className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs outline-none ${inputCls}`}
                          />
                        </div>
                      </div>
                      <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                        {filteredThaiBanks.length === 0 ? (
                          <p className={`text-xs text-center py-4 ${textMuted}`}>
                            ไม่พบธนาคารที่ค้นหา
                          </p>
                        ) : (
                          filteredThaiBanks.map((bank) => {
                            const selected = slipForm.bankName === bank.name;
                            return (
                              <button
                                key={`${bank.code}-${bank.abbr}`}
                                type="button"
                                onClick={() => {
                                  setSlipForm((p) => ({ ...p, bankName: bank.name }));
                                  setBankDropdownOpen(false);
                                }}
                                className={`w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  selected
                                    ? darkMode
                                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                                      : 'bg-zinc-950 text-white font-semibold'
                                    : darkMode
                                    ? 'hover:bg-zinc-800/80 text-zinc-200'
                                    : 'hover:bg-zinc-100 text-zinc-800'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <BankLogo bankObj={bank} size="md" />
                                  <span className="truncate">{bank.name}</span>
                                </div>
                                {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Nickname & Note (compact pair) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      ชื่อเล่นอีกฝ่าย
                    </label>
                    <div className="relative">
                      <Tag
                        className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`}
                      />
                      <input
                        type="text"
                        value={slipForm.nickname}
                        onChange={(e) => setSlipForm((p) => ({ ...p, nickname: e.target.value }))}
                        placeholder="ระบุชื่อเล่นอีกฝ่าย"
                        className={`w-full min-w-0 pl-8 pr-2.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-all ${inputCls}`}
                      />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      หมายเหตุ
                    </label>
                    <div className="relative">
                      <FileText
                        className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${textMuted}`}
                      />
                      <input
                        type="text"
                        value={slipForm.note}
                        onChange={(e) => setSlipForm((p) => ({ ...p, note: e.target.value }))}
                        placeholder="ระบุหมายเหตุ"
                        className={`w-full min-w-0 pl-8 pr-2.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-all ${inputCls}`}
                      />
                    </div>
                  </div>
                </div>

                {/* Target Person Override & Payment Method (Transfer vs Cash) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      บันทึกเข้าในรายชื่อของ (กันสร้างชื่อซ้ำ)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setPersonPickerSearch('');
                        setPersonPickerContext('slip');
                      }}
                      className={`w-full min-w-0 min-h-[42px] px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 text-left cursor-pointer transition-all hover:border-blue-500/60 ${inputCls}`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Users className="w-4 h-4 text-blue-500 shrink-0" />
                        <span className="truncate">
                          {slipForm.targetPersonName
                            ? `${slipForm.targetPersonName}${ledgerSummary.peopleByName[slipForm.targetPersonName]?.nickname ? ` (${ledgerSummary.peopleByName[slipForm.targetPersonName].nickname})` : ''}`
                            : `ใช้ชื่อตามช่องด้านบน (${stripNamePrefix(slipForm.direction === 'transfer_in' ? slipForm.senderName : slipForm.recipientName) || 'สร้างรายชื่อใหม่'})`}
                        </span>
                      </span>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                    </button>
                  </div>
                  <div className="min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      ช่องทางชำระเงิน
                    </label>
                    <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${bgSubtle}`}>
                      <button
                        type="button"
                        onClick={() => setSlipForm((p) => ({ ...p, paymentMethod: 'transfer' }))}
                        className={`min-h-[34px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                          slipForm.paymentMethod !== 'cash' ? pillActive : textMuted
                        }`}
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>โอนเงิน</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlipForm((p) => ({ ...p, paymentMethod: 'cash' }))}
                        className={`min-h-[34px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                          slipForm.paymentMethod === 'cash' ? pillActive : textMuted
                        }`}
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>เงินสด</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Balance Impact Preview */}
                {slipImpactPreview && (
                  <div className={`rounded-2xl border p-4 space-y-2 ${bgSubtle}`}>
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-medium ${textMuted}`}>
                        ผลกระทบยอดหนี้ของ {slipImpactPreview.person}
                      </span>
                      <div className="flex items-center gap-1.5 font-semibold tabular-nums">
                        <span>
                          {slipImpactPreview.currentBal < 0 ? '-' : ''}฿
                          {formatMoney(slipImpactPreview.currentBal)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span>
                          {slipImpactPreview.nextBal < 0 ? '-' : ''}฿
                          {formatMoney(slipImpactPreview.nextBal)}
                        </span>
                      </div>
                    </div>
                    <p className={`text-xs ${textMuted}`}>{slipImpactPreview.explanation}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSavingSlip}
                  aria-busy={isSavingSlip}
                  className={`w-full min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                    isSavingSlip
                      ? darkMode
                        ? 'bg-zinc-200/80 text-zinc-900 cursor-not-allowed opacity-90'
                        : 'bg-zinc-900/85 text-white cursor-not-allowed opacity-90'
                      : `cursor-pointer ${btnPrimary}`
                  }`}
                >
                  {isSavingSlip ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>กำลังบันทึกรายการ...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>บันทึกรายการและอัปเดตยอดหนี้</span>
                    </>
                  )}
                </button>
              </form>
              )}
            </div>
          </div>
        )}

        {/* ========================== */}
        {/* TAB: BAR BILL SPLITTER     */}
        {/* ========================== */}
        {activeTab === 'bar' && (
          <BarSplitTab
            barSplits={barSplits}
            setBarSplits={setBarSplits}
            ownerName={OWNER_NAME}
            ownerQrImage={ownerQrImage}
            onOpenOwnerQrModal={() => setShowOwnerQrModal(true)}
            darkMode={darkMode}
            bgCard={bgCard}
            bgModal={bgModal}
            bgSubtle={bgSubtle}
            textMuted={textMuted}
            inputCls={inputCls}
            btnPrimary={btnPrimary}
            pillActive={pillActive}
            formatMoney={formatMoney}
            formatThaiDateLabel={formatDateLabel}
            getTodayDate={getTodayDate}
            showToastMessage={showToastMessage}
            lang={lang}
          />
        )}

        {/* ========================== */}
        {/* TAB: MONTHLY SUBSCRIPTIONS */}
        {/* ========================== */}
        {activeTab === 'subscriptions' && (
          <SubscriptionsTab
            subscriptions={subscriptions}
            setSubscriptions={setSubscriptions}
            peopleList={ledgerSummary.peopleList}
            onManualRecordMonth={handleManualRecordSubscriptionMonth}
            darkMode={darkMode}
            bgCard={bgCard}
            bgModal={bgModal}
            bgSubtle={bgSubtle}
            textMuted={textMuted}
            inputCls={inputCls}
            btnPrimary={btnPrimary}
            pillActive={pillActive}
            formatMoney={formatMoney}
            formatDateLabel={formatDateLabel}
            showToastMessage={showToastMessage}
            lang={lang}
          />
        )}

        {/* ========================== */}
        {/* TAB: ADMIN CONSOLE         */}
        {/* ========================== */}
        {activeTab === 'admin' && isLoggedInAdmin && (
          <AdminPanel
            adminUser={loggedInOwnerObj}
            adminPassword={loggedInPassword || loggedInOwnerObj.password || loggedInOwnerObj.pin || ''}
            owners={owners}
            onRefreshOwners={(nextList) => saveOwnersList(ensureBuiltInOwners(nextList))}
            onManageUserLedger={(user) => {
              setSelectedPerson(null);
              setSettingsSection(null);
              setAdminManagingOwnerId(user.id === loggedInOwnerId ? null : user.id);
              setActiveTab('dashboard');
              showToastMessage(
                lang === 'en' ? `Viewing "${user.name}"` : `กำลังดูข้อมูลของ "${user.name}"`,
                'success'
              );
            }}
            darkMode={darkMode}
            bgCard={bgCard}
            bgModal={bgModal}
            bgSubtle={bgSubtle}
            textMuted={textMuted}
            inputCls={inputCls}
            btnPrimary={btnPrimary}
            pillActive={pillActive}
            formatMoney={formatMoney}
            formatThaiDateLabel={formatDateLabel}
            showToastMessage={showToastMessage}
            receivableText={receivableText}
            payableText={payableText}
            getStorageKeyForOwner={getStorageKeyForOwner}
          />
        )}

        {/* ========================== */}
        {/* TAB 4: GROUPED HISTORY     */}
        {/* ========================== */}
        {activeTab === 'history' && (
          <div key="tab-history" className="space-y-4 anim-view">
            <div className={`rounded-[22px] border p-4 sm:p-5 space-y-3 ${bgCard}`}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center justify-between lg:justify-start gap-2.5 flex-wrap">
                  <h2 className="text-base font-semibold tracking-tight">{t('history_title')}</h2>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleExportCsvReport(transactions, 'ledger-history')}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${bgSubtle}`}
                      title={lang === 'en' ? 'Export CSV / Excel' : 'ส่งออกรายงานบัญชี CSV / Excel'}
                    >
                      <Download className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                      <span>{lang === 'en' ? 'Export CSV' : 'ส่งออก CSV'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAuditLogModal(true)}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${bgSubtle}`}
                      title={lang === 'en' ? 'View Audit Trail' : 'ดูประวัติการแก้ไขตรวจสอบย้อนหลัง (Audit Log)'}
                    >
                      <ClipboardList className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                      <span>
                        {lang === 'en' ? 'Audit Log' : 'ประวัติตรวจสอบ'}
                        {auditLogs.length > 0 ? ` (${auditLogs.length})` : ''}
                      </span>
                    </button>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setHistorySearch(historySearchInput);
                    }}
                    className="relative flex-1 sm:w-56"
                  >
                    <button
                      type="submit"
                      aria-label={lang === 'en' ? 'Search' : 'ค้นหา'}
                      className={`absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted}`}
                    >
                      <Search className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={historySearchInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHistorySearchInput(val);
                        if (val === '') setHistorySearch('');
                      }}
                      enterKeyHint="search"
                      placeholder={t('history_search_placeholder')}
                      className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                    />
                    {historySearchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistorySearchInput('');
                          setHistorySearch('');
                        }}
                        className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted}`}
                        aria-label={lang === 'en' ? 'Clear search' : 'ล้างคำค้นหา'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </form>
                  <div className="grid grid-cols-3 sm:flex items-center gap-2">
                    <select
                      value={historySort}
                      onChange={(e) => setHistorySort(e.target.value)}
                      className={`w-full sm:w-auto py-2 px-2.5 sm:px-3 rounded-xl border text-xs sm:text-sm font-semibold outline-none cursor-pointer ${inputCls}`}
                      aria-label={lang === 'en' ? 'Sort history' : 'เรียงลำดับประวัติ'}
                    >
                      <option value="latest">{t('sort_latest')}</option>
                      <option value="az">{t('sort_az')}</option>
                      <option value="za">{t('sort_za')}</option>
                      <option value="newest">{t('sort_newest')}</option>
                      <option value="oldest">{t('sort_oldest')}</option>
                    </select>
                    <select
                      value={historyDateRange}
                      onChange={(e) => setHistoryDateRange(e.target.value)}
                      className={`w-full sm:w-auto py-2 px-2.5 sm:px-3 rounded-xl border text-xs sm:text-sm outline-none cursor-pointer ${inputCls}`}
                      aria-label={lang === 'en' ? 'Filter by date range' : 'กรองตามช่วงวันที่'}
                    >
                      <option value="all">{t('history_range_all')}</option>
                      <option value="this_month">{t('history_range_this_month')}</option>
                      <option value="last_month">{t('history_range_last_month')}</option>
                    </select>
                    <select
                      value={historyPersonFilter}
                      onChange={(e) => setHistoryPersonFilter(e.target.value)}
                      className={`w-full sm:w-auto py-2 px-2.5 sm:px-3 rounded-xl border text-xs sm:text-sm outline-none cursor-pointer ${inputCls}`}
                      aria-label={lang === 'en' ? 'Filter by person' : 'กรองตามรายชื่อ'}
                    >
                      <option value="all">{t('history_everyone')}</option>
                      {ledgerSummary.peopleList.map((p) => (
                        <option key={p.name} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 no-scrollbar">
                {[
                  { id: 'all', label: t('history_filter_all') },
                  { id: 'transfer_out', label: t('history_filter_out') },
                  { id: 'transfer_in', label: t('history_filter_in') },
                  { id: 'debt', label: t('history_filter_debt') },
                  ...(transactions.some((tx) => tx.isProxy)
                    ? [{ id: 'proxy', label: t('history_filter_proxy') }]
                    : []),
                ].map((f) => {
                  const active = historyFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setHistoryFilter(f.id)}
                      className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active ? pillActive : bgSubtle
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {groupedHistory.length === 0 ? (
              <div className={`rounded-[22px] border p-10 text-center ${bgCard}`}>
                <p className="text-sm font-medium">{t('history_empty')}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {groupedHistory.map((group) => (
                  <div key={group.date} className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-[0.12em] flex items-center gap-1.5 ${textMuted}`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        {group.label}
                      </span>
                      <span className={`text-[11px] tabular-nums ${textMuted}`}>
                        {group.items.length} {lang === 'en' ? 'records' : 'รายการ'}
                      </span>
                    </div>

                    <div className={`rounded-[24px] border divide-y overflow-hidden ${bgCard} ${
                      darkMode ? 'divide-zinc-800/80' : 'divide-zinc-200/70'
                    }`}>
                      {group.items.map((tx) => {
                        const meta = getTypeMeta(
                          tx.type,
                          tx.isProxy,
                          tx.offsetCategory,
                          lang,
                          ledgerSummary.txContextMap?.[tx.id] || null
                        );
                        return (
                          <button
                            key={tx.id}
                            type="button"
                            onClick={() => setViewingTx(tx)}
                            className={`w-full p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                              darkMode ? 'hover:bg-zinc-900/70' : 'hover:bg-zinc-50'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                                  meta.direction === 'out'
                                    ? darkMode
                                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                      : 'bg-rose-50 text-rose-600 border-rose-200'
                                    : darkMode
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                    : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                                }`}
                              >
                                {meta.direction === 'out' ? (
                                  <ArrowUpRight className="w-4 h-4" />
                                ) : (
                                  <ArrowDownLeft className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="text-sm font-semibold truncate">{tx.personName}</p>
                                  {tx.nickname && (
                                    <span
                                      className={`text-[10px] px-1.5 py-0.5 rounded-md border ${bgSubtle}`}
                                    >
                                      {tx.nickname}
                                    </span>
                                  )}
                                  {tx.isProxy && (
                                    <span
                                      className={`text-[10px] px-1.5 py-0.5 rounded-md border font-semibold ${bgSubtle}`}
                                    >
                                      {lang === 'en' ? 'Proxy' : 'โอนแทน'}
                                    </span>
                                  )}
                                </div>
                                <p className={`text-xs flex items-center gap-1.5 flex-wrap mt-0.5 ${textMuted}`}>
                                  <span className={meta.direction === 'out' ? `font-semibold ${payableText}` : ''}>
                                    {meta.label}
                                  </span>
                                  <span>• {tx.time}</span>
                                  {(historySort === 'az' || historySort === 'za') && (
                                    <span>• {formatDateLabel(tx.date)}</span>
                                  )}
                                  {tx.bankName && (
                                    <span className="inline-flex items-center gap-1">
                                      <span>•</span>
                                      <BankLogo bankName={tx.bankName} size="xs" />
                                      <span>{tx.bankName}</span>
                                    </span>
                                  )}
                                  {tx.note && <span>• {tx.note}</span>}
                                </p>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-sm font-semibold tabular-nums">
                                {meta.direction === 'out' ? '' : '-'}฿{formatMoney(tx.amount)}
                              </p>
                              <p className={`text-[10px] font-mono tabular-nums ${textMuted}`}>
                                {accountingMaps.docIdMap[tx.id] || ''}
                                {tx.qrRef ? ` · ${tx.qrRef.slice(-6)}` : ''}
                              </p>
                              {typeof accountingMaps.runningBalanceMap[tx.id] === 'number' && (
                                <p className={`text-[10px] tabular-nums ${textMuted}`}>
                                  {lang === 'en' ? 'Bal' : 'คงเหลือ'}{' '}
                                  {accountingMaps.runningBalanceMap[tx.id] < 0 ? '-' : ''}฿
                                  {formatMoney(accountingMaps.runningBalanceMap[tx.id])}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================== */}
        {/* TAB: TRASH BIN (INLINE)    */}
        {/* ========================== */}
        {activeTab === 'trash' && (
          <div key="tab-trash" className="space-y-4 max-w-4xl anim-view">
            <div className={`rounded-[22px] border p-4 sm:p-6 ${bgCard}`}>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 mb-4 border-b border-slate-200/70 dark:border-slate-800/80">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      darkMode
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                        : 'bg-rose-50/90 border-rose-200 text-rose-600'
                    }`}
                  >
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-semibold truncate">
                      {lang === 'en' ? `Trash (${trashItems.length})` : `ถังขยะ (${trashItems.length})`}
                    </h2>
                    <p className={`text-xs leading-snug ${textMuted}`}>
                      {lang === 'en'
                        ? `Kept for ${TRASH_RETENTION_DAYS} days before permanent deletion.`
                        : `เก็บไว้ ${TRASH_RETENTION_DAYS} วันก่อนลบถาวร`}
                    </p>
                  </div>
                </div>
                {trashItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleEmptyTrash}
                    className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 cursor-pointer transition-colors ${
                      darkMode
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25'
                        : 'bg-rose-50/90 border-rose-200 text-rose-600 hover:bg-rose-100'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'Empty Trash' : 'ล้างถังขยะ'}</span>
                  </button>
                )}
              </div>

              {trashItems.length === 0 ? (
                <div className={`rounded-2xl border p-8 sm:p-12 text-center ${bgSubtle}`}>
                  <Trash2 className={`w-8 h-8 mx-auto mb-2.5 opacity-50 ${textMuted}`} />
                  <p className="text-sm font-semibold">
                    {lang === 'en' ? 'Trash is empty' : 'ถังขยะว่างเปล่า'}
                  </p>
                  <p className={`text-xs mt-1 max-w-md mx-auto ${textMuted}`}>
                    {lang === 'en'
                      ? `Deleted items stay here for ${TRASH_RETENTION_DAYS} days before permanent deletion.`
                      : `รายการที่ลบจะเก็บไว้ ${TRASH_RETENTION_DAYS} วันก่อนลบถาวร`}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {trashItems.map((item) => {
                    const isPerson = item.kind === 'person';
                    const txObj = !isPerson ? item.tx || item.data || item : null;
                    const daysLeft = getTrashDaysLeft(item.deletedAt);
                    const txPerson = txObj?.personName || item.personName || (lang === 'en' ? 'Transaction' : 'รายการ');
                    const txAmount = Number(txObj?.amount ?? item.amount ?? 0) || 0;
                    const txDate = txObj?.date || item.date || '';
                    const txNote = txObj?.note || item.note || '';
                    const title = isPerson
                      ? `${lang === 'en' ? 'Contact' : 'รายชื่อ'}: ${item.personName}`
                      : `${txPerson} · ฿${formatMoney(txAmount)}`;
                    const sub = isPerson
                      ? `${lang === 'en' ? 'History count' : 'มีประวัติ'} ${Array.isArray(item.transactions) ? item.transactions.length : 0} ${lang === 'en' ? 'records' : 'รายการ'}`
                      : `${getTypeMeta(txObj?.type, txObj?.isProxy, txObj?.offsetCategory, lang).label} · ${txDate ? formatDateLabel(txDate) : (lang === 'en' ? 'No date' : 'ไม่ระบุวันที่')}${txNote ? ` · ${txNote}` : ''}`;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${bgSubtle}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${bgCard}`}
                            >
                              {isPerson
                                ? lang === 'en'
                                  ? 'Contact'
                                  : 'รายชื่อ'
                                : lang === 'en'
                                ? 'Record'
                                : 'รายการ'}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0 tabular-nums ${
                                daysLeft <= 3
                                  ? darkMode
                                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                                    : 'bg-rose-50 border-rose-200 text-rose-700'
                                  : darkMode
                                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                  : 'bg-amber-50 border-amber-200 text-amber-700'
                              }`}
                            >
                              {lang === 'en' ? `${daysLeft}d left` : `เหลืออีก ${daysLeft} วัน`}
                            </span>
                            <p className="text-xs sm:text-sm font-semibold truncate">{title}</p>
                          </div>
                          <p className={`text-[11px] mt-1 truncate ${textMuted}`}>{sub}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                          <button
                            type="button"
                            onClick={() => handleRestoreTrashItem(item)}
                            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${btnPrimary}`}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{lang === 'en' ? 'Restore' : 'กู้คืน'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePermanentDeleteTrashItem(item.id)}
                            className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center cursor-pointer ${
                              darkMode
                                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                                : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                            }`}
                            title={lang === 'en' ? 'Delete Permanently' : 'ลบถาวร'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================== */}
        {/* TAB 5: SETTINGS CATEGORIES */}
        {/* ========================== */}
        {activeTab === 'sync' && (
          <div key={`tab-sync-${settingsSection || 'root'}`} className="space-y-4 max-w-4xl anim-view">
            {!settingsSection ? (
              /* Categorized Settings Menu (Theme Quick Switch -> Personal -> Account -> Admin-Only -> Logout) */
              <div className="space-y-5">
                {/* Inline Quick Theme Switcher (Visible to ALL users: Admin & General Users) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <h2 className={`text-xs font-semibold tracking-wide ${textMuted}`}>
                      {lang === 'en' ? 'Theme & Appearance' : 'เปลี่ยนธีม / โหมดการแสดงผล'}
                    </h2>
                  </div>
                  <div className={`rounded-2xl border p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 ${bgCard}`}>
                    {[
                      { id: 'system', icon: Monitor, label: lang === 'en' ? 'System' : 'ตามเครื่อง' },
                      { id: 'light', icon: Sun, label: lang === 'en' ? 'Light' : 'โหมดสว่าง' },
                      { id: 'dark', icon: Moon, label: lang === 'en' ? 'Dark' : 'โหมดมืด' },
                      { id: 'sunset', icon: Sunset, label: lang === 'en' ? 'Sunset' : 'พระอาทิตย์ตก' },
                    ].map((opt) => {
                      const OptIcon = opt.icon;
                      const active = themeMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => selectThemeMode(opt.id)}
                          className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                            active ? pillActive : bgSubtle
                          }`}
                        >
                          <OptIcon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {[
                  {
                    groupTitle: t('settings_group_personal'),
                    items: [
                      {
                        id: 'security',
                        icon: KeyRound,
                        title: t('settings_security_title'),
                        subtitle: t('settings_security_sub'),
                        badge: OWNER_NAME,
                        onClick: () => setSettingsSection('security'),
                      },
                    ],
                  },
                  {
                    groupTitle: t('settings_group_account'),
                    items: [
                      {
                        id: 'owner_qr',
                        icon: QrCode,
                        title: t('settings_owner_qr_title'),
                        subtitle: t('settings_owner_qr_sub'),
                        badge: ownerQrImage ? t('badge_saved') : t('badge_not_set'),
                        onClick: () => setShowOwnerQrModal(true),
                      },
                      {
                        id: 'accounts',
                        icon: CreditCard,
                        title: t('settings_accounts_title'),
                        subtitle: t('settings_accounts_sub'),
                        badge: lang === 'en' ? `${savedAccounts.length} saved` : `${savedAccounts.length} บัญชี`,
                        onClick: () => {
                          setEditingAccountId(null);
                          setAccountForm({
                            ownerLabel: OWNER_NAME,
                            bankName: 'ธนาคารกสิกรไทย (KBANK)',
                            accountNumber: '',
                            note: '',
                            isMine: true,
                          });
                          setShowAccountsModal(true);
                        },
                      },
                    ],
                  },
                  ...(isLoggedInAdmin
                    ? [
                        {
                          groupTitle: t('settings_group_admin'),
                          items: [
                            {
                              id: 'admin_console',
                              icon: ShieldCheck,
                              title: t('settings_admin_console_title'),
                              subtitle: t('settings_admin_console_sub'),
                              badge: lang === 'en' ? `${owners.length} users` : `${owners.length} บัญชี`,
                              onClick: () => setActiveTab('admin'),
                            },
                            {
                              id: 'api',
                              icon: ScanLine,
                              title: t('settings_slip_api_title'),
                              subtitle: t('settings_slip_api_sub'),
                              badge:
                                slipApiKey || slipApiUrl
                                  ? t('badge_configured')
                                  : t('badge_unconfigured'),
                              onClick: () => setSettingsSection('api'),
                            },
                            {
                              id: 'sync',
                              icon: Cloud,
                              title: t('settings_sync_title'),
                              subtitle: t('settings_sync_sub'),
                              badge:
                                autoSyncState === 'synced' || cloudUrl
                                  ? lang === 'en'
                                    ? 'Auto Sync'
                                    : 'ซิงค์อัตโนมัติ'
                                  : lang === 'en'
                                  ? 'Ready'
                                  : 'พร้อมซิงค์',
                              onClick: () => setSettingsSection('sync'),
                            },
                            {
                              id: 'line',
                              icon: MessageCircle,
                              title: t('settings_line_title'),
                              subtitle: t('settings_line_sub'),
                              badge:
                                lineChannelToken && lineTargetId
                                  ? lang === 'en'
                                    ? 'Ready'
                                    : 'พร้อมแจ้งเตือน'
                                  : lineLiffId
                                  ? lang === 'en'
                                    ? 'LIFF Ready'
                                    : 'ตั้งค่า LIFF แล้ว'
                                  : t('badge_unconfigured'),
                              onClick: () => setSettingsSection('line'),
                            },
                          ],
                        },
                      ]
                    : []),
                ].map((group) => (
                  <div key={group.groupTitle} className="space-y-2">
                    <h2 className={`px-1 text-xs font-semibold tracking-wide ${textMuted}`}>
                      {group.groupTitle}
                    </h2>
                    <div
                      className={`rounded-[22px] border overflow-hidden divide-y ${bgCard} ${
                        darkMode ? 'divide-slate-800/80' : 'divide-slate-200/80'
                      }`}
                    >
                      {group.items.map((cat) => {
                        const Icon = cat.icon;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={cat.onClick}
                            className={`w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group ${
                              darkMode ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/90'
                            }`}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${bgSubtle}`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold truncate">{cat.title}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border max-w-[140px] truncate ${
                                  cat.alertBadge
                                    ? 'bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-300 font-semibold'
                                    : bgSubtle
                                }`}
                              >
                                {cat.badge}
                              </span>
                              <ChevronRight
                                className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 ${textMuted}`}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Final Section at Bottom: ออกจากระบบ */}
                <div className="space-y-2 pt-1">
                  <h2 className={`px-1 text-xs font-semibold tracking-wide ${textMuted}`}>
                    {t('settings_group_access')}
                  </h2>
                  <div className={`rounded-[22px] border overflow-hidden ${bgCard}`}>
                    <button
                      type="button"
                      onClick={() => setShowLogoutConfirm(true)}
                      className={`w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        darkMode ? 'hover:bg-rose-500/10' : 'hover:bg-rose-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                            darkMode
                              ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                              : 'bg-rose-50 border-rose-200 text-rose-600'
                          }`}
                        >
                          <LogOut className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                            {t('btn_logout')}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-rose-500 shrink-0" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Sub-Setting Detail View */
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setSettingsSection(null)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${bgCard}`}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Back to Settings' : 'กลับไปหมวดหมู่ตั้งค่า'}</span>
                </button>

                {isLoggedInAdmin && settingsSection === 'line' && (
                  <section className={`rounded-[26px] border p-5 sm:p-6 space-y-5 max-w-2xl ${bgCard}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#06C755] text-white flex items-center justify-center shadow-sm shadow-[#06C755]/30 shrink-0">
                          <MessageCircle className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="text-sm font-semibold">LINE MINI App &amp; แจ้งเตือนผ่าน LINE</h2>
                          <p className={`text-xs ${textMuted}`}>
                            เปิดสแกนสลิปใน LINE และส่งสรุปรายการเข้าแชทอัตโนมัติ
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border shrink-0 ${
                          liffState.status === 'ready' || (lineChannelToken && lineTargetId)
                            ? darkMode
                              ? 'bg-[#06C755]/20 text-[#2ee677] border-[#06C755]/35'
                              : 'bg-[#06C755]/10 text-[#059b43] border-[#06C755]/30'
                            : bgSubtle
                        }`}
                      >
                        {liffState.inClient
                          ? 'อยู่ใน LINE แล้ว'
                          : lineChannelToken && lineTargetId
                          ? 'พร้อมแจ้งเตือน'
                          : 'รอตั้งค่า'}
                      </span>
                    </div>

                    {/* Part 1: LINE MINI App (LIFF) */}
                    <div className={`rounded-2xl border p-4 space-y-3 ${bgSubtle}`}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold">1. เชื่อมต่อ LINE MINI App (LIFF)</p>
                        <span className={`text-[10px] font-semibold ${textMuted}`}>
                          {liffState.status === 'ready'
                            ? 'เชื่อมต่อแล้ว'
                            : liffState.status === 'error'
                            ? 'LIFF ID ไม่ถูกต้อง'
                            : 'ไม่บังคับ'}
                        </span>
                      </div>
                      <div>
                        <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                          LIFF ID (จาก LINE Developers Console)
                        </label>
                        <input
                          type="text"
                          value={lineLiffId}
                          onChange={(e) => setLineLiffId(e.target.value)}
                          placeholder="เช่น 2001234567-AbCdEfGh"
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-mono outline-none ${inputCls}`}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="min-w-0">
                          <p className={`text-[10px] ${textMuted}`}>Endpoint URL สำหรับวางใน LINE MINI App</p>
                          <p className="text-xs font-mono font-semibold truncate">
                            {typeof window !== 'undefined' ? window.location.origin : 'https://test-web-three-phi.vercel.app'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const url =
                              typeof window !== 'undefined'
                                ? window.location.origin
                                : 'https://test-web-three-phi.vercel.app';
                            navigator.clipboard?.writeText(url);
                            showToastMessage('คัดลอก Endpoint URL แล้ว', 'success');
                          }}
                          className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                            darkMode ? 'bg-slate-950 border-slate-700' : 'bg-white border-slate-200'
                          }`}
                        >
                          <Copy className="w-3 h-3" />
                          <span>คัดลอก</span>
                        </button>
                      </div>
                    </div>

                    {/* Part 2: LINE Messaging API Push Notifications */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-[#06C755]" />
                          <span>2. แจ้งเตือนผ่าน LINE (Messaging API)</span>
                        </p>
                        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={lineAutoNotify}
                            onChange={(e) => setLineAutoNotify(e.target.checked)}
                            className="w-4 h-4 rounded accent-[#06C755] cursor-pointer"
                          />
                          <span>ส่งอัตโนมัติ</span>
                        </label>
                      </div>

                      <div>
                        <label className={`block text-xs font-medium mb-1.5 ${textMuted}`}>
                          Channel Access Token (Long-lived)
                        </label>
                        <input
                          type="password"
                          value={lineChannelToken}
                          onChange={(e) => setLineChannelToken(e.target.value)}
                          placeholder="วาง Channel Access Token จาก LINE OA ของคุณ"
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                        />
                      </div>

                      <div>
                        <label className={`block text-xs font-medium mb-1.5 ${textMuted}`}>
                          LINE User ID หรือ Group ID ปลายทาง
                        </label>
                        <input
                          type="text"
                          value={lineTargetId}
                          onChange={(e) => setLineTargetId(e.target.value)}
                          placeholder="เช่น Uxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-mono outline-none ${inputCls}`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            showToastMessage('บันทึกการตั้งค่า LINE เรียบร้อยแล้ว', 'success');
                          }}
                          className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${btnPrimary}`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>บันทึก</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSendingLine}
                          onClick={() =>
                            sendLineNotification({
                              mode: 'test',
                              payload: { timestamp: `${formatThaiDateLabel(getTodayDate())} ${getNowTime()}` },
                            })
                          }
                          className={`min-h-[42px] rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm shadow-[#06C755]/25 transition-all cursor-pointer ${
                            isSendingLine ? 'opacity-75 cursor-not-allowed' : ''
                          }`}
                        >
                          {isSendingLine ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>{isSendingLine ? 'กำลังส่ง...' : 'ทดสอบส่งเข้า LINE'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Concise 3-step Setup Guide */}
                    <div className={`rounded-2xl border p-4 text-[11px] space-y-1.5 leading-relaxed ${bgSubtle}`}>
                      <p className="font-semibold text-xs">วิธีตั้งค่าใน 3 ขั้นตอน</p>
                      <p className={textMuted}>1. สร้าง Channel แบบ Messaging API (หรือ LINE MINI App) ใน LINE Developers</p>
                      <p className={textMuted}>2. คัดลอก Channel Access Token และ User ID ของคุณมาวางด้านบนแล้วกด &quot;ทดสอบส่งเข้า LINE&quot;</p>
                      <p className={textMuted}>3. หากต้องการเปิดใน LINE แบบ MINI App ให้นำ Endpoint URL ด้านบนไปใส่ในเมนู LIFF แล้วนำ LIFF ID มาวาง</p>
                    </div>
                  </section>
                )}

                {isLoggedInAdmin && settingsSection === 'api' && (
                  <section className={`rounded-[26px] border p-5 sm:p-6 space-y-4 max-w-2xl ${bgCard}`}>
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center ${bgSubtle}`}
                      >
                        <QrCode className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold">ตรวจสลิปกับธนาคาร</h2>
                        <p className={`text-xs ${textMuted}`}>
                          ดึงชื่อผู้โอน ชื่อผู้รับ ยอดเงิน และเวลาตรงจากธนาคาร
                        </p>
                      </div>
                    </div>

                    {/* Primary Providers: SlipOK & EasySlip */}
                    <div className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border ${bgSubtle}`}>
                      {[
                        { id: 'slipok', label: 'SlipOK' },
                        { id: 'easyslip', label: 'EasySlip' },
                      ].map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSlipApiProvider(p.id)}
                          className={`min-h-[38px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
slipApiProvider === p.id ? pillActive : textMuted
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    {slipApiProvider !== 'easyslip' && (
                      <div>
                        <label className={`block text-xs font-medium mb-1.5 ${textMuted}`}>
                          {slipApiProvider === 'slipok'
                            ? 'ลิงก์ SlipOK (พร้อม Branch ID)'
                            : 'ลิงก์เซิร์ฟเวอร์ตรวจสลิป (HTTPS)'}
                        </label>
                        <input
                          type="url"
                          value={slipApiUrl}
                          onChange={(e) => setSlipApiUrl(e.target.value)}
                          placeholder={
                            slipApiProvider === 'slipok'
                              ? 'https://api.slipok.com/api/line/apikey/YOUR_BRANCH_ID'
                              : 'https://your-server.example.com/api/verify-slip'
                          }
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                        />
                      </div>
                    )}

                    <div>
                      <label className={`block text-xs font-medium mb-1.5 ${textMuted}`}>
                        {slipApiProvider === 'easyslip' ? 'Access Token' : 'API Key'}
                      </label>
                      <input
                        type="password"
                        value={slipApiKey}
                        onChange={(e) => setSlipApiKey(e.target.value)}
                        placeholder="วางรหัสเชื่อมต่อของคุณที่นี่ (เก็บไว้ในเครื่องเท่านั้น)"
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                      />
                    </div>

                    {/* Save & Test Buttons */}
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          showToastMessage('บันทึกการตั้งค่าตรวจสลิปเรียบร้อยแล้ว', 'success');
                        }}
                        className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${btnPrimary}`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>บันทึก</span>
                      </button>
                      <button
                        type="button"
                        disabled={isTestingApi}
                        onClick={() => {
                          if (slipApiProvider !== 'easyslip' && !slipApiUrl.trim()) {
                            showToastMessage('กรุณากรอกลิงก์ API ก่อนทดสอบ', 'error');
                            return;
                          }
                          if (!slipApiKey.trim()) {
                            showToastMessage('กรุณากรอก API Key / Token ก่อนทดสอบ', 'error');
                            return;
                          }
                          setIsTestingApi(true);
                          setTimeout(() => {
                            setIsTestingApi(false);
                            showToastMessage('รูปแบบการตั้งค่าพร้อมใช้งานแล้ว', 'success');
                          }, 600);
                        }}
                        className={`min-h-[42px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle} ${
                          isTestingApi ? 'opacity-70 cursor-not-allowed' : ''
                        }`}
                      >
                        {isTestingApi ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>{isTestingApi ? 'กำลังทดสอบ...' : 'ทดสอบ'}</span>
                      </button>
                    </div>

                    {/* Collapsible Advanced Option for Custom / Python */}
                    <div className={`pt-3 border-t ${darkMode ? 'border-zinc-800' : 'border-zinc-200/80'}`}>
                      <button
                        type="button"
                        onClick={() => setShowAdvancedApi((s) => !s)}
                        className={`w-full flex items-center justify-between text-xs font-medium cursor-pointer ${textMuted} hover:underline`}
                      >
                        <span>ขั้นสูง</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-150 ${
                            showAdvancedApi ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {showAdvancedApi && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => setSlipApiProvider('custom')}
                            className={`w-full min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                              slipApiProvider === 'custom'
                                ? darkMode
                                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                                  : 'bg-zinc-950 text-white border-zinc-950'
                                : bgSubtle
                            }`}
                          >
                            <span>ใช้เซิร์ฟเวอร์ส่วนตัว (Custom / Python)</span>
                            {slipApiProvider === 'custom' && <Check className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {isLoggedInAdmin && settingsSection === 'sync' && (
                  <section className={`rounded-[26px] border p-5 sm:p-6 space-y-4 ${bgCard}`}>
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center ${bgSubtle}`}
                      >
                        <Cloud className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold">ซิงค์และสำรองข้อมูลข้ามอุปกรณ์</h2>
                        <p className={`text-xs ${textMuted}`}>
                          เชื่อมต่อข้อมูลระหว่าง iPhone, iPad และคอมพิวเตอร์
                        </p>
                      </div>
                    </div>

                    <div
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        darkMode
                          ? 'bg-emerald-500/10 border-emerald-500/25'
                          : 'bg-emerald-50/80 border-emerald-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                            autoSyncState === 'syncing'
                              ? 'bg-blue-500 animate-pulse'
                              : autoSyncState === 'synced'
                              ? 'bg-emerald-500'
                              : 'bg-amber-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-semibold ${
                              darkMode ? 'text-emerald-200' : 'text-emerald-900'
                            }`}
                          >
                            ซิงค์อัตโนมัติ (มือถือ ↔ คอมพิวเตอร์) เปิดใช้งานแล้ว
                          </p>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              darkMode ? 'text-emerald-300/80' : 'text-emerald-800/80'
                            }`}
                          >
                            ทุกรายการที่บันทึกหรือแก้ไขจะอัปเดตข้ามเครื่องให้อัตโนมัติ ไม่ต้องตั้งค่าเพิ่ม
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={autoSyncState === 'syncing'}
                        onClick={() => pullFromBuiltInCloud(true)}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-all cursor-pointer ${btnPrimary}`}
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${autoSyncState === 'syncing' ? 'animate-spin' : ''}`}
                        />
                        <span>{autoSyncState === 'syncing' ? 'กำลังซิงค์...' : 'ซิงค์ข้อมูลตอนนี้'}</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      <label className={`block text-xs font-medium ${textMuted}`}>
                        Firebase Realtime DB / HTTPS JSON Endpoint (ทางเลือกเพิ่มเติม)
                      </label>
                      <input
                        type="url"
                        value={cloudUrl}
                        onChange={(e) => setCloudUrl(e.target.value)}
                        placeholder="https://your-project.firebaseio.com/ledger.json"
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() => handleCloudSync('push')}
                          className={`min-h-[42px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${btnPrimary}`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>ส่งขึ้น Cloud</span>
                        </button>
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() => handleCloudSync('pull')}
                          className={`min-h-[42px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle}`}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>ดึงจาก Cloud</span>
                        </button>
                      </div>
                      {cloudStatus && <p className={`text-xs ${textMuted}`}>{cloudStatus}</p>}
                    </div>

                    <div
                      className={`pt-4 border-t space-y-2.5 ${
                        darkMode ? 'border-zinc-800' : 'border-zinc-200/80'
                      }`}
                    >
                      <p className="text-xs font-semibold">รหัสซิงค์ด่วน (Sync Code) และไฟล์สำรอง JSON</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleCopySyncCode}
                          className={`min-h-[40px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle}`}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>คัดลอก Sync Code</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleExportJSON}
                          className={`min-h-[40px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle}`}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>ส่งออก JSON</span>
                        </button>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={syncCodeInput}
                          onChange={(e) => setSyncCodeInput(e.target.value)}
                          placeholder="วาง Sync Code ที่คัดลอกมาจากอีกเครื่อง..."
                          className={`flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs outline-none ${inputCls}`}
                        />
                        <button
                          type="button"
                          onClick={handleImportSyncCode}
                          className={`px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
                        >
                          นำเข้า
                        </button>
                      </div>

                      <label
                        className={`w-full min-h-[40px] rounded-xl border border-dashed text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle}`}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>นำเข้าจากไฟล์สำรอง .json</span>
                        <input
                          type="file"
                          accept="application/json"
                          onChange={handleImportJSONFile}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </section>
                )}

                {settingsSection === 'appearance' && (
                  <section className={`rounded-[26px] border p-5 sm:p-6 space-y-5 max-w-2xl ${bgCard}`}>
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${bgSubtle}`}>
                          {darkMode ? <Moon className="w-5 h-5 text-amber-400" /> : <Sun className="w-5 h-5 text-amber-500" />}
                        </div>
                        <div>
                          <h2 className="text-sm font-semibold">{t('settings_appearance_title')}</h2>
                          <p className={`text-xs ${textMuted}`}>{t('settings_appearance_sub')}</p>
                        </div>
                      </div>
                      <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${bgSubtle}`}>
                        {darkMode ? t('theme_mode_dark') : t('theme_mode_light')}
                      </span>
                    </div>

                    {/* Live Celestial Astronomy Banner: Today's Moon Phase & Thailand Sun Times */}
                    <div
                      className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${
                        darkMode
                          ? 'bg-gradient-to-br from-slate-900 via-[#0F172A] to-indigo-950/80 border-slate-800'
                          : 'bg-gradient-to-br from-amber-50/90 via-orange-50/60 to-sky-50/70 border-amber-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="shrink-0 flex items-center justify-center">
                          <MoonPhaseSvg phase={todayLunar.phase} size={56} />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-bold">
                            {lang === 'en'
                              ? `Tonight's Moon: ${todayLunar.nameEn} (${todayLunar.illumination}%)`
                              : todayLunar.isFullMoon
                              ? `คืนนี้พระจันทร์เต็มดวง (${todayLunar.illumination}%)`
                              : `ดวงจันทร์วันนี้: ${todayLunar.nameTh} (${todayLunar.illumination}%)`}
                          </p>
                          <p className={`text-[11px] ${textMuted}`}>
                            {lang === 'en'
                              ? `Thailand Sun: Sunrise ${sunTimes.sunriseText} · Sunset ${sunTimes.sunsetText}`
                              : `เวลาไทย: พระอาทิตย์ขึ้น ${sunTimes.sunriseText} น. · ตก ${sunTimes.sunsetText} น.`}
                          </p>
                          <p className={`text-[10px] ${textMuted}`}>
                            {lang === 'en'
                              ? 'Switching modes animates a sunrise or real lunar-phase moonrise in the background sky'
                              : 'สลับโหมดมืด/สว่างจะเล่นอนิเมชันพระอาทิตย์ขึ้น หรือพระจันทร์ตามดวงจริงวันนี้บนพื้นหลัง'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* 4 Theme Mode Choices */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[
                        {
                          id: 'system',
                          icon: Monitor,
                          title: t('theme_mode_system'),
                          desc: `${t('theme_system_desc')} (${
                            lang === 'en'
                              ? systemPrefersDark
                                ? 'Device: Dark'
                                : 'Device: Light'
                              : systemPrefersDark
                              ? 'เครื่องตอนนี้: มืด'
                              : 'เครื่องตอนนี้: สว่าง'
                          })`,
                        },
                        {
                          id: 'light',
                          icon: Sun,
                          title: t('theme_mode_light'),
                          desc: t('theme_light_desc'),
                        },
                        {
                          id: 'dark',
                          icon: Moon,
                          title: t('theme_mode_dark'),
                          desc: t('theme_dark_desc'),
                        },
                        {
                          id: 'sunset',
                          icon: Sunset,
                          title: t('theme_mode_sunset'),
                          desc: t('theme_sunset_desc', {
                            sunrise: sunTimes.sunriseText,
                            sunset: sunTimes.sunsetText,
                          }),
                        },
                      ].map((opt) => {
                        const OptIcon = opt.icon;
                        const active = themeMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => selectThemeMode(opt.id)}
                            className={`rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-start gap-3 ${
                              active
                                ? darkMode
                                  ? 'border-blue-500 bg-blue-500/15 ring-1 ring-blue-500/40'
                                  : 'border-blue-600 bg-blue-50/80 ring-1 ring-blue-600/25'
                                : `${bgSubtle} hover:opacity-90`
                            }`}
                          >
                            <div
                              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                                  : darkMode
                                  ? 'bg-slate-800 border-slate-700 text-slate-300'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <OptIcon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <p className="text-xs font-bold">{opt.title}</p>
                                {active && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                              </div>
                              <p className={`text-[11px] mt-1 leading-relaxed ${textMuted}`}>{opt.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {settingsSection === 'security' && (
                  <section className={`rounded-[26px] border p-5 sm:p-6 space-y-5 ${bgCard}`}>
                    {isLoggedInAdmin && (
                      <div className={`rounded-2xl border p-4 flex items-center justify-between gap-3 flex-wrap ${bgSubtle}`}>
                        <div>
                          <p className="text-xs font-semibold flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                            <span>จัดการผู้ใช้ทั้งหมด ({owners.length} บัญชี — แยกข้อมูลอิสระ)</span>
                          </p>
                          <p className={`text-[11px] mt-0.5 ${textMuted}`}>
                            กำลังดูบัญชี <span className="font-semibold">{OWNER_NAME}</span> · เพิ่ม แก้ไข หรือดูข้อมูลทุก User ได้ที่หน้าผู้ดูแลระบบ
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsSection(null);
                            setActiveTab('admin');
                          }}
                          className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${btnPrimary}`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>เปิดหน้าจัดการผู้ใช้ทั้งหมด (Admin)</span>
                        </button>
                      </div>
                    )}

                    {/* Owner Account Profile (Username / Email / Phone) */}
                    <div
                      className={`pt-4 border-t space-y-3 ${
                        darkMode ? 'border-zinc-800' : 'border-zinc-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center ${bgSubtle}`}
                        >
                          <User className="w-4 h-4" />
                        </div>
                        <div>
                          <h2 className="text-sm font-semibold">ข้อมูลบัญชีเข้าสู่ระบบ ({OWNER_NAME})</h2>
                          <p className={`text-xs ${textMuted}`}>
                            ตั้ง Username, อีเมล (สำหรับกู้คืนรหัสผ่าน) และเบอร์โทรศัพท์
                          </p>
                        </div>
                      </div>
                      <form onSubmit={handleUpdateOwnerProfile} className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                              Username
                            </label>
                            <input
                              type="text"
                              value={ownerProfileForm.username}
                              onChange={(e) =>
                                setOwnerProfileForm((p) => ({
                                  ...p,
                                  username: e.target.value.replace(/\s/g, ''),
                                }))
                              }
                              placeholder="เช่น krittaya"
                              className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                            />
                          </div>
                          <div>
                            <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                              เบอร์โทรศัพท์
                            </label>
                            <input
                              type="tel"
                              value={ownerProfileForm.phone}
                              onChange={(e) =>
                                setOwnerProfileForm((p) => ({ ...p, phone: e.target.value }))
                              }
                              placeholder="เช่น 081-234-5678"
                              className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                            />
                          </div>
                        </div>
                        <div>
                          <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                            อีเมล (ใช้รับรหัสยืนยันตอนลืมรหัสผ่าน)
                          </label>
                          <input
                            type="email"
                            value={ownerProfileForm.email}
                            onChange={(e) =>
                              setOwnerProfileForm((p) => ({ ...p, email: e.target.value }))
                            }
                            placeholder="you@example.com"
                            className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                          />
                        </div>
                        <button
                          type="submit"
                          className={`w-full min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
                        >
                          บันทึกข้อมูลบัญชี
                        </button>
                      </form>
                    </div>

                    <div
                      className={`pt-4 border-t flex items-center gap-2.5 ${
                        darkMode ? 'border-zinc-800' : 'border-zinc-200/80'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center ${bgSubtle}`}
                      >
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-semibold">เปลี่ยนรหัสผ่าน ({OWNER_NAME})</h2>
                        <p className={`text-xs ${textMuted}`}>
                          ตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร (ตัวเลขหรือตัวอักษรก็ได้)
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleChangePin} className="space-y-3">
                      <input
                        type="password"
                        value={newPinForm.current}
                        onChange={(e) =>
                          setNewPinForm((p) => ({ ...p, current: e.target.value }))
                        }
                        placeholder="รหัสผ่านเดิม"
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="password"
                          minLength={6}
                          value={newPinForm.next}
                          onChange={(e) =>
                            setNewPinForm((p) => ({ ...p, next: e.target.value }))
                          }
                          placeholder="รหัสผ่านใหม่ (6+ ตัวอักษร)"
                          className={`w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                        />
                        <input
                          type="password"
                          minLength={6}
                          value={newPinForm.confirm}
                          onChange={(e) =>
                            setNewPinForm((p) => ({ ...p, confirm: e.target.value }))
                          }
                          placeholder="ยืนยันรหัสผ่านใหม่"
                          className={`w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                        />
                      </div>
                      <button
                        type="submit"
                        className={`w-full min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
                      >
                        บันทึกรหัสผ่านใหม่
                      </button>
                    </form>

                    <div
                      className={`pt-4 border-t flex items-center justify-between gap-3 ${
                        darkMode ? 'border-zinc-800' : 'border-zinc-200/80'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold">ล้างข้อมูลทั้งหมดในเครื่อง</p>
                        <p className={`text-[11px] ${textMuted}`}>
                          ลบรายชื่อและประวัติการโอนทั้งหมดให้เริ่มต้นใหม่แบบว่างเปล่า
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowResetConfirm(true)}
                        className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${bgSubtle}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ล้างข้อมูล</span>
                      </button>
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </main>
      </div>

      {/* ========================================= */}
      {/* MOBILE SLIDE-OUT DRAWER (< 1024px ONLY)   */}
      {/* ========================================= */}
      <div
        aria-hidden={!mobileDrawerOpen}
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-250 ${
          mobileDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Outside Backdrop: tapping outside drawer slides it back out to the current page */}
        <div
          onClick={() => setMobileDrawerOpen(false)}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]"
        />

        {/* Slide-Out Left Panel */}
        <aside
          aria-label="เมนูนำทางมือถือ"
          style={{
            paddingTop: 'env(safe-area-inset-top, 0px)',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
          className={`relative h-full w-[280px] max-w-[82vw] flex flex-col border-r backdrop-blur-md shadow-2xl transition-transform duration-300 ease-out ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          } ${
            darkMode
              ? 'bg-[#0F172A]/95 border-slate-800/85 text-slate-100'
              : 'bg-white/90 border-slate-200/85 text-slate-900'
          }`}
        >
          {/* Drawer Header */}
          <div
            className={`h-16 px-4 border-b flex items-center justify-between gap-2 shrink-0 ${
              darkMode ? 'border-slate-800/90' : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${activeFestivalTheme.brandIcon}`}
              >
                <Wallet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold tracking-tight truncate">{OWNER_NAME}</p>
                <p className={`text-[10px] font-medium truncate ${textMuted}`}>
                  {isLoggedInAdmin
                    ? lang === 'en'
                      ? 'Admin Mode'
                      : 'โหมดผู้ดูแลระบบ (Admin)'
                    : t('menu_title')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${bgSubtle}`}
              aria-label={t('close_nav_aria')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Navigation Items */}
          <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badgeCount =
                item.id === 'people'
                  ? ledgerSummary.peopleList.length
                  : item.id === 'history'
                  ? transactions.length
                  : item.id === 'trash'
                  ? trashItems.length
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    handleNavClick(item.id);
                    setMobileDrawerOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isActive
                      ? activeFestivalTheme.sidebarActive
                      : darkMode
                      ? 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={isActive ? 2.25 : 1.9} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md shrink-0 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : item.id === 'trash'
                          ? 'bg-rose-500 text-white'
                          : darkMode
                          ? 'bg-slate-800 text-slate-300'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Drawer Footer */}
          <div
            className={`p-3.5 border-t shrink-0 ${
              darkMode ? 'border-slate-800/90' : 'border-slate-200/80'
            }`}
          >
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={toggleQuickTheme}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle}`}
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span className="truncate">
                  {darkMode ? t('theme_mode_light') : t('theme_mode_dark')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  setShowLogoutConfirm(true);
                }}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1.5 cursor-pointer ${
                  darkMode
                    ? 'bg-rose-500/10 border-rose-500/25 hover:bg-rose-500/20'
                    : 'bg-rose-50/80 border-rose-200 hover:bg-rose-100'
                }`}
              >
                <LogOut className="w-4 h-4" />
                <span className="truncate">{t('btn_logout')}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* ========================== */}
      {/* MODAL: MANUAL DEBT         */}
      {/* ========================== */}
      {showDebtModal && (
        <div
          onClick={() => setShowDebtModal(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] border p-5 sm:p-6 shadow-2xl anim-modal ${bgModal}`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">บันทึกหนี้</h3>
              <button
                type="button"
                onClick={() => setShowDebtModal(false)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveManualDebt}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.target?.tagName === 'INPUT') {
                  e.preventDefault();
                  e.target.blur();
                }
              }}
              className="space-y-3.5"
            >
              <div className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border ${bgSubtle}`}>
                <button
                  type="button"
                  onClick={() => setDebtForm((p) => ({ ...p, mode: 'debt_they_owe' }))}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    debtForm.mode === 'debt_they_owe'
                      ? 'bg-emerald-600 text-white'
                      : textMuted
                  }`}
                >
                  เขาติดเงินเรา
                </button>
                <button
                  type="button"
                  onClick={() => setDebtForm((p) => ({ ...p, mode: 'debt_i_owe' }))}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    debtForm.mode === 'debt_i_owe'
                      ? 'bg-rose-600 text-white'
                      : textMuted
                  }`}
                >
                  เราติดเงินเขา
                </button>
              </div>

              <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl border ${bgSubtle}`}>
                <button
                  type="button"
                  onClick={() => setDebtForm((p) => ({ ...p, paymentMethod: 'transfer' }))}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    debtForm.paymentMethod !== 'cash'
                      ? darkMode
                        ? 'bg-slate-800 text-white'
                        : 'bg-white text-slate-900 shadow-xs'
                      : textMuted
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>โอนเงิน</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDebtForm((p) => ({ ...p, paymentMethod: 'cash' }))}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    debtForm.paymentMethod === 'cash'
                      ? darkMode
                        ? 'bg-slate-800 text-white'
                        : 'bg-white text-slate-900 shadow-xs'
                      : textMuted
                  }`}
                >
                  <Banknote className="w-3.5 h-3.5" />
                  <span>เงินสด</span>
                </button>
              </div>

              {ledgerSummary.peopleList.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setPersonPickerSearch('');
                      setPersonPickerContext('debt');
                    }}
                    className={`w-full min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer hover:border-[#1D4ED8]/60 ${bgSubtle}`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Users className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                      <span className="truncate">
                        {debtForm.personName || debtForm.nickname
                          ? `${debtForm.personName || debtForm.nickname}${debtForm.personName && debtForm.nickname ? ` (${debtForm.nickname})` : ''}`
                          : `เลือกรายชื่อที่มีอยู่แล้ว (${ledgerSummary.peopleList.length} คน)`}
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 shrink-0 inline-flex items-center gap-0.5">
                      เลือกรายชื่อ
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div className="relative min-w-0">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    ชื่อจริง
                  </label>
                  <input
                    type="text"
                    value={debtForm.personName}
                    onFocus={() => setActiveSuggestField('debt_person')}
                    onBlur={() => setTimeout(() => setActiveSuggestField((f) => (f === 'debt_person' ? null : f)), 160)}
                    onChange={(e) => {
                      const val = e.target.value;
                      const existing = ledgerSummary.peopleByName[stripNamePrefix(val)];
                      setDebtForm((p) => ({
                        ...p,
                        personName: val,
                        nickname: existing?.nickname || p.nickname,
                      }));
                    }}
                    placeholder="ชื่อ-นามสกุล"
                    className={`w-full min-w-0 px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                  {activeSuggestField === 'debt_person' &&
                    getNameSuggestions(debtForm.personName, false).length > 0 && (
                      <div
                        className={`absolute left-0 right-0 mt-1 z-50 rounded-xl border shadow-xl overflow-hidden anim-dropdown ${
                          darkMode ? 'bg-[#151519] border-zinc-700' : 'bg-white border-zinc-200'
                        }`}
                      >
                        <div className="max-h-44 overflow-y-auto p-1 space-y-0.5">
                          {getNameSuggestions(debtForm.personName, false).map((item) => (
                            <button
                              key={`debt-${item.name}`}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setDebtForm((p) => ({
                                  ...p,
                                  personName: item.name,
                                  nickname: item.nickname || p.nickname,
                                }));
                                setActiveSuggestField(null);
                              }}
                              className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                                darkMode ? 'hover:bg-zinc-800 text-zinc-100' : 'hover:bg-zinc-100 text-zinc-900'
                              }`}
                            >
                              <span className="truncate font-medium">{item.name}</span>
                              {item.nickname && (
                                <span className={`text-[10px] shrink-0 ${textMuted}`}>
                                  {item.nickname}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>ชื่อเล่น</label>
                  <input
                    type="text"
                    value={debtForm.nickname}
                    onChange={(e) => setDebtForm((p) => ({ ...p, nickname: e.target.value }))}
                    placeholder="ชื่อเล่น"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>ยอดเงิน (บาท)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    enterKeyHint="done"
                    step="0.01"
                    min="0"
                    required
                    value={debtForm.amount}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    onChange={(e) => setDebtForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder="0.00"
                    className={`w-full min-w-0 max-w-full box-border px-3 py-2.5 rounded-xl border text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                  />
                </div>
                <div className="min-w-0">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>หมายเหตุ</label>
                  <input
                    type="text"
                    value={debtForm.note}
                    onChange={(e) => setDebtForm((p) => ({ ...p, note: e.target.value }))}
                    placeholder="รายละเอียด..."
                    className={`w-full min-w-0 px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowDebtAdvanced((v) => !v)}
                className={`w-full py-1.5 text-xs font-medium flex items-center justify-between cursor-pointer ${textMuted} hover:underline`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {showDebtAdvanced
                      ? 'ซ่อนวันที่และวันครบกำหนด'
                      : `ตั้งวันที่ / วันครบกำหนด (${debtForm.dueDate ? `ครบ ${formatThaiDateLabel(debtForm.dueDate)}` : 'วันนี้'})`}
                  </span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showDebtAdvanced ? 'rotate-180' : ''}`}
                />
              </button>

              {showDebtAdvanced && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="min-w-0 overflow-hidden">
                      <label className={`block text-xs font-medium mb-1 ${textMuted}`}>วันที่</label>
                      <input
                        type="date"
                        value={debtForm.date}
                        onChange={(e) => setDebtForm((p) => ({ ...p, date: e.target.value }))}
                        className={`w-full min-w-0 max-w-full box-border appearance-none px-2.5 py-2 rounded-xl border text-xs tabular-nums outline-none ${inputCls}`}
                      />
                    </div>
                    <div className="min-w-0 overflow-hidden">
                      <label className={`block text-xs font-medium mb-1 ${textMuted}`}>เวลา</label>
                      <input
                        type="time"
                        value={debtForm.time}
                        onChange={(e) => setDebtForm((p) => ({ ...p, time: e.target.value }))}
                        className={`w-full min-w-0 max-w-full box-border appearance-none px-2.5 py-2 rounded-xl border text-xs tabular-nums outline-none ${inputCls}`}
                      />
                    </div>
                  </div>

                  <div className="min-w-0 overflow-hidden">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      ครบกำหนดชำระ
                    </label>
                    <input
                      type="date"
                      min={`${new Date().getFullYear()}-01-01`}
                      max={`${new Date().getFullYear() + 1}-12-31`}
                      value={debtForm.dueDate}
                      onChange={(e) => setDebtForm((p) => ({ ...p, dueDate: e.target.value }))}
                      className={`w-full min-w-0 max-w-full box-border appearance-none px-3 py-2 rounded-xl border text-xs tabular-nums outline-none ${inputCls}`}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                className={`w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer ${btnPrimary}`}
              >
                บันทึกหนี้
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ============================================= */}
      {/* MODAL: OFFSET EXPENSE (หักค่าใช้จ่ายแทนคืนเงิน) */}
      {/* ============================================= */}
      {offsetModalPerson && (
        <div
          onClick={() => setOffsetModalPerson(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] border p-5 sm:p-6 shadow-2xl anim-modal ${bgModal}`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="min-w-0">
                <h3 className="text-base font-semibold truncate">
                  หักค่าใช้จ่ายแทนคืนเงิน · {offsetModalPerson.name}
                </h3>
                <p className={`text-xs mt-0.5 ${textMuted}`}>
                  เลือกหมวดค่าใช้จ่ายเพื่อหักลบยอดหนี้แทนการโอนคืน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOffsetModalPerson(null)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOffsetExpense} className="space-y-4">
              {/* Direction Toggle */}
              <div className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border ${bgSubtle}`}>
                <button
                  type="button"
                  onClick={() => setOffsetForm((p) => ({ ...p, mode: 'offset_repay' }))}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    offsetForm.mode === 'offset_repay'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                      : textMuted
                  }`}
                >
                  เขาจ่ายแทนคืนเรา
                </button>
                <button
                  type="button"
                  onClick={() => setOffsetForm((p) => ({ ...p, mode: 'offset_we_pay' }))}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    offsetForm.mode === 'offset_we_pay'
                      ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm'
                      : textMuted
                  }`}
                >
                  เราจ่ายแทนคืนเขา
                </button>
              </div>

              {/* 5 Offset Expense Categories */}
              <div>
                <label className={`block text-xs font-semibold mb-2 ${textMuted}`}>
                  หมวดค่าใช้จ่ายที่หักแทนเงินสด
                </label>
                <div className="flex flex-wrap gap-2">
                  {OFFSET_CATEGORIES.map((cat) => {
                    const active = offsetForm.category === cat.label;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setOffsetForm((p) => ({ ...p, category: cat.label }))}
                        className={`min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                          active ? pillActive : bgSubtle
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: active ? '#FFFFFF' : cat.color }}
                        />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Amount & Note */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    จำนวนเงินที่หัก (บาท)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    enterKeyHint="done"
                    step="0.01"
                    min="0"
                    required
                    value={offsetForm.amount}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    onChange={(e) => setOffsetForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder="0.00"
                    className={`w-full min-w-0 max-w-full box-border px-3 py-2.5 rounded-xl border text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                  />
                </div>
                <div className="min-w-0">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    หมายเหตุ (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={offsetForm.note}
                    onChange={(e) => setOffsetForm((p) => ({ ...p, note: e.target.value }))}
                    placeholder="เช่น เลี้ยงข้าว, ค่าน้ำ..."
                    className={`w-full min-w-0 px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>
              </div>

              {/* Date & Time */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0 overflow-hidden">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>วันที่</label>
                  <input
                    type="date"
                    value={offsetForm.date}
                    onChange={(e) => setOffsetForm((p) => ({ ...p, date: e.target.value }))}
                    className={`w-full min-w-0 max-w-full box-border appearance-none px-2.5 py-2.5 rounded-xl border text-xs tabular-nums outline-none ${inputCls}`}
                  />
                </div>
                <div className="min-w-0 overflow-hidden">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>เวลา</label>
                  <input
                    type="time"
                    value={offsetForm.time}
                    onChange={(e) => setOffsetForm((p) => ({ ...p, time: e.target.value }))}
                    className={`w-full min-w-0 max-w-full box-border appearance-none px-2.5 py-2.5 rounded-xl border text-xs tabular-nums outline-none ${inputCls}`}
                  />
                </div>
              </div>

              {/* Live Balance Preview */}
              {parseFloat(offsetForm.amount) > 0 && (
                <div className={`rounded-2xl border p-3.5 text-xs flex items-center justify-between ${bgSubtle}`}>
                  <span className={textMuted}>ยอดคงเหลือหลังหัก{offsetForm.category}</span>
                  <span className="font-semibold tabular-nums">
                    {(() => {
                      const amt = parseFloat(offsetForm.amount) || 0;
                      const next =
                        offsetModalPerson.netBalance +
                        (offsetForm.mode === 'offset_repay' ? -amt : amt);
                      return `${next < 0 ? '-' : ''}฿${formatMoney(next)}`;
                    })()}
                  </span>
                </div>
              )}

              <button
                type="submit"
                className={`w-full min-h-[46px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer ${btnPrimary}`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>บันทึกหัก{offsetForm.category}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: EDIT PERSON         */}
      {/* ========================== */}
      {editingPerson && (
        <div
          onClick={() => setEditingPerson(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[28px] border p-5 sm:p-6 shadow-2xl anim-modal ${bgModal}`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold truncate">{editingPerson.name}</h3>
              <button
                type="button"
                onClick={() => setEditingPerson(null)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePersonEdit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    ชื่อจริง (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={editingPerson.realName || ''}
                    onChange={(e) => setEditingPerson((p) => ({ ...p, realName: e.target.value }))}
                    placeholder="ระบุชื่อจริง..."
                    className={`w-full min-w-0 px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>
                <div className="min-w-0">
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>ชื่อเล่น</label>
                  <input
                    type="text"
                    value={editingPerson.nickname || ''}
                    onChange={(e) => setEditingPerson((p) => ({ ...p, nickname: e.target.value }))}
                    placeholder="ระบุชื่อเล่น"
                    className={`w-full min-w-0 px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      ธนาคาร (ไม่บังคับ)
                    </label>
                    <select
                      value={editingPerson.bankName || ''}
                      onChange={(e) => setEditingPerson((p) => ({ ...p, bankName: e.target.value }))}
                      className={`w-full min-w-0 px-2.5 py-2.5 rounded-xl border text-xs outline-none ${inputCls}`}
                    >
                      <option value="">-- เลือกธนาคาร --</option>
                      {THAI_BANK_LIST.map((b) => (
                        <option key={b.code} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      เลขบัญชี / พร้อมเพย์
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editingPerson.bankAccount || ''}
                      onChange={(e) =>
                        setEditingPerson((p) => ({ ...p, bankAccount: e.target.value }))
                      }
                      placeholder="เช่น 123-4-56789-0"
                      className={`w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs font-mono outline-none ${inputCls}`}
                    />
                  </div>
                </div>
                {(editingPerson.bankName || editingPerson.bankAccount) && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingPerson((p) => ({ ...p, bankName: '', bankAccount: '' }))
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      darkMode
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                        : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                    }`}
                  >
                    <X className="w-3 h-3" />
                    <span>ล้างเลขบัญชี</span>
                  </button>
                )}
              </div>
              <div>
                <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                  วันครบกำหนดชำระ
                </label>
                <input
                  type="date"
                  min={`${new Date().getFullYear()}-01-01`}
                  max={`${new Date().getFullYear() + 1}-12-31`}
                  autoFocus={Boolean(editingPerson.focusDueDate)}
                  value={editingPerson.dueDate || ''}
                  onChange={(e) => setEditingPerson((p) => ({ ...p, dueDate: e.target.value }))}
                  className={`w-full min-w-0 max-w-full box-border appearance-none px-3.5 py-2.5 rounded-xl border text-sm tabular-nums outline-none ${inputCls}`}
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {[
                    { label: '+7 วัน', days: 7 },
                    { label: '+15 วัน', days: 15 },
                    { label: '+30 วัน', days: 30 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        const d = new Date();
                        d.setDate(d.getDate() + preset.days);
                        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        setEditingPerson((p) => ({ ...p, dueDate: iso }));
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${bgSubtle}`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                      const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
                      setEditingPerson((p) => ({ ...p, dueDate: iso }));
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${bgSubtle}`}
                  >
                    สิ้นเดือน
                  </button>
                  {editingPerson.dueDate && (
                    <button
                      type="button"
                      onClick={() => setEditingPerson((p) => ({ ...p, dueDate: '' }))}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                        darkMode
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                          : 'bg-rose-50 border-rose-200 text-rose-600'
                      }`}
                    >
                      ล้างวันที่
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className={`block text-xs font-medium mb-1 ${textMuted}`}>หมายเหตุ</label>
                <textarea
                  rows={3}
                  value={editingPerson.note}
                  onChange={(e) => setEditingPerson((p) => ({ ...p, note: e.target.value }))}
                  placeholder="หมายเหตุประจำตัว..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none resize-none ${inputCls}`}
                />
              </div>
              <button
                type="submit"
                className={`w-full min-h-[44px] rounded-2xl text-sm font-semibold cursor-pointer ${btnPrimary}`}
              >
                บันทึกการเปลี่ยนแปลง
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: VIEW TRANSACTION    */}
      {/* ========================== */}
      {viewingTx && (
        <div
          onClick={() => setViewingTx(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-md max-h-[88vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border p-5 sm:p-6 shadow-2xl anim-modal ${bgModal}`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">รายละเอียดรายการ</h3>
              <button
                type="button"
                onClick={() => setViewingTx(null)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`rounded-2xl border p-4 mb-4 text-center ${bgSubtle}`}>
              <p className={`text-xs font-medium ${textMuted}`}>
                {getTypeMeta(viewingTx.type, viewingTx.isProxy, viewingTx.offsetCategory).label}
              </p>
              <p className="text-3xl font-semibold tabular-nums mt-1">
                ฿{formatMoney(viewingTx.amount)}
              </p>
              <p className={`text-xs mt-1 ${textMuted}`}>
                {formatThaiDateLabel(viewingTx.date)} เวลา {viewingTx.time} น.
              </p>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="flex justify-between gap-3">
                <span className={textMuted}>คู่รายการ</span>
                <span className="font-semibold text-right">
                  {viewingTx.personName}
                  {viewingTx.nickname ? ` (${viewingTx.nickname})` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className={textMuted}>ผู้โอน</span>
                <span className="font-medium text-right">{viewingTx.senderName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className={textMuted}>ผู้รับ</span>
                <span className="font-medium text-right">{viewingTx.recipientName}</span>
              </div>
              {viewingTx.isProxy && (
                <div className="flex justify-between gap-3">
                  <span className={textMuted}>บัญชีโอนแทน</span>
                  <span className="font-semibold text-right">{viewingTx.proxyAccountName}</span>
                </div>
              )}
              {viewingTx.bankName && (
                <div className="flex items-center justify-between gap-3">
                  <span className={textMuted}>ธนาคาร</span>
                  <span className="font-medium text-right inline-flex items-center gap-2">
                    <BankLogo bankName={viewingTx.bankName} size="sm" />
                    <span>{viewingTx.bankName}</span>
                  </span>
                </div>
              )}
              {viewingTx.qrRef && (
                <div className="flex justify-between gap-3">
                  <span className={textMuted}>เลขอ้างอิง (Ref)</span>
                  <span className="font-mono text-xs text-right break-all">{viewingTx.qrRef}</span>
                </div>
              )}
              {viewingTx.note && (
                <div className="flex justify-between gap-3">
                  <span className={textMuted}>หมายเหตุ</span>
                  <span className="text-right">{viewingTx.note}</span>
                </div>
              )}
            </div>

            {viewingTx.slipPreview && (
              <div className="mt-4">
                <img
                  src={viewingTx.slipPreview}
                  alt="สลิปแนบ"
                  className="w-full max-h-64 object-contain rounded-2xl border border-zinc-200 dark:border-zinc-800"
                />
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5">
              <button
                type="button"
                disabled={isSendingLine}
                onClick={() =>
                  sendLineNotification({
                    mode: 'slip',
                    payload: {
                      personName: viewingTx.personName,
                      direction: viewingTx.type === 'transfer_in' || viewingTx.type === 'debt_i_owe' ? 'transfer_in' : 'transfer_out',
                      amountFormatted: formatMoney(viewingTx.amount),
                      bankName: viewingTx.bankName || '',
                      date: formatThaiDateLabel(viewingTx.date),
                      time: viewingTx.time,
                      qrRef: viewingTx.qrRef || '',
                      verified: Boolean(viewingTx.qrRef),
                    },
                  })
                }
                className={`w-full min-h-[42px] rounded-xl bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm shadow-[#06C755]/25 transition-all cursor-pointer ${
                  isSendingLine ? 'opacity-75 cursor-not-allowed' : ''
                }`}
              >
                {isSendingLine ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{isSendingLine ? 'กำลังส่งเข้า LINE...' : 'ส่งแจ้งเตือนเข้า LINE'}</span>
              </button>

              <button
                type="button"
                disabled={isExportingTxReceipt}
                onClick={() => handleExportTxReceiptPdf(viewingTx)}
                className={`w-full min-h-[42px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  darkMode
                    ? 'bg-sky-500/15 border-sky-500/35 text-sky-200 hover:bg-sky-500/25'
                    : 'bg-sky-50/90 border-sky-200 text-sky-700 hover:bg-sky-100'
                } ${isExportingTxReceipt ? 'opacity-75 cursor-not-allowed' : ''}`}
              >
                {isExportingTxReceipt ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Receipt className="w-3.5 h-3.5" />
                )}
                <span>
                  {isExportingTxReceipt
                    ? lang === 'en'
                      ? 'Creating Receipt PDF...'
                      : 'กำลังสร้างใบเสร็จ PDF...'
                    : lang === 'en'
                    ? 'Issue Receipt (PDF)'
                    : 'ออกใบเสร็จรายการ (PDF)'}
                </span>
              </button>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(viewingTx)}
                  className={`min-h-[42px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${bgSubtle}`}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>ลบรายการ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingTx(null)}
                  className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: CONFIRM DELETE      */}
      {/* ========================== */}
      {deleteTarget && (
        <div
          onClick={() => setDeleteTarget(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[26px] border p-5 shadow-2xl anim-modal ${bgModal}`}
          >
            <h3 className="text-base font-semibold">ยืนยันการลบรายการ</h3>
            <p className={`text-xs mt-1.5 leading-relaxed ${textMuted}`}>
              ต้องการลบรายการของ {deleteTarget.personName} ยอด ฿{formatMoney(deleteTarget.amount)}{' '}
              หรือไม่? ยอดหนี้สุทธิจะถูกคำนวณใหม่ทันที
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={confirmDeleteTx}
                className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
              >
                ยืนยันลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: CONFIRM DELETE PERSON */}
      {/* ========================== */}
      {deletePersonTarget && (
        <div
          onClick={() => setDeletePersonTarget(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[26px] border p-5 shadow-2xl anim-modal ${bgModal}`}
          >
            <div className="flex items-center gap-2.5 mb-2">
              <div
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                  darkMode
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                    : 'bg-rose-50 border-rose-200 text-rose-600'
                }`}
              >
                <Trash2 className="w-4 h-4" />
              </div>
              <h3 className="text-base font-semibold">ยืนยันการลบรายชื่อหนี้</h3>
            </div>
            <p className={`text-xs mt-1.5 leading-relaxed ${textMuted}`}>
              ต้องการลบรายชื่อ <strong className={darkMode ? 'text-slate-100' : 'text-slate-900'}>{deletePersonTarget.name}</strong>{' '}
              พร้อมประวัติรายการทั้งหมด {deletePersonTarget.txCount} รายการ
              {deletePersonTarget.netBalance !== 0
                ? ` (ยอดคงเหลือ ฿${formatMoney(deletePersonTarget.netBalance)})`
                : ''}{' '}
              หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeletePersonTarget(null)}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={confirmDeletePerson}
                className="flex-1 min-h-[42px] rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-semibold shadow-sm shadow-rose-600/25 cursor-pointer transition-all"
              >
                ยืนยันลบรายชื่อ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: BANK ACCOUNTS BOOK  */}
      {/* ========================== */}
      {showAccountsModal && (
        <div
          onClick={() => setShowAccountsModal(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border p-5 sm:p-6 shadow-2xl anim-modal ${bgModal}`}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${activeFestivalTheme.brandIcon}`}
                >
                  <CreditCard className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold truncate">สมุดบันทึกเลขบัญชีธนาคาร</h3>
                  <p className={`text-[11px] truncate ${textMuted}`}>
                    เก็บเลขบัญชี / พร้อมเพย์ และซิงค์อัตโนมัติข้ามเครื่อง
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountsModal(false)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Add / Edit Account Form */}
            <form onSubmit={handleSaveBankAccount} className={`rounded-2xl border p-4 space-y-3 mb-5 ${bgSubtle}`}>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setAccountForm((p) => ({
                      ...p,
                      isMine: true,
                      ownerLabel: p.ownerLabel.trim() ? p.ownerLabel : OWNER_NAME,
                    }))
                  }
                  className={`min-h-[34px] rounded-xl text-xs font-semibold cursor-pointer transition-all border ${
                    accountForm.isMine ? pillActive : bgCard
                  }`}
                >
                  {lang === 'en' ? 'My Account' : 'บัญชีของเรา'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAccountForm((p) => ({
                      ...p,
                      isMine: false,
                      ownerLabel: p.ownerLabel === OWNER_NAME ? '' : p.ownerLabel,
                    }))
                  }
                  className={`min-h-[34px] rounded-xl text-xs font-semibold cursor-pointer transition-all border ${
                    !accountForm.isMine ? pillActive : bgCard
                  }`}
                >
                  {lang === 'en' ? "Other's Account" : 'บัญชีคนอื่น'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                    {lang === 'en' ? 'Bank / PromptPay' : 'ธนาคาร / พร้อมเพย์'}
                  </label>
                  <div className="flex items-center gap-2">
                    <BankLogo bankName={accountForm.bankName || 'กสิกรไทย'} size="sm" />
                    <select
                      value={accountForm.bankName}
                      onChange={(e) => setAccountForm((p) => ({ ...p, bankName: e.target.value }))}
                      className={`w-full min-w-0 px-2.5 py-2 rounded-xl border text-xs outline-none ${inputCls}`}
                    >
                      {THAI_BANK_LIST.map((b) => (
                        <option key={b.code} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="min-w-0">
                  <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                    {lang === 'en' ? 'Account No. / PromptPay' : 'เลขบัญชี / เบอร์พร้อมเพย์'}
                  </label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={accountForm.accountNumber}
                    onChange={(e) =>
                      setAccountForm((p) => ({ ...p, accountNumber: e.target.value }))
                    }
                    placeholder={lang === 'en' ? 'e.g. 123-4-56789-0' : 'เช่น 123-4-56789-0'}
                    className={`w-full min-w-0 px-3 py-2 rounded-xl border text-xs font-mono outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                    {lang === 'en' ? 'Account Holder Name' : 'ชื่อเจ้าของบัญชี'}
                  </label>
                  <input
                    type="text"
                    required
                    value={accountForm.ownerLabel}
                    onChange={(e) =>
                      setAccountForm((p) => ({ ...p, ownerLabel: e.target.value }))
                    }
                    placeholder={accountForm.isMine ? '' : lang === 'en' ? 'Friend / Counterparty name' : 'ชื่อเพื่อน / คู่รายการ'}
                    className={`w-full min-w-0 px-3 py-2 rounded-xl border text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div className="min-w-0">
                  <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                    {lang === 'en' ? 'Note (optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                  </label>
                  <input
                    type="text"
                    value={accountForm.note}
                    onChange={(e) => setAccountForm((p) => ({ ...p, note: e.target.value }))}
                    placeholder={lang === 'en' ? 'e.g. Primary receiving account' : 'เช่น บัญชีรับโอนหลัก'}
                    className={`w-full min-w-0 px-3 py-2 rounded-xl border text-xs outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${btnPrimary}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editingAccountId ? 'อัปเดตเลขบัญชี' : 'บันทึกเลขบัญชี'}</span>
                </button>
                {editingAccountId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAccountId(null);
                      setAccountForm({
                        ownerLabel: '',
                        bankName: 'กสิกรไทย',
                        accountNumber: '',
                        note: '',
                        isMine: true,
                      });
                    }}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${bgCard}`}
                  >
                    ยกเลิก
                  </button>
                )}
              </div>
            </form>

            {/* Saved Accounts List */}
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold">
                  บัญชีที่บันทึกไว้ ({savedAccounts.length})
                </p>
                {savedAccounts.length === 0 ? (
                  <div className={`rounded-2xl border p-5 text-center text-xs ${textMuted} ${bgSubtle}`}>
                    ยังไม่มีเลขบัญชีที่บันทึกไว้ — เพิ่มด้านบนเพื่อคัดลอกส่งให้เพื่อนได้ในคลิกเดียว
                  </div>
                ) : (
                  savedAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${bgSubtle}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BankLogo bankName={acc.bankName} size="md" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs sm:text-sm font-semibold truncate">
                              {acc.ownerLabel}
                            </p>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 ${
                                acc.isMine ? receivableBadge : bgCard
                              }`}
                            >
                              {acc.isMine ? 'บัญชีเรา' : 'คนอื่น'}
                            </span>
                          </div>
                          <p className="text-xs font-mono font-semibold tracking-wide mt-0.5 truncate">
                            {acc.accountNumber}
                          </p>
                          <p className={`text-[10px] truncate ${textMuted}`}>
                            {acc.bankName}
                            {acc.note ? ` · ${acc.note}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyBankAccount(acc.accountNumber, acc.ownerLabel)}
                          className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            darkMode
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          <Copy className="w-3 h-3" />
                          <span>คัดลอก</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAccountId(acc.id);
                            setAccountForm({
                              ownerLabel: acc.ownerLabel,
                              bankName: acc.bankName,
                              accountNumber: acc.accountNumber,
                              note: acc.note || '',
                              isMine: Boolean(acc.isMine),
                            });
                          }}
                          className={`w-8 h-8 rounded-xl border inline-flex items-center justify-center cursor-pointer ${bgCard}`}
                          title="แก้ไข"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBankAccount(acc.id)}
                          className={`w-8 h-8 rounded-xl border inline-flex items-center justify-center cursor-pointer ${
                            darkMode
                              ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
                              : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                          }`}
                          title="ลบบัญชีนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Accounts linked on People */}
              {ledgerSummary.peopleList.some((p) => p.bankAccount) && (
                <div className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                  <p className="text-xs font-semibold">เลขบัญชีที่ผูกไว้ในรายชื่อหนี้</p>
                  {ledgerSummary.peopleList
                    .filter((p) => p.bankAccount)
                    .map((p) => (
                      <div
                        key={`pacc-${p.name}`}
                        className={`rounded-2xl border p-3 flex items-center justify-between gap-3 ${bgSubtle}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <BankLogo bankName={p.bankName || 'พร้อมเพย์'} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{p.name}</p>
                            <p className="text-xs font-mono truncate">{p.bankAccount}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyBankAccount(p.bankAccount, p.name)}
                          className={`min-h-[30px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${bgCard}`}
                        >
                          <Copy className="w-3 h-3" />
                          <span>คัดลอก</span>
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: PERSON PICKER CARDS */}
      {/* ========================== */}
      {personPickerContext && (
        <div
          onClick={() => setPersonPickerContext(null)}
          className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-2xl max-h-[88vh] flex flex-col rounded-t-[28px] sm:rounded-[28px] border shadow-2xl anim-modal overflow-hidden ${bgModal}`}
          >
            {/* Picker Header */}
            <div className="p-5 pb-3.5 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${bgSubtle}`}
                >
                  <Users className="w-4 h-4 text-blue-500" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold truncate">
                    เลือกรายชื่อ ({ledgerSummary.peopleList.length} คน)
                  </h3>
                  <p className={`text-[11px] truncate ${textMuted}`}>
                    {personPickerContext === 'slip'
                      ? 'เลือกว่าจะบันทึกสลิปนี้เข้าในรายชื่อของใคร'
                      : 'เลือกบุคคลที่มีรายชื่ออยู่แล้วเพื่อบันทึกหนี้'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPersonPickerContext(null)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search & Create New Option */}
            <div className="px-5 pt-3.5 pb-2.5 space-y-2.5 shrink-0">
              <div className="relative">
                <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${textMuted}`} />
                <input
                  type="text"
                  autoFocus
                  value={personPickerSearch}
                  onChange={(e) => setPersonPickerSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ หรือ ชื่อเล่น..."
                  className={`w-full pl-10 pr-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm outline-none ${inputCls}`}
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (personPickerContext === 'slip') {
                    setSlipForm((p) => ({ ...p, targetPersonName: '' }));
                  } else {
                    setDebtForm((p) => ({ ...p, personName: '', nickname: '' }));
                  }
                  setPersonPickerContext(null);
                }}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-dashed text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-all hover:border-blue-500 ${bgSubtle}`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Plus className="w-4 h-4 text-blue-500 shrink-0" />
                  <span className="truncate">
                    {personPickerContext === 'slip'
                      ? `ใช้ชื่อตามสลิป / สร้างรายชื่อใหม่ (${stripNamePrefix(slipForm.direction === 'transfer_in' ? slipForm.senderName : slipForm.recipientName) || 'รายชื่อใหม่'})`
                      : 'ไม่เลือกจากรายชื่อเดิม (กรอกชื่อใหม่เอง)'}
                  </span>
                </span>
                {personPickerContext === 'slip' && !slipForm.targetPersonName && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-300 shrink-0">
                    กำลังใช้อยู่
                  </span>
                )}
              </button>
            </div>

            {/* Person Cards Grid (Matches รายชื่อหนี้ card style) */}
            <div className="flex-1 overflow-y-auto px-5 pb-5 pt-1">
              {(() => {
                const q = personPickerSearch.trim().toLowerCase();
                const filteredPickerPeople = ledgerSummary.peopleList.filter((p) => {
                  if (!q) return true;
                  return (
                    p.name.toLowerCase().includes(q) ||
                    (p.nickname || '').toLowerCase().includes(q)
                  );
                });

                if (filteredPickerPeople.length === 0) {
                  return (
                    <div className={`rounded-2xl border p-8 text-center ${bgSubtle}`}>
                      <Users className={`w-7 h-7 mx-auto mb-2 opacity-50 ${textMuted}`} />
                      <p className="text-xs font-semibold">ไม่พบรายชื่อที่ค้นหา</p>
                      <p className={`text-[11px] mt-1 ${textMuted}`}>
                        ลองค้นหาด้วยคำอื่น หรือกดสร้างรายชื่อใหม่ด้านบน
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredPickerPeople.map((person) => {
                      const isCurrentlySelected =
                        personPickerContext === 'slip'
                          ? slipForm.targetPersonName === person.name
                          : debtForm.personName === person.name ||
                            (person.isNicknameOnly &&
                              (debtForm.nickname === person.name ||
                                debtForm.nickname === person.nickname));
                      const lentTotal = person.totalLent || 0;
                      const returnedTotal = person.totalRepaid || 0;
                      const net = person.netBalance || 0;

                      return (
                        <button
                          key={person.name}
                          type="button"
                          onClick={() => {
                            if (personPickerContext === 'slip') {
                              setSlipForm((p) => ({
                                ...p,
                                targetPersonName: person.name,
                                nickname: person.nickname || p.nickname,
                              }));
                            } else {
                              setDebtForm((p) => ({
                                ...p,
                                personName: person.isNicknameOnly ? '' : person.name,
                                nickname: person.nickname || (person.isNicknameOnly ? person.name : ''),
                              }));
                            }
                            setPersonPickerContext(null);
                          }}
                          className={`w-full rounded-[22px] border p-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                            isCurrentlySelected
                              ? darkMode
                                ? 'bg-blue-500/15 border-blue-500/60 ring-2 ring-blue-500/30'
                                : 'bg-blue-50/90 border-blue-500 ring-2 ring-blue-500/20'
                              : `${bgCard} hover:border-blue-400/60 hover:-translate-y-0.5`
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <DebtDonutChart
                              lent={lentTotal}
                              repaid={returnedTotal}
                              size={44}
                              strokeWidth={5}
                              darkMode={darkMode}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {person.pinned && (
                                  <Pin className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                                )}
                                <p className="text-xs sm:text-sm font-semibold truncate">
                                  {person.name}
                                </p>
                                {person.nickname && person.nickname !== person.name && (
                                  <span
                                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md border shrink-0 ${bgSubtle}`}
                                  >
                                    {person.nickname}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] font-medium tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                                  <span className={textMuted}>ยืม</span>
                                  <span className={payableText}>฿{formatMoney(lentTotal)}</span>
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                  <span className={textMuted}>คืน</span>
                                  <span className={receivableText}>฿{formatMoney(returnedTotal)}</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p
                              className={`text-xs sm:text-sm font-bold tabular-nums ${
                                net > 0
                                  ? receivableText
                                  : net < 0
                                  ? payableText
                                  : textMuted
                              }`}
                            >
                              {net < 0 ? '-' : ''}฿{formatMoney(Math.abs(net))}
                            </p>
                            <span
                              className={`inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${
                                net > 0
                                  ? receivableBadge
                                  : net < 0
                                  ? payableBadge
                                  : bgSubtle
                              }`}
                            >
                              {net > 0 ? 'เขาติดเรา' : net < 0 ? 'เราติดเขา' : 'เคลียร์แล้ว'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: OWNER QR CODE       */}
      {/* ========================== */}
      {typeof document !== 'undefined' &&
        showOwnerQrModal &&
        createPortal(
          <div
            onClick={() => setShowOwnerQrModal(false)}
            onTouchMove={(e) => {
              if (e.target === e.currentTarget) e.preventDefault();
            }}
            className="fixed inset-0 h-[100dvh] w-screen z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden overscroll-none touch-none anim-backdrop"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[90dvh] flex flex-col rounded-[24px] border p-4 sm:p-5 shadow-2xl anim-modal gap-3 overflow-hidden ${bgModal}`}
            >
              <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold truncate">QR Code เจ้าของระบบ</h3>
                  <p className={`text-xs truncate ${textMuted}`}>{OWNER_NAME}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOwnerQrModal(false)}
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <input
                ref={ownerQrInputRef}
                type="file"
                accept="image/*"
                onChange={handleOwnerQrUpload}
                className="hidden"
              />

              {ownerQrImage ? (
                <div className="flex flex-col gap-3 text-center flex-1 min-h-0">
                  <div className="w-full flex-1 min-h-0 bg-white p-2.5 rounded-2xl border border-slate-200 flex items-center justify-center overflow-hidden select-none">
                    <img
                      src={ownerQrImage}
                      alt={`QR รับเงิน ${OWNER_NAME}`}
                      draggable={false}
                      className="block max-h-[56dvh] max-w-full w-auto h-auto object-contain mx-auto rounded-lg select-none pointer-events-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => ownerQrInputRef.current?.click()}
                      className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${btnPrimary}`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>เปลี่ยนรูป QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOwnerQrImage('');
                        showToastMessage('ลบ QR Code เจ้าของระบบแล้ว', 'neutral');
                      }}
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบ QR</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => ownerQrInputRef.current?.click()}
                  className={`w-full rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
                    darkMode
                      ? 'border-slate-700 hover:border-slate-500 bg-slate-900/40'
                      : 'border-slate-300 hover:border-slate-500 bg-slate-50/70'
                  }`}
                >
                  <QrCode className={`w-8 h-8 mx-auto mb-2.5 ${textMuted}`} />
                  <p className="text-sm font-semibold">แตะเพื่อใส่รูป QR Code ของคุณ</p>
                  <p className={`text-xs mt-1 ${textMuted}`}>
                    ใช้รับโอนเงินและดึงไปใช้ในวงหารร้านเหล้าได้ทันที
                  </p>
                </button>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* ========================== */}
      {/* MODAL: CONFIRM RESET       */}
      {/* ========================== */}
      {showResetConfirm && (
        <div
          onClick={() => setShowResetConfirm(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[26px] border p-5 shadow-2xl anim-modal ${bgModal}`}
          >
            <h3 className="text-base font-semibold">ยืนยันการล้างข้อมูลทั้งหมด</h3>
            <p className={`text-xs mt-1.5 leading-relaxed ${textMuted}`}>
              รายชื่อและประวัติการโอนทั้งหมดในเครื่องจะถูกลบออกทั้งหมด ยืนยันหรือไม่?
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  setTransactions([]);
                  setPeopleMap({});
                  setShowResetConfirm(false);
                  showToastMessage('ล้างข้อมูลทั้งหมดเรียบร้อยแล้ว', 'neutral');
                }}
                className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
              >
                {lang === 'en' ? 'Confirm Reset' : 'ยืนยันล้างข้อมูล'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: LOGOUT CONFIRMATION */}
      {/* ========================== */}
      {showLogoutConfirm && (
        <div
          onClick={() => setShowLogoutConfirm(false)}
          className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[26px] border p-5 shadow-2xl anim-modal ${bgModal}`}
          >
            <div className="flex items-center gap-3 mb-2">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                  darkMode
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                    : 'bg-rose-50 border-rose-200 text-rose-600'
                }`}
              >
                <LogOut className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold">{t('logout_confirm_title')}</h3>
            </div>
            <p className={`text-xs leading-relaxed ${textMuted}`}>
              {t('logout_confirm_desc', { name: OWNER_NAME })}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutConfirm(false);
                  lockVault();
                }}
                className="flex-1 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer bg-rose-600 hover:bg-rose-700 text-white transition-colors"
              >
                {t('btn_logout')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================== */}
      {/* MODAL: PERSON QR VIEWER    */}
      {/* ========================== */}
      {personQrViewer && (
        <div
          onClick={() => setPersonQrViewer(null)}
          className="fixed inset-0 z-[75] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[28px] border p-5 shadow-2xl anim-modal space-y-4 ${bgModal}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-semibold truncate">
                  {lang === 'en' ? `QR Code · ${personQrViewer.name}` : `QR รับเงิน · ${personQrViewer.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPersonQrViewer(null)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border bg-white p-3 flex items-center justify-center">
              <img
                src={personQrViewer.qrImage}
                alt={`QR ${personQrViewer.name}`}
                className="max-h-[340px] w-auto object-contain rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => personQrInputRef.current?.click()}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle}`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Change QR' : 'เปลี่ยนรูป QR'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRemovePersonQr(personQrViewer.name)}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  darkMode
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                    : 'bg-rose-50 border-rose-200 text-rose-600'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Remove QR' : 'ลบ QR'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Trail / Activity Log Modal */}
      {showAuditLogModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setShowAuditLogModal(false)}
            className="fixed inset-0 h-[100dvh] w-screen z-[85] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full sm:max-w-2xl max-h-[86dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border shadow-2xl anim-modal ${bgModal}`}
            >
              <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <ClipboardList className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                  <h3 className="text-sm sm:text-base font-semibold truncate">
                    {lang === 'en'
                      ? `Audit Trail (${auditLogs.length})`
                      : `ประวัติการแก้ไขตรวจสอบย้อนหลัง (${auditLogs.length} รายการ)`}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {auditLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => exportAuditLogsToCsv(auditLogs, lang)}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${bgSubtle}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAuditLogModal(false)}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${bgSubtle}`}
                    aria-label="ปิดหน้าต่าง"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto space-y-2 flex-1">
                {auditLogs.length === 0 ? (
                  <div className={`rounded-xl border p-8 text-center ${bgSubtle}`}>
                    <ClipboardList className={`w-8 h-8 mx-auto mb-2 opacity-40 ${textMuted}`} />
                    <p className="text-xs sm:text-sm font-semibold">
                      {lang === 'en' ? 'No audit events recorded yet' : 'ยังไม่มีประวัติการเปลี่ยนแปลงในระบบ'}
                    </p>
                    <p className={`text-[11px] mt-1 ${textMuted}`}>
                      {lang === 'en'
                        ? 'Deletions, shared statement links, and slip approvals are logged automatically.'
                        : 'ทุกครั้งที่มีการลบรายการ สร้างลิงก์แจ้งยอด หรืออนุมัติสลิป ระบบจะบันทึกประวัติไว้ตรวจสอบย้อนหลังอัตโนมัติ'}
                    </p>
                  </div>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${bgSubtle}`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300">
                            {log.action}
                          </span>
                          <span className="font-semibold truncate">{log.target}</span>
                          <span className={`text-[10px] ${textMuted}`}>· {log.actor}</span>
                        </div>
                        {log.detail && <p className={`text-[11px] ${textMuted}`}>{log.detail}</p>}
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        {(log.prevAmount != null || log.nextAmount != null) && (
                          <p className="font-semibold">
                            {log.prevAmount != null ? `฿${formatMoney(log.prevAmount)}` : ''}
                            {log.prevAmount != null && log.nextAmount != null ? ' → ' : ''}
                            {log.nextAmount != null ? `฿${formatMoney(log.nextAmount)}` : ''}
                          </p>
                        )}
                        <p className={`text-[10px] ${textMuted}`}>
                          {log.timestamp
                            ? new Date(log.timestamp).toLocaleString(lang === 'en' ? 'en-US' : 'th-TH')
                            : '-'}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
