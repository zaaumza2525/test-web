import React, { useState, useMemo } from 'react';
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
  Sparkles,
  User,
  Zap,
} from 'lucide-react';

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
      resetForm();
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
    resetForm();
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
    if (editingId === sub.id) resetForm();
    showToastMessage(
      isEn ? `Removed "${sub.serviceName}"` : `ลบรายการรายเดือน "${sub.serviceName}" แล้ว`,
      'neutral'
    );
  };

  return (
    <div className="space-y-4 anim-view">
      {/* Header & Summary KPI Strip */}
      <section className={`rounded-[22px] border p-4 sm:p-5 space-y-4 ${bgCard}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                darkMode
                  ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                  : 'bg-violet-50 border-violet-200 text-violet-600'
              }`}
            >
              <Repeat className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight">
                {isEn ? 'Monthly Subscriptions' : 'สมัครพรีรายเดือน'}
              </h2>
              <p className={`text-xs ${textMuted}`}>
                {isEn
                  ? 'Automatically records recurring monthly bills into your debt ledger each month'
                  : 'ตั้งค่าบริการรายเดือนเพื่อให้ระบบบันทึกยอดหนี้อัตโนมัติเดือนต่อเดือน'}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border self-start sm:self-auto ${
              darkMode
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {isEn
              ? `Auto-add active: ${stats.autoCount}`
              : `เพิ่มอัตโนมัติเปิดอยู่ ${stats.autoCount} รายการ`}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className={`rounded-xl border p-3 ${bgSubtle}`}>
            <p className={`text-[11px] font-medium ${textMuted}`}>
              {isEn ? 'Active Plans' : 'ใช้งานอยู่'}
            </p>
            <p className="text-lg sm:text-xl font-bold tabular-nums mt-0.5">
              {stats.activeCount}
            </p>
          </div>
          <div className={`rounded-xl border p-3 ${bgSubtle}`}>
            <p className={`text-[11px] font-medium ${textMuted}`}>
              {isEn ? 'Collect / mo' : 'เก็บต่อเดือน'}
            </p>
            <p className="text-lg sm:text-xl font-bold tabular-nums mt-0.5 text-emerald-600 dark:text-emerald-400">
              ฿{formatMoney(stats.totalReceivable)}
            </p>
          </div>
          <div className={`rounded-xl border p-3 ${bgSubtle}`}>
            <p className={`text-[11px] font-medium ${textMuted}`}>
              {isEn ? 'Pay / mo' : 'จ่ายต่อเดือน'}
            </p>
            <p className="text-lg sm:text-xl font-bold tabular-nums mt-0.5 text-rose-600 dark:text-rose-400">
              ฿{formatMoney(stats.totalPayable)}
            </p>
          </div>
        </div>
      </section>

      {/* Add / Edit Subscription Form */}
      <section className={`rounded-[22px] border p-4 sm:p-5 space-y-3.5 ${bgCard}`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-violet-500" />
            <span>
              {editingId
                ? isEn
                  ? 'Edit Monthly Subscription'
                  : 'แก้ไขรายการรายเดือน'
                : isEn
                ? 'Add Monthly Subscription'
                : 'เพิ่มรายการสมัครพรีรายเดือน'}
            </span>
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${bgSubtle}`}
            >
              {isEn ? 'Cancel Edit' : 'ยกเลิกแก้ไข'}
            </button>
          )}
        </div>

        {/* Service Preset Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {SERVICE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setForm((p) => ({ ...p, serviceName: preset }))}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
              {isEn ? 'They owe you (Collect monthly)' : 'เขาติดเรา (เก็บเงินรายเดือน)'}
            </button>
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, direction: 'debt_i_owe' }))}
              className={`min-h-[38px] rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                form.direction === 'debt_i_owe' ? pillActive : bgSubtle
              }`}
            >
              {isEn ? 'You owe them (Pay monthly)' : 'เราติดเขา (ต้องจ่ายรายเดือน)'}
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
                placeholder={isEn ? 'e.g. YouTube Premium, Netflix' : 'เช่น YouTube Premium, Netflix'}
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
                list="subscription-people-list"
                value={form.personName}
                onChange={(e) => setForm((p) => ({ ...p, personName: e.target.value }))}
                placeholder={isEn ? 'Select or type name...' : 'เลือกหรือพิมพ์ชื่อเพื่อน...'}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
              />
              <datalist id="subscription-people-list">
                {peopleList.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.nickname ? `${p.name} (${p.nickname})` : p.name}
                  </option>
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                {isEn ? 'Amount / mo (฿)' : 'ยอดต่อเดือน (฿)'}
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
                {isEn ? 'Billing Day (1-31)' : 'ตัดรอบวันที่'}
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

            <div>
              <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                {isEn ? 'Start Month' : 'เริ่มเดือน'}
              </label>
              <input
                type="month"
                value={form.startMonth}
                onChange={(e) => setForm((p) => ({ ...p, startMonth: e.target.value }))}
                className={`w-full px-2.5 py-2.5 rounded-xl border text-xs sm:text-sm tabular-nums outline-none ${inputCls}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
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
              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border cursor-pointer mt-1 sm:mt-5 ${bgSubtle}`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold">
                  {isEn ? 'Auto-add every month' : 'เพิ่มยอดอัตโนมัติทุกเดือน'}
                </p>
                <p className={`text-[11px] truncate ${textMuted}`}>
                  {isEn ? 'Creates debt entry on billing day' : 'บันทึกเข้าสมุดหนี้ให้อัตโนมัติเมื่อถึงวัน'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(form.autoAdd)}
                onChange={(e) => setForm((p) => ({ ...p, autoAdd: e.target.checked }))}
                className="w-4 h-4 accent-violet-600 shrink-0 cursor-pointer"
              />
            </label>
          </div>

          <button
            type="submit"
            className={`w-full min-h-[44px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${btnPrimary}`}
          >
            <Plus className="w-4 h-4" />
            <span>
              {editingId
                ? isEn
                  ? 'Save Changes'
                  : 'บันทึกการแก้ไข'
                : isEn
                ? 'Add Monthly Subscription'
                : 'เพิ่มรายการสมัครพรีรายเดือน'}
            </span>
          </button>
        </form>
      </section>

      {/* Subscriptions List */}
      <section className="space-y-3">
        {subscriptions.length === 0 ? (
          <div className={`rounded-[22px] border p-10 text-center ${bgCard}`}>
            <Repeat className={`w-8 h-8 mx-auto mb-2 opacity-40 ${textMuted}`} />
            <p className="text-sm font-semibold">
              {isEn ? 'No monthly subscriptions yet' : 'ยังไม่มีรายการสมัครพรีรายเดือน'}
            </p>
            <p className={`text-xs mt-1 ${textMuted}`}>
              {isEn
                ? 'Add a recurring plan above and it will auto-record month by month'
                : 'เพิ่มรายการด้านบนเพื่อให้ระบบบันทึกยอดให้อัตโนมัติทุกเดือน'}
            </p>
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
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            isActive
                              ? isAuto
                                ? darkMode
                                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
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
                              ? 'Auto / mo'
                              : 'อัตโนมัติรายเดือน'
                            : isEn
                            ? 'Manual'
                            : 'บันทึกเอง'}
                        </span>
                      </div>
                      <p className={`text-xs flex items-center gap-1.5 mt-1 ${textMuted}`}>
                        <User className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-medium truncate">{sub.personName}</span>
                        <span>·</span>
                        <span>
                          {isCollect
                            ? isEn
                              ? 'Owes you'
                              : 'เขาติดเรา'
                            : isEn
                            ? 'You owe'
                            : 'เราติดเขา'}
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
                      <button
                        type="button"
                        onClick={() => toggleAutoAdd(sub.id)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer ${bgSubtle}`}
                        title={isEn ? 'Toggle monthly auto-add' : 'เปิด/ปิดเพิ่มอัตโนมัติ'}
                      >
                        {isAuto ? (isEn ? 'Auto: ON' : 'ออโต้: เปิด') : isEn ? 'Auto: OFF' : 'ออโต้: ปิด'}
                      </button>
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
    </div>
  );
}
