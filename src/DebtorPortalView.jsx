import React, { useEffect, useState, useRef } from 'react';
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Clock,
  Loader2,
  ShieldCheck,
  QrCode,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import BankLogo from './BankLogo';
import { validateBankSlipImage } from './slipValidator';
import { maskBankAccount } from './ledgerUtils';

function formatMoney(val) {
  const n = Number(val) || 0;
  return Math.abs(n).toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatThaiDate(dateStr) {
  if (!dateStr) return '-';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return String(dateStr);
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  if (!Number.isFinite(y) || m < 0 || m > 11) return dateStr;
  return `${d} ${months[m]} ${y + 543}`;
}

export default function DebtorPortalView({ token }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statement, setStatement] = useState(null);
  const [copied, setCopied] = useState(false);

  // Slip submission state
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [bankName, setBankName] = useState('');
  const [qrRef, setQrRef] = useState('');
  const [slipImage, setSlipImage] = useState('');
  const [isCheckingSlip, setIsCheckingSlip] = useState(false);
  const [slipError, setSlipError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/statement?token=${encodeURIComponent(token)}`, {
          cache: 'no-store',
        });
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !json.ok || !json.statement) {
          setError(json.error || 'ไม่พบใบแจ้งยอดนี้ หรือลิงก์หมดอายุแล้ว');
          return;
        }
        setStatement(json.statement);
        if (json.statement.netBalance > 0) {
          setAmount(String(Number(json.statement.netBalance).toFixed(2)));
        }
      } catch {
        if (active) setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อโหลดใบแจ้งยอดได้');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSelectSlip = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSlipError('');
    setIsCheckingSlip(true);
    try {
      const result = await validateBankSlipImage(file, { requireQr: true });
      if (!result.valid) {
        setSlipError(result.reason || 'รูปภาพนี้ไม่ใช่สลิปธนาคารที่มี QR Code');
        return;
      }
      setSlipImage(result.dataUrl || '');
      if (result.bankName) setBankName(result.bankName);
      if (result.qrRef) setQrRef(result.qrRef);
      if (result.amount && Number(result.amount) > 0) {
        setAmount(String(Number(result.amount).toFixed(2)));
      }
    } catch {
      setSlipError('ไม่สามารถอ่านรูปสลิปได้ กรุณาลองใหม่');
    } finally {
      setIsCheckingSlip(false);
    }
  };

  const handleSubmitSlip = async (e) => {
    e.preventDefault();
    const amt = parseFloat(String(amount).replace(/,/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) {
      setSlipError('กรุณาระบุยอดเงินโอนมากกว่า 0 บาท');
      return;
    }
    setIsSubmitting(true);
    setSlipError('');
    try {
      const res = await fetch(`/api/statement?token=${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_slip',
          token,
          amount: amt,
          note: note.trim(),
          bankName,
          qrRef,
          slipImage,
          senderName: statement?.personName || '',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setSlipError(json.error || 'ส่งข้อมูลสลิปไม่สำเร็จ');
        return;
      }
      setSubmittedOk(true);
      setStatement((prev) =>
        prev
          ? {
              ...prev,
              submissions: [json.submission, ...(prev.submissions || [])],
            }
          : prev
      );
      setSlipImage('');
      setNote('');
    } catch {
      setSlipError('เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" />
          <span>กำลังโหลดใบแจ้งยอด...</span>
        </div>
      </div>
    );
  }

  if (error || !statement) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3 shadow-sm">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <h1 className="text-base font-semibold text-slate-900">ไม่สามารถเปิดใบแจ้งยอดได้</h1>
          <p className="text-xs text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  const net = Number(statement.netBalance) || 0;
  const expiresLabel = statement.expiresAt
    ? new Date(statement.expiresAt).toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '-';

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 py-6 px-4 sm:px-6"
      style={{ fontFamily: 'Inter, system-ui, -apple-system, sans-serif' }}
    >
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Official Statement Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#1D4ED8] uppercase tracking-wide">
                  ใบแจ้งยอดบัญชี (Read-Only Statement)
                </p>
                <h1 className="text-base sm:text-lg font-bold text-slate-900">
                  คุณ {statement.personName}
                </h1>
                <p className="text-xs text-slate-500">
                  ออกโดย: {statement.creditorName} · เลขที่เอกสาร{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {statement.docId || 'STM'}
                  </span>
                </p>
              </div>
            </div>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 inline-flex items-center gap-1 shrink-0">
              <Clock className="w-3 h-3" />
              ใช้ได้ถึง {expiresLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:col-span-2">
              <p className="text-xs text-slate-500 font-medium">
                {net > 0 ? 'ยอดคงค้างที่ต้องชำระ' : net < 0 ? 'ยอดคงค้างรอรับคืน' : 'สถานะยอดคงค้าง'}
              </p>
              <p
                className={`text-2xl sm:text-3xl font-bold tabular-nums mt-1 ${
                  net > 0 ? 'text-rose-600' : net < 0 ? 'text-emerald-600' : 'text-slate-800'
                }`}
              >
                ฿{formatMoney(net)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">ยอดรวมทั้งหมด</span>
                <span className="font-semibold tabular-nums">฿{formatMoney(statement.totalLent)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">ชำระคืนแล้ว</span>
                <span className="font-semibold text-emerald-600 tabular-nums">
                  ฿{formatMoney(statement.totalRepaid)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Info: QR + Masked Bank Account */}
          {(statement.ownerQrImage || statement.bankAccount) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row items-center gap-4">
              {statement.ownerQrImage && (
                <div className="bg-white p-2 rounded-xl border border-slate-200 shrink-0">
                  <img
                    src={statement.ownerQrImage}
                    alt="QR ชำระเงิน"
                    className="w-36 h-36 object-contain"
                  />
                </div>
              )}
              <div className="flex-1 text-center sm:text-left space-y-2">
                <p className="text-xs font-semibold text-slate-700 flex items-center justify-center sm:justify-start gap-1.5">
                  <QrCode className="w-4 h-4 text-[#1D4ED8]" />
                  <span>ช่องทางการโอนเงินชำระ ({statement.creditorName})</span>
                </p>
                {statement.bankAccount && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs">
                    {statement.bankName && <BankLogo bankName={statement.bankName} size="xs" />}
                    <span className="font-mono font-semibold text-slate-800">
                      {maskBankAccount(statement.bankAccount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(statement.bankAccount);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                      className="text-[#1D4ED8] font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกเลขเต็ม'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Itemized Transactions Table with Running Balance */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            รายการเคลื่อนไหว ({(statement.transactions || []).length} รายการ)
          </h2>
          <div className="divide-y divide-slate-100">
            {(statement.transactions || []).map((tx, idx) => {
              const isOut =
                tx.type === 'transfer_out' ||
                tx.type === 'debt_they_owe' ||
                tx.type === 'offset_we_pay';
              return (
                <div key={tx.id || idx} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isOut ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
                      {isOut ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {tx.typeLabel || (isOut ? 'ยอดบันทึกหนี้' : 'รับชำระคืน')}
                        {tx.docId && (
                          <span className="ml-1.5 font-mono text-[10px] font-normal text-slate-500">
                            {tx.docId}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {formatThaiDate(tx.date)} {tx.time ? `· ${tx.time}` : ''}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs font-bold tabular-nums ${
                        isOut ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {isOut ? '+' : '-'}฿{formatMoney(tx.amount)}
                    </p>
                    {typeof tx.runningBalance === 'number' && (
                      <p className="text-[10px] text-slate-400 tabular-nums">
                        คงเหลือ ฿{formatMoney(tx.runningBalance)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Debtor Slip Submission Form */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
            <h2 className="text-sm font-semibold text-slate-900">
              แจ้งโอนเงิน / แนบสลิปส่งให้เจ้าหนี้ตรวจสอบ
            </h2>
          </div>

          {submittedOk && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-start gap-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">ส่งหลักฐานการโอนเรียบร้อยแล้ว (รอเจ้าหนี้ตรวจสอบ)</p>
                <p className="text-emerald-700 mt-0.5">
                  เจ้าหนี้จะเห็นรายการในสถานะ &quot;รอตรวจสอบสลิป&quot; และกดอนุมัติเพื่อตัดยอดให้ทันที
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitSlip} className="space-y-3">
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleSelectSlip}
                className="hidden"
              />
              <button
                type="button"
                disabled={isCheckingSlip}
                onClick={() => fileRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {isCheckingSlip ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                  ) : (
                    <Upload className="w-4 h-4 text-slate-500" />
                  )}
                  <span>
                    {isCheckingSlip
                      ? 'กำลังตรวจสอบ QR สลิปธนาคาร...'
                      : slipImage
                      ? `แนบสลิปแล้ว (${bankName || 'สลิปธนาคาร'}) — แตะเพื่อเปลี่ยน`
                      : 'แนบรูปสลิปธนาคาร (ต้องมี QR Code)'}
                  </span>
                </span>
                <span className="text-[#1D4ED8]">เลือกไฟล์</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  ยอดเงินที่โอน (บาท)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold tabular-nums outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  หมายเหตุ (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น โอนคืนงวดที่ 2"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            {slipError && (
              <p className="text-xs text-rose-600 font-medium flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {slipError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || isCheckingSlip}
              className="w-full min-h-[42px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'กำลังส่งหลักฐาน...' : 'ส่งหลักฐานการโอนให้เจ้าหนี้ตรวจสอบ'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
