import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldCheck,
  Users,
  Plus,
  RefreshCw,
  Search,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  X,
  ArrowRight,
  Database,
  Mail,
  Phone,
  User,
  Wine,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import DashboardChart from './DashboardChart';

function isLentType(type) {
  return type === 'transfer_out' || type === 'debt_they_owe' || type === 'offset_we_pay';
}

function isRepaidType(type) {
  return type === 'transfer_in' || type === 'debt_i_owe' || type === 'offset_repay';
}

export default function AdminPanel({
  adminUser,
  adminPassword,
  owners,
  onRefreshOwners,
  onManageUserLedger,
  darkMode,
  bgCard,
  bgSubtle,
  textMuted,
  inputCls,
  btnPrimary,
  pillActive,
  formatMoney,
  formatThaiDateLabel,
  showToastMessage,
  receivableText,
  payableText,
  getStorageKeyForOwner,
}) {
  const [adminUsers, setAdminUsers] = useState([]);
  const [ledgersByUserId, setLedgersByUserId] = useState({});
  const [storageMode, setStorageMode] = useState('loading'); // 'supabase' | 'blob' | 'local' | 'loading'
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Add/Edit User Modal
  const [userModalMode, setUserModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingUserId, setEditingUserId] = useState('');
  const [userForm, setUserForm] = useState({
    name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    role: 'user',
  });
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [deleteTargetUser, setDeleteTargetUser] = useState(null);

  const loadLocalFallback = useCallback(() => {
    const localUsers = (owners || []).map((o) => ({
      ...o,
      phone: o.phone ?? o.number ?? '',
      number: o.phone ?? o.number ?? '',
      role: o.role === 'admin' || o.id === 'admin' ? 'admin' : 'user',
    }));
    const map = {};
    localUsers.forEach((u) => {
      try {
        const raw = window.localStorage.getItem(getStorageKeyForOwner(u.id));
        if (raw) {
          map[u.id] = JSON.parse(raw);
        } else {
          map[u.id] = {
            ownerId: u.id,
            owner: u.name,
            transactions: [],
            peopleMap: {},
            barSplits: [],
          };
        }
      } catch {
        map[u.id] = { ownerId: u.id, owner: u.name, transactions: [], peopleMap: {}, barSplits: [] };
      }
    });
    setAdminUsers(localUsers);
    setLedgersByUserId(map);
    setStorageMode('local');
  }, [owners, getStorageKeyForOwner]);

  const fetchAllUsersData = useCallback(
    async (showFeedback = false) => {
      setIsLoading(true);
      try {
        const res = await fetch('/api/admin', {
          headers: {
            'x-admin-id': adminUser?.id || '',
            'x-admin-password': adminPassword || '',
          },
          cache: 'no-store',
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok && Array.isArray(json.users)) {
          setAdminUsers(json.users);
          setLedgersByUserId(json.ledgersByUserId || {});
          setStorageMode(json.storage || 'supabase');
          onRefreshOwners?.(json.users);
          if (showFeedback) {
            showToastMessage('โหลดข้อมูลทั้งหมดจากฐานข้อมูลเรียบร้อยแล้ว', 'success');
          }
          return;
        }
        loadLocalFallback();
        if (showFeedback && res.status !== 503) {
          showToastMessage(json.error || 'ใช้ข้อมูลในเครื่องแทน (เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ)', 'error');
        }
      } catch {
        loadLocalFallback();
        if (showFeedback) {
          showToastMessage('ออฟไลน์: แสดงข้อมูลผู้ใช้จากเครื่อง', 'neutral');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [adminUser?.id, adminPassword, loadLocalFallback, onRefreshOwners, showToastMessage]
  );

  useEffect(() => {
    fetchAllUsersData(false);
  }, [fetchAllUsersData]);

  const userSummaries = useMemo(() => {
    return adminUsers.map((u) => {
      const ledger = ledgersByUserId[u.id] || {};
      const txs = Array.isArray(ledger.transactions) ? ledger.transactions : [];
      const peopleMap =
        ledger.peopleMap && typeof ledger.peopleMap === 'object' ? ledger.peopleMap : {};
      const barSplits = Array.isArray(ledger.barSplits) ? ledger.barSplits : [];

      const perPerson = {};
      txs.forEach((tx) => {
        const pName = String(tx.personName || '').trim() || 'ไม่ระบุชื่อ';
        const amt = Number(tx.amount) || 0;
        if (!perPerson[pName]) perPerson[pName] = 0;
        if (isLentType(tx.type)) perPerson[pName] += amt;
        else if (isRepaidType(tx.type)) perPerson[pName] -= amt;
      });

      let receivable = 0;
      let payable = 0;
      Object.values(perPerson).forEach((bal) => {
        if (bal > 0) receivable += bal;
        else if (bal < 0) payable += Math.abs(bal);
      });

      const uniquePeople = new Set([
        ...Object.keys(peopleMap),
        ...Object.keys(perPerson),
      ]).size;

      return {
        user: u,
        txs,
        peopleCount: uniquePeople,
        txCount: txs.length,
        barSplitCount: barSplits.length,
        receivable,
        payable,
        netBalance: receivable - payable,
        updatedAt: Number(ledger.updatedAt) || u.updatedAt || 0,
      };
    });
  }, [adminUsers, ledgersByUserId]);

  const systemStats = useMemo(() => {
    return userSummaries.reduce(
      (acc, item) => {
        acc.totalUsers += 1;
        acc.totalTxs += item.txCount;
        acc.totalPeople += item.peopleCount;
        acc.totalBarSplits += item.barSplitCount;
        acc.totalReceivable += item.receivable;
        acc.totalPayable += item.payable;
        return acc;
      },
      {
        totalUsers: 0,
        totalTxs: 0,
        totalPeople: 0,
        totalBarSplits: 0,
        totalReceivable: 0,
        totalPayable: 0,
      }
    );
  }, [userSummaries]);

  const allCombinedTransactions = useMemo(
    () => userSummaries.flatMap((s) => s.txs),
    [userSummaries]
  );

  const chartScopeItems = useMemo(
    () =>
      userSummaries.map((s) => ({
        id: s.user.id,
        label: s.user.name,
        sublabel: s.user.username ? `@${s.user.username}` : '',
        transactions: s.txs,
      })),
    [userSummaries]
  );

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return userSummaries;
    return userSummaries.filter(({ user }) => {
      return (
        (user.name || '').toLowerCase().includes(q) ||
        (user.username || '').toLowerCase().includes(q) ||
        (user.email || '').toLowerCase().includes(q) ||
        (user.phone || user.number || '').toLowerCase().includes(q)
      );
    });
  }, [userSummaries, searchQuery]);

  const openCreateModal = () => {
    setUserModalMode('create');
    setEditingUserId('');
    setUserForm({
      name: '',
      username: '',
      email: '',
      phone: '',
      password: '',
      role: 'user',
    });
    setShowModalPassword(false);
  };

  const openEditModal = (user) => {
    setUserModalMode('edit');
    setEditingUserId(user.id);
    setUserForm({
      name: user.name || '',
      username: user.username || '',
      email: user.email || '',
      phone: user.phone || user.number || '',
      password: user.password || user.pin || '',
      role: user.role === 'admin' || user.id === 'admin' ? 'admin' : 'user',
    });
    setShowModalPassword(false);
  };

  const handleSaveUserForm = async (e) => {
    e.preventDefault();
    if (isSavingUser) return;

    const cleanName = userForm.name.trim();
    const cleanUsername = userForm.username.trim();
    const cleanEmail = userForm.email.trim().toLowerCase();
    const cleanPhone = userForm.phone.trim();
    const password = userForm.password;
    const role = editingUserId === 'admin' ? 'admin' : userForm.role === 'admin' ? 'admin' : 'user';

    if (!cleanName) {
      showToastMessage('กรุณาระบุชื่อ-นามสกุล', 'error');
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      showToastMessage('Username ต้องมีอย่างน้อย 3 ตัวอักษร', 'error');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToastMessage('รูปแบบอีเมลไม่ถูกต้อง', 'error');
      return;
    }
    if (userModalMode === 'create' && (!password || password.length < 6)) {
      showToastMessage('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', 'error');
      return;
    }
    if (userModalMode === 'edit' && password && password.length < 6) {
      showToastMessage('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร', 'error');
      return;
    }

    setIsSavingUser(true);
    try {
      if (storageMode !== 'local') {
        const method = userModalMode === 'create' ? 'POST' : 'PUT';
        const res = await fetch('/api/admin', {
          method,
          headers: {
            'Content-Type': 'application/json',
            'x-admin-id': adminUser?.id || '',
            'x-admin-password': adminPassword || '',
          },
          body: JSON.stringify({
            ...(userModalMode === 'edit' ? { userId: editingUserId } : {}),
            name: cleanName,
            username: cleanUsername,
            email: cleanEmail,
            phone: cleanPhone,
            number: cleanPhone,
            ...(password ? { password } : {}),
            role,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok && json.user) {
          setUserModalMode(null);
          await fetchAllUsersData(false);
          showToastMessage(
            userModalMode === 'create'
              ? `สร้างผู้ใช้ "${cleanName}" เรียบร้อยแล้ว`
              : `อัปเดตข้อมูล "${cleanName}" เรียบร้อยแล้ว`,
            'success'
          );
          return;
        }
        if (res.status !== 503) {
          showToastMessage(json.error || 'บันทึกข้อมูลผู้ใช้ไม่สำเร็จ', 'error');
          return;
        }
      }

      // Local fallback
      if (userModalMode === 'create') {
        if (
          adminUsers.some(
            (u) => (u.username || '').trim().toLowerCase() === cleanUsername.toLowerCase()
          )
        ) {
          showToastMessage('Username นี้ถูกใช้งานแล้ว', 'error');
          return;
        }
        const newUser = {
          id: `owner-${Date.now().toString(36)}`,
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          phone: cleanPhone,
          number: cleanPhone,
          password,
          pin: password,
          role,
          createdAt: Date.now(),
        };
        const nextList = [...adminUsers, newUser];
        setAdminUsers(nextList);
        onRefreshOwners?.(nextList);
        setUserModalMode(null);
        showToastMessage(`สร้างผู้ใช้ "${cleanName}" (ในเครื่อง) เรียบร้อยแล้ว`, 'success');
      } else {
        const nextList = adminUsers.map((u) =>
          u.id === editingUserId
            ? {
                ...u,
                name: cleanName,
                username: cleanUsername,
                email: cleanEmail,
                phone: cleanPhone,
                number: cleanPhone,
                ...(password ? { password, pin: password } : {}),
                role,
              }
            : u
        );
        setAdminUsers(nextList);
        onRefreshOwners?.(nextList);
        setUserModalMode(null);
        showToastMessage(`อัปเดตข้อมูล "${cleanName}" เรียบร้อยแล้ว`, 'success');
      }
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteTargetUser) return;
    const target = deleteTargetUser;
    try {
      if (storageMode !== 'local') {
        const res = await fetch(`/api/admin?userId=${encodeURIComponent(target.id)}`, {
          method: 'DELETE',
          headers: {
            'x-admin-id': adminUser?.id || '',
            'x-admin-password': adminPassword || '',
          },
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          setDeleteTargetUser(null);
          await fetchAllUsersData(false);
          showToastMessage(`ลบบัญชี "${target.name}" แล้ว`, 'neutral');
          return;
        }
        if (res.status !== 503) {
          showToastMessage(json.error || 'ลบบัญชีไม่สำเร็จ', 'error');
          return;
        }
      }

      const nextList = adminUsers.filter((u) => u.id !== target.id);
      setAdminUsers(nextList);
      onRefreshOwners?.(nextList);
      setDeleteTargetUser(null);
      showToastMessage(`ลบบัญชี "${target.name}" แล้ว`, 'neutral');
    } catch {
      showToastMessage('ลบบัญชีไม่สำเร็จ', 'error');
    }
  };

  return (
    <div className="space-y-4 lg:space-y-5 anim-view">
      {/* Header Card */}
      <section className={`rounded-[22px] border p-4 sm:p-5 ${bgCard}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-semibold tracking-tight">
                  แผงควบคุมผู้ดูแลระบบ (Admin)
                </h2>
                <span
                  className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                    storageMode === 'supabase'
                      ? darkMode
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : bgSubtle
                  }`}
                >
                  <Database className="w-3 h-3" />
                  <span>
                    {storageMode === 'supabase'
                      ? 'Supabase Cloud'
                      : storageMode === 'blob'
                      ? 'Vercel Blob'
                      : storageMode === 'local'
                      ? 'Local Storage'
                      : 'กำลังเชื่อมต่อ...'}
                  </span>
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${textMuted}`}>
                ดูภาพรวมของทุกบัญชี จัดการข้อมูลเข้าสู่ระบบ และเข้าดู/แก้ไขรายการของแต่ละ User
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchAllUsersData(true)}
              disabled={isLoading}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${bgSubtle}`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${btnPrimary}`}
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่ม User ใหม่</span>
            </button>
          </div>
        </div>
      </section>

      {/* System-Wide KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={`rounded-[20px] border p-4 ${bgCard}`}>
          <p className={`text-xs font-medium ${textMuted}`}>ผู้ใช้ทั้งหมด</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{systemStats.totalUsers} บัญชี</p>
          <p className={`text-[11px] mt-0.5 ${textMuted}`}>
            รายชื่อหนี้รวม {systemStats.totalPeople} คน
          </p>
        </div>
        <div className={`rounded-[20px] border p-4 ${bgCard}`}>
          <p className={`text-xs font-medium ${textMuted}`}>รายการรวมทุกบัญชี</p>
          <p className="text-2xl font-bold tabular-nums mt-1">{systemStats.totalTxs}</p>
          <p className={`text-[11px] mt-0.5 ${textMuted}`}>
            วงหารเหล้า {systemStats.totalBarSplits} วง
          </p>
        </div>
        <div className={`rounded-[20px] border p-4 ${bgCard}`}>
          <p className={`text-xs font-medium ${textMuted}`}>ยอดเขาติดเรารวม</p>
          <p className={`text-2xl font-bold tabular-nums mt-1 ${receivableText}`}>
            ฿{formatMoney(systemStats.totalReceivable)}
          </p>
          <p className={`text-[11px] mt-0.5 ${textMuted}`}>รวมลูกหนี้ทุกบัญชี</p>
        </div>
        <div className={`rounded-[20px] border p-4 ${bgCard}`}>
          <p className={`text-xs font-medium ${textMuted}`}>ยอดเราติดเขารวม</p>
          <p className={`text-2xl font-bold tabular-nums mt-1 ${payableText}`}>
            ฿{formatMoney(systemStats.totalPayable)}
          </p>
          <p className={`text-[11px] mt-0.5 ${textMuted}`}>รวมเจ้าหนี้ทุกบัญชี</p>
        </div>
      </div>

      {/* Aggregate System-Wide Overview Chart with User Dropdown */}
      <DashboardChart
        transactions={allCombinedTransactions}
        peopleList={[]}
        scopeItems={chartScopeItems}
        title="กราฟสรุปภาพรวมทั้งระบบ (เลือกดูรวมหรือราย User)"
        dropdownAllLabel="รวมทุก User ในระบบ"
        darkMode={darkMode}
        bgCard={bgCard}
        bgSubtle={bgSubtle}
        textMuted={textMuted}
        inputCls={inputCls}
        formatMoney={formatMoney}
        receivableText={receivableText}
        payableText={payableText}
      />

      {/* Users Management List */}
      <section className={`rounded-[22px] border p-4 sm:p-5 space-y-4 ${bgCard}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-semibold flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span>รายชื่อผู้ใช้ทั้งหมด ({filteredSummaries.length})</span>
            </h3>
            <p className={`text-xs mt-0.5 ${textMuted}`}>
              แต่ละ User แยกฐานข้อมูลอิสระ · กด "ดู / แก้ไขข้อมูล" เพื่อเข้าไปจัดการสมุดหนี้ของบัญชีนั้น
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${textMuted}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อ, username, อีเมล, เบอร์..."
              className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs sm:text-sm outline-none ${inputCls}`}
            />
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className={`border-b text-[11px] font-semibold ${
                  darkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
                }`}
              >
                <th className="pb-2.5 pl-2">ผู้ใช้ / สิทธิ์</th>
                <th className="pb-2.5">Username</th>
                <th className="pb-2.5">อีเมล / เบอร์โทร</th>
                <th className="pb-2.5">ข้อมูลที่บันทึก</th>
                <th className="pb-2.5 text-right">ยอดสุทธิ</th>
                <th className="pb-2.5 pr-2 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y text-sm ${
                darkMode ? 'divide-slate-800/80' : 'divide-slate-200/70'
              }`}
            >
              {filteredSummaries.map((item) => {
                const { user } = item;
                const isAdmin = user.role === 'admin' || user.id === 'admin';
                const canDelete = user.id !== 'admin' && user.id !== adminUser?.id;
                return (
                  <tr key={user.id}>
                    <td className="py-3 pl-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{user.name}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            isAdmin
                              ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30'
                              : bgSubtle
                          }`}
                        >
                          {isAdmin ? 'Admin' : 'User'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 font-mono text-xs">{user.username || '-'}</td>
                    <td className={`py-3 text-xs ${textMuted}`}>
                      <div>{user.email || '-'}</div>
                      <div className="font-mono">{user.phone || user.number || '-'}</div>
                    </td>
                    <td className={`py-3 text-xs ${textMuted}`}>
                      {item.peopleCount} คน · {item.txCount} รายการ · {item.barSplitCount} วง
                    </td>
                    <td
                      className={`py-3 text-right font-semibold tabular-nums ${
                        item.netBalance > 0
                          ? receivableText
                          : item.netBalance < 0
                          ? payableText
                          : textMuted
                      }`}
                    >
                      {item.netBalance > 0 ? '+' : item.netBalance < 0 ? '-' : ''}฿
                      {formatMoney(item.netBalance)}
                    </td>
                    <td className="py-3 pr-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onManageUserLedger(user)}
                          className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${btnPrimary}`}
                        >
                          <span>ดู / แก้ไขข้อมูล</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(user)}
                          className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${bgSubtle}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>แก้ไขบัญชี</span>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTargetUser(user)}
                            className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center text-rose-500 cursor-pointer ${bgSubtle}`}
                            title="ลบผู้ใช้"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="lg:hidden space-y-2.5">
          {filteredSummaries.map((item) => {
            const { user } = item;
            const isAdmin = user.role === 'admin' || user.id === 'admin';
            const canDelete = user.id !== 'admin' && user.id !== adminUser?.id;
            return (
              <div key={user.id} className={`rounded-2xl border p-3.5 space-y-2.5 ${bgSubtle}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-semibold truncate">{user.name}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          isAdmin
                            ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30'
                            : bgCard
                        }`}
                      >
                        {isAdmin ? 'Admin' : 'User'}
                      </span>
                    </div>
                    <p className={`text-[11px] font-mono mt-0.5 ${textMuted}`}>
                      @{user.username || '-'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-bold tabular-nums ${
                        item.netBalance > 0
                          ? receivableText
                          : item.netBalance < 0
                          ? payableText
                          : textMuted
                      }`}
                    >
                      {item.netBalance > 0 ? '+' : item.netBalance < 0 ? '-' : ''}฿
                      {formatMoney(item.netBalance)}
                    </p>
                    <p className={`text-[10px] ${textMuted}`}>{item.txCount} รายการ</p>
                  </div>
                </div>

                <div className={`text-[11px] space-y-1 ${textMuted}`}>
                  <div className="flex items-center gap-1.5 truncate">
                    <Mail className="w-3 h-3 shrink-0" />
                    <span className="truncate">{user.email || 'ไม่ได้ระบุอีเมล'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3 h-3 shrink-0" />
                    <span className="font-mono">{user.phone || user.number || 'ไม่ได้ระบุเบอร์'}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      {item.peopleCount} รายชื่อ
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Wine className="w-3 h-3" />
                      {item.barSplitCount} วงหารเหล้า
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onManageUserLedger(user)}
                    className={`flex-1 min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${btnPrimary}`}
                  >
                    <span>ดู / แก้ไขข้อมูล</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(user)}
                    className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${bgCard}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>แก้บัญชี</span>
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteTargetUser(user)}
                      className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center text-rose-500 cursor-pointer shrink-0 ${bgCard}`}
                      aria-label={`ลบ ${user.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal: Create / Edit User Account */}
      {userModalMode && (
        <div
          onClick={() => setUserModalMode(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] border p-5 sm:p-6 shadow-2xl anim-modal ${bgCard}`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                <h3 className="text-base font-semibold">
                  {userModalMode === 'create' ? 'เพิ่มผู้ใช้ใหม่' : 'แก้ไขข้อมูลผู้ใช้'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUserModalMode(null)}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer ${bgSubtle}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUserForm} className="space-y-3">
              <div>
                <label className={`block text-xs font-medium mb-1 ${textMuted}`}>ชื่อ-นามสกุล</label>
                <input
                  type="text"
                  required
                  value={userForm.name}
                  onChange={(e) => setUserForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="ชื่อที่ใช้แสดงในระบบ"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>Username</label>
                  <input
                    type="text"
                    required
                    value={userForm.username}
                    onChange={(e) =>
                      setUserForm((p) => ({ ...p, username: e.target.value.replace(/\s/g, '') }))
                    }
                    placeholder="username"
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                    เบอร์โทร (Number)
                  </label>
                  <input
                    type="tel"
                    value={userForm.phone}
                    onChange={(e) => setUserForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="081-234-5678"
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${textMuted}`}>อีเมล (Email)</label>
                <input
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="user@example.com"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                />
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${textMuted}`}>
                  {userModalMode === 'create'
                    ? 'รหัสผ่าน (Password)'
                    : 'รหัสผ่าน (เว้นว่างไว้หากไม่เปลี่ยน)'}
                </label>
                <div className="relative">
                  <input
                    type={showModalPassword ? 'text' : 'password'}
                    required={userModalMode === 'create'}
                    value={userForm.password}
                    onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-sm outline-none ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowModalPassword((s) => !s)}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer ${textMuted}`}
                  >
                    {showModalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${textMuted}`}>สิทธิ์บัญชี (Role)</label>
                <div className={`grid grid-cols-2 gap-1.5 p-1 rounded-xl border ${bgSubtle}`}>
                  {[
                    { id: 'user', label: 'User ปกติ' },
                    { id: 'admin', label: 'Admin (ดู/แก้ได้ทั้งหมด)' },
                  ].map((r) => {
                    const active = userForm.role === r.id;
                    const disabled = editingUserId === 'admin' && r.id !== 'admin';
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => setUserForm((p) => ({ ...p, role: r.id }))}
                        className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 ${
                          active ? pillActive : textMuted
                        }`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSavingUser}
                className={`w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60 ${btnPrimary}`}
              >
                {isSavingUser
                  ? 'กำลังบันทึก...'
                  : userModalMode === 'create'
                  ? 'สร้างผู้ใช้ใหม่'
                  : 'บันทึกการแก้ไข'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirm Delete User */}
      {deleteTargetUser && (
        <div
          onClick={() => setDeleteTargetUser(null)}
          className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 anim-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-[24px] border p-5 shadow-2xl anim-modal space-y-4 ${bgCard}`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">ยืนยันการลบบัญชีผู้ใช้?</h3>
                <p className={`text-xs mt-1 ${textMuted}`}>
                  คุณกำลังจะลบบัญชี <strong>{deleteTargetUser.name}</strong> (@
                  {deleteTargetUser.username}) และข้อมูลสมุดหนี้ทั้งหมดของบัญชีนี้
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetUser(null)}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold cursor-pointer ${bgSubtle}`}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteUser}
                className="min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                ลบบัญชีถาวร
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
