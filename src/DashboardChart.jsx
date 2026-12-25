import React, { useState, useMemo } from 'react';
import { BarChart3, ChevronDown, Users, Calendar } from 'lucide-react';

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

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function isLentType(type) {
  return type === 'transfer_out' || type === 'debt_they_owe' || type === 'offset_we_pay';
}

function isRepaidType(type) {
  return type === 'transfer_in' || type === 'debt_i_owe' || type === 'offset_repay';
}

function formatCompactBaht(val) {
  const num = Number(val) || 0;
  if (num >= 1_000_000) return `฿${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `฿${(num / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return `฿${Math.round(num)}`;
}

export default function DashboardChart({
  transactions = [],
  peopleList = [],
  darkMode = false,
  bgCard = '',
  bgSubtle = '',
  textMuted = '',
  inputCls = '',
  formatMoney,
  receivableText = 'text-emerald-600 dark:text-emerald-400',
  payableText = 'text-rose-600 dark:text-rose-400',
  title = 'กราฟสรุปภาพรวม',
  dropdownAllLabel = 'รวมทั้งหมด (ทุกคน)',
  scopeItems = null,
  lang = 'th',
}) {
  const isEn = lang === 'en';
  const [selectedScope, setSelectedScope] = useState('all');
  const [chartViewMode, setChartViewMode] = useState('monthly'); // 'monthly' | 'compare'
  const [activeMonthIdx, setActiveMonthIdx] = useState(null);
  const [nameSort, setNameSort] = useState('latest'); // 'latest' | 'az' | 'za' | 'newest' | 'oldest'

  const isCustomScopeMode = Array.isArray(scopeItems);

  const dropdownOptions = useMemo(() => {
    const raw = isCustomScopeMode
      ? scopeItems.map((item, idx) => ({
          id: item.id,
          label: item.sublabel ? `${item.label} (${item.sublabel})` : item.label,
          sortName: item.label || '',
          lastDate: '',
          firstDate: '',
          idx,
        }))
      : (peopleList || []).map((p, idx) => {
          const txs = Array.isArray(p.transactions) ? p.transactions : [];
          const dates = txs.map((t) => `${t.date || ''} ${t.time || ''}`).filter(Boolean).sort();
          return {
            id: p.name,
            label: p.nickname && p.nickname !== p.name ? `${p.name} (${p.nickname})` : p.name,
            sortName: p.name || '',
            lastDate: p.lastDate || dates[dates.length - 1] || '',
            firstDate: dates[0] || p.lastDate || '',
            idx,
          };
        });

    const sorted = [...raw];
    if (nameSort === 'az') {
      sorted.sort((a, b) => a.sortName.localeCompare(b.sortName, 'th'));
    } else if (nameSort === 'za') {
      sorted.sort((a, b) => b.sortName.localeCompare(a.sortName, 'th'));
    } else if (nameSort === 'newest') {
      sorted.sort((a, b) => (b.lastDate || '').localeCompare(a.lastDate || ''));
    } else if (nameSort === 'oldest') {
      sorted.sort((a, b) => (a.firstDate || '9999').localeCompare(b.firstDate || '9999'));
    } else {
      // 'latest': by latest activity
      sorted.sort((a, b) => (b.lastDate || '').localeCompare(a.lastDate || '') || a.idx - b.idx);
    }
    return sorted;
  }, [isCustomScopeMode, scopeItems, peopleList, nameSort]);

  const activeScope = useMemo(() => {
    if (selectedScope === 'all') return 'all';
    const found = dropdownOptions.some((o) => o.id === selectedScope);
    return found ? selectedScope : 'all';
  }, [selectedScope, dropdownOptions]);

  const activeScopeLabel = useMemo(() => {
    if (activeScope === 'all') return dropdownAllLabel;
    return dropdownOptions.find((o) => o.id === activeScope)?.label || dropdownAllLabel;
  }, [activeScope, dropdownOptions, dropdownAllLabel]);

  const scopedTxs = useMemo(() => {
    if (isCustomScopeMode) {
      if (activeScope === 'all') {
        return Array.isArray(transactions) && transactions.length > 0
          ? transactions
          : scopeItems.flatMap((s) => (Array.isArray(s.transactions) ? s.transactions : []));
      }
      const match = scopeItems.find((s) => s.id === activeScope);
      return Array.isArray(match?.transactions) ? match.transactions : [];
    }
    if (activeScope === 'all') return transactions || [];
    return (transactions || []).filter((tx) => (tx.personName || '').trim() === activeScope);
  }, [isCustomScopeMode, scopeItems, transactions, activeScope]);

  const summary = useMemo(() => {
    let totalLent = 0;
    let totalRepaid = 0;
    let totalOffset = 0;

    const now = new Date();
    const months = [];
    const monthMap = {};
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;
      const shortYear = isEn ? String(y).slice(-2) : String((y + 543) % 100).padStart(2, '0');
      const monthLabel = isEn ? EN_MONTHS_SHORT[m] : THAI_MONTHS_SHORT[m];
      const bucket = {
        key,
        label: `${monthLabel} ${shortYear}`,
        shortLabel: monthLabel,
        lent: 0,
        repaid: 0,
      };
      months.push(bucket);
      monthMap[key] = bucket;
    }

    scopedTxs.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      const monthKey = String(tx.date || '').slice(0, 7);
      const bucket = monthMap[monthKey];

      if (isLentType(tx.type)) {
        totalLent += amt;
        if (bucket) bucket.lent += amt;
      } else if (isRepaidType(tx.type)) {
        totalRepaid += amt;
        if (bucket) bucket.repaid += amt;
      }
      if (tx.type === 'offset_repay' || tx.type === 'offset_we_pay') {
        totalOffset += amt;
      }
    });

    const netBalance = totalLent - totalRepaid;
    const pctRepaid =
      totalLent > 0
        ? Math.min(100, Math.round((totalRepaid / totalLent) * 100))
        : totalRepaid > 0
        ? 100
        : 0;

    const maxMonthVal = months.reduce(
      (max, b) => Math.max(max, b.lent, b.repaid),
      0
    );

    return {
      totalLent,
      totalRepaid,
      totalOffset,
      netBalance,
      pctRepaid,
      months,
      maxMonthVal,
      txCount: scopedTxs.length,
    };
  }, [scopedTxs, isEn]);

  const compareItems = useMemo(() => {
    if (isCustomScopeMode) {
      return scopeItems
        .map((item) => {
          const txs = Array.isArray(item.transactions) ? item.transactions : [];
          let lent = 0;
          let repaid = 0;
          txs.forEach((tx) => {
            const amt = Number(tx.amount) || 0;
            if (isLentType(tx.type)) lent += amt;
            else if (isRepaidType(tx.type)) repaid += amt;
          });
          return {
            id: item.id,
            label: item.label,
            lent,
            repaid,
            net: lent - repaid,
            volume: Math.max(Math.abs(lent - repaid), lent, repaid),
          };
        })
        .filter((x) => x.volume > 0)
        .sort((a, b) => b.volume - a.volume)
        .slice(0, 6);
    }

    return (peopleList || [])
      .map((p) => ({
        id: p.name,
        label: p.nickname && p.nickname !== p.name ? `${p.name} (${p.nickname})` : p.name,
        lent: p.totalLent || 0,
        repaid: p.totalRepaid || 0,
        net: p.netBalance || 0,
        volume: Math.max(Math.abs(p.netBalance || 0), p.totalLent || 0, p.totalRepaid || 0),
      }))
      .filter((x) => x.volume > 0)
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 6);
  }, [isCustomScopeMode, scopeItems, peopleList]);

  const defaultMonthIndex = useMemo(() => {
    for (let i = summary.months.length - 1; i >= 0; i -= 1) {
      if (summary.months[i].lent > 0 || summary.months[i].repaid > 0) return i;
    }
    return summary.months.length - 1;
  }, [summary.months]);

  const highlightedMonthIdx =
    activeMonthIdx !== null && summary.months[activeMonthIdx]
      ? activeMonthIdx
      : defaultMonthIndex;
  const highlightedMonth = summary.months[highlightedMonthIdx] || summary.months[0];

  const canCompare = activeScope === 'all' && compareItems.length > 0;
  const effectiveViewMode = canCompare ? chartViewMode : 'monthly';

  // Donut Ring SVG math
  const donutSize = 112;
  const donutStroke = 12;
  const donutRadius = (donutSize - donutStroke) / 2;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutTotal = summary.totalLent + summary.totalRepaid;
  const lentLen = donutTotal > 0 ? donutCirc * (summary.totalLent / donutTotal) : 0;
  const repaidLen = donutTotal > 0 ? donutCirc * (summary.totalRepaid / donutTotal) : 0;

  // Bar chart geometry
  const svgW = 560;
  const svgH = 200;
  const padL = 48;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const yMax = summary.maxMonthVal > 0 ? summary.maxMonthVal * 1.15 : 1000;
  const groupW = plotW / 6;
  const barW = Math.min(20, Math.floor((groupW - 14) / 2));

  return (
    <section className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${bgCard}`}>
      {/* Header + Scope Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold tracking-tight truncate">{title}</h2>
          </div>
          <p className={`text-xs mt-0.5 truncate ${textMuted}`}>
            {isEn ? 'Cumulative Cashflow · ' : 'กระแสเงินให้ยืม-รับคืนสะสม · '}
            <span className="font-semibold">{activeScopeLabel}</span> · {summary.txCount}{' '}
            {isEn ? 'records' : 'รายการ'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          {canCompare && (
            <div className={`grid grid-cols-2 p-0.5 rounded-xl border text-[11px] font-semibold ${bgSubtle}`}>
              <button
                type="button"
                onClick={() => setChartViewMode('monthly')}
                className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  effectiveViewMode === 'monthly'
                    ? darkMode
                      ? 'bg-slate-800 text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : textMuted
                }`}
              >
                <Calendar className="w-3 h-3" />
                <span>{isEn ? 'Monthly' : 'รายเดือน'}</span>
              </button>
              <button
                type="button"
                onClick={() => setChartViewMode('compare')}
                className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  effectiveViewMode === 'compare'
                    ? darkMode
                      ? 'bg-slate-800 text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : textMuted
                }`}
              >
                <Users className="w-3 h-3" />
                <span>
                  {isCustomScopeMode
                    ? isEn
                      ? 'Compare Users'
                      : 'เทียบผู้ใช้'
                    : isEn
                    ? 'Compare'
                    : 'เทียบบุคคล'}
                </span>
              </button>
            </div>
          )}

          {/* Sort dropdown (matching History) */}
          <div className="relative shrink-0">
            <select
              value={nameSort}
              onChange={(e) => setNameSort(e.target.value)}
              aria-label={isEn ? 'Sort names' : 'เรียงลำดับรายชื่อ'}
              className={`appearance-none pl-3 pr-8 py-2 rounded-xl border text-xs font-semibold outline-none cursor-pointer ${inputCls}`}
            >
              <option value="latest">{isEn ? 'Latest' : 'ล่าสุด'}</option>
              <option value="az">{isEn ? 'A-Z' : 'ก-ฮ'}</option>
              <option value="za">{isEn ? 'Z-A' : 'ฮ-ก'}</option>
              <option value="newest">{isEn ? 'Newest' : 'ใหม่'}</option>
              <option value="oldest">{isEn ? 'Oldest' : 'เก่า'}</option>
            </select>
            <ChevronDown
              className={`w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${textMuted}`}
            />
          </div>

          <div className="relative flex-1 sm:flex-initial min-w-[160px] sm:min-w-[200px]">
            <select
              value={activeScope}
              onChange={(e) => setSelectedScope(e.target.value)}
              aria-label={isEn ? 'Select summary scope' : 'เลือกขอบเขตกราฟสรุป'}
              className={`w-full appearance-none pl-3.5 pr-9 py-2 rounded-xl border text-xs sm:text-sm font-semibold outline-none cursor-pointer ${inputCls}`}
            >
              <option value="all">{dropdownAllLabel}</option>
              {dropdownOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${textMuted}`}
            />
          </div>
        </div>
      </div>

      {summary.txCount === 0 ? (
        <div className={`rounded-2xl border p-8 text-center ${bgSubtle}`}>
          <BarChart3 className={`w-7 h-7 mx-auto mb-2 opacity-50 ${textMuted}`} />
          <p className="text-xs sm:text-sm font-semibold">
            {isEn ? 'No records to display in chart' : 'ยังไม่มีรายการสำหรับแสดงกราฟ'}
          </p>
          <p className={`text-[11px] mt-1 ${textMuted}`}>
            {isEn
              ? 'Try changing the filter above or adding a new record'
              : 'ลองเปลี่ยนตัวกรองด้านบน หรือเพิ่มรายการใหม่'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Left: Donut Ratio Ring (Green = ให้ยืม / Red = ต้องคืน) */}
          <div
            className={`lg:col-span-4 rounded-2xl border p-4 flex sm:flex-row lg:flex-col items-center justify-between lg:justify-center gap-4 ${bgSubtle}`}
          >
            <div className="relative inline-flex items-center justify-center shrink-0">
              <svg width={donutSize} height={donutSize} viewBox={`0 0 ${donutSize} ${donutSize}`} className="-rotate-90">
                <circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={donutRadius}
                  fill="none"
                  stroke={darkMode ? '#1E293B' : '#E2E8F0'}
                  strokeWidth={donutStroke}
                />
                {donutTotal > 0 && lentLen > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={donutRadius}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth={donutStroke}
                    strokeDasharray={`${lentLen} ${donutCirc}`}
                    strokeDashoffset={0}
                  />
                )}
                {donutTotal > 0 && repaidLen > 0 && (
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={donutRadius}
                    fill="none"
                    stroke="#E11D48"
                    strokeWidth={donutStroke}
                    strokeDasharray={`${repaidLen} ${donutCirc}`}
                    strokeDashoffset={-lentLen}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
                <span className="text-lg font-bold tabular-nums">{summary.pctRepaid}%</span>
                <span className={`text-[10px] mt-1 font-medium ${textMuted}`}>
                  {isEn ? 'Return Ratio' : 'สัดส่วนคืน'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs w-full max-w-[200px]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  <span className={textMuted}>{isEn ? 'Lent' : 'ให้ยืม'}</span>
                </span>
                <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  ฿{formatMoney(summary.totalLent)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
                  <span className={textMuted}>{isEn ? 'Must Return' : 'ต้องคืน'}</span>
                </span>
                <span className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                  ฿{formatMoney(summary.totalRepaid)}
                </span>
              </div>
              {summary.totalOffset > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
                    <span className={textMuted}>{isEn ? 'Expense Offset' : 'หักค่าใช้จ่าย'}</span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    ฿{formatMoney(summary.totalOffset)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: 6-Month Bar Chart or Top Comparison Bars */}
          <div className={`lg:col-span-8 rounded-2xl border p-4 space-y-2.5 ${bgSubtle}`}>
            {effectiveViewMode === 'monthly' ? (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                  <span className="font-semibold">
                    {isEn ? 'Last 6 Months Trend' : 'แนวโน้ม 6 เดือนล่าสุด'} · {highlightedMonth?.label}
                  </span>
                  <div className="flex items-center gap-3 tabular-nums text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      {isEn ? 'Lent' : 'ให้ยืม'} ฿{formatMoney(highlightedMonth?.lent || 0)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <span className="w-2 h-2 rounded-full bg-rose-600" />
                      {isEn ? 'Must Return' : 'ต้องคืน'} ฿{formatMoney(highlightedMonth?.repaid || 0)}
                    </span>
                  </div>
                </div>

                <div className="w-full">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-auto select-none overflow-visible"
                    role="img"
                    aria-label={isEn ? 'Last 6 months bar chart' : 'กราฟแท่งสรุปยอด 6 เดือนล่าสุด'}
                  >
                    {[0, 1, 2, 3].map((step) => {
                      const ratio = step / 3;
                      const y = padT + plotH * (1 - ratio);
                      const tickVal = yMax * ratio;
                      return (
                        <g key={step}>
                          <line
                            x1={padL}
                            y1={y}
                            x2={svgW - padR}
                            y2={y}
                            stroke={darkMode ? '#334155' : '#CBD5E1'}
                            strokeWidth="1"
                            strokeDasharray={step === 0 ? 'none' : '4 4'}
                            opacity={step === 0 ? 0.9 : 0.6}
                          />
                          <text
                            x={padL - 8}
                            y={y + 3.5}
                            textAnchor="end"
                            fontSize="10"
                            fill={darkMode ? '#94A3B8' : '#64748B'}
                          >
                            {formatCompactBaht(tickVal)}
                          </text>
                        </g>
                      );
                    })}

                    {summary.months.map((m, idx) => {
                      const cx = padL + groupW * idx + groupW / 2;
                      const lentH = Math.max(m.lent > 0 ? 4 : 0, (m.lent / yMax) * plotH);
                      const repaidH = Math.max(m.repaid > 0 ? 4 : 0, (m.repaid / yMax) * plotH);
                      const isSelected = idx === highlightedMonthIdx;

                      return (
                        <g
                          key={m.key}
                          onMouseEnter={() => setActiveMonthIdx(idx)}
                          onClick={() => setActiveMonthIdx(idx)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={padL + groupW * idx + 3}
                            y={padT}
                            width={groupW - 6}
                            height={plotH}
                            rx="8"
                            fill={
                              isSelected
                                ? darkMode
                                  ? 'rgba(59,130,246,0.10)'
                                  : 'rgba(29,78,216,0.06)'
                                : 'transparent'
                            }
                          />
                          <rect
                            x={cx - barW - 2}
                            y={padT + plotH - lentH}
                            width={barW}
                            height={lentH}
                            rx="4"
                            fill="#10B981"
                            opacity={isSelected ? 1 : 0.85}
                          />
                          <rect
                            x={cx + 2}
                            y={padT + plotH - repaidH}
                            width={barW}
                            height={repaidH}
                            rx="4"
                            fill="#E11D48"
                            opacity={isSelected ? 1 : 0.85}
                          />
                          <text
                            x={cx}
                            y={svgH - 8}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight={isSelected ? '700' : '500'}
                            fill={
                              isSelected
                                ? darkMode
                                  ? '#F8FAFC'
                                  : '#0F172A'
                                : darkMode
                                ? '#94A3B8'
                                : '#64748B'
                            }
                          >
                            {m.shortLabel}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    {isCustomScopeMode
                      ? isEn
                        ? 'Compare by User Account (tap to drill down)'
                        : 'เปรียบเทียบยอดตามบัญชีผู้ใช้ (กดเพื่อเจาะดู)'
                      : isEn
                      ? 'Top People Comparison (tap to drill down)'
                      : 'เปรียบเทียบยอดรายบุคคลสูงสุด (กดเพื่อเจาะดู)'}
                  </span>
                  <span className={`text-[11px] ${textMuted}`}>
                    {isEn ? `Top ${compareItems.length}` : `สูงสุด ${compareItems.length} อันดับ`}
                  </span>
                </div>
                <div className="space-y-2">
                  {(() => {
                    const maxVol = Math.max(...compareItems.map((x) => x.volume), 1);
                    return compareItems.map((item) => {
                      const pct = Math.max(8, Math.round((item.volume / maxVol) * 100));
                      const isPos = item.net >= 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedScope(item.id)}
                          className={`w-full rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${bgCard}`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                            <span className="font-semibold truncate">{item.label}</span>
                            <span
                              className={`font-bold tabular-nums shrink-0 ${
                                item.net > 0 ? receivableText : item.net < 0 ? payableText : textMuted
                              }`}
                            >
                              {item.net < 0 ? '-' : ''}฿
                              {formatMoney(item.net)}
                            </span>
                          </div>
                          <div
                            className={`h-2 rounded-full overflow-hidden ${
                              darkMode ? 'bg-slate-800' : 'bg-slate-200'
                            }`}
                          >
                            <div
                              className={`h-full rounded-full ${
                                isPos
                                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                                  : 'bg-gradient-to-r from-rose-500 to-pink-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
