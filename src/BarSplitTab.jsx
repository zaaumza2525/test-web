import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Wine,
  Plus,
  Users,
  Calendar,
  QrCode,
  Upload,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Copy,
  X,
  Image as ImageIcon,
  Minus,
  Receipt,
  Check,
  UserPlus,
  Download,
  Share2,
  FileText,
  Loader2,
  Gift,
  Banknote,
  AlertCircle,
  CheckCircle2,
  UtensilsCrossed,
  Shirt,
  BedDouble,
  Compass,
  ChevronDown,
  PieChart,
} from 'lucide-react';
import {
  generatePaymentQrCardPng,
  exportBarSplitPdf,
  exportMemberReceiptPdf,
  generateMemberReceiptPng,
} from './barSplitExport';
import {
  validateBankSlipImage,
  validatePaymentQrImage,
  extractSlipDetailsViaOcr,
} from './slipValidator';
import BankLogo from './BankLogo';

export const BAR_CATEGORIES = [
  {
    id: 'liquor',
    label: 'ค่าเหล้า',
    unit: 'ขวด',
    dot: 'bg-amber-500',
    badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
    badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    id: 'mixer',
    label: 'มิกเซอร์',
    unit: 'ขวด',
    dot: 'bg-sky-500',
    badgeLight: 'bg-sky-50 text-sky-800 border-sky-200',
    badgeDark: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  {
    id: 'ice',
    label: 'น้ำแข็ง',
    unit: 'ถัง',
    dot: 'bg-cyan-400',
    badgeLight: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    badgeDark: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  },
  {
    id: 'beer',
    label: 'เบียร์',
    unit: 'ขวด',
    dot: 'bg-yellow-500',
    badgeLight: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    badgeDark: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30',
  },
  {
    id: 'cocktail',
    label: 'ค็อกเทล',
    unit: 'แก้ว',
    dot: 'bg-rose-500',
    badgeLight: 'bg-rose-50 text-rose-800 border-rose-200',
    badgeDark: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  {
    id: 'bucket',
    label: 'บัคเก็ต',
    unit: 'บัคเก็ต',
    dot: 'bg-purple-500',
    badgeLight: 'bg-purple-50 text-purple-800 border-purple-200',
    badgeDark: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  {
    id: 'other',
    label: 'อื่นๆ (ระบุ)',
    unit: 'รายการ',
    dot: 'bg-teal-500',
    badgeLight: 'bg-teal-50 text-teal-800 border-teal-200',
    badgeDark: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  },
];

const OTHER_CAT_META = BAR_CATEGORIES[BAR_CATEGORIES.length - 1];

export const SPLIT_GROUP_TYPES = [
  {
    id: 'drinks',
    label: 'หารค่าเหล้า',
    labelEn: 'Drinks & Bar',
    shortLabel: 'ค่าเหล้า',
    icon: Wine,
    venuePlaceholder: 'เช่น ท่าช้าง / วงวันศุกร์',
    itemPlaceholder: 'ชื่อรายการ (เช่น ช้าง, แสงโสม)',
    otherPlaceholder: 'ระบุประเภทอื่นๆ (เช่น กับแกล้ม, ไวน์, โชจู)',
    badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
    badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    categories: BAR_CATEGORIES,
  },
  {
    id: 'food',
    label: 'ค่าอาหาร',
    labelEn: 'Food & Dining',
    shortLabel: 'ค่าอาหาร',
    icon: UtensilsCrossed,
    venuePlaceholder: 'เช่น หมูกระทะ / ตี๋น้อย / ร้านข้าว',
    itemPlaceholder: 'ชื่อรายการ (เช่น ข้าวผัด, หมูสามชั้น, น้ำเปล่า)',
    otherPlaceholder: 'ระบุประเภทอื่นๆ (เช่น ค่าเปิดโต๊ะ, ทิป)',
    badgeLight: 'bg-orange-50 text-orange-800 border-orange-200',
    badgeDark: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    categories: [
      {
        id: 'food_rice',
        label: 'ค่าข้าว / อาหาร',
        unit: 'จาน',
        dot: 'bg-orange-500',
        badgeLight: 'bg-orange-50 text-orange-800 border-orange-200',
        badgeDark: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
      },
      {
        id: 'food_drink',
        label: 'ค่าน้ำ / เครื่องดื่ม',
        unit: 'แก้ว',
        dot: 'bg-sky-500',
        badgeLight: 'bg-sky-50 text-sky-800 border-sky-200',
        badgeDark: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      },
      {
        id: 'food_ice',
        label: 'ค่าน้ำแข็ง',
        unit: 'ถัง',
        dot: 'bg-cyan-400',
        badgeLight: 'bg-cyan-50 text-cyan-800 border-cyan-200',
        badgeDark: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
      },
      {
        id: 'food_dessert',
        label: 'ของหวาน / ขนม',
        unit: 'จาน',
        dot: 'bg-pink-500',
        badgeLight: 'bg-pink-50 text-pink-800 border-pink-200',
        badgeDark: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
      },
      {
        id: 'food_service',
        label: 'เซอร์วิส / VAT',
        unit: 'รายการ',
        dot: 'bg-slate-500',
        badgeLight: 'bg-slate-100 text-slate-700 border-slate-200',
        badgeDark: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
      },
      OTHER_CAT_META,
    ],
  },
  {
    id: 'outfit',
    label: 'ค่าชุด',
    labelEn: 'Outfits',
    shortLabel: 'ค่าชุด',
    icon: Shirt,
    venuePlaceholder: 'เช่น ชุดทีม / ชุดงานแต่ง / ซื้อชุดร่วมกัน',
    itemPlaceholder: 'ชื่อรายการ (เช่น เสื้อทีม, กางเกง, รองเท้า)',
    otherPlaceholder: 'ระบุประเภทอื่นๆ (เช่น ค่าส่ง, ค่าแก้ทรง)',
    badgeLight: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
    badgeDark: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    categories: [
      {
        id: 'outfit_top',
        label: 'เสื้อ / ชุดหลัก',
        unit: 'ตัว',
        dot: 'bg-fuchsia-500',
        badgeLight: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
        badgeDark: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
      },
      {
        id: 'outfit_bottom',
        label: 'กางเกง / กระโปรง',
        unit: 'ตัว',
        dot: 'bg-indigo-500',
        badgeLight: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        badgeDark: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
      },
      {
        id: 'outfit_shoes',
        label: 'รองเท้า',
        unit: 'คู่',
        dot: 'bg-amber-500',
        badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
        badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      },
      {
        id: 'outfit_acc',
        label: 'เครื่องประดับ / กระเป๋า',
        unit: 'ชิ้น',
        dot: 'bg-rose-500',
        badgeLight: 'bg-rose-50 text-rose-800 border-rose-200',
        badgeDark: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      },
      {
        id: 'outfit_rent',
        label: 'ค่าเช่าชุด / ซักรีด',
        unit: 'ชุด',
        dot: 'bg-violet-500',
        badgeLight: 'bg-violet-50 text-violet-800 border-violet-200',
        badgeDark: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
      },
      OTHER_CAT_META,
    ],
  },
  {
    id: 'stay',
    label: 'ค่าที่พัก',
    labelEn: 'Accommodation',
    shortLabel: 'ค่าที่พัก',
    icon: BedDouble,
    venuePlaceholder: 'เช่น พูลวิลล่าพัทยา / โรงแรม / รีสอร์ต',
    itemPlaceholder: 'ชื่อรายการ (เช่น ค่าห้อง 2 คืน, เตียงเสริม)',
    otherPlaceholder: 'ระบุประเภทอื่นๆ (เช่น ค่าจอดรถ, อาหารเช้า)',
    badgeLight: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    badgeDark: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    categories: [
      {
        id: 'stay_room',
        label: 'ค่าห้อง / ที่พัก',
        unit: 'คืน',
        dot: 'bg-indigo-500',
        badgeLight: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        badgeDark: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
      },
      {
        id: 'stay_extra',
        label: 'เตียงเสริม / คนเพิ่ม',
        unit: 'คน',
        dot: 'bg-sky-500',
        badgeLight: 'bg-sky-50 text-sky-800 border-sky-200',
        badgeDark: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      },
      {
        id: 'stay_deposit',
        label: 'ค่าประกัน / มัดจำ',
        unit: 'รายการ',
        dot: 'bg-amber-500',
        badgeLight: 'bg-amber-50 text-amber-800 border-amber-200',
        badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      },
      {
        id: 'stay_util',
        label: 'ค่าน้ำ / ไฟ / ทำความสะอาด',
        unit: 'รายการ',
        dot: 'bg-emerald-500',
        badgeLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        badgeDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      },
      OTHER_CAT_META,
    ],
  },
  {
    id: 'trip',
    label: 'ค่าทริป',
    labelEn: 'Trip & Travel',
    shortLabel: 'ค่าทริป',
    icon: Compass,
    venuePlaceholder: 'เช่น ทริปเชียงใหม่ / ทริปทะเล / แคมป์ปิ้ง',
    itemPlaceholder: 'ชื่อรายการ (เช่น ค่าน้ำมัน, ค่าทางด่วน, ค่าเรือ)',
    otherPlaceholder: 'ระบุประเภทอื่นๆ (เช่น ของฝาก, ประกันเดินทาง)',
    badgeLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    badgeDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    categories: [
      {
        id: 'trip_transport',
        label: 'ค่าเดินทาง / ค่าน้ำมัน',
        unit: 'เที่ยว',
        dot: 'bg-emerald-500',
        badgeLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        badgeDark: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      },
      {
        id: 'trip_stay',
        label: 'ค่าที่พัก',
        unit: 'คืน',
        dot: 'bg-indigo-500',
        badgeLight: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        badgeDark: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
      },
      {
        id: 'trip_food',
        label: 'ค่าอาหาร / เครื่องดื่ม',
        unit: 'มื้อ',
        dot: 'bg-orange-500',
        badgeLight: 'bg-orange-50 text-orange-800 border-orange-200',
        badgeDark: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
      },
      {
        id: 'trip_ticket',
        label: 'ค่าเข้า / กิจกรรม',
        unit: 'ใบ',
        dot: 'bg-rose-500',
        badgeLight: 'bg-rose-50 text-rose-800 border-rose-200',
        badgeDark: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      },
      {
        id: 'trip_toll',
        label: 'ค่าทางด่วน / ที่จอดรถ',
        unit: 'ครั้ง',
        dot: 'bg-sky-500',
        badgeLight: 'bg-sky-50 text-sky-800 border-sky-200',
        badgeDark: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
      },
      OTHER_CAT_META,
    ],
  },
];

const SPLIT_TYPE_CHART_COLORS = {
  drinks: { stroke: '#F59E0B', dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  food: { stroke: '#F97316', dot: 'bg-orange-500', text: 'text-orange-600 dark:text-orange-400' },
  outfit: { stroke: '#D946EF', dot: 'bg-fuchsia-500', text: 'text-fuchsia-600 dark:text-fuchsia-400' },
  stay: { stroke: '#6366F1', dot: 'bg-indigo-500', text: 'text-indigo-600 dark:text-indigo-400' },
  trip: { stroke: '#10B981', dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
};

const SAVED_MEMBER_NAMES_KEY = 'bar_split_saved_member_names_v1';

const THAI_MONTHS_SHORT_SPLIT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];
const EN_MONTHS_SHORT_SPLIT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatSplitMonthLabel(ym, lang = 'th') {
  if (!ym || ym === 'all') return lang === 'en' ? 'All Time' : 'ทั้งหมด';
  const [yStr, mStr] = String(ym).split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return ym;
  if (lang === 'en') return `${EN_MONTHS_SHORT_SPLIT[m - 1]} ${y}`;
  return `${THAI_MONTHS_SHORT_SPLIT[m - 1]} ${y + 543}`;
}

const ALL_CATEGORIES_BY_ID = {};
SPLIT_GROUP_TYPES.forEach((t) => {
  t.categories.forEach((c) => {
    if (!ALL_CATEGORIES_BY_ID[c.id]) {
      ALL_CATEGORIES_BY_ID[c.id] = c;
    }
  });
});

export function getSplitGroupTypeMeta(typeId) {
  return SPLIT_GROUP_TYPES.find((t) => t.id === typeId) || SPLIT_GROUP_TYPES[0];
}

export function getCategoriesForGroup(group) {
  return getSplitGroupTypeMeta(group?.splitType).categories;
}

export function getCategoryMeta(catId) {
  return ALL_CATEGORIES_BY_ID[catId] || BAR_CATEGORIES[0];
}

export function getItemCategoryDisplay(item) {
  if (item?.category === 'other') {
    return String(item.customCategory || '').trim() || 'อื่นๆ';
  }
  return getCategoryMeta(item?.category).label;
}

export function compressImageToDataUrl(file, maxSize = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        if (typeof img.decode === 'function') {
          try {
            await img.decode();
          } catch {
            // Proceed cleanly if decode rejects
          }
        }
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxSize || h > maxSize) {
          if (w >= h) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          } else {
            w = Math.round((w * maxSize) / h);
            h = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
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

function getItemQty(item) {
  const q = Number(item.qty);
  return Number.isFinite(q) && q >= 1 ? Math.round(q) : 1;
}

function getItemUnitPrice(item) {
  if (Number.isFinite(Number(item.unitPrice)) && Number(item.unitPrice) > 0) {
    return Number(item.unitPrice);
  }
  return Number(item.amount) || 0;
}

function getItemTotal(item) {
  return getItemUnitPrice(item) * getItemQty(item);
}

function wouldCreateTreatCycle(members, targetId, sponsorId) {
  if (!sponsorId || !targetId) return false;
  if (sponsorId === targetId) return true;
  const byId = {};
  (members || []).forEach((m) => {
    byId[m.id] = m;
  });
  let curr = sponsorId;
  const visited = new Set([targetId]);
  while (curr && byId[curr]) {
    if (visited.has(curr)) return true;
    visited.add(curr);
    curr = byId[curr].treatedBy || '';
  }
  return false;
}

function getGroupCalculations(group) {
  const members = Array.isArray(group.members) ? group.members : [];
  const memberIds = members.map((m) => m.id);
  const groupCategories = getCategoriesForGroup(group);
  const defaultCatId = groupCategories[0]?.id || 'liquor';
  const byCat = { liquor: 0, mixer: 0, ice: 0, beer: 0, cocktail: 0, bucket: 0, other: 0 };
  groupCategories.forEach((c) => {
    if (!Object.prototype.hasOwnProperty.call(byCat, c.id)) {
      byCat[c.id] = 0;
    }
  });
  const otherSubTotals = {};

  const perMemberMap = {};
  members.forEach((m) => {
    perMemberMap[m.id] = {
      id: m.id,
      name: m.name,
      paid: Boolean(m.paid),
      treatedBy: m.treatedBy || '',
      ownTotal: 0,
      payableOwnTotal: 0,
      treatedOwnTotal: 0,
      treatingItems: [], // { memberId, memberName, itemId, itemLabel, qty, amount, isFullTreat }
      treatingList: [], // { memberId, memberName, amount, drinks }
      treatingTotal: 0,
      treatedById: '',
      treatedByName: '',
      primarySponsorName: '',
      isFullyTreated: false,
      total: 0,
      drinks: [], // { id, category, customCategory, label, qty, share, sharedBy, itemSponsorId, effectiveSponsorId, effectiveSponsorName, isItemTreat }
    };
  });

  // Resolve member-level full treat sponsorships cleanly (handles chains & guards cycles)
  const resolveRootSponsorId = (startMemberId) => {
    const visited = new Set([startMemberId]);
    let curr = perMemberMap[startMemberId]?.treatedBy || '';
    let resolved = '';
    while (curr && perMemberMap[curr] && !visited.has(curr)) {
      visited.add(curr);
      resolved = curr;
      curr = perMemberMap[curr].treatedBy || '';
    }
    return resolved === startMemberId ? '' : resolved;
  };

  members.forEach((m) => {
    const sponsorId = resolveRootSponsorId(m.id);
    if (sponsorId && perMemberMap[sponsorId]) {
      perMemberMap[m.id].treatedById = sponsorId;
      perMemberMap[m.id].treatedByName = perMemberMap[sponsorId].name;
    }
  });

  const fullTreatBuckets = {}; // key: `${sponsorId}::${targetId}` -> { sponsorId, targetId, amount, drinks }
  const memberTreatBuckets = {}; // key: `${sponsorId}::${targetId}` -> { memberId, memberName, amount, drinks }

  (group.items || []).forEach((it) => {
    const qty = getItemQty(it);
    const total = getItemTotal(it);
    const catKey = it.category && ALL_CATEGORIES_BY_ID[it.category] ? it.category : defaultCatId;
    byCat[catKey] = (byCat[catKey] || 0) + total;

    if (it.category === 'other' && total > 0) {
      const customLabel = String(it.customCategory || '').trim() || 'อื่นๆ';
      otherSubTotals[customLabel] = (otherSubTotals[customLabel] || 0) + total;
    }

    if (members.length > 0) {
      const validConsumers =
        Array.isArray(it.consumers) && it.consumers.length > 0
          ? it.consumers.filter((cid) => perMemberMap[cid])
          : memberIds;
      const targets = validConsumers.length > 0 ? validConsumers : memberIds;
      // Headcount division stays unchanged even when items/friends are treated
      const share = total / targets.length;
      targets.forEach((cid) => {
        const entry = perMemberMap[cid];
        entry.ownTotal += share;

        const rawItemSponsor =
          it.treatedByMap && typeof it.treatedByMap === 'object'
            ? String(it.treatedByMap[cid] || '')
            : '';
        const itemSponsorId =
          rawItemSponsor && rawItemSponsor !== cid && perMemberMap[rawItemSponsor]
            ? rawItemSponsor
            : '';
        const effectiveSponsorId = itemSponsorId || entry.treatedById || '';
        const effectiveSponsor = effectiveSponsorId ? perMemberMap[effectiveSponsorId] : null;

        const drinkObj = {
          id: it.id,
          category: it.category,
          customCategory: it.customCategory || '',
          label: it.label,
          qty,
          share,
          sharedBy: targets.length,
          itemSponsorId,
          effectiveSponsorId: effectiveSponsor ? effectiveSponsorId : '',
          effectiveSponsorName: effectiveSponsor ? effectiveSponsor.name : '',
          isItemTreat: Boolean(itemSponsorId),
        };
        entry.drinks.push(drinkObj);

        if (effectiveSponsor) {
          entry.treatedOwnTotal += share;
          effectiveSponsor.treatingTotal += share;

          const mKey = `${effectiveSponsorId}::${cid}`;
          if (!memberTreatBuckets[mKey]) {
            memberTreatBuckets[mKey] = {
              sponsorId: effectiveSponsorId,
              memberId: cid,
              memberName: entry.name,
              amount: 0,
              drinks: [],
            };
          }
          memberTreatBuckets[mKey].amount += share;
          memberTreatBuckets[mKey].drinks.push(drinkObj);

          if (itemSponsorId) {
            effectiveSponsor.treatingItems.push({
              memberId: cid,
              memberName: entry.name,
              itemId: it.id,
              itemLabel: it.label,
              qty,
              amount: share,
              isFullTreat: false,
            });
          } else {
            if (!fullTreatBuckets[mKey]) {
              fullTreatBuckets[mKey] = {
                sponsorId: effectiveSponsorId,
                memberId: cid,
                memberName: entry.name,
                amount: 0,
              };
            }
            fullTreatBuckets[mKey].amount += share;
          }
        } else {
          entry.payableOwnTotal += share;
        }
      });
    }
  });

  Object.values(fullTreatBuckets).forEach((fb) => {
    const sp = perMemberMap[fb.sponsorId];
    if (sp) {
      sp.treatingItems.unshift({
        memberId: fb.memberId,
        memberName: fb.memberName,
        itemId: '',
        itemLabel: '',
        qty: 1,
        amount: fb.amount,
        isFullTreat: true,
      });
    }
  });

  Object.values(memberTreatBuckets).forEach((mb) => {
    const sp = perMemberMap[mb.sponsorId];
    if (sp) {
      sp.treatingList.push({
        memberId: mb.memberId,
        memberName: mb.memberName,
        amount: mb.amount,
        drinks: mb.drinks,
      });
    }
  });

  const advanceByName = {};
  (Array.isArray(group.advancePayments) ? group.advancePayments : []).forEach((b) => {
    const key = String(b?.payerName || '').trim().toLowerCase();
    const amt = Number(b?.amount) || 0;
    if (!key || amt <= 0) return;
    advanceByName[key] = (advanceByName[key] || 0) + amt;
  });

  members.forEach((m) => {
    const entry = perMemberMap[m.id];
    const grossTotal = entry.payableOwnTotal + entry.treatingTotal;
    const advPaid = advanceByName[String(m.name || '').trim().toLowerCase()] || 0;
    const advDeducted = Math.min(grossTotal, advPaid);
    entry.grossTotal = grossTotal;
    entry.advancePaid = advPaid;
    entry.advanceDeducted = advDeducted;
    entry.total = Math.max(0, grossTotal - advPaid);
    entry.refundDue = Math.max(0, advPaid - grossTotal);
    entry.isFullyTreated =
      Boolean(entry.treatedById) ||
      (entry.drinks.length > 0 && entry.payableOwnTotal === 0 && entry.treatingTotal === 0);
    entry.primarySponsorName =
      entry.treatedByName ||
      entry.drinks.find((d) => d.effectiveSponsorName)?.effectiveSponsorName ||
      '';
  });

  const total = Object.values(byCat).reduce((sum, val) => sum + (Number(val) || 0), 0);
  const people =
    members.length > 0 ? members.length : Math.max(1, Number(group.peopleCount) || 1);

  const activeCategoryBreakdown = [];
  const seenBreakdownIds = new Set();
  groupCategories
    .filter((c) => c.id !== 'other')
    .forEach((cat) => {
      seenBreakdownIds.add(cat.id);
      const amt = byCat[cat.id] || 0;
      if (amt > 0) {
        activeCategoryBreakdown.push({
          key: cat.id,
          id: cat.id,
          label: cat.label,
          dot: cat.dot,
          total: amt,
          perPerson: amt / people,
        });
      }
    });

  // Include any legacy/extra non-zero categories not in the active group type
  Object.entries(byCat).forEach(([catId, amt]) => {
    if (catId === 'other' || seenBreakdownIds.has(catId) || !(amt > 0)) return;
    const meta = getCategoryMeta(catId);
    activeCategoryBreakdown.push({
      key: catId,
      id: catId,
      label: meta.label,
      dot: meta.dot,
      total: amt,
      perPerson: amt / people,
    });
  });

  const otherMeta = getCategoryMeta('other');
  Object.entries(otherSubTotals).forEach(([customLabel, amt]) => {
    if (amt > 0) {
      activeCategoryBreakdown.push({
        key: `other-${customLabel}`,
        id: 'other',
        label: customLabel,
        dot: otherMeta.dot,
        total: amt,
        perPerson: amt / people,
      });
    }
  });

  const perMemberList = members.map((m) => perMemberMap[m.id]);
  const treatedMembers = perMemberList.filter((m) => m.isFullyTreated);
  const unpaidMembers = perMemberList.filter((m) => !m.isFullyTreated && !m.paid);
  const paidMembers = perMemberList.filter((m) => !m.isFullyTreated && m.paid);
  const payingMembersCount = perMemberList.length - treatedMembers.length;
  const paidCount = paidMembers.length;
  const paidTotal = paidMembers.reduce((sum, m) => sum + m.total, 0);
  const unpaidTotal =
    members.length > 0 ? unpaidMembers.reduce((sum, m) => sum + m.total, 0) : total;

  const slipsTotal = (Array.isArray(group.slips) ? group.slips : []).reduce(
    (sum, s) => sum + (Number(s?.amount) || 0),
    0
  );
  const cashTotal = (Array.isArray(group.cashPayments) ? group.cashPayments : []).reduce(
    (sum, c) => sum + (Number(c?.amount) || 0),
    0
  );
  const proofTotal = slipsTotal + cashTotal;

  return {
    byCat,
    activeCategoryBreakdown,
    total,
    people,
    perPerson: total / people,
    members,
    perMemberList,
    treatedMembers,
    unpaidMembers,
    paidMembers,
    payingMembersCount,
    paidCount,
    paidTotal,
    unpaidTotal,
    slipsTotal,
    cashTotal,
    proofTotal,
  };
}

export function computeBarSplitMonthlyCycle(barSplits = [], monthKey = '', personName = 'all') {
  const totalsByType = {};
  SPLIT_GROUP_TYPES.forEach((t) => {
    totalsByType[t.id] = {
      id: t.id,
      label: t.label,
      labelEn: t.labelEn,
      shortLabel: t.shortLabel,
      icon: t.icon,
      color: SPLIT_TYPE_CHART_COLORS[t.id] || SPLIT_TYPE_CHART_COLORS.drinks,
      amount: 0,
      groupCount: 0,
    };
  });

  let matchedGroupCount = 0;
  const personLower = String(personName || 'all').trim().toLowerCase();

  (Array.isArray(barSplits) ? barSplits : []).forEach((g) => {
    if (!g) return;
    const ym = String(g.date || '').slice(0, 7);
    if (monthKey && monthKey !== 'all' && ym !== monthKey) return;

    const calc = getGroupCalculations(g);
    const typeId = SPLIT_GROUP_TYPES.some((t) => t.id === g.splitType) ? g.splitType : 'drinks';

    if (!personLower || personLower === 'all') {
      if (calc.total > 0) {
        totalsByType[typeId].amount += calc.total;
        totalsByType[typeId].groupCount += 1;
        matchedGroupCount += 1;
      }
    } else {
      const memberEntry = calc.perMemberList.find(
        (m) => m.name.trim().toLowerCase() === personLower
      );
      if (memberEntry && (Number(memberEntry.grossTotal) || 0) > 0) {
        totalsByType[typeId].amount += Number(memberEntry.grossTotal) || 0;
        totalsByType[typeId].groupCount += 1;
        matchedGroupCount += 1;
      }
    }
  });

  const rows = SPLIT_GROUP_TYPES.map((t) => totalsByType[t.id]);
  const activeRows = rows.filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount);
  const grandTotal = activeRows.reduce((s, r) => s + r.amount, 0);

  return {
    rows,
    activeRows,
    grandTotal,
    matchedGroupCount,
  };
}

export default function BarSplitTab({
  barSplits,
  setBarSplits,
  ownerName,
  ownerQrImage,
  onOpenOwnerQrModal,
  lang = 'th',
  darkMode,
  bgCard,
  bgModal,
  bgSubtle,
  textMuted,
  inputCls,
  btnPrimary,
  pillActive,
  formatMoney,
  formatThaiDateLabel,
  getTodayDate,
  showToastMessage,
}) {
  const modalSurface =
    bgModal ||
    (darkMode
      ? 'bg-[#111827] border-slate-700 text-slate-100 shadow-2xl'
      : 'bg-white border-slate-200 text-slate-900 shadow-2xl');
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('all');
  const [cycleMonth, setCycleMonth] = useState(() => String(getTodayDate() || '').slice(0, 7));
  const [cyclePerson, setCyclePerson] = useState(null); // null = auto (owner if matched, else 'all')
  const [savedMemberNames, setSavedMemberNames] = useState(() => {
    try {
      const raw = localStorage.getItem(SAVED_MEMBER_NAMES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string' && s.trim()) : [];
    } catch {
      return [];
    }
  });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    splitType: 'drinks',
    venueName: '',
    date: getTodayDate(),
    peopleCount: '4',
    memberNamesInput: '',
    payerName: ownerName,
    useOwnerQr: Boolean(ownerQrImage),
  });

  // Member input inside group detail
  const [newMemberName, setNewMemberName] = useState('');

  const rememberMemberNames = (namesList) => {
    const incoming = (Array.isArray(namesList) ? namesList : [namesList])
      .map((n) => String(n || '').trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    setSavedMemberNames((prev) => {
      const next = [...prev];
      const existingLower = new Set(next.map((s) => s.toLowerCase()));
      let changed = false;
      incoming.forEach((n) => {
        if (!existingLower.has(n.toLowerCase())) {
          existingLower.add(n.toLowerCase());
          next.unshift(n);
          changed = true;
        }
      });
      if (!changed) return prev;
      const trimmed = next.slice(0, 60);
      try {
        localStorage.setItem(SAVED_MEMBER_NAMES_KEY, JSON.stringify(trimmed));
      } catch {
        // Ignore storage quota errors
      }
      return trimmed;
    });
  };

  // Add item form inside group detail
  const [itemForm, setItemForm] = useState({
    category: 'liquor',
    customCategory: '',
    label: '',
    qty: '1',
    unitPrice: '',
    consumers: [], // empty array = everyone in the group
  });

  // Multiple Pre-Paid Bills (จ่ายก่อนหลายบิล -> รวมที่คนเดียวแล้วโอนคืน, ไม่รวมใน PDF)
  const [advanceForm, setAdvanceForm] = useState({
    payerName: '',
    amount: '',
    note: '',
  });

  // Cash payments inside Section 2 (จ่ายเงินสดรวมกับสลิปเพื่อเทียบยอดรวมทั้งโต๊ะ)
  const [cashForm, setCashForm] = useState({
    amount: '',
    note: '',
  });

  // QR Viewer ({ group, amountOverride?, memberLabel?, drinks?, memberId?, memberObj? }) & Slip Lightbox
  const [qrViewerData, setQrViewerData] = useState(null);
  const [viewingSlipImg, setViewingSlipImg] = useState(null);
  const [isSavingQrCard, setIsSavingQrCard] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isValidatingSlips, setIsValidatingSlips] = useState(false);
  const [isValidatingPayerQr, setIsValidatingPayerQr] = useState(false);
  const [cardSponsorPick, setCardSponsorPick] = useState({});
  const [receiptMemberData, setReceiptMemberData] = useState(null);
  const [isExportingMemberReceipt, setIsExportingMemberReceipt] = useState(false);
  const [expandedConsumerItemIds, setExpandedConsumerItemIds] = useState({});

  const slipUploadRef = useRef(null);
  const payerQrUploadRef = useRef(null);

  const selectedGroup = useMemo(
    () => barSplits.find((g) => g.id === selectedGroupId) || null,
    [barSplits, selectedGroupId]
  );

  const handleAddCashPayment = (e) => {
    e.preventDefault();
    if (!selectedGroup) return;
    const amt = parseFloat(String(cashForm.amount || '').replace(/,/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) {
      showToastMessage(
        lang === 'en' ? 'Please enter cash amount greater than 0' : 'กรุณาระบุยอดเงินสดมากกว่า 0',
        'error'
      );
      return;
    }
    const nextCash = {
      id: `cash-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      amount: amt,
      note: cashForm.note.trim(),
      createdAt: Date.now(),
    };
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      cashPayments: [...(Array.isArray(g.cashPayments) ? g.cashPayments : []), nextCash],
    }));
    setCashForm({ amount: '', note: '' });
    showToastMessage(
      lang === 'en'
        ? `Added cash payment ฿${formatMoney(amt)}`
        : `เพิ่มยอดจ่ายเงินสด ฿${formatMoney(amt)} แล้ว`,
      'success'
    );
  };

  const handleRemoveCashPayment = (cashId) => {
    if (!selectedGroup) return;
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      cashPayments: (Array.isArray(g.cashPayments) ? g.cashPayments : []).filter(
        (c) => c.id !== cashId
      ),
    }));
  };

  const handleUpdateSlipAmount = (slipId, rawVal) => {
    if (!selectedGroup) return;
    const cleaned = String(rawVal ?? '').replace(/,/g, '').trim();
    const num = cleaned === '' ? 0 : parseFloat(cleaned);
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      slips: (g.slips || []).map((s) =>
        s.id === slipId
          ? {
              ...s,
              amount: Number.isFinite(num) && num >= 0 ? num : 0,
              amountChecked: true,
            }
          : s
      ),
    }));
  };

  const handleAddAdvancePayment = (e) => {
    e.preventDefault();
    if (!selectedGroup) return;
    const name = advanceForm.payerName.trim();
    const amt = parseFloat(advanceForm.amount);
    if (!name) {
      showToastMessage(
        lang === 'en' ? 'Please enter who paid in advance' : 'กรุณาระบุชื่อคนที่จ่ายก่อน',
        'error'
      );
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      showToastMessage(
        lang === 'en' ? 'Please enter an amount greater than 0' : 'กรุณาระบุยอดที่จ่ายก่อนมากกว่า 0',
        'error'
      );
      return;
    }
    const nextBill = {
      id: `adv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      payerName: name,
      amount: amt,
      note: advanceForm.note.trim(),
      createdAt: Date.now(),
    };
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      advancePayments: [...(Array.isArray(g.advancePayments) ? g.advancePayments : []), nextBill],
    }));
    setAdvanceForm({ payerName: '', amount: '', note: '' });
    showToastMessage(
      lang === 'en' ? `Added advance bill for ${name}` : `เพิ่มบิลจ่ายก่อนของ ${name} แล้ว`,
      'success'
    );
  };

  const handleRemoveAdvancePayment = (advId) => {
    if (!selectedGroup) return;
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      advancePayments: (Array.isArray(g.advancePayments) ? g.advancePayments : []).filter(
        (a) => a.id !== advId
      ),
    }));
  };

  // Auto-check legacy unverified slips (and scan missing amounts via OCR) when opening a group
  useEffect(() => {
    if (!selectedGroup) return undefined;
    const slips = Array.isArray(selectedGroup.slips) ? selectedGroup.slips : [];
    const needsCheck = slips.filter((s) => s && (s.bankVerified !== true || s.amountChecked !== true));
    if (needsCheck.length === 0) return undefined;

    let cancelled = false;
    (async () => {
      const checkedMap = {};
      let removedCount = 0;
      for (const s of needsCheck) {
        if (s.bankVerified !== true) {
          const res = await validateBankSlipImage(s.image);
          if (res.valid) {
            let detectedAmt = parseFloat(res.parsed?.amount) || 0;
            if (!(detectedAmt > 0)) {
              const ocr = await extractSlipDetailsViaOcr(s.image);
              detectedAmt = parseFloat(ocr?.amount) || 0;
            }
            checkedMap[s.id] = {
              bankVerified: true,
              bankCode: res.parsed?.bankCode || '',
              bankName: res.parsed?.bankName || '',
              qrRef: res.parsed?.refId || '',
              amount: detectedAmt,
              amountChecked: true,
            };
          } else {
            checkedMap[s.id] = { remove: true };
            removedCount += 1;
          }
        } else if (s.amountChecked !== true) {
          let detectedAmt = Number(s.amount) || 0;
          if (!(detectedAmt > 0)) {
            const ocr = await extractSlipDetailsViaOcr(s.image);
            detectedAmt = parseFloat(ocr?.amount) || 0;
          }
          checkedMap[s.id] = {
            amount: detectedAmt,
            amountChecked: true,
          };
        }
      }
      if (cancelled) return;
      setBarSplits((prev) =>
        prev.map((g) => {
          if (g.id !== selectedGroup.id) return g;
          const nextSlips = (g.slips || [])
            .map((s) => {
              const verdict = checkedMap[s.id];
              if (!verdict) return s;
              if (verdict.remove) return null;
              return { ...s, ...verdict };
            })
            .filter(Boolean);
          return { ...g, slips: nextSlips };
        })
      );
      if (removedCount > 0) {
        showToastMessage(
          `นำรูปที่ไม่ใช่สลิปธนาคารออกจากบิล ${removedCount} รูปแล้ว`,
          'neutral'
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedGroup?.id]);

  // Non-destructive verification & auto-name extraction for existing/legacy Payer QR images
  useEffect(() => {
    if (!selectedGroup || !selectedGroup.payerQrImage || selectedGroup.payerQrVerified) {
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const res = await validatePaymentQrImage(selectedGroup.payerQrImage);
      if (cancelled || !res.valid) return;
      setBarSplits((prev) =>
        prev.map((g) => {
          if (g.id !== selectedGroup.id) return g;
          const currentName = String(g.payerName || '').trim();
          const shouldAutoName =
            Boolean(res.recipientName) && (!currentName || currentName === ownerName);
          return {
            ...g,
            payerQrVerified: true,
            payerProxyId: res.proxyId || g.payerProxyId || '',
            ...(shouldAutoName ? { payerName: res.recipientName } : {}),
          };
        })
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedGroup?.id, selectedGroup?.payerQrImage, selectedGroup?.payerQrVerified]);

  const isOverlayOpen = Boolean(qrViewerData || viewingSlipImg || receiptMemberData);
  useEffect(() => {
    if (!isOverlayOpen || typeof document === 'undefined' || typeof window === 'undefined') {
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
  }, [isOverlayOpen]);

  // Reset itemForm category to the group's first sub-category whenever switching groups or splitType
  useEffect(() => {
    if (!selectedGroup) return;
    const cats = getCategoriesForGroup(selectedGroup);
    const firstCatId = cats[0]?.id || 'liquor';
    setItemForm((prev) =>
      cats.some((c) => c.id === prev.category)
        ? prev
        : { ...prev, category: firstCatId, customCategory: '' }
    );
  }, [selectedGroup?.id, selectedGroup?.splitType]);

  // Remembered member names across all groups + persisted localStorage
  const rememberedNames = useMemo(() => {
    const map = new Map();
    const addName = (raw) => {
      const clean = String(raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };
    // Most recent groups first
    const sortedGroups = [...barSplits].sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
    sortedGroups.forEach((g) => {
      (g.members || []).forEach((m) => addName(m?.name));
    });
    (savedMemberNames || []).forEach(addName);
    return Array.from(map.values());
  }, [barSplits, savedMemberNames]);

  // Monthly Category Cycle Summary (แยกตาม 5 หมวดใหญ่ ไม่แยกย่อย, เลือกดูรายคนได้จาก Dropdown)
  const cycleSummary = useMemo(() => {
    const currentYm = String(getTodayDate() || '').slice(0, 7);
    const monthSet = new Set();
    if (currentYm) monthSet.add(currentYm);

    const peopleMap = new Map();
    barSplits.forEach((g) => {
      const ym = String(g.date || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym)) monthSet.add(ym);
      (g.members || []).forEach((m) => {
        const clean = String(m?.name || '').trim();
        if (clean && !peopleMap.has(clean.toLowerCase())) {
          peopleMap.set(clean.toLowerCase(), clean);
        }
      });
    });

    const availableMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
    const allPeopleNames = Array.from(peopleMap.values()).sort((a, b) =>
      a.localeCompare(b, 'th')
    );

    // Default person: auto-match logged-in ownerName (or first token) if present, else 'all'
    const ownerClean = String(ownerName || '').trim().toLowerCase();
    const ownerFirst = ownerClean.split(/\s+/)[0] || '';
    const autoOwnerMatch =
      allPeopleNames.find((n) => {
        const low = n.toLowerCase();
        return (
          (ownerClean && (low === ownerClean || ownerClean.includes(low) || low.includes(ownerClean))) ||
          (ownerFirst && ownerFirst.length >= 2 && (low === ownerFirst || ownerFirst.startsWith(low)))
        );
      }) || 'all';

    const activePerson =
      cyclePerson === null
        ? autoOwnerMatch
        : cyclePerson === 'all' || allPeopleNames.some((n) => n.toLowerCase() === cyclePerson.toLowerCase())
        ? cyclePerson
        : 'all';

    const activeMonth =
      cycleMonth === 'all' || availableMonths.includes(cycleMonth)
        ? cycleMonth
        : availableMonths[0] || currentYm;

    const totalsByType = {};
    SPLIT_GROUP_TYPES.forEach((t) => {
      totalsByType[t.id] = {
        id: t.id,
        label: t.label,
        labelEn: t.labelEn,
        shortLabel: t.shortLabel,
        icon: t.icon,
        color: SPLIT_TYPE_CHART_COLORS[t.id] || SPLIT_TYPE_CHART_COLORS.drinks,
        amount: 0,
        groupCount: 0,
      };
    });

    let matchedGroupCount = 0;
    const activePersonLower = activePerson.toLowerCase();

    barSplits.forEach((g) => {
      const ym = String(g.date || '').slice(0, 7);
      if (activeMonth !== 'all' && ym !== activeMonth) return;

      const calc = getGroupCalculations(g);
      const typeId = SPLIT_GROUP_TYPES.some((t) => t.id === g.splitType) ? g.splitType : 'drinks';

      if (activePerson === 'all') {
        if (calc.total > 0) {
          totalsByType[typeId].amount += calc.total;
          totalsByType[typeId].groupCount += 1;
          matchedGroupCount += 1;
        }
      } else {
        const memberEntry = calc.perMemberList.find(
          (m) => m.name.trim().toLowerCase() === activePersonLower
        );
        if (memberEntry) {
          const spent = Number(memberEntry.grossTotal) || 0;
          if (spent > 0) {
            totalsByType[typeId].amount += spent;
            totalsByType[typeId].groupCount += 1;
            matchedGroupCount += 1;
          }
        }
      }
    });

    const rows = SPLIT_GROUP_TYPES.map((t) => totalsByType[t.id]);
    const grandTotal = rows.reduce((s, r) => s + r.amount, 0);
    const activeRows = rows.filter((r) => r.amount > 0);

    return {
      availableMonths,
      allPeopleNames,
      activeMonth,
      activePerson,
      rows,
      activeRows,
      grandTotal,
      matchedGroupCount,
    };
  }, [barSplits, cycleMonth, cyclePerson, ownerName, getTodayDate]);

  // Group sessions by date (descending), filtered by selected split category
  const groupedByDate = useMemo(() => {
    const filtered =
      selectedTypeFilter === 'all'
        ? barSplits
        : barSplits.filter((g) => (g.splitType || 'drinks') === selectedTypeFilter);
    const sorted = [...filtered].sort((a, b) => {
      const dCmp = (b.date || '').localeCompare(a.date || '');
      if (dCmp !== 0) return dCmp;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    const map = {};
    const list = [];
    sorted.forEach((g) => {
      const key = g.date || 'unknown';
      if (!map[key]) {
        map[key] = { date: key, label: formatThaiDateLabel(key), groups: [] };
        list.push(map[key]);
      }
      map[key].groups.push(g);
    });
    return list;
  }, [barSplits, selectedTypeFilter, formatThaiDateLabel]);

  const updateGroup = (groupId, updater) => {
    setBarSplits((prev) =>
      prev.map((g) =>
        g.id === groupId ? (typeof updater === 'function' ? updater(g) : { ...g, ...updater }) : g
      )
    );
  };

  const handleCreateGroup = (e) => {
    e.preventDefault();
    const chosenType = getSplitGroupTypeMeta(createForm.splitType);
    const venue = createForm.venueName.trim() || chosenType.label;
    const rawNames = createForm.memberNamesInput
      .split(/[,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (rawNames.length > 0) {
      rememberMemberNames(rawNames);
    }
    const members = rawNames.map((name, idx) => ({
      id: `mem-${Date.now().toString(36)}-${idx}`,
      name,
      paid: false,
      treatedBy: '',
    }));
    const people =
      members.length > 0 ? members.length : Math.max(1, parseInt(createForm.peopleCount, 10) || 1);

    const newGroup = {
      id: `bar-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      splitType: chosenType.id,
      venueName: venue,
      date: createForm.date || getTodayDate(),
      peopleCount: people,
      members,
      payerName: createForm.payerName.trim() || ownerName,
      payerQrImage: createForm.useOwnerQr && ownerQrImage ? ownerQrImage : '',
      slips: [],
      cashPayments: [],
      items: [],
      createdAt: Date.now(),
    };
    setBarSplits((prev) => [newGroup, ...prev]);
    setShowCreateModal(false);
    setSelectedGroupId(newGroup.id);
    setCreateForm({
      splitType: selectedTypeFilter === 'all' ? 'drinks' : selectedTypeFilter,
      venueName: '',
      date: getTodayDate(),
      peopleCount: '4',
      memberNamesInput: '',
      payerName: ownerName,
      useOwnerQr: Boolean(ownerQrImage),
    });
    showToastMessage(`สร้างกลุ่ม "${venue}" (${chosenType.label}) เรียบร้อยแล้ว`, 'success');
  };

  const handleDeleteGroup = (groupId) => {
    setBarSplits((prev) => prev.filter((g) => g.id !== groupId));
    if (selectedGroupId === groupId) setSelectedGroupId(null);
    showToastMessage('ลบกลุ่มหารค่าใช้จ่ายแล้ว', 'neutral');
  };

  const handleQuickAddMemberByName = (rawName) => {
    if (!selectedGroup) return;
    const n = String(rawName || '').trim();
    if (!n) return;
    const existingLower = new Set((selectedGroup.members || []).map((m) => m.name.toLowerCase()));
    if (existingLower.has(n.toLowerCase())) {
      showToastMessage('มีชื่อนี้อยู่ในวงแล้ว', 'error');
      return;
    }
    rememberMemberNames([n]);
    const newMem = {
      id: `mem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: n,
      paid: false,
      treatedBy: '',
    };
    updateGroup(selectedGroup.id, (g) => {
      const nextMembers = [...(g.members || []), newMem];
      return {
        ...g,
        members: nextMembers,
        peopleCount: nextMembers.length,
      };
    });
  };

  const toggleCreateFormMemberName = (name) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    setCreateForm((prev) => {
      const currentList = String(prev.memberNamesInput || '')
        .split(/[,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const existsIdx = currentList.findIndex(
        (s) => s.toLowerCase() === clean.toLowerCase()
      );
      const nextList =
        existsIdx >= 0
          ? currentList.filter((_, idx) => idx !== existsIdx)
          : [...currentList, clean];
      return {
        ...prev,
        memberNamesInput: nextList.join(', '),
        ...(nextList.length > 0 ? { peopleCount: String(nextList.length) } : {}),
      };
    });
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    if (!selectedGroup) return;
    const names = newMemberName
      .split(/[,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const existingLower = new Set((selectedGroup.members || []).map((m) => m.name.toLowerCase()));
    const toAdd = [];
    names.forEach((n, idx) => {
      if (!existingLower.has(n.toLowerCase())) {
        existingLower.add(n.toLowerCase());
        toAdd.push({
          id: `mem-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 4)}`,
          name: n,
          paid: false,
          treatedBy: '',
        });
      }
    });
    if (toAdd.length === 0) {
      showToastMessage('มีชื่อนี้อยู่ในวงแล้ว', 'error');
      return;
    }

    rememberMemberNames(toAdd.map((m) => m.name));
    updateGroup(selectedGroup.id, (g) => {
      const nextMembers = [...(g.members || []), ...toAdd];
      return {
        ...g,
        members: nextMembers,
        peopleCount: nextMembers.length,
      };
    });
    setNewMemberName('');
  };

  const handleToggleMemberPaid = (memberId) => {
    if (!selectedGroup) return;
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      members: (g.members || []).map((m) =>
        m.id === memberId ? { ...m, paid: !m.paid } : m
      ),
    }));
  };

  const handleSetMemberTreatedBy = (targetMemberId, sponsorMemberId) => {
    if (!selectedGroup || !targetMemberId) return;
    const members = selectedGroup.members || [];
    const target = members.find((m) => m.id === targetMemberId);
    if (!target) return;

    const cleanSponsorId = sponsorMemberId || '';
    if (cleanSponsorId) {
      if (cleanSponsorId === targetMemberId) return;
      if (wouldCreateTreatCycle(members, targetMemberId, cleanSponsorId)) {
        showToastMessage('ไม่สามารถเลี้ยงวนกลับหากันได้', 'error');
        return;
      }
    }

    const sponsor = cleanSponsorId ? members.find((m) => m.id === cleanSponsorId) : null;
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      members: (g.members || []).map((m) => {
        if (m.id === targetMemberId) {
          return { ...m, treatedBy: cleanSponsorId, paid: false };
        }
        if (cleanSponsorId && m.id === cleanSponsorId && m.paid) {
          return { ...m, paid: false };
        }
        return m;
      }),
    }));

    if (sponsor) {
      showToastMessage(
        `${sponsor.name} เลี้ยง ${target.name} ทั้งหมดแล้ว (หารจำนวนคนเท่าเดิม)`,
        'success'
      );
    } else {
      showToastMessage(`ยกเลิกการเลี้ยงทั้งหมดของ ${target.name} แล้ว`, 'neutral');
    }
  };

  const handleSetItemTreatedBy = (itemId, targetMemberId, sponsorMemberId) => {
    if (!selectedGroup) return;
    const members = selectedGroup.members || [];
    const items = selectedGroup.items || [];
    const item = items.find((it) => it.id === itemId);
    const target = members.find((m) => m.id === targetMemberId);
    if (!item || !target) return;

    const cleanSponsorId = sponsorMemberId && sponsorMemberId !== targetMemberId ? sponsorMemberId : '';
    const sponsor = cleanSponsorId ? members.find((m) => m.id === cleanSponsorId) : null;

    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      members: (g.members || []).map((m) => {
        if (m.id === targetMemberId || (cleanSponsorId && m.id === cleanSponsorId)) {
          return m.paid ? { ...m, paid: false } : m;
        }
        return m;
      }),
      items: (g.items || []).map((it) => {
        if (it.id !== itemId) return it;
        const nextMap = { ...(it.treatedByMap || {}) };
        if (cleanSponsorId) {
          nextMap[targetMemberId] = cleanSponsorId;
          // Ensure target is included in consumers when explicitly treated on this item
          const allIds = (g.members || []).map((mm) => mm.id);
          if (
            Array.isArray(it.consumers) &&
            it.consumers.length > 0 &&
            !it.consumers.includes(targetMemberId)
          ) {
            const nextConsumers = [...it.consumers, targetMemberId];
            const isAll = allIds.length > 0 && allIds.every((id) => nextConsumers.includes(id));
            return { ...it, consumers: isAll ? [] : nextConsumers, treatedByMap: nextMap };
          }
        } else {
          delete nextMap[targetMemberId];
        }
        return { ...it, treatedByMap: nextMap };
      }),
    }));

    if (sponsor) {
      showToastMessage(
        `${sponsor.name} เลี้ยงรายการ "${item.label}" ให้ ${target.name} แล้ว`,
        'success'
      );
    } else {
      showToastMessage(
        `ยกเลิกเลี้ยงรายการ "${item.label}" ของ ${target.name} แล้ว`,
        'neutral'
      );
    }
  };

  const handleSetMultipleItemsTreatedBy = (itemIds, targetMemberId, sponsorMemberId) => {
    if (!selectedGroup || !targetMemberId || !Array.isArray(itemIds) || itemIds.length === 0) {
      return;
    }
    const members = selectedGroup.members || [];
    const target = members.find((m) => m.id === targetMemberId);
    if (!target) return;

    const itemIdSet = new Set(itemIds);
    const cleanSponsorId = sponsorMemberId || '';

    if (cleanSponsorId) {
      if (cleanSponsorId === targetMemberId) return;
      const sponsor = members.find((m) => m.id === cleanSponsorId);
      if (!sponsor) return;

      const involvedResetIds = new Set([targetMemberId, cleanSponsorId]);
      (selectedGroup.items || []).forEach((it) => {
        if (!itemIdSet.has(it.id)) return;
        const prevSponsorId = (it.treatedByMap || {})[targetMemberId];
        if (prevSponsorId) involvedResetIds.add(prevSponsorId);
      });

      updateGroup(selectedGroup.id, (g) => ({
        ...g,
        members: (g.members || []).map((m) =>
          involvedResetIds.has(m.id) ? { ...m, paid: false } : m
        ),
        items: (g.items || []).map((it) => {
          if (!itemIdSet.has(it.id)) return it;
          const nextConsumers =
            Array.isArray(it.consumers) &&
            it.consumers.length > 0 &&
            !it.consumers.includes(targetMemberId)
              ? [...it.consumers, targetMemberId]
              : it.consumers;
          const nextMap = { ...(it.treatedByMap || {}) };
          nextMap[targetMemberId] = cleanSponsorId;
          return {
            ...it,
            consumers: nextConsumers,
            treatedByMap: nextMap,
          };
        }),
      }));

      showToastMessage(
        `${sponsor.name} รับเลี้ยง ${itemIds.length} รายการให้ ${target.name} แล้ว`,
        'success'
      );
    } else {
      const involvedResetIds = new Set([targetMemberId]);
      (selectedGroup.items || []).forEach((it) => {
        if (!itemIdSet.has(it.id)) return;
        const prevSponsorId = (it.treatedByMap || {})[targetMemberId];
        if (prevSponsorId) involvedResetIds.add(prevSponsorId);
      });

      updateGroup(selectedGroup.id, (g) => ({
        ...g,
        members: (g.members || []).map((m) =>
          involvedResetIds.has(m.id) ? { ...m, paid: false } : m
        ),
        items: (g.items || []).map((it) => {
          if (!itemIdSet.has(it.id)) return it;
          const nextMap = { ...(it.treatedByMap || {}) };
          delete nextMap[targetMemberId];
          return {
            ...it,
            treatedByMap: nextMap,
          };
        }),
      }));

      showToastMessage(
        `ยกเลิกการเลี้ยง ${itemIds.length} รายการของ ${target.name} แล้ว`,
        'neutral'
      );
    }
  };

  const handleCancelAllTreatsForMember = (targetMemberId) => {
    if (!selectedGroup) return;
    const target = (selectedGroup.members || []).find((m) => m.id === targetMemberId);
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      members: (g.members || []).map((m) =>
        m.id === targetMemberId ? { ...m, treatedBy: '' } : m
      ),
      items: (g.items || []).map((it) => {
        if (!it.treatedByMap || !it.treatedByMap[targetMemberId]) return it;
        const nextMap = { ...it.treatedByMap };
        delete nextMap[targetMemberId];
        return { ...it, treatedByMap: nextMap };
      }),
    }));
    if (target) {
      showToastMessage(`ยกเลิกการเลี้ยงของ ${target.name} แล้ว`, 'neutral');
    }
  };

  const handleRemoveMember = (memberId) => {
    if (!selectedGroup) return;
    updateGroup(selectedGroup.id, (g) => {
      const nextMembers = (g.members || [])
        .filter((m) => m.id !== memberId)
        .map((m) => (m.treatedBy === memberId ? { ...m, treatedBy: '' } : m));
      const nextItems = (g.items || []).map((it) => {
        const nextConsumers = Array.isArray(it.consumers)
          ? it.consumers.filter((cid) => cid !== memberId)
          : [];
        let nextTreatedMap = it.treatedByMap;
        if (it.treatedByMap && typeof it.treatedByMap === 'object') {
          nextTreatedMap = {};
          Object.entries(it.treatedByMap).forEach(([tid, sid]) => {
            if (tid !== memberId && sid && sid !== memberId) {
              nextTreatedMap[tid] = sid;
            }
          });
        }
        return {
          ...it,
          consumers: nextConsumers,
          ...(nextTreatedMap ? { treatedByMap: nextTreatedMap } : {}),
        };
      });
      return {
        ...g,
        members: nextMembers,
        peopleCount: nextMembers.length > 0 ? nextMembers.length : Math.max(1, g.peopleCount || 1),
        items: nextItems,
      };
    });
    setItemForm((prev) => ({
      ...prev,
      consumers: prev.consumers.filter((cid) => cid !== memberId),
    }));
  };

  const toggleFormConsumer = (memberId) => {
    setItemForm((prev) => {
      const exists = prev.consumers.includes(memberId);
      const next = exists
        ? prev.consumers.filter((id) => id !== memberId)
        : [...prev.consumers, memberId];
      return { ...prev, consumers: next };
    });
  };

  const toggleItemConsumer = (itemId, memberId) => {
    if (!selectedGroup) return;
    const allIds = (selectedGroup.members || []).map((m) => m.id);
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      items: (g.items || []).map((it) => {
        if (it.id !== itemId) return it;
        const current =
          Array.isArray(it.consumers) && it.consumers.length > 0 ? it.consumers : allIds;
        let next;
        if (current.includes(memberId)) {
          next = current.filter((cid) => cid !== memberId);
          if (next.length === 0) next = allIds; // keep at least 1
        } else {
          next = [...current, memberId];
        }
        const isAll = allIds.length > 0 && allIds.every((id) => next.includes(id));
        return { ...it, consumers: isAll ? [] : next };
      }),
    }));
  };

  const handleChangeItemQty = (itemId, delta) => {
    if (!selectedGroup) return;
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      items: (g.items || []).map((it) => {
        if (it.id !== itemId) return it;
        const nextQty = Math.max(1, Math.min(99, getItemQty(it) + delta));
        const unit = getItemUnitPrice(it);
        return { ...it, qty: nextQty, unitPrice: unit, amount: unit * nextQty };
      }),
    }));
  };

  const handleAddItem = (e) => {
    e.preventDefault();
    if (!selectedGroup) return;
    const unitPrice = parseFloat(String(itemForm.unitPrice).replace(/,/g, ''));
    const qty = Math.max(1, Math.min(99, parseInt(itemForm.qty, 10) || 1));
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      showToastMessage('กรุณาระบุราคาที่มากกว่า 0', 'error');
      return;
    }

    const catMeta = getCategoryMeta(itemForm.category);
    const customCat =
      catMeta.id === 'other'
        ? itemForm.customCategory.trim() || itemForm.label.trim()
        : '';
    if (catMeta.id === 'other' && !customCat) {
      showToastMessage('กรุณาระบุประเภทอื่นๆ (เช่น กับแกล้ม, น้ำแข็ง)', 'error');
      return;
    }

    const allMemberIds = (selectedGroup.members || []).map((m) => m.id);
    const isAllSelected =
      itemForm.consumers.length === 0 ||
      (allMemberIds.length > 0 && allMemberIds.every((id) => itemForm.consumers.includes(id)));

    const newItem = {
      id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      category: catMeta.id,
      customCategory: customCat,
      label: itemForm.label.trim() || (catMeta.id === 'other' ? customCat : catMeta.label),
      qty,
      unitPrice,
      amount: unitPrice * qty,
      consumers: isAllSelected ? [] : itemForm.consumers,
      createdAt: Date.now(),
    };
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      items: [newItem, ...(g.items || [])],
    }));
    setItemForm((prev) => ({
      ...prev,
      customCategory: prev.category === 'other' ? '' : prev.customCategory,
      label: '',
      qty: '1',
      unitPrice: '',
    }));
    showToastMessage(`เพิ่ม ${newItem.label} × ${qty} (฿${formatMoney(newItem.amount)}) แล้ว`, 'success');
  };

  const handleRemoveItem = (itemId) => {
    if (!selectedGroup) return;
    updateGroup(selectedGroup.id, (g) => ({
      ...g,
      items: (g.items || []).filter((it) => it.id !== itemId),
    }));
  };

  const handleUploadSlips = async (e) => {
    if (!selectedGroup) return;
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    e.target.value = '';
    setIsValidatingSlips(true);
    try {
      const validSlips = [];
      let rejectedCount = 0;

      for (const f of files) {
        const compressedImg = await compressImageToDataUrl(f, 1100, 0.82);
        const check = await validateBankSlipImage(compressedImg);
        if (check.valid) {
          let detectedAmt = parseFloat(check.parsed?.amount) || 0;
          if (!(detectedAmt > 0)) {
            const ocr = await extractSlipDetailsViaOcr(compressedImg);
            detectedAmt = parseFloat(ocr?.amount) || 0;
          }
          validSlips.push({
            id: `slip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            name: f.name,
            image: compressedImg,
            bankCode: check.parsed?.bankCode || '',
            bankName: check.parsed?.bankName || '',
            qrRef: check.parsed?.refId || '',
            amount: detectedAmt,
            amountChecked: true,
            bankVerified: true,
            createdAt: Date.now(),
          });
        } else {
          rejectedCount += 1;
        }
      }

      if (validSlips.length > 0) {
        updateGroup(selectedGroup.id, (g) => ({
          ...g,
          slips: [...validSlips, ...(g.slips || [])],
        }));
      }

      const detectedSum = validSlips.reduce((s, sl) => s + (Number(sl.amount) || 0), 0);
      const sumNote = detectedSum > 0 ? ` (อ่านยอดได้ ฿${formatMoney(detectedSum)})` : '';

      if (validSlips.length > 0 && rejectedCount > 0) {
        showToastMessage(
          `เพิ่มสลิปธนาคาร ${validSlips.length} รูปแล้ว${sumNote} และปฏิเสธรูปที่ไม่ใช่สลิปธนาคาร ${rejectedCount} รูป`,
          'neutral'
        );
      } else if (validSlips.length > 0) {
        showToastMessage(
          `ตรวจสอบและเพิ่มสลิปธนาคาร ${validSlips.length} รูปแล้ว${sumNote}`,
          'success'
        );
      } else {
        showToastMessage(
          `รูปที่เลือกไม่ใช่สลิปโอนเงินของธนาคาร (ปฏิเสธ ${rejectedCount} รูป)`,
          'error'
        );
      }
    } catch {
      showToastMessage('ตรวจสอบหรืออัปโหลดสลิปไม่สำเร็จ กรุณาลองใหม่', 'error');
    } finally {
      setIsValidatingSlips(false);
    }
  };

  const handleUploadPayerQr = async (e) => {
    if (!selectedGroup) return;
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setIsValidatingPayerQr(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1100, 0.9);
      const check = await validatePaymentQrImage(dataUrl);
      if (!check.valid) {
        showToastMessage(check.reason, 'error');
        return;
      }
      const patch = {
        payerQrImage: dataUrl,
        payerQrVerified: true,
        payerProxyId: check.proxyId || '',
      };
      if (check.recipientName) {
        patch.payerName = check.recipientName;
      }
      updateGroup(selectedGroup.id, patch);
      if (check.recipientName) {
        showToastMessage(
          lang === 'en'
            ? `PromptPay QR verified · Payer updated to "${check.recipientName}"`
            : `ตรวจสอบ QR รับเงินถูกต้อง · แก้ชื่อคนออกเงินก่อนเป็น "${check.recipientName}" แล้ว`,
          'success'
        );
      } else {
        showToastMessage(
          lang === 'en'
            ? 'PromptPay QR verified (please double check payer name)'
            : 'ตรวจสอบ QR รับเงิน PromptPay ถูกต้องแล้ว (กรุณาตรวจชื่อคนออกเงินก่อน)',
          'success'
        );
      }
    } catch {
      showToastMessage('ตรวจสอบหรืออัปโหลด QR Code ไม่สำเร็จ กรุณาลองใหม่', 'error');
    } finally {
      setIsValidatingPayerQr(false);
    }
  };

  const handleCopySummary = (group) => {
    const t = getGroupCalculations(group);
    const lines = [
      `สรุปหารค่าใช้จ่าย: ${group.venueName}`,
      `วันที่: ${formatThaiDateLabel(group.date)}`,
      `จำนวนคน: ${t.people} คน`,
      `------------------------`,
    ];

    if (t.activeCategoryBreakdown.length > 0) {
      t.activeCategoryBreakdown.forEach((cat) => {
        lines.push(`• ${cat.label}: ฿${formatMoney(cat.total)}`);
      });
    }
    lines.push(`รวมทั้งหมด: ฿${formatMoney(t.total)}`);

    if (t.perMemberList.length > 0) {
      if (t.unpaidMembers.length > 0) {
        lines.push(`------------------------`);
        lines.push(`ยังไม่โอน (${t.unpaidMembers.length} คน · ค้าง ฿${formatMoney(t.unpaidTotal)}):`);
        t.unpaidMembers.forEach((m) => {
          const drinkText =
            m.drinks.length > 0
              ? m.drinks.map((d) => `${d.label}${d.qty > 1 ? `×${d.qty}` : ''}`).join(', ')
              : 'ไม่มีรายการ';
          const treatText =
            m.treatingList && m.treatingList.length > 0
              ? ` + เลี้ยง ${m.treatingList.map((tr) => tr.memberName).join(', ')}`
              : '';
          const advText =
            m.advanceDeducted > 0
              ? ` − หักจ่ายก่อน ฿${formatMoney(m.advanceDeducted)}`
              : '';
          const refundText =
            m.refundDue > 0 ? ` · รอรับโอนคืน ฿${formatMoney(m.refundDue)}` : '';
          lines.push(
            `• ${m.name}: ฿${formatMoney(m.total)} (${drinkText}${treatText}${advText}${refundText})`
          );
        });
      }
      if (t.treatedMembers.length > 0) {
        lines.push(`------------------------`);
        lines.push(`มีคนเลี้ยงแล้ว (${t.treatedMembers.length} คน):`);
        t.treatedMembers.forEach((m) => {
          lines.push(
            `• ${m.name}: ฿0.00 (${m.treatedByName} เลี้ยงให้ ฿${formatMoney(m.ownTotal)})`
          );
        });
      }
      if (t.paidMembers.length > 0) {
        lines.push(`------------------------`);
        lines.push(`โอนแล้ว (${t.paidMembers.length} คน · ฿${formatMoney(t.paidTotal)}):`);
        t.paidMembers.forEach((m) => {
          lines.push(`✓ ${m.name} (จ่ายแล้ว ฿${formatMoney(m.total)})`);
        });
      }
    } else {
      lines.push(`ยอดโอนคนละ: ฿${formatMoney(t.perPerson)}`);
    }

    lines.push(`------------------------`);
    lines.push(`โอนให้: ${group.payerName || ownerName}`);

    navigator.clipboard?.writeText(lines.join('\n')).then(
      () => showToastMessage('คัดลอกสรุปยอดหารรายคนแล้ว ส่งลงกลุ่มเพื่อนได้เลย', 'success'),
      () => showToastMessage('คัดลอกไม่สำเร็จ', 'error')
    );
  };

  const handleExportPdf = async (group) => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const calc = getGroupCalculations(group);
      const { filename } = await exportBarSplitPdf({
        group,
        calc,
        ownerName,
        ownerQrImage,
        formatMoney,
        formatThaiDateLabel,
        lang,
      });
      showToastMessage(`สร้างไฟล์ PDF "${filename}" เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      showToastMessage(err?.message || 'สร้างไฟล์ PDF ไม่สำเร็จ', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleSaveQrCardImage = async (share = false) => {
    if (!qrViewerData || isSavingQrCard) return;
    const t = getGroupCalculations(qrViewerData.group);
    const displayAmt =
      typeof qrViewerData.amountOverride === 'number'
        ? qrViewerData.amountOverride
        : t.perPerson;
    const qrSrc = qrViewerData.group.payerQrImage || ownerQrImage;
    if (!qrSrc) return;

    const drinksPayload =
      Array.isArray(qrViewerData.drinks) && qrViewerData.drinks.length > 0
        ? qrViewerData.drinks
        : (qrViewerData.group.items || []).map((it) => ({
            id: it.id,
            label: it.label,
            qty: getItemQty(it),
            share: getItemTotal(it),
          }));

    setIsSavingQrCard(true);
    try {
      const { file, filename } = await generatePaymentQrCardPng({
        venueName: qrViewerData.group.venueName,
        dateLabel: formatThaiDateLabel(qrViewerData.group.date),
        payerName: qrViewerData.group.payerName || ownerName,
        memberLabel: qrViewerData.memberLabel || '',
        amountText: formatMoney(displayAmt),
        drinks: drinksPayload,
        qrImageSrc: qrSrc,
        lang,
        download: !share,
      });

      if (share && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: `QR รับเงิน ${qrViewerData.memberLabel || qrViewerData.group.venueName}`,
              text: `ยอดโอน ฿${formatMoney(displayAmt)} · โอนให้ ${qrViewerData.group.payerName || ownerName}`,
            });
            showToastMessage('แชร์รูป QR พร้อมยอดเงินแล้ว', 'success');
            return;
          }
        } catch (shareErr) {
          if (shareErr?.name === 'AbortError') return;
        }
        // Fallback to direct download if sharing files isn't supported
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      }

      showToastMessage(`บันทึกรูป "${filename}" เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      showToastMessage(err?.message || 'บันทึกรูป QR ไม่สำเร็จ', 'error');
    } finally {
      setIsSavingQrCard(false);
    }
  };

  const preventEnterSubmit = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    }
  };

  const activeFormCat = getCategoryMeta(itemForm.category);

  return (
    <div className="space-y-4 anim-view">
      {selectedGroup ? (
        (() => {
          const calc = getGroupCalculations(selectedGroup);
          const hasMembers = calc.members.length > 0;
          const activeGroupType = getSplitGroupTypeMeta(selectedGroup.splitType);
          const activeCategories = activeGroupType.categories;
          const ActiveTypeIcon = activeGroupType.icon;
          return (
            <div className="space-y-4">
              {/* Top Navigation Bar (Single clean row on both Mobile & Desktop) */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedGroupId(null)}
                  className={`min-h-[38px] px-2.5 sm:px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 ${bgCard}`}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="sm:hidden">{lang === 'en' ? 'Back' : 'กลับ'}</span>
                  <span className="hidden sm:inline">{lang === 'en' ? 'Back to Groups' : 'กลับไปรายการกลุ่ม'}</span>
                </button>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopySummary(selectedGroup)}
                    className={`min-h-[38px] px-2.5 sm:px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${bgCard}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'Copy' : 'คัดลอกสรุป'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={() => handleExportPdf(selectedGroup)}
                    className={`min-h-[38px] px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${btnPrimary}`}
                  >
                    {isExportingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isExportingPdf
                        ? lang === 'en'
                          ? 'PDF...'
                          : 'สร้าง PDF...'
                        : lang === 'en'
                        ? 'PDF'
                        : 'สรุป PDF'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 1. ภาพรวม — Hero Summary & Non-Zero Category Breakdown Card */}
              <section className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${bgCard}`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-semibold tracking-tight">
                        {selectedGroup.venueName}
                      </h2>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                          darkMode ? activeGroupType.badgeDark : activeGroupType.badgeLight
                        }`}
                      >
                        <ActiveTypeIcon className="w-3 h-3 shrink-0" />
                        <span>
                          {lang === 'en' ? activeGroupType.labelEn : activeGroupType.label}
                        </span>
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${bgSubtle}`}
                      >
                        {formatThaiDateLabel(selectedGroup.date)}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 ${textMuted}`}>
                      คนออกเงินก่อน:{' '}
                      <span className="font-semibold">{selectedGroup.payerName || ownerName}</span>
                    </p>
                  </div>

                  {/* People Count */}
                  {hasMembers ? (
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border self-start text-xs font-semibold ${bgSubtle}`}
                    >
                      <Users className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                      <span>สมาชิก {calc.members.length} คน (หารตามรายการ)</span>
                    </div>
                  ) : (
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border self-start ${bgSubtle}`}
                    >
                      <Users className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                      <span className="text-xs font-medium">จำนวนคน</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateGroup(selectedGroup.id, (g) => ({
                            ...g,
                            peopleCount: Math.max(1, (Number(g.peopleCount) || 1) - 1),
                          }))
                        }
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${bgCard}`}
                        aria-label="ลดจำนวนคน"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="99"
                        value={selectedGroup.peopleCount}
                        onKeyDown={preventEnterSubmit}
                        onChange={(e) => {
                          const v = Math.max(1, parseInt(e.target.value, 10) || 1);
                          updateGroup(selectedGroup.id, { peopleCount: v });
                        }}
                        className={`w-12 text-center py-1 rounded-lg border text-sm font-bold tabular-nums outline-none ${inputCls}`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateGroup(selectedGroup.id, (g) => ({
                            ...g,
                            peopleCount: Math.min(99, (Number(g.peopleCount) || 1) + 1),
                          }))
                        }
                        className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${bgCard}`}
                        aria-label="เพิ่มจำนวนคน"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Total vs Remaining Unpaid / Per Person (Clean neutral surfaces with semantic numbers) */}
                <div className="grid grid-cols-2 gap-3">
                  <div className={`rounded-xl border p-4 transition-colors ${bgSubtle}`}>
                    <p className={`text-xs font-medium ${textMuted}`}>
                      {lang === 'en' ? 'Table Grand Total' : 'ยอดรวมทั้งกลุ่ม'}
                    </p>
                    <p className="text-xl sm:text-3xl font-bold tabular-nums mt-1 truncate">
                      ฿{formatMoney(calc.total)}
                    </p>
                    {hasMembers && calc.paidCount > 0 && (
                      <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                        {lang === 'en' ? 'Paid' : 'โอนแล้ว'} ฿{formatMoney(calc.paidTotal)} ({calc.paidCount}/{calc.payingMembersCount}{' '}
                        {lang === 'en' ? 'ppl' : 'คน'})
                      </p>
                    )}
                    {hasMembers && calc.treatedMembers.length > 0 && (
                      <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
                        {lang === 'en'
                          ? `${calc.treatedMembers.length} treated (split by ${calc.people})`
                          : `มีคนเลี้ยง ${calc.treatedMembers.length} คน (หาร ${calc.people} คนเท่าเดิม)`}
                      </p>
                    )}
                  </div>
                  <div className={`rounded-xl border p-4 transition-colors ${bgSubtle}`}>
                    {hasMembers ? (
                      <>
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <p className={`text-xs font-medium ${textMuted}`}>
                            {lang === 'en'
                              ? `Unpaid Total (${calc.unpaidMembers.length})`
                              : `ยอดค้างชำระ (${calc.unpaidMembers.length} คน)`}
                          </p>
                          {calc.unpaidMembers.length === 0 && calc.total > 0 && (
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                darkMode
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                  : 'bg-emerald-100 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {lang === 'en' ? 'All paid' : 'ชำระครบแล้ว'}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xl sm:text-3xl font-bold tabular-nums mt-1 truncate ${
                            calc.unpaidTotal > 0
                              ? darkMode
                                ? 'text-rose-400'
                                : 'text-rose-600'
                              : darkMode
                              ? 'text-emerald-400'
                              : 'text-emerald-600'
                          }`}
                        >
                          ฿{formatMoney(calc.unpaidTotal)}
                        </p>
                        <p
                          className={`text-[11px] mt-1 tabular-nums ${
                            darkMode ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {lang === 'en'
                            ? `Avg ฿${formatMoney(calc.perPerson)}/person`
                            : `เฉลี่ยทั้งโต๊ะ ฿${formatMoney(calc.perPerson)}/คน`}
                        </p>
                      </>
                    ) : (
                      <>
                        <p
                          className={`text-xs font-medium ${
                            darkMode ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          {lang === 'en'
                            ? `Per Person (${calc.people})`
                            : `ตกคนละ (${calc.people} คน)`}
                        </p>
                        <p
                          className={`text-2xl sm:text-3xl font-bold tabular-nums mt-1 ${
                            darkMode ? 'text-rose-400' : 'text-rose-600'
                          }`}
                        >
                          ฿{formatMoney(calc.perPerson)}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {/* Non-Zero Category Breakdown Grid (omits 0-baht categories automatically) */}
                {calc.activeCategoryBreakdown.length > 0 && (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {calc.activeCategoryBreakdown.map((cat) => (
                      <div key={cat.key} className={`rounded-xl border p-3 ${bgSubtle}`}>
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dot}`} />
                          <span className="text-xs font-semibold truncate">{cat.label}</span>
                        </div>
                        <p className="text-base sm:text-lg font-bold tabular-nums mt-1">
                          ฿{formatMoney(cat.total)}
                        </p>
                        <p className={`text-[11px] tabular-nums mt-0.5 ${textMuted}`}>
                          เฉลี่ย ฿{formatMoney(cat.perPerson)}/คน
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 2. สลิปทั้งหมด + จ่ายเงินสด + ตรวจยอดรวมเทียบราคารวมทั้งโต๊ะ */}
              {(() => {
                const slipsList = Array.isArray(selectedGroup.slips) ? selectedGroup.slips : [];
                const cashList = Array.isArray(selectedGroup.cashPayments)
                  ? selectedGroup.cashPayments
                  : [];
                const missingPriceCount = slipsList.filter((s) => !(Number(s?.amount) > 0)).length;
                const diff = calc.proofTotal - calc.total;
                const hasAnyProof = calc.proofTotal > 0 || slipsList.length > 0 || cashList.length > 0;
                const isMatched =
                  calc.total > 0 && hasAnyProof && Math.abs(diff) < 0.01;
                const isShort = calc.total > 0 && hasAnyProof && diff < -0.01;
                const isOver = calc.total > 0 && hasAnyProof && diff > 0.01;

                return (
                  <section className={`rounded-[22px] border p-5 space-y-4 ${bgCard}`}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold flex items-center gap-1.5">
                        <Receipt className="w-4 h-4" />
                        <span>
                          {lang === 'en'
                            ? `All Slips & Cash (${slipsList.length} slips)`
                            : `สลิปทั้งหมด (${slipsList.length} ใบ)`}
                        </span>
                      </h3>
                      <button
                        type="button"
                        disabled={isValidatingSlips}
                        onClick={() => slipUploadRef.current?.click()}
                        className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${bgSubtle}`}
                      >
                        {isValidatingSlips ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isValidatingSlips
                            ? lang === 'en'
                              ? 'Checking slip & amount...'
                              : 'กำลังตรวจสลิป & อ่านราคา...'
                            : lang === 'en'
                            ? 'Add Slips'
                            : 'เพิ่มสลิปธนาคาร'}
                        </span>
                      </button>
                      <input
                        ref={slipUploadRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleUploadSlips}
                        className="hidden"
                      />
                    </div>

                    {/* Reconciliation Banner: Slips + Cash vs Grand Total */}
                    <div
                      className={`rounded-2xl border p-3.5 space-y-2.5 ${
                        isMatched
                          ? darkMode
                            ? 'bg-emerald-500/10 border-emerald-500/35'
                            : 'bg-emerald-50/80 border-emerald-200'
                          : isShort
                          ? darkMode
                            ? 'bg-rose-500/10 border-rose-500/35'
                            : 'bg-rose-50/80 border-rose-200'
                          : isOver
                          ? darkMode
                            ? 'bg-amber-500/10 border-amber-500/35'
                            : 'bg-amber-50/80 border-amber-200'
                          : bgSubtle
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          {isMatched ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span className="text-emerald-700 dark:text-emerald-300">
                                {lang === 'en'
                                  ? 'Slips + Cash match Grand Total ✓'
                                  : 'ยอดสลิป + เงินสด ตรงกับราคารวมแล้ว ✓'}
                              </span>
                            </>
                          ) : isShort ? (
                            <>
                              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                              <span className="text-rose-700 dark:text-rose-300">
                                {lang === 'en'
                                  ? `Short by ฿${formatMoney(Math.abs(diff))} vs Grand Total`
                                  : `ยอดรวมสลิป+เงินสด ยังขาดอีก ฿${formatMoney(Math.abs(diff))}`}
                              </span>
                            </>
                          ) : isOver ? (
                            <>
                              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span className="text-amber-700 dark:text-amber-300">
                                {lang === 'en'
                                  ? `Over Grand Total by ฿${formatMoney(diff)}`
                                  : `ยอดรวมสลิป+เงินสด เกินราคารวม ฿${formatMoney(diff)}`}
                              </span>
                            </>
                          ) : (
                            <span className={textMuted}>
                              {lang === 'en'
                                ? 'Upload slips or add cash to verify against Grand Total'
                                : 'อัปโหลดสลิปหรือใส่ยอดเงินสดเพื่อตรวจสอบให้ตรงกับราคารวมทั้งโต๊ะ'}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-bold tabular-nums">
                          ฿{formatMoney(calc.proofTotal)} / ฿{formatMoney(calc.total)}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div className={`rounded-xl border px-2.5 py-1.5 ${bgCard}`}>
                          <p className={textMuted}>{lang === 'en' ? 'Slips' : 'ยอดสลิป'}</p>
                          <p className="font-bold tabular-nums">฿{formatMoney(calc.slipsTotal)}</p>
                        </div>
                        <div className={`rounded-xl border px-2.5 py-1.5 ${bgCard}`}>
                          <p className={textMuted}>{lang === 'en' ? 'Cash' : 'จ่ายเงินสด'}</p>
                          <p className="font-bold tabular-nums">฿{formatMoney(calc.cashTotal)}</p>
                        </div>
                        <div className={`rounded-xl border px-2.5 py-1.5 ${bgCard}`}>
                          <p className={textMuted}>{lang === 'en' ? 'Table Total' : 'ราคารวมโต๊ะ'}</p>
                          <p className="font-bold tabular-nums">฿{formatMoney(calc.total)}</p>
                        </div>
                      </div>

                      {missingPriceCount > 0 && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">
                          {lang === 'en'
                            ? `${missingPriceCount} slip(s) could not auto-read amount — please enter amount under the slip`
                            : `มีสลิป ${missingPriceCount} ใบที่ระบบอ่านราคาไม่ชัดเจน กรุณากรอกยอดเงินใต้รูปสลิปได้เลย`}
                        </p>
                      )}
                    </div>

                    {/* Bank Slips Grid with Auto-Read / Editable Price */}
                    {slipsList.length === 0 ? (
                      <button
                        type="button"
                        disabled={isValidatingSlips}
                        onClick={() => slipUploadRef.current?.click()}
                        className={`w-full rounded-xl border border-dashed px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors disabled:opacity-60 ${
                          darkMode
                            ? 'border-slate-700 hover:border-slate-500 bg-slate-900/40'
                            : 'border-slate-300 hover:border-slate-500 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isValidatingSlips ? (
                            <Loader2 className="w-4 h-4 shrink-0 animate-spin text-blue-500" />
                          ) : (
                            <Upload className={`w-4 h-4 shrink-0 ${textMuted}`} />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {isValidatingSlips
                                ? lang === 'en'
                                  ? 'Checking bank QR slips...'
                                  : 'กำลังตรวจสอบ QR สลิปธนาคาร...'
                                : lang === 'en'
                                ? 'Upload bank slips (e-Slip QR)'
                                : 'แนบสลิปธนาคารเพื่อตรวจสอบยอดอัตโนมัติ'}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 shrink-0">
                          {lang === 'en' ? 'Choose files' : 'เลือกไฟล์'}
                        </span>
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                        {slipsList.map((slip) => (
                          <div
                            key={slip.id}
                            className={`rounded-xl overflow-hidden border flex flex-col ${bgSubtle}`}
                          >
                            <div className="relative aspect-[3/4] bg-slate-100 dark:bg-slate-900">
                              <img
                                src={slip.image}
                                alt={slip.name || 'สลิป'}
                                onClick={() => setViewingSlipImg(slip.image)}
                                className="w-full h-full object-cover cursor-pointer"
                              />
                              {slip.bankName && (
                                <div className="absolute bottom-1 left-1 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[9px] font-semibold max-w-[85%]">
                                  <BankLogo bankName={slip.bankName} size="xs" />
                                  <span className="truncate">
                                    {slip.bankName.replace(/.*?\(([^)]+)\).*/, '$1')}
                                  </span>
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateGroup(selectedGroup.id, (g) => ({
                                    ...g,
                                    slips: (g.slips || []).filter((s) => s.id !== slip.id),
                                  }))
                                }
                                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                                aria-label="ลบรูปสลิป"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="p-2 flex items-center gap-1">
                              <span className={`text-[11px] font-semibold shrink-0 ${textMuted}`}>
                                ฿
                              </span>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.01"
                                min="0"
                                value={slip.amount > 0 ? slip.amount : ''}
                                onKeyDown={preventEnterSubmit}
                                onChange={(e) => handleUpdateSlipAmount(slip.id, e.target.value)}
                                placeholder={lang === 'en' ? 'Amount' : 'กรอกยอด'}
                                className={`w-full px-2 py-1 rounded-lg border text-xs font-bold tabular-nums outline-none ${inputCls}`}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Cash Payment Section (จ่ายเงินสด) */}
                    <div className={`rounded-2xl border p-3.5 space-y-2.5 ${bgSubtle}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold flex items-center gap-1.5">
                          <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>{lang === 'en' ? 'Cash Payment' : 'จ่ายเงินสด'}</span>
                        </span>
                        {calc.cashTotal > 0 && (
                          <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                            รวมเงินสด ฿{formatMoney(calc.cashTotal)}
                          </span>
                        )}
                      </div>

                      <form
                        onSubmit={handleAddCashPayment}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2"
                      >
                        <div className="sm:col-span-4">
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0"
                            value={cashForm.amount}
                            onKeyDown={preventEnterSubmit}
                            onChange={(e) =>
                              setCashForm((p) => ({ ...p, amount: e.target.value }))
                            }
                            placeholder={lang === 'en' ? 'Cash amount (฿)' : 'ยอดจ่ายเงินสด (฿)'}
                            className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            value={cashForm.note}
                            onKeyDown={preventEnterSubmit}
                            onChange={(e) => setCashForm((p) => ({ ...p, note: e.target.value }))}
                            placeholder={
                              lang === 'en'
                                ? 'Note (e.g. paid cash at bar)'
                                : 'หมายเหตุ (เช่น จ่ายสดหน้าโต๊ะ)'
                            }
                            className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <button
                            type="submit"
                            className={`w-full min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${btnPrimary}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{lang === 'en' ? 'Add Cash' : 'เพิ่มเงินสด'}</span>
                          </button>
                        </div>
                      </form>

                      {cashList.length > 0 && (
                        <div className="space-y-1.5">
                          {cashList.map((c) => (
                            <div
                              key={c.id}
                              className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${bgCard}`}
                            >
                              <div className="min-w-0 flex items-center gap-1.5">
                                <Banknote className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="font-medium truncate">
                                  {c.note || (lang === 'en' ? 'Cash' : 'จ่ายเงินสด')}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                                  ฿{formatMoney(c.amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCashPayment(c.id)}
                                  className={`w-6 h-6 rounded-lg border flex items-center justify-center text-rose-500 cursor-pointer ${bgSubtle}`}
                                  title={lang === 'en' ? 'Remove cash entry' : 'ลบยอดเงินสดนี้'}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                );
              })()}

              {/* 3. แยกรายการค่าใช้จ่าย */}
              <section className={`rounded-[22px] border p-5 space-y-4 ${bgCard}`}>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold">แยกรายการค่าใช้จ่าย</h3>
                  <span className={`text-[11px] font-medium ${textMuted}`}>
                    {lang === 'en' ? activeGroupType.labelEn : `หมวด: ${activeGroupType.label}`}
                  </span>
                </div>

                  <form onSubmit={handleAddItem} className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {activeCategories.map((cat) => {
                        const active = itemForm.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setItemForm((p) => ({ ...p, category: cat.id }))}
                            className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                              active ? pillActive : bgSubtle
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                active ? 'bg-white' : cat.dot
                              }`}
                            />
                            <span>{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {itemForm.category === 'other' && (
                      <div>
                        <input
                          type="text"
                          value={itemForm.customCategory}
                          onKeyDown={preventEnterSubmit}
                          onChange={(e) =>
                            setItemForm((p) => ({ ...p, customCategory: e.target.value }))
                          }
                          placeholder={activeGroupType.otherPlaceholder}
                          className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          value={itemForm.label}
                          onKeyDown={preventEnterSubmit}
                          onChange={(e) => setItemForm((p) => ({ ...p, label: e.target.value }))}
                          placeholder={activeGroupType.itemPlaceholder}
                          className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                        />
                      </div>
                      <div className="grid grid-cols-2 sm:col-span-5 gap-2">
                        <input
                          type="number"
                          inputMode="decimal"
                          enterKeyHint="done"
                          step="0.01"
                          min="0"
                          value={itemForm.unitPrice}
                          onKeyDown={preventEnterSubmit}
                          onChange={(e) =>
                            setItemForm((p) => ({ ...p, unitPrice: e.target.value }))
                          }
                          placeholder={`ราคา/${activeFormCat.unit}`}
                          className={`w-full px-3 py-2.5 rounded-xl border text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                        />
                        <div
                          className={`flex items-center justify-between rounded-xl border px-1.5 ${inputCls}`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setItemForm((p) => ({
                                ...p,
                                qty: String(Math.max(1, (parseInt(p.qty, 10) || 1) - 1)),
                              }))
                            }
                            className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                            aria-label="ลดจำนวน"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
                            {Math.max(1, parseInt(itemForm.qty, 10) || 1)} {activeFormCat.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setItemForm((p) => ({
                                ...p,
                                qty: String(Math.min(99, (parseInt(p.qty, 10) || 1) + 1)),
                              }))
                            }
                            className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                            aria-label="เพิ่มจำนวน"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="submit"
                          className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${btnPrimary}`}
                        >
                          <Plus className="w-4 h-4" />
                          <span>เพิ่มรายการ</span>
                        </button>
                      </div>
                    </div>

                    {/* Choose who drank this item */}
                    {hasMembers && (
                      <div className={`rounded-xl border p-3 space-y-2 ${bgSubtle}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[11px] font-semibold ${textMuted}`}>
                            ใครกินรายการนี้บ้าง? (หารเฉพาะคนที่เลือก)
                          </span>
                          <button
                            type="button"
                            onClick={() => setItemForm((p) => ({ ...p, consumers: [] }))}
                            className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 cursor-pointer hover:underline"
                          >
                            เลือกทุกคน
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setItemForm((p) => ({ ...p, consumers: [] }))}
                            className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                              itemForm.consumers.length === 0 ? pillActive : bgCard
                            }`}
                          >
                            ทุกคน ({calc.members.length})
                          </button>
                          {calc.members.map((m) => {
                            const selected = itemForm.consumers.includes(m.id);
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => toggleFormConsumer(m.id)}
                                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  selected ? pillActive : bgCard
                                }`}
                              >
                                {selected && <Check className="w-3 h-3" />}
                                <span>{m.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </form>

                  {(selectedGroup.items || []).length === 0 ? (
                    <div className={`rounded-xl border p-6 text-center ${bgSubtle}`}>
                      <p className="text-xs font-medium">ยังไม่มีรายการในวงนี้</p>
                      <p className={`text-[11px] mt-0.5 ${textMuted}`}>
                        เลือกหมวด ใส่ราคาและจำนวน แล้วกด "+ เพิ่มรายการ"
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {(selectedGroup.items || []).map((item) => {
                        const cat = getCategoryMeta(item.category);
                        const catDisplay = getItemCategoryDisplay(item);
                        const qty = getItemQty(item);
                        const unit = getItemUnitPrice(item);
                        const rowTotal = unit * qty;
                        const activeConsumerIds =
                          Array.isArray(item.consumers) && item.consumers.length > 0
                            ? item.consumers.filter((cid) => calc.members.some((m) => m.id === cid))
                            : [];
                        const isEveryone = !hasMembers || activeConsumerIds.length === 0;
                        const shareCount = isEveryone ? calc.people : activeConsumerIds.length;
                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl border p-3.5 space-y-2.5 ${bgSubtle}`}
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${
                                    darkMode ? cat.badgeDark : cat.badgeLight
                                  }`}
                                >
                                  {catDisplay}
                                </span>
                                <span className="text-xs sm:text-sm font-semibold truncate">
                                  {item.label}
                                </span>
                                <span className={`text-[11px] tabular-nums ${textMuted}`}>
                                  (฿{formatMoney(unit)}/{cat.unit})
                                </span>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <div
                                  className={`inline-flex items-center gap-1 rounded-lg border px-1 py-0.5 ${bgCard}`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleChangeItemQty(item.id, -1)}
                                    className="w-6 h-6 rounded flex items-center justify-center cursor-pointer"
                                    aria-label="ลดจำนวน"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs font-semibold tabular-nums px-1">
                                    {qty} {cat.unit}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleChangeItemQty(item.id, 1)}
                                    className="w-6 h-6 rounded flex items-center justify-center cursor-pointer"
                                    aria-label="เพิ่มจำนวน"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>

                                <div className="text-right min-w-[74px]">
                                  <p className="text-sm font-bold tabular-nums">
                                    ฿{formatMoney(rowTotal)}
                                  </p>
                                  <p className={`text-[10px] tabular-nums ${textMuted}`}>
                                    คนละ ฿{formatMoney(rowTotal / Math.max(1, shareCount))}
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.id)}
                                  className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer text-rose-500 ${bgCard}`}
                                  aria-label="ลบรายการ"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {hasMembers && (() => {
                              const isExpanded = Boolean(expandedConsumerItemIds[item.id]) || !isEveryone;
                              return (
                                <div className="space-y-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-800/80">
                                  {!isExpanded ? (
                                    <div className="flex items-center justify-between gap-2">
                                      <span className={`text-[11px] font-medium ${textMuted}`}>
                                        {lang === 'en'
                                          ? `Shared by all (${calc.members.length} people)`
                                          : `หารทุกคน (${calc.members.length} คน)`}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedConsumerItemIds((prev) => ({
                                            ...prev,
                                            [item.id]: true,
                                          }))
                                        }
                                        className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
                                      >
                                        {lang === 'en' ? 'Customize' : 'เลือกคนหาร'}
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`text-[10px] font-medium ${textMuted}`}>
                                        {lang === 'en' ? 'Shared by:' : 'ผู้หาร:'}
                                      </span>
                                      {calc.members.map((m) => {
                                        const drinksThis =
                                          isEveryone || activeConsumerIds.includes(m.id);
                                        return (
                                          <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => toggleItemConsumer(item.id, m.id)}
                                            className={`px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${
                                              drinksThis
                                                ? darkMode
                                                  ? 'bg-blue-500/20 border-blue-500/40 text-blue-200'
                                                  : 'bg-blue-50 border-blue-200 text-[#1D4ED8]'
                                                : `${bgCard} opacity-50 line-through`
                                            }`}
                                          >
                                            {m.name}
                                          </button>
                                        );
                                      })}
                                      {isEveryone && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedConsumerItemIds((prev) => ({
                                              ...prev,
                                              [item.id]: false,
                                            }))
                                          }
                                          className={`text-[10px] font-semibold ml-auto cursor-pointer ${textMuted}`}
                                        >
                                          {lang === 'en' ? 'Collapse' : 'ย่อ'}
                                        </button>
                                      )}
                                    </div>
                                  )}
                                {item.treatedByMap &&
                                  Object.entries(item.treatedByMap).some(([, sid]) => Boolean(sid)) && (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {Object.entries(item.treatedByMap).map(([targetId, sid]) => {
                                        if (!sid) return null;
                                        const sp = calc.members.find((mm) => mm.id === sid);
                                        const tg = calc.members.find((mm) => mm.id === targetId);
                                        if (!sp || !tg) return null;
                                        return (
                                          <span
                                            key={targetId}
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                                              darkMode
                                                ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                                : 'bg-amber-50 border-amber-200 text-amber-700'
                                            }`}
                                          >
                                            <Gift className="w-2.5 h-2.5 shrink-0" />
                                            <span>
                                              {sp.name} {lang === 'en' ? 'treats' : 'เลี้ยง'} {tg.name}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => handleSetItemTreatedBy(item.id, targetId, '')}
                                              className="ml-0.5 hover:text-rose-500 cursor-pointer"
                                              title={lang === 'en' ? 'Cancel treat' : 'ยกเลิกเลี้ยงรายการนี้'}
                                            >
                                              <X className="w-2.5 h-2.5" />
                                            </button>
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

              {/* 4. รายชื่อ — Members Section + Treat-Friend + Advance Deduction + Paid Checkboxes */}
              <section className={`rounded-[22px] border p-5 space-y-4 ${bgCard}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h3 className="text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                      <Users className="w-4 h-4" />
                      <span>รายชื่อคนในวง &amp; ยอดที่ต้องจ่ายแยกคน ({calc.members.length} คน)</span>
                    </h3>
                    {hasMembers ? (
                      <p className={`text-xs mt-0.5 tabular-nums ${textMuted}`}>
                        ยังไม่จ่าย {calc.unpaidMembers.length} คน (฿{formatMoney(calc.unpaidTotal)}) ·
                        โอนแล้ว {calc.paidCount} คน
                        {calc.treatedMembers.length > 0
                          ? ` · เลี้ยง ${calc.treatedMembers.length} คน`
                          : ''}
                      </p>
                    ) : (
                      <p className={`text-xs mt-0.5 ${textMuted}`}>
                        ใส่ชื่อคนที่มา แล้วติ๊กเลือกว่าใครกินรายการไหน ระบบจะหารเฉพาะรายการที่คนนั้นกิน
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <form onSubmit={handleAddMember} className="flex items-center gap-2 flex-1 sm:flex-initial">
                      <input
                        type="text"
                        list={`saved-members-${selectedGroup.id}`}
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        placeholder={
                          lang === 'en'
                            ? 'Friend names (comma separated)'
                            : 'ใส่ชื่อเพื่อน (คั่นด้วย , ได้)'
                        }
                        className={`flex-1 sm:w-48 px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                      />
                      <datalist id={`saved-members-${selectedGroup.id}`}>
                        {rememberedNames.map((rName) => (
                          <option key={rName} value={rName} />
                        ))}
                      </datalist>
                      <button
                        type="submit"
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer ${btnPrimary}`}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? 'Add' : 'เพิ่มชื่อ'}</span>
                      </button>
                    </form>
                  </div>
                </div>

                {/* Quick-pick remembered names not yet in this group */}
                {(() => {
                  const inGroupLower = new Set(
                    (selectedGroup.members || []).map((m) => m.name.trim().toLowerCase())
                  );
                  const suggestions = rememberedNames.filter(
                    (rName) => !inGroupLower.has(rName.toLowerCase())
                  );
                  if (suggestions.length === 0) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-[11px] font-medium ${textMuted}`}>
                        {lang === 'en' ? 'Recent names (tap to add):' : 'ชื่อที่เคยเพิ่ม (แตะเพื่อเพิ่ม):'}
                      </span>
                      {suggestions.slice(0, 16).map((rName) => (
                        <button
                          key={rName}
                          type="button"
                          onClick={() => handleQuickAddMemberByName(rName)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors hover:border-blue-400 ${bgSubtle}`}
                        >
                          <Plus className="w-3 h-3 text-blue-500" />
                          <span>{rName}</span>
                        </button>
                      ))}
                    </div>
                  );
                })()}

                {calc.members.length === 0 ? (
                  <div className={`rounded-xl border p-4 text-center ${bgSubtle}`}>
                    <p className={`text-xs ${textMuted}`}>
                      {lang === 'en'
                        ? 'No members added yet — add friends above to split per item'
                        : 'ยังไม่ได้ใส่ชื่อสมาชิก — ใส่ชื่อเพื่อนด้านบนเพื่อแยกว่าใครกินอะไรและต้องจ่ายกี่บาท'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Unpaid Members (Expanded Cards) */}
                    {calc.unpaidMembers.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {calc.unpaidMembers.map((m) => {
                          const payableDrinks = (m.drinks || []).filter((d) => !d.effectiveSponsorId);
                          const remainingOwnTotal = payableDrinks.reduce(
                            (sum, d) => sum + (Number(d.share) || 0),
                            0
                          );
                          const combinedDrinksForQr = [
                            ...payableDrinks.map((d) => ({
                              id: d.id,
                              label: d.label,
                              qty: d.qty,
                              share: d.share,
                              sponsorName: '',
                            })),
                            ...(m.treatingItems || []).map((tr) => ({
                              id: `treat-${tr.memberId}-${tr.itemId || 'all'}`,
                              label: tr.memberName,
                              treatedMemberName: tr.memberName,
                              itemLabel: tr.isFullTreat
                                ? lang === 'en'
                                  ? 'All items'
                                  : 'ทั้งหมด'
                                : tr.itemLabel,
                              qty: tr.qty || 1,
                              share: tr.amount,
                              isTreat: true,
                            })),
                          ];
                          const eligibleSponsors = calc.members.filter(
                            (cand) =>
                              cand.id !== m.id &&
                              !wouldCreateTreatCycle(selectedGroup.members || [], m.id, cand.id)
                          );
                          const selectedCardSponsorId = eligibleSponsors.some(
                            (s) => s.id === cardSponsorPick[m.id]
                          )
                            ? cardSponsorPick[m.id]
                            : '';
                          const selectedCardSponsorObj = eligibleSponsors.find(
                            (s) => s.id === selectedCardSponsorId
                          );
                          const catGroupsMap = {};
                          payableDrinks.forEach((d) => {
                            const catKey = d.category === 'other'
                              ? `other:${String(d.customCategory || '').trim() || 'other'}`
                              : d.category || 'liquor';
                            const catLabel = getItemCategoryDisplay(d);
                            if (!catGroupsMap[catKey]) {
                              catGroupsMap[catKey] = { key: catKey, label: catLabel, itemIds: [], total: 0 };
                            }
                            catGroupsMap[catKey].itemIds.push(d.id);
                            catGroupsMap[catKey].total += Number(d.share) || 0;
                          });
                          const multiCatGroups = Object.values(catGroupsMap).filter(
                            (g) => g.itemIds.length > 1
                          );
                          return (
                            <div
                              key={m.id}
                              className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 ${bgSubtle}`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleMemberPaid(m.id)}
                                      className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${bgCard} hover:border-emerald-500`}
                                      title="ติ๊กว่าโอนแล้ว"
                                      aria-label={`ติ๊กว่า ${m.name} โอนแล้ว`}
                                    >
                                      <span className="w-2.5 h-2.5 rounded-sm border border-slate-400/60" />
                                    </button>
                                    <span className="text-sm font-semibold truncate">{m.name}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                                      ฿{formatMoney(m.total)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveMember(m.id)}
                                      className={`w-6 h-6 rounded-lg border flex items-center justify-center text-rose-500 cursor-pointer ${bgCard}`}
                                      title="ลบชื่อนี้ออกจากวง"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>

                                {payableDrinks.length === 0 ? (
                                  <p className={`text-[11px] mt-1.5 ${textMuted}`}>
                                    {m.drinks.length > 0
                                      ? lang === 'en'
                                        ? 'All own items treated by others'
                                        : 'รายการตัวเองมีคนจ่ายให้ครบแล้ว'
                                      : lang === 'en'
                                      ? 'No items yet'
                                      : 'ยังไม่มีรายการที่กิน'}
                                  </p>
                                ) : (
                                  <div className="mt-2 space-y-1">
                                    {payableDrinks.map((d, i) => {
                                      const cat = getCategoryMeta(d.category);
                                      return (
                                        <div
                                          key={`${d.id}-${i}`}
                                          className="flex items-center justify-between gap-2 text-[11px]"
                                        >
                                          <span className="flex items-center gap-1.5 min-w-0">
                                            <span
                                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${cat.dot}`}
                                            />
                                            <span className="truncate">
                                              {d.label}
                                              {d.qty > 1 ? ` ×${d.qty}` : ''}
                                            </span>
                                          </span>
                                          <span className={`tabular-nums shrink-0 ${textMuted}`}>
                                            ฿{formatMoney(d.share)}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {m.treatingItems && m.treatingItems.length > 0 && (
                                  <div className="mt-2 pt-2 border-t border-amber-200/70 dark:border-amber-500/20 space-y-1">
                                    {m.treatingItems.map((tr) => (
                                      <div
                                        key={`${tr.memberId}-${tr.itemId || 'all'}`}
                                        className="flex items-center justify-between gap-2 text-[11px]"
                                      >
                                        <span className="inline-flex items-center gap-1 min-w-0 text-amber-700 dark:text-amber-300 font-semibold">
                                          <Gift className="w-3 h-3 shrink-0" />
                                          <span className="truncate">
                                            {tr.isFullTreat
                                              ? lang === 'en'
                                                ? `Treat ${tr.memberName} (All)`
                                                : `เลี้ยง ${tr.memberName} (ทั้งหมด)`
                                              : `${lang === 'en' ? 'Treat' : 'เลี้ยง'} ${tr.memberName} · ${tr.itemLabel}${
                                                  tr.qty > 1 ? ` ×${tr.qty}` : ''
                                                }`}
                                          </span>
                                        </span>
                                        <span className="inline-flex items-center gap-1 shrink-0">
                                          <span className="tabular-nums font-semibold text-amber-700 dark:text-amber-300">
                                            ฿{formatMoney(tr.amount)}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              tr.isFullTreat
                                                ? handleSetMemberTreatedBy(tr.memberId, '')
                                                : handleSetItemTreatedBy(tr.itemId, tr.memberId, '')
                                            }
                                            className="w-4 h-4 rounded flex items-center justify-center text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                            title={`ยกเลิกเลี้ยง ${tr.memberName}`}
                                            aria-label={`ยกเลิกเลี้ยง ${tr.memberName}`}
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {m.advancePaid > 0 && (
                                  <div className="mt-2 pt-2 border-t border-violet-200/70 dark:border-violet-500/25 space-y-1 text-[11px]">
                                    <div className="flex items-center justify-between gap-2 text-violet-700 dark:text-violet-300 font-semibold">
                                      <span className="truncate">
                                        {lang === 'en' ? 'Pre-paid deducted' : 'หักที่จ่ายก่อนแล้ว'}
                                      </span>
                                      <span className="tabular-nums shrink-0">
                                        −฿{formatMoney(m.advanceDeducted)}
                                      </span>
                                    </div>
                                    {m.refundDue > 0 && (
                                      <div className="flex items-center justify-between gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                                        <span className="truncate">
                                          {lang === 'en' ? 'Refund due' : 'รอรับโอนคืนส่วนต่าง'}
                                        </span>
                                        <span className="tabular-nums shrink-0">
                                          +฿{formatMoney(m.refundDue)}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="space-y-1.5">
                                {eligibleSponsors.length > 0 && payableDrinks.length > 0 && (
                                  <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className={`shrink-0 ${textMuted}`}>
                                        {lang === 'en' ? 'Paid by?' : 'มีคนจ่ายให้?'}
                                      </span>
                                      <select
                                        value={selectedCardSponsorId}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setCardSponsorPick((prev) => ({
                                            ...prev,
                                            [m.id]: val,
                                          }));
                                        }}
                                        aria-label={`เลือกคนจ่ายให้ ${m.name}`}
                                        className={`flex-1 min-w-0 px-2 py-1 rounded-lg border text-[11px] font-medium outline-none cursor-pointer ${inputCls}`}
                                      >
                                        <option value="">
                                          {lang === 'en' ? 'Pays self' : 'จ่ายเอง'}
                                        </option>
                                        {eligibleSponsors.map((cand) => (
                                          <option key={cand.id} value={cand.id}>
                                            {cand.name}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    {selectedCardSponsorId && (
                                      <div className="flex items-center justify-between gap-2 text-[11px]">
                                        <span className="shrink-0 font-semibold text-amber-600 dark:text-amber-400">
                                          {lang === 'en' ? 'Which item?' : 'จ่ายอะไรให้?'}
                                        </span>
                                        <select
                                          value=""
                                          onChange={(e) => {
                                            const choice = e.target.value;
                                            if (!choice) return;
                                            if (choice === 'all') {
                                              handleSetMemberTreatedBy(m.id, selectedCardSponsorId);
                                            } else if (choice.startsWith('cat:')) {
                                              const catKey = choice.slice(4);
                                              const ids = catGroupsMap[catKey]?.itemIds || [];
                                              handleSetMultipleItemsTreatedBy(
                                                ids,
                                                m.id,
                                                selectedCardSponsorId
                                              );
                                            } else if (choice.startsWith('item:')) {
                                              const itemId = choice.slice(5);
                                              handleSetItemTreatedBy(
                                                itemId,
                                                m.id,
                                                selectedCardSponsorId
                                              );
                                            }
                                            setCardSponsorPick((prev) => ({ ...prev, [m.id]: '' }));
                                          }}
                                          aria-label={`เลือกรายการที่ ${selectedCardSponsorObj?.name || ''} จ่ายให้ ${m.name}`}
                                          className={`flex-1 min-w-0 px-2 py-1 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${inputCls} ${
                                            darkMode
                                              ? '!border-amber-400/75 text-amber-200'
                                              : '!border-amber-400 text-amber-800'
                                          }`}
                                        >
                                          <option value="">
                                            {lang === 'en'
                                              ? `-- Select item (${selectedCardSponsorObj?.name || ''}) --`
                                              : `-- เลือกรายการที่จ่ายให้ --`}
                                          </option>
                                          <option value="all">
                                            {lang === 'en'
                                              ? `All remaining items (฿${formatMoney(remainingOwnTotal)})`
                                              : `ทั้งหมด (${payableDrinks.length} รายการ · ฿${formatMoney(remainingOwnTotal)})`}
                                          </option>
                                          {multiCatGroups.map((cg) => (
                                            <option key={cg.key} value={`cat:${cg.key}`}>
                                              {lang === 'en'
                                                ? `All ${cg.label} (${cg.itemIds.length} · ฿${formatMoney(cg.total)})`
                                                : `หมวด${cg.label} ทั้งหมด (${cg.itemIds.length} · ฿${formatMoney(cg.total)})`}
                                            </option>
                                          ))}
                                          {payableDrinks.map((d) => (
                                            <option key={d.id} value={`item:${d.id}`}>
                                              {getItemCategoryDisplay(d)} · {d.label}
                                              {d.qty > 1 ? ` ×${d.qty}` : ''} (฿
                                              {formatMoney(d.share)})
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {m.total > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setQrViewerData({
                                        group: selectedGroup,
                                        amountOverride: m.total,
                                        memberLabel: m.name,
                                        memberId: m.id,
                                        memberObj: m,
                                        drinks: combinedDrinksForQr,
                                      })
                                    }
                                    className={`w-full min-h-[34px] rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${bgCard}`}
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
                                    <span>
                                      {lang === 'en' ? `QR for ${m.name}` : `QR ยอดของ ${m.name}`}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Treated Members (Compact Purple Rows) */}
                    {calc.treatedMembers.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            {lang === 'en'
                              ? `Treated (${calc.treatedMembers.length})`
                              : `มีคนเลี้ยงแล้ว (${calc.treatedMembers.length} คน)`}
                          </span>
                          <span className={`text-[11px] ${textMuted}`}>
                            {lang === 'en'
                              ? 'Moved to sponsor balance'
                              : 'ย้ายยอดไปรวมที่คนเลี้ยงแล้ว'}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {calc.treatedMembers.map((m) => (
                            <div
                              key={m.id}
                              className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                                darkMode
                                  ? 'bg-amber-500/10 border-amber-500/25'
                                  : 'bg-amber-50/70 border-amber-200'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <Gift className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span className="text-xs sm:text-sm font-semibold truncate">
                                  {m.name}
                                </span>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-600/15 text-amber-700 dark:text-amber-300 shrink-0 truncate max-w-[140px]">
                                  {m.primarySponsorName || m.treatedByName}{' '}
                                  {lang === 'en' ? 'treats' : 'เลี้ยงให้'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className={`hidden sm:inline text-[11px] tabular-nums ${textMuted}`}>
                                  ({lang === 'en' ? 'was' : 'เดิม'} ฿{formatMoney(m.ownTotal)})
                                </span>
                                <span className="text-xs font-bold tabular-nums text-amber-700 dark:text-amber-300">
                                  ฿0.00
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCancelAllTreatsForMember(m.id)}
                                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-semibold cursor-pointer ${bgCard}`}
                                >
                                  {lang === 'en' ? 'Undo' : 'ยกเลิก'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMember(m.id)}
                                  className={`w-6 h-6 rounded-lg border flex items-center justify-center text-rose-500 cursor-pointer ${bgCard}`}
                                  title="ลบชื่อนี้ออกจากวง"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Paid Members (Collapsed Compact Rows) */}
                    {calc.paidMembers.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            โอนแล้ว ({calc.paidMembers.length} คน · รวม ฿{formatMoney(calc.paidTotal)})
                          </span>
                          <span className={`text-[11px] tabular-nums ${textMuted}`}>
                            คงเหลือที่ยังไม่ได้จ่าย ฿{formatMoney(calc.unpaidTotal)}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {calc.paidMembers.map((m) => (
                            <div
                              key={m.id}
                              className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                                darkMode
                                  ? 'bg-emerald-500/10 border-emerald-500/25'
                                  : 'bg-emerald-50/70 border-emerald-200'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleMemberPaid(m.id)}
                                  className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
                                  title="กดเพื่อยกเลิกติ๊กโอนแล้ว"
                                  aria-label={`ยกเลิกสถานะโอนแล้วของ ${m.name}`}
                                >
                                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                                </button>
                                <span className="text-xs sm:text-sm font-semibold truncate">
                                  {m.name}
                                </span>
                                <span className="hidden sm:inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                                  โอนแล้ว
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                <span className="text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                                  <span className="sm:hidden">โอนแล้ว </span>
                                  <span className="hidden sm:inline">(จ่ายแล้ว </span>฿{formatMoney(m.total)}
                                  <span className="hidden sm:inline">)</span>
                                </span>
                                <span className="hidden sm:inline text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                                  ฿0.00
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReceiptMemberData({
                                      group: selectedGroup,
                                      member: m,
                                    })
                                  }
                                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${bgCard} text-emerald-700 dark:text-emerald-300 hover:border-emerald-400`}
                                  title="ออกใบเสร็จแยกรายการ"
                                >
                                  <Receipt className="w-3 h-3" />
                                  <span>{lang === 'en' ? 'Receipt' : 'ใบเสร็จ'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMember(m.id)}
                                  className={`w-6 h-6 rounded-lg border flex items-center justify-center text-rose-500 cursor-pointer ${bgCard}`}
                                  title="ลบชื่อนี้ออกจากวง"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* 5. จ่ายก่อนหลายบิล & สรุปยอดโอนคืน (หักจากค่าหารเหล้าโดยตรง) */}
              {(() => {
                const advBills = Array.isArray(selectedGroup.advancePayments)
                  ? selectedGroup.advancePayments
                  : [];
                const collectorName = (selectedGroup.payerName || ownerName || '').trim();
                const byPayer = {};
                advBills.forEach((b) => {
                  const rawName = String(b.payerName || '').trim();
                  const key = rawName.toLowerCase();
                  if (!key) return;
                  if (!byPayer[key]) {
                    byPayer[key] = { name: rawName, advanceTotal: 0, bills: [] };
                  }
                  byPayer[key].advanceTotal += Number(b.amount) || 0;
                  byPayer[key].bills.push(b);
                });

                const settlements = Object.values(byPayer).map((entry) => {
                  // Match against calculated perMemberList (grossTotal = ค่าเหล้า/ค่าใช้จ่ายก่อนหักจ่ายก่อน)
                  const matchedMember = calc.perMemberList.find(
                    (m) => m.name.trim().toLowerCase() === entry.name.toLowerCase()
                  );
                  const ownShare = matchedMember ? Number(matchedMember.grossTotal) || 0 : 0;
                  const netBack = entry.advanceTotal - ownShare;
                  const isCollector =
                    collectorName && entry.name.toLowerCase() === collectorName.toLowerCase();
                  return {
                    ...entry,
                    ownShare,
                    netBack,
                    isCollector,
                    matched: Boolean(matchedMember),
                  };
                });

                const totalAdvanceAll = advBills.reduce((s, b) => s + (Number(b.amount) || 0), 0);
                const totalToTransferBack = settlements
                  .filter((s) => !s.isCollector && s.netBack > 0)
                  .reduce((sum, s) => sum + s.netBack, 0);

                return (
                  <section className={`rounded-[22px] border p-5 space-y-4 ${bgCard}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                          <Receipt className="w-4 h-4 text-violet-500" />
                          <span>
                            {lang === 'en'
                              ? 'Pre-Paid Bills & Reimbursement Settlement'
                              : 'จ่ายก่อนหลายบิล & สรุปยอดโอนคืน'}
                          </span>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${bgSubtle}`}>
                            {lang === 'en' ? 'Not shown in PDF' : 'ไม่แสดงในบิล PDF'}
                          </span>
                        </h3>
                        <p className={`text-xs mt-0.5 ${textMuted}`}>
                          {lang === 'en'
                            ? `Deducted directly from each person's split above — ${collectorName || 'main collector'} only transfers back any remaining difference`
                            : `หักออกจากยอดหารค่าเหล้าด้านบนให้อัตโนมัติ และสรุปยอดที่ ${collectorName || 'คนรับโอนหลัก'} ต้องโอนคืนส่วนต่าง`}
                        </p>
                      </div>
                      {totalAdvanceAll > 0 && (
                        <div className="text-right shrink-0">
                          <p className={`text-[10px] font-medium ${textMuted}`}>
                            {lang === 'en' ? 'Total Pre-Paid' : 'รวมยอดจ่ายก่อนทั้งหมด'}
                          </p>
                          <p className="text-sm font-bold tabular-nums text-violet-600 dark:text-violet-400">
                            ฿{formatMoney(totalAdvanceAll)}
                          </p>
                        </div>
                      )}
                    </div>

                    {calc.members.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-[11px] font-medium ${textMuted}`}>
                          {lang === 'en' ? 'Quick pick:' : 'เลือกชื่อจากในวง:'}
                        </span>
                        {calc.members.map((m) => {
                          const active =
                            advanceForm.payerName.trim().toLowerCase() ===
                            m.name.trim().toLowerCase();
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                setAdvanceForm((p) => ({ ...p, payerName: m.name }))
                              }
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                active ? pillActive : bgSubtle
                              }`}
                            >
                              {m.name}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <form onSubmit={handleAddAdvancePayment} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          list={`adv-members-${selectedGroup.id}`}
                          value={advanceForm.payerName}
                          onChange={(e) =>
                            setAdvanceForm((p) => ({ ...p, payerName: e.target.value }))
                          }
                          placeholder={lang === 'en' ? 'Who paid first?' : 'ชื่อคนที่จ่ายก่อน...'}
                          className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                        />
                        <datalist id={`adv-members-${selectedGroup.id}`}>
                          {calc.members.map((m) => (
                            <option key={m.id} value={m.name} />
                          ))}
                        </datalist>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          value={advanceForm.amount}
                          onChange={(e) =>
                            setAdvanceForm((p) => ({ ...p, amount: e.target.value }))
                          }
                          placeholder={lang === 'en' ? 'Amount (฿)' : 'ยอดที่จ่ายก่อน (฿)'}
                          className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={advanceForm.note}
                          onChange={(e) =>
                            setAdvanceForm((p) => ({ ...p, note: e.target.value }))
                          }
                          placeholder={lang === 'en' ? 'Bill note (optional)' : 'บิลอะไร (ไม่บังคับ)'}
                          className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          className={`w-full min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${btnPrimary}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Add' : 'เพิ่มบิล'}</span>
                        </button>
                      </div>
                    </form>

                    {advBills.length > 0 && (
                      <div className="space-y-3">
                        {/* Individual advance bills list */}
                        <div className="space-y-1.5">
                          {advBills.map((b) => (
                            <div
                              key={b.id}
                              className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${bgSubtle}`}
                            >
                              <div className="min-w-0 flex items-center gap-2 flex-wrap">
                                <span className="font-semibold truncate">{b.payerName}</span>
                                {b.note && (
                                  <span className={`text-[11px] truncate ${textMuted}`}>
                                    · {b.note}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-bold tabular-nums">
                                  ฿{formatMoney(b.amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAdvancePayment(b.id)}
                                  className={`w-6 h-6 rounded-lg border flex items-center justify-center text-rose-500 cursor-pointer ${bgCard}`}
                                  title={lang === 'en' ? 'Remove bill' : 'ลบบิลนี้'}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Consolidated Reimbursement Summary */}
                        <div
                          className={`rounded-2xl border p-3.5 space-y-2 ${
                            darkMode
                              ? 'bg-violet-500/10 border-violet-500/30'
                              : 'bg-violet-50/70 border-violet-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-violet-700 dark:text-violet-300">
                              {lang === 'en'
                                ? `Transfer Summary from ${collectorName || 'Collector'} (after deducting split)`
                                : `สรุปยอดโอนคืนจาก ${collectorName || 'คนรับโอนหลัก'} (หักค่าหารเหล้าแล้ว)`}
                            </span>
                            {totalToTransferBack > 0 && (
                              <span className="font-bold tabular-nums text-violet-700 dark:text-violet-300">
                                {lang === 'en' ? 'Total return' : 'ต้องโอนคืนรวม'} ฿
                                {formatMoney(totalToTransferBack)}
                              </span>
                            )}
                          </div>
                          <div className="space-y-1.5">
                            {settlements.map((s) => (
                              <div
                                key={s.name}
                                className={`rounded-xl border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs ${bgCard}`}
                              >
                                <div className="min-w-0">
                                  <span className="font-semibold">{s.name}</span>
                                  {s.isCollector && (
                                    <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-300">
                                      {lang === 'en' ? 'Main Collector' : 'คนรวมยอด'}
                                    </span>
                                  )}
                                  <p className={`text-[11px] tabular-nums ${textMuted}`}>
                                    {lang === 'en'
                                      ? `Pre-paid ฿${formatMoney(s.advanceTotal)} − Drink split ฿${formatMoney(s.ownShare)}`
                                      : `จ่ายก่อน ฿${formatMoney(s.advanceTotal)} − หักค่าหารเหล้า ฿${formatMoney(s.ownShare)}`}
                                  </p>
                                </div>
                                <div className="shrink-0 sm:text-right">
                                  {s.isCollector ? (
                                    <span className="text-xs font-bold tabular-nums text-blue-600 dark:text-blue-400">
                                      {lang === 'en' ? 'Keeps remainder' : 'หักเก็บไว้ที่ตัวเอง'} ฿
                                      {formatMoney(Math.max(0, s.netBack))}
                                    </span>
                                  ) : s.netBack > 0 ? (
                                    <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                                      {lang === 'en' ? `Transfer back ฿${formatMoney(s.netBack)}` : `โอนคืนให้ ${s.name} ฿${formatMoney(s.netBack)}`}
                                    </span>
                                  ) : s.netBack < 0 ? (
                                    <span className="text-xs font-bold tabular-nums text-rose-600 dark:text-rose-400">
                                      {lang === 'en'
                                        ? `Still owes ฿${formatMoney(Math.abs(s.netBack))}`
                                        : `หักแล้วเหลือโอนเพิ่ม ฿${formatMoney(Math.abs(s.netBack))}`}
                                    </span>
                                  ) : (
                                    <span className={`text-xs font-bold tabular-nums ${textMuted}`}>
                                      {lang === 'en' ? 'Even (฿0.00)' : 'หักพอดีกัน (฿0.00)'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </section>
                );
              })()}

              {/* 6. สลิปคนออกก่อน (QR Code รับเงินคนออกเงินก่อน) */}
              <section className={`rounded-[22px] border p-5 space-y-3 ${bgCard}`}>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    <QrCode className="w-4 h-4" />
                    <span>
                      {lang === 'en' ? 'Payer Receiving QR' : 'สลิป / QR คนออกก่อน'}
                    </span>
                  </h3>
                  {selectedGroup.payerQrImage && selectedGroup.payerQrVerified && (
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                        darkMode
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>{lang === 'en' ? 'Verified PromptPay' : 'ตรวจ QR พร้อมเพย์แล้ว'}</span>
                    </span>
                  )}
                  <input
                    ref={payerQrUploadRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadPayerQr}
                    className="hidden"
                  />
                </div>

                <div>
                  <label className={`block text-[11px] font-medium mb-1 ${textMuted}`}>
                    {lang === 'en'
                      ? 'Paid First By (auto-filled from QR)'
                      : 'ชื่อคนออกเงินก่อน (อ่านอัตโนมัติจาก QR หรือแก้เอง)'}
                  </label>
                  <input
                    type="text"
                    value={selectedGroup.payerName || ''}
                    onKeyDown={preventEnterSubmit}
                    onChange={(e) =>
                      updateGroup(selectedGroup.id, { payerName: e.target.value })
                    }
                    placeholder={lang === 'en' ? 'Recipient name' : 'ชื่อคนรับโอน'}
                    className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                  />
                </div>

                {selectedGroup.payerQrImage ? (
                  <div className="space-y-2.5">
                    <div
                      onClick={() =>
                        setQrViewerData({
                          group: selectedGroup,
                          drinks: (selectedGroup.items || []).map((it) => ({
                            id: it.id,
                            label: it.label,
                            qty: getItemQty(it),
                            share: getItemTotal(it),
                          })),
                        })
                      }
                      className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-center overflow-hidden cursor-pointer"
                    >
                      <img
                        src={selectedGroup.payerQrImage}
                        alt="QR คนออกเงินก่อน"
                        className="block max-h-64 max-w-full w-auto h-auto object-contain mx-auto rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setQrViewerData({
                            group: selectedGroup,
                            drinks: (selectedGroup.items || []).map((it) => ({
                              id: it.id,
                              label: it.label,
                              qty: getItemQty(it),
                              share: getItemTotal(it),
                            })),
                          })
                        }
                        className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
                      >
                        {lang === 'en' ? 'Enlarge QR' : 'ขยาย QR ให้เพื่อนสแกน'}
                      </button>
                      <button
                        type="button"
                        disabled={isValidatingPayerQr}
                        onClick={() => payerQrUploadRef.current?.click()}
                        className={`min-h-[38px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${bgSubtle}`}
                      >
                        {isValidatingPayerQr && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>
                          {isValidatingPayerQr
                            ? lang === 'en'
                              ? 'Scanning QR...'
                              : 'กำลังตรวจ & อ่านชื่อ...'
                            : lang === 'en'
                            ? 'Change QR'
                            : 'เปลี่ยนรูป QR'}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={isValidatingPayerQr}
                      onClick={() => payerQrUploadRef.current?.click()}
                      className={`w-full min-h-[40px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${bgSubtle}`}
                    >
                      {isValidatingPayerQr ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isValidatingPayerQr
                          ? lang === 'en'
                            ? 'Checking QR & reading account name...'
                            : 'กำลังตรวจสอบ QR และอ่านชื่อบัญชี...'
                          : lang === 'en'
                          ? 'Upload Payer PromptPay QR'
                          : 'อัปโหลด QR คนออกเงินก่อน'}
                      </span>
                    </button>
                    {ownerQrImage && (
                      <button
                        type="button"
                        onClick={() => {
                          updateGroup(selectedGroup.id, {
                            payerName: ownerName,
                            payerQrImage: ownerQrImage,
                          });
                          showToastMessage('ใช้ QR เจ้าของระบบแล้ว', 'success');
                        }}
                        className={`w-full min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${btnPrimary}`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>ใช้ QR ของฉัน ({ownerName})</span>
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* ลบกลุ่มนี้ — ย้ายมาไว้ล่างสุด */}
              <button
                type="button"
                onClick={() => handleDeleteGroup(selectedGroup.id)}
                className={`w-full min-h-[44px] rounded-2xl border text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center justify-center gap-1.5 cursor-pointer ${bgCard}`}
              >
                <Trash2 className="w-4 h-4" />
                <span>{lang === 'en' ? 'Delete This Group' : 'ลบกลุ่มนี้'}</span>
              </button>

            </div>
          );
        })()
      ) : (
        /* Group List View (Grouped by Date + Category Filter) */
        <>
          <div className={`rounded-[22px] border p-4 sm:p-5 space-y-3.5 ${bgCard}`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold tracking-tight">
                  {lang === 'en' ? 'Split Expenses' : 'หารค่าใช้จ่าย'}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCreateForm({
                      splitType: selectedTypeFilter === 'all' ? 'drinks' : selectedTypeFilter,
                      venueName: '',
                      date: getTodayDate(),
                      peopleCount: '4',
                      memberNamesInput: '',
                      payerName: ownerName,
                      useOwnerQr: Boolean(ownerQrImage),
                    });
                    setShowCreateModal(true);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${btnPrimary}`}
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'en' ? 'New Split Group' : 'สร้างวงหารใหม่'}</span>
                </button>
              </div>
            </div>

            {/* Category Selector Pills (เลือกหมวดก่อนสร้าง/ดูรายการ) */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTypeFilter('all')}
                className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  selectedTypeFilter === 'all' ? pillActive : bgSubtle
                }`}
              >
                <span>{lang === 'en' ? 'All' : 'ทั้งหมด'}</span>
                <span className="text-[10px] opacity-80 tabular-nums">({barSplits.length})</span>
              </button>
              {SPLIT_GROUP_TYPES.map((tMeta) => {
                const IconComp = tMeta.icon;
                const count = barSplits.filter((g) => (g.splitType || 'drinks') === tMeta.id).length;
                const active = selectedTypeFilter === tMeta.id;
                return (
                  <button
                    key={tMeta.id}
                    type="button"
                    onClick={() => setSelectedTypeFilter(tMeta.id)}
                    className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      active ? pillActive : bgSubtle
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'en' ? tMeta.labelEn : tMeta.label}</span>
                    {count > 0 && (
                      <span className="text-[10px] opacity-80 tabular-nums">({count})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Monthly Category Cycle Summary (Compact Donut Chart — ซ่อนหมวดที่ไม่มียอด + ย่อขนาดให้กะทัดรัด) */}
          {(() => {
            const donutSize = 86;
            const donutStroke = 10;
            const donutRadius = (donutSize - donutStroke) / 2;
            const donutCirc = 2 * Math.PI * donutRadius;
            let accLen = 0;
            const segments = cycleSummary.activeRows.map((row) => {
              const len =
                cycleSummary.grandTotal > 0
                  ? donutCirc * (row.amount / cycleSummary.grandTotal)
                  : 0;
              const seg = { ...row, len, offset: -accLen };
              accLen += len;
              return seg;
            });

            const personTitle =
              cycleSummary.activePerson === 'all'
                ? lang === 'en'
                  ? 'All Members'
                  : 'รวมทุกคน'
                : cycleSummary.activePerson;

            return (
              <section className={`rounded-[20px] border p-3.5 space-y-2.5 ${bgCard}`}>
                {/* Compact Header + Month & Person Dropdowns */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <PieChart className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                    <h3 className="text-xs sm:text-sm font-semibold tracking-tight truncate">
                      {lang === 'en' ? 'Monthly Summary' : 'สรุปรายหมวด'}
                    </h3>
                    <span className={`text-[10px] truncate ${textMuted}`}>
                      ({personTitle} · {cycleSummary.matchedGroupCount}{' '}
                      {lang === 'en' ? 'grp' : 'วง'})
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 w-full sm:w-auto">
                    {/* Month Dropdown */}
                    <div className="relative shrink-0">
                      <select
                        value={cycleSummary.activeMonth}
                        onChange={(e) => setCycleMonth(e.target.value)}
                        aria-label={lang === 'en' ? 'Select month' : 'เลือกเดือน'}
                        className={`appearance-none pl-2.5 pr-7 py-1 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${inputCls}`}
                      >
                        {cycleSummary.availableMonths.map((ym) => (
                          <option key={ym} value={ym}>
                            {formatSplitMonthLabel(ym, lang)}
                          </option>
                        ))}
                        <option value="all">{lang === 'en' ? 'All Time' : 'ทุกเดือน'}</option>
                      </select>
                      <ChevronDown
                        className={`w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none ${textMuted}`}
                      />
                    </div>

                    {/* Person Dropdown */}
                    <div className="relative flex-1 sm:flex-initial min-w-[120px]">
                      <select
                        value={cycleSummary.activePerson}
                        onChange={(e) => setCyclePerson(e.target.value)}
                        aria-label={lang === 'en' ? 'Select person' : 'เลือกดูรายคน'}
                        className={`w-full appearance-none pl-2.5 pr-7 py-1 rounded-lg border text-[11px] font-semibold outline-none cursor-pointer ${inputCls}`}
                      >
                        <option value="all">
                          {lang === 'en' ? 'All (Table Total)' : 'รวมทุกคน (ทั้งวง)'}
                        </option>
                        {cycleSummary.allPeopleNames.map((pName) => (
                          <option key={pName} value={pName}>
                            {pName}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className={`w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none ${textMuted}`}
                      />
                    </div>
                  </div>
                </div>

                {/* Compact Side-by-Side Donut Ring + Non-Zero Categories Only */}
                {cycleSummary.activeRows.length === 0 ? (
                  <p className={`text-[11px] text-center py-2 ${textMuted}`}>
                    {lang === 'en'
                      ? 'No expenses recorded for this period'
                      : 'ยังไม่มียอดค่าใช้จ่ายในช่วงเวลานี้'}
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
                        {segments.map((seg) => (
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
                          ฿{formatMoney(cycleSummary.grandTotal)}
                        </span>
                        <span className={`text-[9px] font-medium ${textMuted}`}>
                          {cycleSummary.activeMonth === 'all'
                            ? lang === 'en'
                              ? 'Total'
                              : 'รวม'
                            : lang === 'en'
                            ? 'Month'
                            : 'เดือนนี้'}
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      {cycleSummary.activeRows.map((row) => {
                        const pct =
                          cycleSummary.grandTotal > 0
                            ? Math.round((row.amount / cycleSummary.grandTotal) * 100)
                            : 0;
                        const IconComp = row.icon;
                        return (
                          <div
                            key={row.id}
                            onClick={() =>
                              setSelectedTypeFilter((prev) => (prev === row.id ? 'all' : row.id))
                            }
                            className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] cursor-pointer transition-colors ${bgSubtle}`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <IconComp className={`w-3.5 h-3.5 shrink-0 ${row.color.text}`} />
                              <span className="font-semibold truncate">
                                {lang === 'en' ? row.labelEn : row.label}
                              </span>
                              <span
                                className={`text-[9px] font-semibold px-1 py-0.2 rounded tabular-nums ${bgCard} ${textMuted}`}
                              >
                                {pct}%
                              </span>
                            </div>
                            <span
                              className={`font-bold tabular-nums shrink-0 ${row.color.text}`}
                            >
                              ฿{formatMoney(row.amount)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

          {groupedByDate.length === 0 ? (
            (() => {
              const filterMeta =
                selectedTypeFilter === 'all'
                  ? null
                  : getSplitGroupTypeMeta(selectedTypeFilter);
              const EmptyIcon = filterMeta ? filterMeta.icon : Wine;
              return (
                <div className={`rounded-[22px] border p-10 text-center space-y-2.5 ${bgCard}`}>
                  <EmptyIcon className={`w-8 h-8 mx-auto ${textMuted}`} />
                  <p className="text-sm font-semibold">
                    {filterMeta
                      ? lang === 'en'
                        ? `No "${filterMeta.labelEn}" groups yet`
                        : `ยังไม่มีกลุ่มหมวด "${filterMeta.label}"`
                      : lang === 'en'
                      ? 'No expense split groups yet'
                      : 'ยังไม่มีกลุ่มหารค่าใช้จ่าย'}
                  </p>
                  <p className={`text-xs ${textMuted}`}>
                    {filterMeta
                      ? lang === 'en'
                        ? `Tap below to start calculating ${filterMeta.labelEn}`
                        : `กดปุ่มด้านล่างเพื่อสร้างวงหาร "${filterMeta.label}" พร้อมรายการเฉพาะหมวด`
                      : lang === 'en'
                      ? 'Tap "+ New Split Group" to choose a category and split bills'
                      : 'กดปุ่ม "+ สร้างวงหารใหม่" เพื่อเลือกหมวดและคำนวณยอดแยกคน'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateForm({
                        splitType: filterMeta ? filterMeta.id : 'drinks',
                        venueName: '',
                        date: getTodayDate(),
                        peopleCount: '4',
                        memberNamesInput: '',
                        payerName: ownerName,
                        useOwnerQr: Boolean(ownerQrImage),
                      });
                      setShowCreateModal(true);
                    }}
                    className={`mt-1 min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${btnPrimary}`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {filterMeta
                        ? lang === 'en'
                          ? `New ${filterMeta.labelEn} Group`
                          : `สร้างกลุ่ม${filterMeta.label}`
                        : lang === 'en'
                        ? 'New Split Group'
                        : 'สร้างวงหารใหม่'}
                    </span>
                  </button>
                </div>
              );
            })()
          ) : (
            <div className="space-y-4">
              {groupedByDate.map((dateGroup) => (
                <div key={dateGroup.date} className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span
                      className={`text-xs font-semibold inline-flex items-center gap-1.5 ${textMuted}`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      {dateGroup.label}
                    </span>
                    <span className={`text-xs tabular-nums ${textMuted}`}>
                      {dateGroup.groups.length} วง
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {dateGroup.groups.map((group) => {
                      const t = getGroupCalculations(group);
                      const hasMembers = t.members.length > 0;
                      const gType = getSplitGroupTypeMeta(group.splitType);
                      const GTypeIcon = gType.icon;
                      return (
                        <div
                          key={group.id}
                          onClick={() => setSelectedGroupId(group.id)}
                          className={`rounded-[22px] border p-4 sm:p-5 space-y-3 cursor-pointer transition-colors ${bgCard} ${
                            darkMode ? 'hover:border-slate-700' : 'hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h3 className="text-sm sm:text-base font-semibold truncate">
                                  {group.venueName}
                                </h3>
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 shrink-0 ${
                                    darkMode ? gType.badgeDark : gType.badgeLight
                                  }`}
                                >
                                  <GTypeIcon className="w-2.5 h-2.5 shrink-0" />
                                  <span>{lang === 'en' ? gType.labelEn : gType.shortLabel}</span>
                                </span>
                              </div>
                              <p
                                className={`text-xs mt-0.5 flex items-center gap-2 flex-wrap ${textMuted}`}
                              >
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3.5 h-3.5" />
                                  {t.people} คน
                                </span>
                                {(group.slips || []).length > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <ImageIcon className="w-3.5 h-3.5" />
                                      สลิป {(group.slips || []).length} ใบ
                                    </span>
                                  </>
                                )}
                                {hasMembers && t.paidCount > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                      {t.unpaidMembers.length === 0
                                        ? 'จ่ายครบแล้ว ✓'
                                        : `โอนแล้ว ${t.paidCount}/${t.payingMembersCount}`}
                                    </span>
                                  </>
                                )}
                                {hasMembers && t.treatedMembers.length > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                      เลี้ยง {t.treatedMembers.length} คน
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                                ฿{formatMoney(hasMembers && t.paidCount > 0 ? t.unpaidTotal : t.perPerson)}
                              </p>
                              <p className={`text-[10px] ${textMuted}`}>
                                {hasMembers && t.paidCount > 0
                                  ? 'ค้างจ่าย'
                                  : hasMembers
                                  ? 'เฉลี่ย/คน'
                                  : 'ต่อคน'}
                              </p>
                            </div>
                          </div>

                          {t.activeCategoryBreakdown.length > 0 ? (
                            <p className={`text-[11px] tabular-nums truncate ${textMuted}`}>
                              {t.activeCategoryBreakdown
                                .map((cat) => `${cat.label} ฿${formatMoney(cat.total)}`)
                                .join(' · ')}
                            </p>
                          ) : (
                            <p className={`text-[11px] ${textMuted}`}>
                              ยังไม่มีรายการค่าใช้จ่าย
                            </p>
                          )}

                          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                            <span className={`text-xs tabular-nums truncate ${textMuted}`}>
                              รวม ฿{formatMoney(t.total)} · {group.payerName || ownerName}
                            </span>
                            <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal: Create Split Expenses Group */}
      {typeof document !== 'undefined' &&
        showCreateModal &&
        createPortal(
          <div
            onClick={() => setShowCreateModal(false)}
            className="fixed inset-0 h-[100dvh] w-screen z-[75] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] border p-5 sm:p-6 shadow-2xl anim-modal ${modalSurface}`}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold">สร้างวงหารค่าใช้จ่าย</h3>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(() => {
                const chosenCreateType = getSplitGroupTypeMeta(createForm.splitType);
                const previewCats = chosenCreateType.categories
                  .filter((c) => c.id !== 'other')
                  .map((c) => c.label)
                  .join(' · ');
                return (
                  <form onSubmit={handleCreateGroup} className="space-y-3.5">
                    {/* Step 1: Choose Expense Split Category */}
                    <div className="space-y-1.5">
                      <label className={`block text-xs font-medium ${textMuted}`}>
                        {lang === 'en' ? '1. Choose Expense Category' : '1. เลือกหมวดค่าใช้จ่าย'}
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {SPLIT_GROUP_TYPES.map((tMeta) => {
                          const IconComp = tMeta.icon;
                          const active = (createForm.splitType || 'drinks') === tMeta.id;
                          return (
                            <button
                              key={tMeta.id}
                              type="button"
                              onClick={() =>
                                setCreateForm((p) => ({ ...p, splitType: tMeta.id }))
                              }
                              className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                                active ? pillActive : bgSubtle
                              }`}
                            >
                              <IconComp className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {lang === 'en' ? tMeta.labelEn : tMeta.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className={`text-[11px] leading-relaxed ${textMuted}`}>
                        {lang === 'en' ? 'Items included: ' : 'รายการในหมวดนี้: '}
                        <span className="font-medium">{previewCats}</span>
                      </p>
                    </div>

                    <div>
                      <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                        ชื่อร้าน / ชื่อกลุ่ม
                      </label>
                      <input
                        type="text"
                        required
                        value={createForm.venueName}
                        onKeyDown={preventEnterSubmit}
                        onChange={(e) => setCreateForm((p) => ({ ...p, venueName: e.target.value }))}
                        placeholder={chosenCreateType.venuePlaceholder}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                      />
                    </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="min-w-0 overflow-hidden">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>วันที่</label>
                    <input
                      type="date"
                      value={createForm.date}
                      onChange={(e) => setCreateForm((p) => ({ ...p, date: e.target.value }))}
                      className={`block w-full min-w-0 max-w-full box-border appearance-none px-3 py-2.5 rounded-xl border text-xs tabular-nums outline-none ${inputCls}`}
                    />
                  </div>
                  <div className="min-w-0 overflow-hidden">
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      จำนวนคนหาร
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="99"
                      required
                      value={createForm.peopleCount}
                      onKeyDown={preventEnterSubmit}
                      onChange={(e) => setCreateForm((p) => ({ ...p, peopleCount: e.target.value }))}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={`block text-xs font-medium ${textMuted}`}>
                    รายชื่อคนในวง (คั่นด้วย , เช่น กฤต, บอส, มาร์ค)
                  </label>
                  <input
                    type="text"
                    value={createForm.memberNamesInput}
                    onKeyDown={preventEnterSubmit}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, memberNamesInput: e.target.value }))
                    }
                    placeholder="กฤต, บอส, มาร์ค, เจ"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                  {rememberedNames.length > 0 && (() => {
                    const selectedSet = new Set(
                      String(createForm.memberNamesInput || '')
                        .split(/[,\n]+/)
                        .map((s) => s.trim().toLowerCase())
                        .filter(Boolean)
                    );
                    return (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className={`text-[11px] font-medium ${textMuted}`}>
                          {lang === 'en' ? 'Recent:' : 'ชื่อที่เคยเพิ่ม:'}
                        </span>
                        {rememberedNames.slice(0, 16).map((rName) => {
                          const isSelected = selectedSet.has(rName.toLowerCase());
                          return (
                            <button
                              key={rName}
                              type="button"
                              onClick={() => toggleCreateFormMemberName(rName)}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                isSelected ? pillActive : bgSubtle
                              }`}
                            >
                              {isSelected ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Plus className="w-3 h-3 text-blue-500" />
                              )}
                              <span>{rName}</span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    ชื่อคนที่ออกเงินก่อน
                  </label>
                  <input
                    type="text"
                    value={createForm.payerName}
                    onKeyDown={preventEnterSubmit}
                    onChange={(e) => setCreateForm((p) => ({ ...p, payerName: e.target.value }))}
                    placeholder={ownerName}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>

                {ownerQrImage && (
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={createForm.useOwnerQr}
                      onChange={(e) =>
                        setCreateForm((p) => ({ ...p, useOwnerQr: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#1D4ED8]"
                    />
                    <span>ใช้ QR Code เจ้าของระบบเป็น QR รับเงินของวงนี้</span>
                  </label>
                )}

                <button
                  type="submit"
                  className={`w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer ${btnPrimary}`}
                >
                  สร้างกลุ่ม
                </button>
              </form>
                );
              })()}
            </div>
          </div>,
          document.body
        )}

      {/* Modal: Payer QR Code Viewer + Save Image Card Button */}
      {typeof document !== 'undefined' &&
        qrViewerData &&
        createPortal(
          <div
            onClick={() => setQrViewerData(null)}
            onTouchMove={(e) => {
              if (e.target === e.currentTarget) e.preventDefault();
            }}
            className="fixed inset-0 h-[100dvh] w-screen z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden overscroll-none touch-none anim-backdrop"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[92dvh] flex flex-col rounded-[24px] border p-4 sm:p-5 shadow-2xl anim-modal text-center gap-3 overflow-hidden ${modalSurface}`}
            >
              <div className="flex items-center justify-between shrink-0">
                <div className="text-left min-w-0">
                  <h3 className="text-sm font-semibold truncate">
                    {qrViewerData.memberLabel
                      ? `QR รับเงิน (${qrViewerData.memberLabel})`
                      : 'QR รับเงินค่าเหล้า'}
                  </h3>
                  <p className={`text-xs truncate ${textMuted}`}>
                    {qrViewerData.group.venueName} · โอนให้ {qrViewerData.group.payerName || ownerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQrViewerData(null)}
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(() => {
                const isEn = lang === 'en';
                const t = getGroupCalculations(qrViewerData.group);
                const displayAmt =
                  typeof qrViewerData.amountOverride === 'number'
                    ? qrViewerData.amountOverride
                    : t.perPerson;
                const qrSrc = qrViewerData.group.payerQrImage || ownerQrImage;
                const resolvedDrinks =
                  Array.isArray(qrViewerData.drinks) && qrViewerData.drinks.length > 0
                    ? qrViewerData.drinks
                    : (qrViewerData.group.items || []).map((it) => ({
                        id: it.id,
                        label: it.label,
                        qty: getItemQty(it),
                        share: getItemTotal(it),
                      }));
                const canShare =
                  typeof navigator !== 'undefined' && typeof navigator.share === 'function';
                return (
                  <>
                    <div className={`rounded-2xl border p-3 shrink-0 ${bgSubtle}`}>
                      <p className={`text-xs ${textMuted}`}>
                        {qrViewerData.memberLabel
                          ? isEn
                            ? `Amount for ${qrViewerData.memberLabel}`
                            : `ยอดที่ ${qrViewerData.memberLabel} ต้องจ่าย`
                          : isEn
                          ? `Split average (${t.people} people)`
                          : `ยอดโอนเฉลี่ย (${t.people} คน)`}
                      </p>
                      <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        ฿{formatMoney(displayAmt)}
                      </p>
                    </div>

                    {qrSrc ? (
                      <>
                        <div className="w-full flex-1 min-h-0 bg-white p-2.5 rounded-2xl border border-slate-200 flex items-center justify-center overflow-hidden select-none">
                          <img
                            src={qrSrc}
                            alt="QR รับเงิน"
                            draggable={false}
                            className="block max-h-[42dvh] max-w-full w-auto h-auto object-contain mx-auto rounded-lg select-none pointer-events-none"
                          />
                        </div>

                        {resolvedDrinks.length > 0 && (
                          <div
                            className={`rounded-xl border px-3 py-2 text-left shrink-0 ${bgSubtle}`}
                          >
                            <p className={`text-[10px] font-semibold mb-1 ${textMuted}`}>
                              {isEn
                                ? `Items included (${resolvedDrinks.length})`
                                : `รายการที่รวมในยอด (${resolvedDrinks.length} รายการ)`}
                            </p>
                            <div className="flex flex-wrap gap-1 max-h-14 overflow-hidden">
                              {resolvedDrinks.slice(0, 6).map((d, idx) => (
                                <span
                                  key={`${d.id || idx}-${idx}`}
                                  className={`text-[10px] px-1.5 py-0.5 rounded-md border truncate max-w-[165px] ${
                                    d.isTreat || d.sponsorName
                                      ? darkMode
                                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                        : 'bg-amber-50 border-amber-200 text-amber-700'
                                      : bgCard
                                  }`}
                                >
                                  {d.isTreat
                                    ? `${isEn ? 'Treat' : 'เลี้ยง'} ${d.treatedMemberName || d.label}${
                                        d.itemLabel ? ` · ${d.itemLabel}` : ''
                                      }`
                                    : `${d.label}${d.qty > 1 ? `×${d.qty}` : ''}`}{' '}
                                  {d.sponsorName
                                    ? `(${d.sponsorName} ${isEn ? 'treats' : 'เลี้ยง'})`
                                    : typeof d.share === 'number'
                                    ? `฿${formatMoney(d.share)}`
                                    : ''}
                                </span>
                              ))}
                              {resolvedDrinks.length > 6 && (
                                <span className={`text-[10px] px-1.5 py-0.5 ${textMuted}`}>
                                  +{resolvedDrinks.length - 6}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2 shrink-0">
                          {qrViewerData.memberId && !qrViewerData.memberObj?.paid && (
                            <button
                              type="button"
                              onClick={() => {
                                const targetMember = qrViewerData.memberObj;
                                const grp = qrViewerData.group;
                                handleToggleMemberPaid(qrViewerData.memberId);
                                setQrViewerData(null);
                                if (targetMember && grp) {
                                  setReceiptMemberData({
                                    group: grp,
                                    member: { ...targetMember, paid: true },
                                  });
                                }
                              }}
                              className="w-full min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Check className="w-4 h-4" strokeWidth={2.5} />
                              <span>
                                {isEn
                                  ? 'Scanned & Paid ✓ · Issue Receipt'
                                  : 'สแกนจ่ายแล้ว ✓ · ออกใบเสร็จรับเงิน'}
                              </span>
                            </button>
                          )}
                          <div className={`${canShare ? 'grid grid-cols-3 gap-2' : ''}`}>
                            <button
                              type="button"
                              disabled={isSavingQrCard}
                              onClick={() => handleSaveQrCardImage(false)}
                              className={`${
                                canShare ? 'col-span-2' : 'w-full'
                              } min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${btnPrimary}`}
                            >
                              {isSavingQrCard ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Download className="w-4 h-4" />
                              )}
                              <span>
                                {isEn ? 'Save QR Image + Items' : 'บันทึกรูป QR พร้อมยอดเงิน'}
                              </span>
                            </button>
                            {canShare && (
                              <button
                                type="button"
                                disabled={isSavingQrCard}
                                onClick={() => handleSaveQrCardImage(true)}
                                className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${bgSubtle}`}
                              >
                                <Share2 className="w-4 h-4" />
                                <span>{isEn ? 'Share' : 'แชร์'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className={`rounded-2xl border p-6 shrink-0 ${bgSubtle}`}>
                        <QrCode className={`w-8 h-8 mx-auto mb-2 opacity-50 ${textMuted}`} />
                        <p className="text-xs font-semibold">
                          {isEn ? 'No QR code set yet' : 'ยังไม่ได้ใส่รูป QR Code'}
                        </p>
                        <p className={`text-[11px] mt-1 ${textMuted}`}>
                          {isEn
                            ? 'Set your Owner QR or upload a group QR'
                            : 'กดใส่ QR เจ้าของระบบ หรืออัปโหลด QR ในหน้ากลุ่มนี้'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setQrViewerData(null);
                            onOpenOwnerQrModal();
                          }}
                          className={`mt-3 min-h-[36px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
                        >
                          {isEn ? 'Set Owner QR' : 'ใส่ QR เจ้าของระบบ'}
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>,
          document.body
        )}

      {/* Modal: Individual Paid Receipt (PDF / PNG) */}
      {typeof document !== 'undefined' &&
        receiptMemberData &&
        createPortal(
          <div
            onClick={() => setReceiptMemberData(null)}
            className="fixed inset-0 h-[100dvh] w-screen z-[82] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden overscroll-none"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm max-h-[90dvh] flex flex-col rounded-[26px] border p-5 shadow-2xl space-y-4 overflow-y-auto ${modalSurface}`}
            >
              {(() => {
                const { group: rGroup, member: rMember } = receiptMemberData;
                const isEn = lang === 'en';
                const ownPayable = (rMember.drinks || []).filter((d) => !d.effectiveSponsorId);
                const treatingRows = Array.isArray(rMember.treatingItems)
                  ? rMember.treatingItems
                  : [];
                const totalLines = ownPayable.length + treatingRows.length;

                const runMemberPdf = async () => {
                  if (isExportingMemberReceipt) return;
                  setIsExportingMemberReceipt(true);
                  try {
                    const { filename } = await exportMemberReceiptPdf({
                      group: rGroup,
                      member: rMember,
                      ownerName,
                      formatMoney,
                      formatThaiDateLabel,
                      lang,
                    });
                    showToastMessage(
                      isEn ? `Saved receipt "${filename}"` : `ออกใบเสร็จ PDF "${filename}" แล้ว`,
                      'success'
                    );
                  } catch (err) {
                    showToastMessage(err?.message || 'ออกใบเสร็จไม่สำเร็จ', 'error');
                  } finally {
                    setIsExportingMemberReceipt(false);
                  }
                };

                const runMemberPng = async () => {
                  if (isExportingMemberReceipt) return;
                  setIsExportingMemberReceipt(true);
                  try {
                    const { filename } = await generateMemberReceiptPng({
                      group: rGroup,
                      member: rMember,
                      ownerName,
                      formatMoney,
                      formatThaiDateLabel,
                      lang,
                      download: true,
                    });
                    showToastMessage(
                      isEn ? `Saved receipt image "${filename}"` : `บันทึกรูปใบเสร็จ "${filename}" แล้ว`,
                      'success'
                    );
                  } catch (err) {
                    showToastMessage(err?.message || 'บันทึกรูปใบเสร็จไม่สำเร็จ', 'error');
                  } finally {
                    setIsExportingMemberReceipt(false);
                  }
                };

                return (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                          <Check className="w-3 h-3" />
                          <span>{isEn ? 'PAID RECEIPT' : 'ใบเสร็จรับเงิน · ชำระแล้ว'}</span>
                        </span>
                        <h3 className="text-base font-bold mt-1.5">
                          {rMember.name} · {rGroup.venueName}
                        </h3>
                        <p className={`text-[11px] ${textMuted}`}>
                          {formatThaiDateLabel(rGroup.date)} ·{' '}
                          {isEn ? 'Paid to' : 'โอนให้'} {rGroup.payerName || ownerName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReceiptMemberData(null)}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
                        aria-label="ปิดหน้าต่างใบเสร็จ"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className={`rounded-2xl border p-3.5 text-center ${bgSubtle}`}>
                      <p className={`text-[11px] ${textMuted}`}>
                        {isEn ? 'Total Amount Paid' : 'ยอดที่ชำระเรียบร้อย'}
                      </p>
                      <p className="text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                        ฿{formatMoney(rMember.total)}
                      </p>
                    </div>

                    <div className={`rounded-2xl border p-3 space-y-1.5 text-xs ${bgSubtle}`}>
                      <p className={`text-[10px] font-semibold ${textMuted}`}>
                        {isEn ? `Items (${totalLines})` : `รายการที่ชำระ (${totalLines} รายการ)`}
                      </p>
                      {ownPayable.map((d, idx) => (
                        <div
                          key={`${d.id}-${idx}`}
                          className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/60 dark:border-slate-800/60 last:border-0"
                        >
                          <span className="truncate">
                            • {d.label}
                            {d.qty > 1 ? ` ×${d.qty}` : ''}
                          </span>
                          <span className="font-semibold tabular-nums shrink-0">
                            ฿{formatMoney(d.share)}
                          </span>
                        </div>
                      ))}
                      {treatingRows.map((tr) => (
                        <div
                          key={`${tr.memberId}-${tr.itemId || 'all'}`}
                          className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/60 dark:border-slate-800/60 last:border-0 text-amber-700 dark:text-amber-300"
                        >
                          <span className="truncate">
                            • {isEn ? 'Treat' : 'เลี้ยง'} {tr.memberName}
                            {tr.isFullTreat
                              ? isEn
                                ? ' (All)'
                                : ' (ทั้งหมด)'
                              : ` · ${tr.itemLabel}${tr.qty > 1 ? ` ×${tr.qty}` : ''}`}
                          </span>
                          <span className="font-semibold tabular-nums shrink-0">
                            ฿{formatMoney(tr.amount)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isExportingMemberReceipt}
                        onClick={runMemberPdf}
                        className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${btnPrimary}`}
                      >
                        <FileText className="w-4 h-4" />
                        <span>{isEn ? 'Receipt PDF' : 'ใบเสร็จ PDF'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isExportingMemberReceipt}
                        onClick={runMemberPng}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${bgSubtle}`}
                      >
                        <Download className="w-4 h-4" />
                        <span>{isEn ? 'Save PNG' : 'บันทึกรูป PNG'}</span>
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>,
          document.body
        )}

      {/* Lightbox: Full Slip Image */}
      {typeof document !== 'undefined' &&
        viewingSlipImg &&
        createPortal(
          <div
            onClick={() => setViewingSlipImg(null)}
            className="fixed inset-0 h-[100dvh] w-screen z-[85] bg-black/85 flex items-center justify-center p-4 overflow-hidden overscroll-none touch-none"
          >
            <button
              type="button"
              onClick={() => setViewingSlipImg(null)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={viewingSlipImg}
              alt="รูปสลิปขยาย"
              className="max-h-[88vh] max-w-[94vw] rounded-2xl object-contain"
            />
          </div>,
          document.body
        )}
    </div>
  );
}
