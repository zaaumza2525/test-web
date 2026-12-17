import React, { useState, useRef, useMemo } from 'react';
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
} from 'lucide-react';

export const BAR_CATEGORIES = [
  { id: 'liquor', label: 'ค่าเหล้า', dot: 'bg-amber-500', badgeLight: 'bg-amber-50 text-amber-800 border-amber-200', badgeDark: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { id: 'mixer', label: 'มิกเซอร์', dot: 'bg-sky-500', badgeLight: 'bg-sky-50 text-sky-800 border-sky-200', badgeDark: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  { id: 'beer', label: 'เบียร์', dot: 'bg-yellow-500', badgeLight: 'bg-yellow-50 text-yellow-800 border-yellow-200', badgeDark: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30' },
  { id: 'cocktail', label: 'ค็อกเทล', dot: 'bg-rose-500', badgeLight: 'bg-rose-50 text-rose-800 border-rose-200', badgeDark: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
];

export function compressImageToDataUrl(file, maxSize = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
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

function getGroupCalculations(group) {
  const members = Array.isArray(group.members) ? group.members : [];
  const memberIds = members.map((m) => m.id);
  const byCat = { liquor: 0, mixer: 0, beer: 0, cocktail: 0 };

  const perMemberMap = {};
  members.forEach((m) => {
    perMemberMap[m.id] = {
      id: m.id,
      name: m.name,
      total: 0,
      drinks: [], // { label, category, qty, share }
    };
  });

  (group.items || []).forEach((it) => {
    const qty = getItemQty(it);
    const total = getItemTotal(it);
    if (Object.prototype.hasOwnProperty.call(byCat, it.category)) {
      byCat[it.category] += total;
    } else {
      byCat.liquor += total;
    }

    if (members.length > 0) {
      const validConsumers =
        Array.isArray(it.consumers) && it.consumers.length > 0
          ? it.consumers.filter((cid) => perMemberMap[cid])
          : memberIds;
      const targets = validConsumers.length > 0 ? validConsumers : memberIds;
      const share = total / targets.length;
      targets.forEach((cid) => {
        perMemberMap[cid].total += share;
        perMemberMap[cid].drinks.push({
          id: it.id,
          category: it.category,
          label: it.label,
          qty,
          share,
          sharedBy: targets.length,
        });
      });
    }
  });

  const total = byCat.liquor + byCat.mixer + byCat.beer + byCat.cocktail;
  const people = members.length > 0 ? members.length : Math.max(1, Number(group.peopleCount) || 1);

  return {
    byCat,
    total,
    people,
    perPerson: total / people,
    members,
    perMemberList: members.map((m) => perMemberMap[m.id]),
  };
}

export default function BarSplitTab({
  barSplits,
  setBarSplits,
  ownerName,
  ownerQrImage,
  onOpenOwnerQrModal,
  darkMode,
  bgCard,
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
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    venueName: '',
    date: getTodayDate(),
    peopleCount: '4',
    memberNamesInput: '',
    payerName: ownerName,
    useOwnerQr: Boolean(ownerQrImage),
  });

  // Member input inside group detail
  const [newMemberName, setNewMemberName] = useState('');

  // Add item form inside group detail
  const [itemForm, setItemForm] = useState({
    category: 'liquor',
    label: '',
    qty: '1',
    unitPrice: '',
    consumers: [], // empty array = everyone in the group
  });

  // QR Viewer ({ group, amountOverride?, memberLabel? }) & Slip Lightbox
  const [qrViewerData, setQrViewerData] = useState(null);
  const [viewingSlipImg, setViewingSlipImg] = useState(null);

  const slipUploadRef = useRef(null);
  const payerQrUploadRef = useRef(null);

  const selectedGroup = useMemo(
    () => barSplits.find((g) => g.id === selectedGroupId) || null,
    [barSplits, selectedGroupId]
  );

  // Group sessions by date (descending)
  const groupedByDate = useMemo(() => {
    const sorted = [...barSplits].sort((a, b) => {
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
  }, [barSplits, formatThaiDateLabel]);

  const updateGroup = (groupId, updater) => {
    setBarSplits((prev) =>
      prev.map((g) => (g.id === groupId ? (typeof updater === 'function' ? updater(g) : { ...g, ...updater }) : g))
    );
  };

  const handleCreateGroup = (e) => {
    e.preventDefault();
    const venue = createForm.venueName.trim() || 'วงร้านเหล้า';
    const rawNames = createForm.memberNamesInput
      .split(/[,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const members = rawNames.map((name, idx) => ({
      id: `mem-${Date.now().toString(36)}-${idx}`,
      name,
    }));
    const people = members.length > 0 ? members.length : Math.max(1, parseInt(createForm.peopleCount, 10) || 1);

    const newGroup = {
      id: `bar-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      venueName: venue,
      date: createForm.date || getTodayDate(),
      peopleCount: people,
      members,
      payerName: createForm.payerName.trim() || ownerName,
      payerQrImage: createForm.useOwnerQr && ownerQrImage ? ownerQrImage : '',
      slips: [],
      items: [],
      createdAt: Date.now(),
    };
    setBarSplits((prev) => [newGroup, ...prev]);
    setShowCreateModal(false);
    setSelectedGroupId(newGroup.id);
    setCreateForm({
      venueName: '',
      date: getTodayDate(),
      peopleCount: '4',
      memberNamesInput: '',
      payerName: ownerName,
      useOwnerQr: Boolean(ownerQrImage),
    });
    showToastMessage(`สร้างกลุ่ม "${venue}" เรียบร้อยแล้ว`, 'success');
  };

  const handleDeleteGroup = (groupId) => {
    setBarSplits((prev) => prev.filter((g) => g.id !== groupId));
    if (selectedGroupId === groupId) setSelectedGroupId(null);
    showToastMessage('ลบกลุ่มหารร้านเหล้าแล้ว', 'neutral');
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
        });
      }
    });
    if (toAdd.length === 0) {
      showToastMessage('มีชื่อนี้อยู่ในวงแล้ว', 'error');
      return;
    }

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

  const handleRemoveMember = (memberId) => {
    if (!selectedGroup) return;
    updateGroup(selectedGroup.id, (g) => {
      const nextMembers = (g.members || []).filter((m) => m.id !== memberId);
      const nextItems = (g.items || []).map((it) => ({
        ...it,
        consumers: Array.isArray(it.consumers)
          ? it.consumers.filter((cid) => cid !== memberId)
          : [],
      }));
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
        // If everyone is selected, normalize to [] (everyone)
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
    const catMeta = BAR_CATEGORIES.find((c) => c.id === itemForm.category) || BAR_CATEGORIES[0];
    const allMemberIds = (selectedGroup.members || []).map((m) => m.id);
    const isAllSelected =
      itemForm.consumers.length === 0 ||
      (allMemberIds.length > 0 && allMemberIds.every((id) => itemForm.consumers.includes(id)));

    const newItem = {
      id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      category: catMeta.id,
      label: itemForm.label.trim() || catMeta.label,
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
    setItemForm((prev) => ({ ...prev, label: '', qty: '1', unitPrice: '' }));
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
    try {
      const compressed = await Promise.all(
        files.map(async (f) => ({
          id: `slip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          image: await compressImageToDataUrl(f, 900, 0.72),
          createdAt: Date.now(),
        }))
      );
      updateGroup(selectedGroup.id, (g) => ({
        ...g,
        slips: [...compressed, ...(g.slips || [])],
      }));
      showToastMessage(`เพิ่มสลิป ${compressed.length} รูปลงในกลุ่มแล้ว`, 'success');
    } catch {
      showToastMessage('อัปโหลดสลิปไม่สำเร็จ กรุณาลองใหม่', 'error');
    }
  };

  const handleUploadPayerQr = async (e) => {
    if (!selectedGroup) return;
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const dataUrl = await compressImageToDataUrl(file, 720, 0.8);
      updateGroup(selectedGroup.id, { payerQrImage: dataUrl });
      showToastMessage('อัปโหลด QR Code คนออกเงินก่อนเรียบร้อยแล้ว', 'success');
    } catch {
      showToastMessage('อัปโหลด QR Code ไม่สำเร็จ', 'error');
    }
  };

  const handleCopySummary = (group) => {
    const t = getGroupCalculations(group);
    const lines = [
      `สรุปหารร้านเหล้า: ${group.venueName}`,
      `วันที่: ${formatThaiDateLabel(group.date)}`,
      `จำนวนคน: ${t.people} คน`,
      `------------------------`,
      `• ค่าเหล้า: ฿${formatMoney(t.byCat.liquor)}`,
      `• มิกเซอร์: ฿${formatMoney(t.byCat.mixer)}`,
      `• เบียร์: ฿${formatMoney(t.byCat.beer)}`,
      `• ค็อกเทล: ฿${formatMoney(t.byCat.cocktail)}`,
      `รวมทั้งหมด: ฿${formatMoney(t.total)}`,
    ];

    if (t.perMemberList.length > 0) {
      lines.push(`------------------------`);
      lines.push(`สรุปยอดแยกรายคน:`);
      t.perMemberList.forEach((m) => {
        const drinkText =
          m.drinks.length > 0
            ? m.drinks.map((d) => `${d.label}${d.qty > 1 ? `×${d.qty}` : ''}`).join(', ')
            : 'ไม่มีรายการ';
        lines.push(`• ${m.name}: ฿${formatMoney(m.total)} (${drinkText})`);
      });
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

  const preventEnterSubmit = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    }
  };

  return (
    <div className="space-y-4 anim-view">
      {selectedGroup ? (
        (() => {
          const calc = getGroupCalculations(selectedGroup);
          const hasMembers = calc.members.length > 0;
          return (
            <div className="space-y-4">
              {/* Top Navigation Bar */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectedGroupId(null)}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${bgCard}`}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>กลับไปรายการกลุ่ม</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopySummary(selectedGroup)}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${bgCard}`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>คัดลอกสรุป</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrViewerData({ group: selectedGroup })}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${btnPrimary}`}
                  >
                    <QrCode className="w-4 h-4" />
                    <span>QR คนออกเงินก่อน</span>
                  </button>
                </div>
              </div>

              {/* Hero Summary & 4-Category Split Card */}
              <section className={`rounded-[22px] border p-5 space-y-4 ${bgCard}`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-semibold tracking-tight">
                        {selectedGroup.venueName}
                      </h2>
                      <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${bgSubtle}`}>
                        {formatThaiDateLabel(selectedGroup.date)}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 ${textMuted}`}>
                      คนออกเงินก่อน: <span className="font-semibold">{selectedGroup.payerName || ownerName}</span>
                    </p>
                  </div>

                  {/* People Count (auto from members if members exist, else manual stepper) */}
                  {hasMembers ? (
                    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border self-start text-xs font-semibold ${bgSubtle}`}>
                      <Users className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                      <span>สมาชิก {calc.members.length} คน (หารตามรายการที่กิน)</span>
                    </div>
                  ) : (
                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border self-start ${bgSubtle}`}>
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

                {/* Total vs Average Per Person */}
                <div className="grid grid-cols-2 gap-3">
                  <div className={`rounded-2xl border p-4 ${bgSubtle}`}>
                    <p className={`text-xs font-medium ${textMuted}`}>ยอดรวมทั้งโต๊ะ</p>
                    <p className="text-2xl sm:text-3xl font-bold tabular-nums mt-1">
                      ฿{formatMoney(calc.total)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#0F172A] text-white border border-slate-800 p-4">
                    <p className="text-xs font-medium text-slate-300">
                      {hasMembers ? `เฉลี่ยต่อคน (${calc.people} คน)` : `ตกคนละ (${calc.people} คน)`}
                    </p>
                    <p className="text-2xl sm:text-3xl font-bold tabular-nums mt-1 text-emerald-400">
                      ฿{formatMoney(calc.perPerson)}
                    </p>
                  </div>
                </div>

                {/* 4-Category Breakdown Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {BAR_CATEGORIES.map((cat) => {
                    const sum = calc.byCat[cat.id] || 0;
                    const each = sum / calc.people;
                    return (
                      <div key={cat.id} className={`rounded-xl border p-3 ${bgSubtle}`}>
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${cat.dot}`} />
                          <span className="text-xs font-semibold">{cat.label}</span>
                        </div>
                        <p className="text-base sm:text-lg font-bold tabular-nums mt-1">
                          ฿{formatMoney(sum)}
                        </p>
                        <p className={`text-[11px] tabular-nums mt-0.5 ${textMuted}`}>
                          เฉลี่ย ฿{formatMoney(each)}/คน
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Members Section + Per-Person Bill Breakdown */}
              <section className={`rounded-[22px] border p-5 space-y-4 ${bgCard}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h3 className="text-sm font-semibold flex items-center gap-1.5">
                      <Users className="w-4 h-4" />
                      <span>รายชื่อคนในวง &amp; ยอดที่ต้องจ่ายแยกคน ({calc.members.length} คน)</span>
                    </h3>
                    <p className={`text-xs mt-0.5 ${textMuted}`}>
                      ใส่ชื่อคนที่มา แล้วติ๊กเลือกว่าใครกินรายการไหน ระบบจะหารเฉพาะรายการที่คนนั้นกิน
                    </p>
                  </div>
                  <form onSubmit={handleAddMember} className="flex items-center gap-2 w-full sm:w-auto">
                    <input
                      type="text"
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      placeholder="ใส่ชื่อเพื่อน (คั่นด้วย , ได้)"
                      className={`flex-1 sm:w-52 px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                    />
                    <button
                      type="submit"
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer ${btnPrimary}`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>เพิ่มชื่อ</span>
                    </button>
                  </form>
                </div>

                {calc.members.length === 0 ? (
                  <div className={`rounded-xl border p-4 text-center ${bgSubtle}`}>
                    <p className={`text-xs ${textMuted}`}>
                      ยังไม่ได้ใส่ชื่อสมาชิก — ใส่ชื่อเพื่อนด้านบนเพื่อแยกว่าใครกินอะไรและต้องจ่ายกี่บาท
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {calc.perMemberList.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 ${bgSubtle}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold truncate">{m.name}</span>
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

                          {m.drinks.length === 0 ? (
                            <p className={`text-[11px] mt-1.5 ${textMuted}`}>ยังไม่มีรายการที่กิน</p>
                          ) : (
                            <div className="mt-2 space-y-1">
                              {m.drinks.map((d, i) => {
                                const cat =
                                  BAR_CATEGORIES.find((c) => c.id === d.category) || BAR_CATEGORIES[0];
                                return (
                                  <div
                                    key={`${d.id}-${i}`}
                                    className="flex items-center justify-between gap-2 text-[11px]"
                                  >
                                    <span className="flex items-center gap-1.5 min-w-0">
                                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cat.dot}`} />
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
                        </div>

                        {m.total > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQrViewerData({
                                group: selectedGroup,
                                amountOverride: m.total,
                                memberLabel: m.name,
                              })
                            }
                            className={`w-full min-h-[32px] rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${bgCard}`}
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>QR ยอดของ {m.name}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Two-Column Workspace: Left = Add Items + List, Right = Slips + Payer QR */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Left: Add Expense Item & Itemized List */}
                <section className={`lg:col-span-7 rounded-[22px] border p-5 space-y-4 ${bgCard}`}>
                  <h3 className="text-sm font-semibold">แยกรายการค่าใช้จ่าย</h3>

                  <form onSubmit={handleAddItem} className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {BAR_CATEGORIES.map((cat) => {
                        const active = itemForm.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setItemForm((p) => ({ ...p, category: cat.id }))}
                            className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                              active ? pillActive : bgSubtle
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                active ? 'bg-white' : cat.dot
                              }`}
                            />
                            <span>{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          value={itemForm.label}
                          onKeyDown={preventEnterSubmit}
                          onChange={(e) => setItemForm((p) => ({ ...p, label: e.target.value }))}
                          placeholder="ชื่อรายการ (เช่น ช้าง, แสงโสม)"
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
                          onChange={(e) => setItemForm((p) => ({ ...p, unitPrice: e.target.value }))}
                          placeholder="ราคา/ขวด"
                          className={`w-full px-3 py-2.5 rounded-xl border text-sm font-semibold tabular-nums outline-none ${inputCls}`}
                        />
                        <div className={`flex items-center justify-between rounded-xl border px-1.5 ${inputCls}`}>
                          <button
                            type="button"
                            onClick={() =>
                              setItemForm((p) => ({
                                ...p,
                                qty: String(Math.max(1, (parseInt(p.qty, 10) || 1) - 1)),
                              }))
                            }
                            className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                            aria-label="ลดจำนวนขวด"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
                            {Math.max(1, parseInt(itemForm.qty, 10) || 1)} ขวด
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
                            aria-label="เพิ่มจำนวนขวด"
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
                        เลือกหมวด ใส่ราคาและจำนวนขวด แล้วกด "+ เพิ่มรายการ"
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {(selectedGroup.items || []).map((item) => {
                        const cat =
                          BAR_CATEGORIES.find((c) => c.id === item.category) || BAR_CATEGORIES[0];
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
                                  {cat.label}
                                </span>
                                <span className="text-xs sm:text-sm font-semibold truncate">
                                  {item.label}
                                </span>
                                <span className={`text-[11px] tabular-nums ${textMuted}`}>
                                  (฿{formatMoney(unit)}/ขวด)
                                </span>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {/* Bottle Qty Stepper */}
                                <div className={`inline-flex items-center gap-1 rounded-lg border px-1 py-0.5 ${bgCard}`}>
                                  <button
                                    type="button"
                                    onClick={() => handleChangeItemQty(item.id, -1)}
                                    className="w-6 h-6 rounded flex items-center justify-center cursor-pointer"
                                    aria-label="ลดจำนวนขวด"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs font-semibold tabular-nums px-1">
                                    {qty} ขวด
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleChangeItemQty(item.id, 1)}
                                    className="w-6 h-6 rounded flex items-center justify-center cursor-pointer"
                                    aria-label="เพิ่มจำนวนขวด"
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

                            {/* Interactive per-item consumer chips */}
                            {hasMembers && (
                              <div className="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-slate-200/70 dark:border-slate-800/80">
                                <span className={`text-[10px] font-medium ${textMuted}`}>คนกิน:</span>
                                {calc.members.map((m) => {
                                  const drinksThis = isEveryone || activeConsumerIds.includes(m.id);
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
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Right: Slips Dropzone + Payer QR Section */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Multi-Slip Upload */}
                  <section className={`rounded-[22px] border p-5 space-y-3 ${bgCard}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold flex items-center gap-1.5">
                        <Receipt className="w-4 h-4" />
                        <span>สลิป / บิลทั้งหมด ({(selectedGroup.slips || []).length})</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => slipUploadRef.current?.click()}
                        className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${bgSubtle}`}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>โยนสลิปเพิ่ม</span>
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

                    {(selectedGroup.slips || []).length === 0 ? (
                      <button
                        type="button"
                        onClick={() => slipUploadRef.current?.click()}
                        className={`w-full rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                          darkMode
                            ? 'border-slate-700 hover:border-slate-500 bg-slate-900/40'
                            : 'border-slate-300 hover:border-slate-500 bg-slate-50/70'
                        }`}
                      >
                        <Upload className={`w-5 h-5 mx-auto mb-2 ${textMuted}`} />
                        <p className="text-xs font-semibold">แตะเพื่อโยนสลิปทั้งหมดลงในกลุ่มนี้</p>
                        <p className={`text-[11px] mt-0.5 ${textMuted}`}>เลือกได้หลายรูปพร้อมกัน</p>
                      </button>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {(selectedGroup.slips || []).map((slip) => (
                          <div
                            key={slip.id}
                            className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[3/4] bg-slate-100 dark:bg-slate-900"
                          >
                            <img
                              src={slip.image}
                              alt={slip.name || 'สลิป'}
                              onClick={() => setViewingSlipImg(slip.image)}
                              className="w-full h-full object-cover cursor-pointer"
                            />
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
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Payer QR Code Config */}
                  <section className={`rounded-[22px] border p-5 space-y-3 ${bgCard}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold flex items-center gap-1.5">
                        <QrCode className="w-4 h-4" />
                        <span>QR Code คนออกค่าเหล้าก่อน</span>
                      </h3>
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
                        ชื่อคนออกเงินก่อน
                      </label>
                      <input
                        type="text"
                        value={selectedGroup.payerName || ''}
                        onKeyDown={preventEnterSubmit}
                        onChange={(e) =>
                          updateGroup(selectedGroup.id, { payerName: e.target.value })
                        }
                        placeholder="ชื่อคนรับโอน"
                        className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
                      />
                    </div>

                    {selectedGroup.payerQrImage ? (
                      <div className="space-y-2.5">
                        <div
                          onClick={() => setQrViewerData({ group: selectedGroup })}
                          className={`rounded-xl border p-3 flex items-center justify-center cursor-pointer ${bgSubtle}`}
                        >
                          <img
                            src={selectedGroup.payerQrImage}
                            alt="QR คนออกเงินก่อน"
                            className="max-h-44 rounded-lg object-contain"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setQrViewerData({ group: selectedGroup })}
                            className={`min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
                          >
                            ขยาย QR ให้เพื่อนสแกน
                          </button>
                          <button
                            type="button"
                            onClick={() => payerQrUploadRef.current?.click()}
                            className={`min-h-[38px] rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
                          >
                            เปลี่ยนรูป QR
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => payerQrUploadRef.current?.click()}
                          className={`w-full min-h-[40px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${bgSubtle}`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>อัปโหลด QR คนออกเงินก่อน</span>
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

                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(selectedGroup.id)}
                    className={`w-full min-h-[40px] rounded-xl border text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center justify-center gap-1.5 cursor-pointer ${bgCard}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบกลุ่มนี้</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        /* Group List View (Grouped by Date) */
        <>
          <div className={`rounded-[22px] border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${bgCard}`}>
            <div>
              <h2 className="text-base font-semibold tracking-tight">หารร้านเหล้า (แยกตามวัน)</h2>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                โยนสลิป ใส่ชื่อคนในวง ระบุจำนวนขวด และหารเฉพาะรายการที่แต่ละคนกิน
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenOwnerQrModal}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${bgSubtle}`}
              >
                <QrCode className="w-4 h-4" />
                <span>{ownerQrImage ? 'QR ของฉัน' : 'ใส่ QR เจ้าของ'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateForm({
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
                <span>สร้างวงหารใหม่</span>
              </button>
            </div>
          </div>

          {groupedByDate.length === 0 ? (
            <div className={`rounded-[22px] border p-10 text-center ${bgCard}`}>
              <Wine className={`w-8 h-8 mx-auto mb-2.5 ${textMuted}`} />
              <p className="text-sm font-semibold">ยังไม่มีกลุ่มหารร้านเหล้า</p>
              <p className={`text-xs mt-1 ${textMuted}`}>
                กดปุ่ม "+ สร้างวงหารใหม่" เพื่อแยกบิลตามวันและคำนวณยอดแยกคน
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByDate.map((dateGroup) => (
                <div key={dateGroup.date} className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className={`text-xs font-semibold inline-flex items-center gap-1.5 ${textMuted}`}>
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
                              <h3 className="text-sm sm:text-base font-semibold truncate">
                                {group.venueName}
                              </h3>
                              <p className={`text-xs mt-0.5 flex items-center gap-2 flex-wrap ${textMuted}`}>
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3.5 h-3.5" />
                                  {t.people} คน
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  สลิป {(group.slips || []).length} ใบ
                                </span>
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                                ฿{formatMoney(t.perPerson)}
                              </p>
                              <p className={`text-[10px] ${textMuted}`}>
                                {t.members.length > 0 ? 'เฉลี่ย/คน' : 'ต่อคน'}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-4 gap-1.5 text-[11px] tabular-nums">
                            {BAR_CATEGORIES.map((cat) => (
                              <div key={cat.id} className={`rounded-lg border px-2 py-1.5 ${bgSubtle}`}>
                                <p className={`text-[10px] truncate ${textMuted}`}>{cat.label}</p>
                                <p className="font-semibold truncate">
                                  ฿{formatMoney(t.byCat[cat.id])}
                                </p>
                              </div>
                            ))}
                          </div>

                          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                            <span className={`text-xs tabular-nums truncate ${textMuted}`}>
                              รวม ฿{formatMoney(t.total)} · {group.payerName || ownerName}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setQrViewerData({ group });
                                }}
                                className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${bgSubtle}`}
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>QR รับเงิน</span>
                              </button>
                              <ChevronRight className={`w-4 h-4 ${textMuted}`} />
                            </div>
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

      {/* Modal: Create Bar Split Group */}
      {showCreateModal && (
        <div
          onClick={() => setShowCreateModal(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] border p-5 sm:p-6 shadow-2xl anim-modal ${bgCard}`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">สร้างวงหารร้านเหล้า</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="space-y-3.5">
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
                  placeholder="เช่น ท่าช้าง / วงวันศุกร์"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>วันที่</label>
                  <input
                    type="date"
                    value={createForm.date}
                    onChange={(e) => setCreateForm((p) => ({ ...p, date: e.target.value }))}
                    className={`w-full px-3 py-2.5 rounded-xl border text-xs tabular-nums outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>จำนวนคนหาร</label>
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

              <div>
                <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                  รายชื่อคนในวง (คั่นด้วย , เช่น กฤต, บอส, มาร์ค)
                </label>
                <input
                  type="text"
                  value={createForm.memberNamesInput}
                  onKeyDown={preventEnterSubmit}
                  onChange={(e) => setCreateForm((p) => ({ ...p, memberNamesInput: e.target.value }))}
                  placeholder="กฤต, บอส, มาร์ค, เจ"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                  ชื่อคนที่ออกค่าเหล้าก่อน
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
          </div>
        </div>
      )}

      {/* Modal: Payer QR Code Viewer */}
      {qrViewerData && (
        <div
          onClick={() => setQrViewerData(null)}
          className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[24px] border p-5 shadow-2xl anim-modal text-center space-y-4 ${bgCard}`}
          >
            <div className="flex items-center justify-between">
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
              const t = getGroupCalculations(qrViewerData.group);
              const displayAmt =
                typeof qrViewerData.amountOverride === 'number'
                  ? qrViewerData.amountOverride
                  : t.perPerson;
              const qrSrc = qrViewerData.group.payerQrImage || ownerQrImage;
              return (
                <>
                  <div className={`rounded-2xl border p-3.5 ${bgSubtle}`}>
                    <p className={`text-xs ${textMuted}`}>
                      {qrViewerData.memberLabel
                        ? `ยอดที่ ${qrViewerData.memberLabel} ต้องจ่าย`
                        : `ยอดโอนเฉลี่ย (${t.people} คน)`}
                    </p>
                    <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      ฿{formatMoney(displayAmt)}
                    </p>
                  </div>

                  {qrSrc ? (
                    <div className="bg-white p-3 rounded-2xl border border-slate-200 inline-block mx-auto">
                      <img
                        src={qrSrc}
                        alt="QR รับเงิน"
                        className="max-h-72 w-auto object-contain rounded-lg"
                      />
                    </div>
                  ) : (
                    <div className={`rounded-2xl border p-6 ${bgSubtle}`}>
                      <QrCode className={`w-8 h-8 mx-auto mb-2 opacity-50 ${textMuted}`} />
                      <p className="text-xs font-semibold">ยังไม่ได้ใส่รูป QR Code</p>
                      <p className={`text-[11px] mt-1 ${textMuted}`}>
                        กดใส่ QR เจ้าของระบบ หรืออัปโหลด QR ในหน้ากลุ่มนี้
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setQrViewerData(null);
                          onOpenOwnerQrModal();
                        }}
                        className={`mt-3 min-h-[36px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${btnPrimary}`}
                      >
                        ใส่ QR เจ้าของระบบ
                      </button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Lightbox: Full Slip Image */}
      {viewingSlipImg && (
        <div
          onClick={() => setViewingSlipImg(null)}
          className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-4"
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
        </div>
      )}
    </div>
  );
}
