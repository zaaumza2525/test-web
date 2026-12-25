import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Repeat,
  Plus,
  Calendar,
  Trash2,
  Edit3,
  Check,
  X,
  Pause,
  Play,
  CalendarPlus,
  User,
  CalendarCheck,
  PieChart,
} from 'lucide-react';

const SUB_CYCLE_COLORS = [
  { stroke: '#8B5CF6', dot: 'bg-violet-500', text: 'text-violet-600 dark:text-violet-400' },
  { stroke: '#3B82F6', dot: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400' },
  { stroke: '#10B981', dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
  { stroke: '#F59E0B', dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  { stroke: '#EC4899', dot: 'bg-pink-500', text: 'text-pink-600 dark:text-pink-400' },
  { stroke: '#06B6D4', dot: 'bg-cyan-500', text: 'text-cyan-600 dark:text-cyan-400' },
  { stroke: '#F97316', dot: 'bg-orange-500', text: 'text-orange-600 dark:text-orange-400' },
  { stroke: '#6366F1', dot: 'bg-indigo-500', text: 'text-indigo-600 dark:text-indigo-400' },
];

export function computeSubscriptionsCycleSummary(subscriptions = [], directionFilter = 'all') {
  const activeSubs = (Array.isArray(subscriptions) ? subscriptions : []).filter(
    (s) => s && s.active !== false && (Number(s.amount) || 0) > 0
  );
  const filtered =
    directionFilter === 'all'
      ? activeSubs
      : activeSubs.filter((s) => (s.direction || 'debt_they_owe') === directionFilter);

  const byService = new Map();
  filtered.forEach((s) => {
    const label = String(s.serviceName || '').trim() || 'รายเดือน';
    const key = label.toLowerCase();
    const amt = Number(s.amount) || 0;
    const isCollect = (s.direction || 'debt_they_owe') === 'debt_they_owe';
    if (!byService.has(key)) {
      byService.set(key, {
        id: key,
        label,
        amount: 0,
        count: 0,
        receivable: 0,
        payable: 0,
      });
    }
    const entry = byService.get(key);
    entry.amount += amt;
    entry.count += 1;
    if (isCollect) entry.receivable += amt;
    else entry.payable += amt;
  });

  const rows = Array.from(byService.values())
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((r, idx) => ({
      ...r,
      color: SUB_CYCLE_COLORS[idx % SUB_CYCLE_COLORS.length],
    }));

  const grandTotal = rows.reduce((sum, r) => sum + r.amount, 0);
  const totalReceivable = activeSubs
    .filter((s) => (s.direction || 'debt_they_owe') === 'debt_they_owe')
    .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const totalPayable = activeSubs
    .filter((s) => s.direction === 'debt_i_owe')
    .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

  return {
    rows,
    grandTotal,
    activeCount: activeSubs.length,
    filteredCount: filtered.length,
    totalReceivable,
    totalPayable,
  };
}

const SERVICE_PRESETS = [
  'YouTube Premium',
  'Netflix',
  'Spotify',
  'Disney+ Hotstar',
  'iCloud+',
  'Apple Music',
  'ChatGPT Plus',
  'Canva Pro',
  'VIU / iQIYI',
];

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getDaysInMonth(year, month1To12) {
  return new Date(year, month1To12, 0).getDate();
}

export function getBillingDateForMonth(monthKey, billingDay) {
  const [yStr, mStr] = String(monthKey || '').split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (!y || !m) return '';
  const maxDay = getDaysInMonth(y, m);
  const d = Math.max(1, Math.min(maxDay, parseInt(billingDay, 10) || 1));
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function getNextMonthKey(monthKey) {
  const [yStr, mStr] = String(monthKey || '').split('-');
  let y = parseInt(yStr, 10);
  let m = parseInt(mStr, 10);
  if (!y || !m) return getCurrentMonthKey();
  m += 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function getDueMonthsForSubscription(sub, nowDate = new Date()) {
  if (!sub || !sub.active || !sub.autoAdd) return [];
  const billedSet = new Set(Array.isArray(sub.billedMonths) ? sub.billedMonths : []);
  const curY = nowDate.getFullYear();
  const curM = nowDate.getMonth() + 1;
  const curD = nowDate.getDate();
  const curKey = `${curY}-${String(curM).padStart(2, '0')}`;
  const startKey = /^\d{4}-\d{2}$/.test(sub.startMonth || '') ? sub.startMonth : curKey;
  const billingDay = Math.max(1, Math.min(31, parseInt(sub.billingDay, 10) || 1));

  const due = [];
  let cursor = startKey;
  let guard = 0;
  // Cap lookback at 24 months to avoid runaway loops on bad dates
  while (cursor <= curKey && guard < 24) {
    guard += 1;
    const [cy, cm] = cursor.split('-').map((n) => parseInt(n, 10));
    const effectiveDay = Math.min(billingDay, getDaysInMonth(cy, cm));
    const isPastMonth = cursor < curKey;
    const isDueThisMonth = cursor === curKey && curD >= effectiveDay;
    if ((isPastMonth || isDueThisMonth) && !billedSet.has(cursor)) {
      due.push({
        monthKey: cursor,
        date: getBillingDateForMonth(cursor, billingDay),
      });
    }
    cursor = getNextMonthKey(cursor);
  }
  return due;
}

function getNextBillingDateLabel(sub, formatDateLabel) {
  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const curD = now.getDate();
  const curKey = `${curY}-${String(curM).padStart(2, '0')}`;
  const billedSet = new Set(Array.isArray(sub.billedMonths) ? sub.billedMonths : []);
  const billingDay = Math.max(1, Math.min(31, parseInt(sub.billingDay, 10) || 1));
  const effThisMonth = Math.min(billingDay, getDaysInMonth(curY, curM));

  let targetMonth = curKey;
  if (billedSet.has(curKey) || curD > effThisMonth) {
    targetMonth = getNextMonthKey(curKey);
  }
  const iso = getBillingDateForMonth(targetMonth, billingDay);
  return formatDateLabel ? formatDateLabel(iso) : iso;
}

export default function SubscriptionsTab({
  subscriptions = [],
  setSubscriptions,
  peopleList = [],
  onManualRecordMonth,
  darkMode = false,
  bgCard = '',
  bgModal = '',
  bgSubtle = '',
  textMuted = '',
  inputCls = '',
  btnPrimary = '',
  pillActive = '',
  formatMoney,
  formatDateLabel,
  showToastMessage,
  lang = 'th',
}) {
  const isEn = lang === 'en';
  const curMonth = getCurrentMonthKey();
  const modalSurface =
    bgModal ||
    (darkMode
      ? 'bg-[#111827] border-slate-700 text-slate-100 shadow-2xl'
      : 'bg-white border-slate-200 text-slate-900 shadow-2xl');

  const [showFormModal, setShowFormModal] = useState(false);
  const [cycleFilter, setCycleFilter] = useState('all'); // 'all' | 'debt_they_owe' | 'debt_i_owe'
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    serviceName: '',
    personName: '',
    amount: '',
    billingDay: String(new Date().getDate()),
    direction: 'debt_they_owe',
    startMonth: curMonth,
    autoAdd: true,
    note: '',
  });

  const resetForm = () => {
    setEditingId(null);
    setForm({
      serviceName: '',
      personName: '',
      amount: '',
      billingDay: String(new Date().getDate()),
      direction: 'debt_they_owe',
      startMonth: curMonth,
      autoAdd: true,
      note: '',
    });
  };

  const openAddModal = () => {
    resetForm();
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    setShowFormModal(false);
    resetForm();
  };

  const stats = useMemo(() => {
    const activeSubs = subscriptions.filter((s) => s.active !== false);
    const autoCount = activeSubs.filter((s) => s.autoAdd !== false).length;
    const totalReceivable = activeSubs
      .filter((s) => (s.direction || 'debt_they_owe') === 'debt_they_owe')
      .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const totalPayable = activeSubs
      .filter((s) => s.direction === 'debt_i_owe')
      .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    return { activeCount: activeSubs.length, autoCount, totalReceivable, totalPayable };
  }, [subscriptions]);

  const cycleSummary = useMemo(
    () => computeSubscriptionsCycleSummary(subscriptions, cycleFilter),
    [subscriptions, cycleFilter]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const serviceName = form.serviceName.trim();
    const personName = form.personName.trim();
    const amount = parseFloat(form.amount);
    const billingDay = Math.max(1, Math.min(31, parseInt(form.billingDay, 10) || 1));

    if (!serviceName) {
      showToastMessage(
        isEn ? 'Please enter a subscription service name' : 'กรุณาระบุชื่อบริการรายเดือน',
        'error'
      );
      return;
    }
    if (!personName) {
      showToastMessage(
        isEn ? 'Please enter the member / person name' : 'กรุณาระบุชื่อบุคคลที่หารหรือสมัครร่วม',
        'error'
      );
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      showToastMessage(
        isEn ? 'Please enter a monthly amount greater than 0' : 'กรุณาระบุยอดเงินรายเดือนที่มากกว่า 0',
        'error'
      );
      return;
    }

    if (editingId) {
      setSubscriptions((prev) =>
        prev.map((s) =>
          s.id === editingId
            ? {
                ...s,
                serviceName,
                personName,
                amount,
                billingDay,
                direction: form.direction,
                startMonth: form.startMonth || curMonth,
                autoAdd: Boolean(form.autoAdd),
                note: form.note.trim(),
              }
            : s
        )
      );
      showToastMessage(
        isEn ? `Updated "${serviceName}"` : `อัปเดตรายการ "${serviceName}" เรียบร้อยแล้ว`,
        'success'
      );
      closeFormModal();
      return;
    }

    const newSub = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      serviceName,
      personName,
      amount,
      billingDay,
      direction: form.direction,
      startMonth: form.startMonth || curMonth,
      autoAdd: Boolean(form.autoAdd),
      active: true,
      note: form.note.trim(),
      billedMonths: [],
      createdAt: Date.now(),
    };

    setSubscriptions((prev) => [newSub, ...prev]);
    showToastMessage(
      isEn
        ? `Added monthly subscription "${serviceName}"`
        : `เพิ่มสมัครพรีรายเดือน "${serviceName}" เรียบร้อยแล้ว`,
      'success'
    );
    closeFormModal();
  };

  const startEdit = (sub) => {
    setEditingId(sub.id);
    setForm({
      serviceName: sub.serviceName || '',
      personName: sub.personName || '',
      amount: String(sub.amount || ''),
      billingDay: String(sub.billingDay || 1),
      direction: sub.direction || 'debt_they_owe',
      startMonth: sub.startMonth || curMonth,
      autoAdd: sub.autoAdd !== false,
      note: sub.note || '',
    });
    setShowFormModal(true);
  };

  const toggleActive = (id) => {
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, active: s.active === false ? true : false } : s))
    );
  };

  const toggleAutoAdd = (id) => {
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, autoAdd: s.autoAdd === false ? true : false } : s))
    );
  };

  const handleDelete = (sub) => {
    setSubscriptions((prev) => prev.filter((s) => s.id !== sub.id));
    if (editingId === sub.id) closeFormModal();
    showToastMessage(
      isEn ? `Removed "${sub.serviceName}"` : `ลบรายการรายเดือน "${sub.serviceName}" แล้ว`,
      'neutral'
    );
  };

  return (
    <div className="space-y-4 anim-view">
      {/* Header + Add Popup Button & KPI Strip */}
      <section className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 ${bgCard}`}>
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                darkMode
                  ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                  : 'bg-blue-50 border-blue-200 text-blue-700'
              }`}
            >
              <Repeat className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight truncate">
                {isEn ? 'Monthly Subscriptions' : 'ค่าบริการรายเดือน'}
              </h2>
              <p className={`text-[11px] truncate flex items-center gap-1 ${textMuted}`}>
                <CalendarCheck className="w-3 h-3 shrink-0 text-blue-500" />
                <span>
                  {isEn
                    ? `Auto-billing active: ${stats.autoCount}`
                    : `ตัดรอบอัตโนมัติ ${stats.autoCount} รายการ`}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${btnPrimary}`}
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Add Plan' : 'เพิ่มรายการ'}</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className={`rounded-xl border p-2.5 ${bgSubtle}`}>
            <p className={`text-[10px] font-medium ${textMuted}`}>
              {isEn ? 'Active' : 'ใช้งานอยู่'}
            </p>
            <p className="text-base sm:text-lg font-bold tabular-nums mt-0.5">
              {stats.activeCount}
            </p>
          </div>
          <div className={`rounded-xl border p-2.5 ${bgSubtle}`}>
            <p className={`text-[10px] font-medium ${textMuted}`}>
              {isEn ? 'Collect / mo' : 'รอรับคืน/เดือน'}
            </p>
            <p className="text-base sm:text-lg font-bold tabular-nums mt-0.5 text-emerald-600 dark:text-emerald-400 truncate">
              ฿{formatMoney(stats.totalReceivable)}
            </p>
          </div>
          <div className={`rounded-xl border p-2.5 ${bgSubtle}`}>
            <p className={`text-[10px] font-medium ${textMuted}`}>
              {isEn ? 'Pay / mo' : 'รอจ่ายคืน/เดือน'}
            </p>
            <p className="text-base sm:text-lg font-bold tabular-nums mt-0.5 text-rose-600 dark:text-rose-400 truncate">
              ฿{formatMoney(stats.totalPayable)}
            </p>
          </div>
        </div>
      </section>

      {/* Compact Subscription Cycle Summary (Donut Chart) */}
      {(() => {
        const donutSize = 86;
        const donutStroke = 10;
        const donutRadius = (donutSize - donutStroke) / 2;
        const donutCirc = 2 * Math.PI * donutRadius;
        let accLen = 0;
        const segments = cycleSummary.rows.map((row) => {
          const len =
            cycleSummary.grandTotal > 0
              ? donutCirc * (row.amount / cycleSummary.grandTotal)
              : 0;
          const seg = { ...row, len, offset: -accLen };
          accLen += len;
          return seg;
        });

        return (
          <section className={`rounded-2xl border p-3.5 space-y-2.5 ${bgCard}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <PieChart className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <h3 className="text-xs sm:text-sm font-semibold tracking-tight truncate">
                  {isEn ? 'Monthly Recurring Summary' : 'สรุปค่าบริการรายเดือน'}
                </h3>
              </div>

              <div className={`inline-flex p-0.5 rounded-lg border text-[10px] font-semibold ${bgSubtle}`}>
                {[
                  { id: 'all', label: isEn ? 'All' : 'ทั้งหมด' },
                  { id: 'debt_they_owe', label: isEn ? 'Collect' : 'เก็บ' },
                  { id: 'debt_i_owe', label: isEn ? 'Pay' : 'จ่าย' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCycleFilter(opt.id)}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      cycleFilter === opt.id
                        ? darkMode
                          ? 'bg-slate-800 text-white'
                          : 'bg-white text-slate-900 shadow-xs'
                        : textMuted
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {cycleSummary.rows.length === 0 ? (
              <p className={`text-[11px] text-center py-2 ${textMuted}`}>
                {isEn
                  ? 'No active subscription amounts to summarize'
                  : 'ยังไม่มียอดสมัครพรีที่ใช้งานอยู่'}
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
                      {isEn ? '/ mo' : 'ต่อเดือน'}
                    </span>
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  {cycleSummary.rows.map((row) => {
                    const pct =
                      cycleSummary.grandTotal > 0
                        ? Math.round((row.amount / cycleSummary.grandTotal) * 100)
                        : 0;
                    return (
                      <div
                        key={row.id}
                        className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] ${bgSubtle}`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${row.color.dot}`} />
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
        );
      })()}

      {/* Subscriptions List */}
      <section className="space-y-3">
        {subscriptions.length === 0 ? (
          <div className={`rounded-[22px] border p-10 text-center space-y-2.5 ${bgCard}`}>
            <Repeat className={`w-8 h-8 mx-auto opacity-40 ${textMuted}`} />
            <p className="text-sm font-semibold">
              {isEn ? 'No monthly subscriptions yet' : 'ยังไม่มีรายการสมัครพรีรายเดือน'}
            </p>
            <p className={`text-xs ${textMuted}`}>
              {isEn
                ? 'Tap "+ Add Plan" to set up a recurring monthly plan'
                : 'กดปุ่ม "+ เพิ่มรายการ" เพื่อให้ระบบบันทึกยอดให้อัตโนมัติทุกเดือน'}
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className={`mt-1 min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${btnPrimary}`}
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Add Monthly Plan' : 'เพิ่มรายการสมัครพรีรายเดือน'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {subscriptions.map((sub) => {
              const isActive = sub.active !== false;
              const isAuto = sub.autoAdd !== false;
              const isCollect = (sub.direction || 'debt_they_owe') === 'debt_they_owe';
              const billedMonths = Array.isArray(sub.billedMonths) ? sub.billedMonths : [];
              const alreadyBilledThisMonth = billedMonths.includes(curMonth);
              const nextDateLabel = getNextBillingDateLabel(sub, formatDateLabel);

              return (
                <div
                  key={sub.id}
                  className={`rounded-[22px] border p-4 space-y-3 transition-opacity ${bgCard} ${
                    !isActive ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-semibold truncate">{sub.serviceName}</h4>
                        <button
                          type="button"
                          onClick={() => toggleAutoAdd(sub.id)}
                          title={isEn ? 'Click to toggle monthly auto-billing' : 'กดเพื่อสลับการตัดรอบอัตโนมัติ'}
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border cursor-pointer transition-colors ${
                            isActive
                              ? isAuto
                                ? darkMode
                                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                : bgSubtle
                              : darkMode
                              ? 'bg-slate-800 border-slate-700 text-slate-400'
                              : 'bg-slate-100 border-slate-200 text-slate-500'
                          }`}
                        >
                          {!isActive
                            ? isEn
                              ? 'Paused'
                              : 'พักไว้ชั่วคราว'
                            : isAuto
                            ? isEn
                              ? 'Auto-billing: ON'
                              : 'ตัดรอบอัตโนมัติ'
                            : isEn
                            ? 'Manual'
                            : 'บันทึกเอง'}
                        </button>
                      </div>
                      <p className={`text-xs flex items-center gap-1.5 mt-1 ${textMuted}`}>
                        <User className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-medium truncate">{sub.personName}</span>
                        <span>·</span>
                        <span>
                          {isCollect
                            ? isEn
                              ? 'Receivable'
                              : 'รอรับคืน'
                            : isEn
                            ? 'Payable'
                            : 'รอจ่ายคืน'}
                        </span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-base font-bold tabular-nums ${
                          isCollect
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        ฿{formatMoney(sub.amount)}
                      </p>
                      <p className={`text-[10px] ${textMuted}`}>
                        {isEn ? `Day ${sub.billingDay} / mo` : `ทุกวันที่ ${sub.billingDay}`}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px] ${bgSubtle}`}
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Calendar className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      <span className="truncate">
                        {isEn ? `Next: ${nextDateLabel}` : `รอบถัดไป: ${nextDateLabel}`}
                      </span>
                    </span>
                    <span className={`shrink-0 font-semibold tabular-nums ${textMuted}`}>
                      {isEn
                        ? `${billedMonths.length} mo billed`
                        : `บันทึกแล้ว ${billedMonths.length} เดือน`}
                    </span>
                  </div>

                  {sub.note && (
                    <p className={`text-[11px] ${textMuted}`}>{sub.note}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                    <div className="flex items-center gap-1.5">
                      {!alreadyBilledThisMonth && onManualRecordMonth && (
                        <button
                          type="button"
                          onClick={() => onManualRecordMonth(sub, curMonth)}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            darkMode
                              ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                              : 'bg-blue-50 border-blue-200 text-blue-700'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>{isEn ? 'Record this month' : 'บันทึกเดือนนี้'}</span>
                        </button>
                      )}
                      {alreadyBilledThisMonth && (
                        <span
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 ${
                            darkMode
                              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>{isEn ? 'Billed this month' : 'บันทึกเดือนนี้แล้ว'}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleActive(sub.id)}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
                        title={isActive ? (isEn ? 'Pause' : 'พักไว้') : isEn ? 'Resume' : 'เปิดใช้งาน'}
                      >
                        {isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(sub)}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
                        title={isEn ? 'Edit' : 'แก้ไข'}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(sub)}
                        className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
                          darkMode
                            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                            : 'bg-rose-50 border-rose-200 text-rose-600'
                        }`}
                        title={isEn ? 'Delete' : 'ลบ'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Popup: Add / Edit Monthly Subscription */}
      {typeof document !== 'undefined' &&
        showFormModal &&
        createPortal(
          <div
            onClick={closeFormModal}
            className="fixed inset-0 h-[100dvh] w-screen z-[75] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] border p-5 sm:p-6 shadow-2xl space-y-3.5 anim-modal ${modalSurface}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold flex items-center gap-1.5">
                  <CalendarPlus className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                  <span>
                    {editingId
                      ? isEn
                        ? 'Edit Monthly Plan'
                        : 'แก้ไขค่าบริการรายเดือน'
                      : isEn
                      ? 'Add Monthly Plan'
                      : 'เพิ่มรายการค่าบริการรายเดือน'}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={closeFormModal}
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
                  aria-label="ปิดหน้าต่าง"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Service Preset Chips (wrapped cleanly without edge clipping) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {SERVICE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, serviceName: preset }))}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      form.serviceName === preset ? pillActive : bgSubtle
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {/* Direction toggle */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, direction: 'debt_they_owe' }))}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                      form.direction === 'debt_they_owe' ? pillActive : bgSubtle
                    }`}
                  >
                    {isEn ? 'Receivable (Collect)' : 'รอรับคืน (เก็บรายเดือน)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, direction: 'debt_i_owe' }))}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                      form.direction === 'debt_i_owe' ? pillActive : bgSubtle
                    }`}
                  >
                    {isEn ? 'Payable (Pay)' : 'รอจ่ายคืน (จ่ายรายเดือน)'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      {isEn ? 'Service / Plan Name' : 'ชื่อบริการ / แพ็กเกจ'}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.serviceName}
                      onChange={(e) => setForm((p) => ({ ...p, serviceName: e.target.value }))}
                      placeholder={
                        isEn ? 'e.g. YouTube Premium, Netflix' : 'เช่น YouTube Premium, Netflix'
                      }
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                  </div>

                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      {isEn ? 'Person Name' : 'ชื่อบุคคล'}
                    </label>
                    <input
                      type="text"
                      required
                      list="subscription-people-list-modal"
                      value={form.personName}
                      onChange={(e) => setForm((p) => ({ ...p, personName: e.target.value }))}
                      placeholder={isEn ? 'Select or type name...' : 'เลือกหรือพิมพ์ชื่อเพื่อน...'}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                    />
                    <datalist id="subscription-people-list-modal">
                      {peopleList.map((p) => (
                        <option key={p.name} value={p.name}>
                          {p.nickname ? `${p.name} (${p.nickname})` : p.name}
                        </option>
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      {isEn ? 'Amount (฿)' : 'ยอด/เดือน (฿)'}
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      required
                      value={form.amount}
                      onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                      placeholder="0.00"
                      className={`w-full px-3 py-2.5 rounded-xl border text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                    />
                  </div>

                  <div>
                    <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                      {isEn ? 'Billing Day (1-31)' : 'ตัดรอบวันที่ (1-31)'}
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="31"
                      required
                      value={form.billingDay}
                      onChange={(e) => setForm((p) => ({ ...p, billingDay: e.target.value }))}
                      className={`w-full px-3 py-2.5 rounded-xl border text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                    />
                  </div>
                </div>

                {/* Localized Start Month & Buddhist Year selector (never clips English text) */}
                {(() => {
                  const ymParts = String(form.startMonth || getCurrentYearMonth()).split('-');
                  const selYear = parseInt(ymParts[0], 10) || new Date().getFullYear();
                  const selMonth = ymParts[1] || String(new Date().getMonth() + 1).padStart(2, '0');
                  const baseYear = new Date().getFullYear();
                  const yearOpts = [baseYear - 1, baseYear, baseYear + 1, baseYear + 2, baseYear + 3];
                  const monthLabelsTh = [
                    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
                    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
                  ];
                  const monthLabelsEn = [
                    'January', 'February', 'March', 'April', 'May', 'June',
                    'July', 'August', 'September', 'October', 'November', 'December',
                  ];
                  return (
                    <div>
                      <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                        {isEn ? 'Start Billing Month' : 'เริ่มตัดรอบตั้งแต่เดือน'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={selMonth}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, startMonth: `${selYear}-${e.target.value}` }))
                          }
                          className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none cursor-pointer ${inputCls}`}
                        >
                          {(isEn ? monthLabelsEn : monthLabelsTh).map((mLabel, idx) => {
                            const mVal = String(idx + 1).padStart(2, '0');
                            return (
                              <option key={mVal} value={mVal}>
                                {mLabel}
                              </option>
                            );
                          })}
                        </select>
                        <select
                          value={String(selYear)}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, startMonth: `${e.target.value}-${selMonth}` }))
                          }
                          className={`w-full px-3 py-2.5 rounded-xl border text-sm tabular-nums outline-none cursor-pointer ${inputCls}`}
                        >
                          {yearOpts.map((y) => (
                            <option key={y} value={String(y)}>
                              {isEn ? `${y}` : `พ.ศ. ${y + 543}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    {isEn ? 'Note (optional)' : 'หมายเหตุ (ไม่บังคับ)'}
                  </label>
                  <input
                    type="text"
                    value={form.note}
                    onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
                    placeholder={isEn ? 'e.g. Family plan 5 slots' : 'เช่น แฟมิลี่ 5 คน'}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>

                <label
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border cursor-pointer ${bgSubtle}`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">
                      {isEn ? 'Auto-add every month' : 'บันทึกยอดอัตโนมัติทุกเดือน'}
                    </p>
                    <p className={`text-[11px] truncate ${textMuted}`}>
                      {isEn
                        ? 'Creates debt entry on billing day'
                        : 'บันทึกเข้าสมุดหนี้ให้อัตโนมัติเมื่อถึงวันตัดรอบ'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(form.autoAdd)}
                    onChange={(e) => setForm((p) => ({ ...p, autoAdd: e.target.checked }))}
                    className="w-4 h-4 accent-[#1D4ED8] shrink-0 cursor-pointer"
                  />
                </label>

                <button
                  type="submit"
                  className={`w-full min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${btnPrimary}`}
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {editingId
                      ? isEn
                        ? 'Save Changes'
                        : 'บันทึกการแก้ไข'
                      : isEn
                      ? 'Add Monthly Plan'
                      : 'เพิ่มรายการค่าบริการรายเดือน'}
                  </span>
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
