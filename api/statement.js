/**
 * Vercel Serverless Function: Read-Only Debtor Statement Portal & Slip Submission
 *
 * POST /api/statement  { action: 'create', ownerId, personName, docId, creditorName, netBalance, totalLent, totalRepaid, transactions, ownerQrImage, bankAccount, bankName, expiresDays }
 *   -> creates a shareable read-only token stored in user_ledgers.people_map.__sharedLinks__
 *
 * GET  /api/statement?token=<token>
 *   -> returns the read-only statement snapshot for the debtor (no login required)
 *
 * POST /api/statement?token=<token>  { action: 'submit_slip', amount, note, bankName, qrRef, slipImage, senderName }
 *   -> appends a pending slip submission into __sharedLinks__[token].submissions and __pendingSubmissions__
 */
import crypto from 'crypto';
import { isSupabaseConfigured, getSupabaseClient } from './_supabase.js';

function cleanToken(raw) {
  return String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
}

function cleanOwnerId(raw) {
  return String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '') || 'krittaya';
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Statement portal requires cloud database configuration',
    });
  }

  const supabase = getSupabaseClient();

  try {
    // CREATE SHAREABLE STATEMENT LINK (Owner)
    if (req.method === 'POST' && req.body?.action === 'create') {
      const ownerId = cleanOwnerId(req.body.ownerId);
      const { data: row, error } = await supabase
        .from('user_ledgers')
        .select('user_id, people_map')
        .eq('user_id', ownerId)
        .maybeSingle();
      if (error) throw error;
      if (!row) {
        return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีเจ้าของข้อมูลในระบบ' });
      }

      const token = `${ownerId}_${crypto.randomBytes(12).toString('hex')}`;
      const expiresDays = Math.min(30, Math.max(1, Number(req.body.expiresDays) || 7));
      const now = Date.now();
      const expiresAt = now + expiresDays * 86400 * 1000;

      const peopleMap = row.people_map && typeof row.people_map === 'object' ? { ...row.people_map } : {};
      const sharedLinks =
        peopleMap.__sharedLinks__ && typeof peopleMap.__sharedLinks__ === 'object'
          ? { ...peopleMap.__sharedLinks__ }
          : {};

      // Prune expired links older than 30 days
      Object.keys(sharedLinks).forEach((k) => {
        if (sharedLinks[k]?.expiresAt && sharedLinks[k].expiresAt < now - 86400 * 1000) {
          delete sharedLinks[k];
        }
      });

      sharedLinks[token] = {
        token,
        ownerId,
        docId: String(req.body.docId || ''),
        creditorName: String(req.body.creditorName || ''),
        personName: String(req.body.personName || ''),
        netBalance: Number(req.body.netBalance) || 0,
        totalLent: Number(req.body.totalLent) || 0,
        totalRepaid: Number(req.body.totalRepaid) || 0,
        ownerQrImage: typeof req.body.ownerQrImage === 'string' ? req.body.ownerQrImage : '',
        bankName: String(req.body.bankName || ''),
        bankAccount: String(req.body.bankAccount || ''),
        transactions: Array.isArray(req.body.transactions) ? req.body.transactions.slice(0, 100) : [],
        createdAt: now,
        expiresAt,
        submissions: [],
      };

      peopleMap.__sharedLinks__ = sharedLinks;

      const { error: updErr } = await supabase
        .from('user_ledgers')
        .update({ people_map: peopleMap, updated_at: now, updated_at_iso: new Date().toISOString() })
        .eq('user_id', ownerId);
      if (updErr) throw updErr;

      return res.status(200).json({ ok: true, token, expiresAt });
    }

    // READ OR SUBMIT SLIP BY TOKEN (Debtor — no login required)
    const token = cleanToken(req.query?.token || req.body?.token);
    if (!token || !token.includes('_')) {
      return res.status(400).json({ ok: false, error: 'ลิงก์ใบแจ้งยอดไม่ถูกต้อง' });
    }
    const ownerId = cleanOwnerId(token.split('_')[0]);

    const { data: row, error } = await supabase
      .from('user_ledgers')
      .select('user_id, people_map')
      .eq('user_id', ownerId)
      .maybeSingle();
    if (error) throw error;

    const peopleMap = row?.people_map && typeof row.people_map === 'object' ? { ...row.people_map } : {};
    const sharedLinks =
      peopleMap.__sharedLinks__ && typeof peopleMap.__sharedLinks__ === 'object'
        ? { ...peopleMap.__sharedLinks__ }
        : {};
    const entry = sharedLinks[token];

    if (!entry) {
      return res.status(404).json({ ok: false, error: 'ไม่พบใบแจ้งยอดนี้ หรือลิงก์ถูกยกเลิกแล้ว' });
    }
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      return res.status(410).json({ ok: false, error: 'ลิงก์ใบแจ้งยอดนี้หมดอายุแล้ว กรุณาขอลิงก์ใหม่จากเจ้าหนี้' });
    }

    if (req.method === 'GET') {
      return res.status(200).json({ ok: true, statement: entry });
    }

    if (req.method === 'POST' && req.body?.action === 'submit_slip') {
      const amount = Number(req.body.amount) || 0;
      if (amount <= 0) {
        return res.status(400).json({ ok: false, error: 'กรุณาระบุยอดโอนมากกว่า 0 บาท' });
      }
      const submission = {
        id: `subm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        token,
        personName: entry.personName,
        senderName: String(req.body.senderName || entry.personName || '').trim(),
        amount,
        bankName: String(req.body.bankName || '').trim(),
        qrRef: String(req.body.qrRef || '').trim(),
        note: String(req.body.note || '').trim(),
        slipImage: typeof req.body.slipImage === 'string' ? req.body.slipImage : '',
        status: 'pending_verification',
        submittedAt: Date.now(),
      };

      entry.submissions = [submission, ...(Array.isArray(entry.submissions) ? entry.submissions : [])].slice(0, 20);
      sharedLinks[token] = entry;
      peopleMap.__sharedLinks__ = sharedLinks;

      const existingPending = Array.isArray(peopleMap.__pendingSubmissions__)
        ? peopleMap.__pendingSubmissions__
        : [];
      peopleMap.__pendingSubmissions__ = [submission, ...existingPending].slice(0, 50);

      const now = Date.now();
      const { error: updErr } = await supabase
        .from('user_ledgers')
        .update({ people_map: peopleMap, updated_at: now, updated_at_iso: new Date().toISOString() })
        .eq('user_id', ownerId);
      if (updErr) throw updErr;

      return res.status(200).json({ ok: true, submission });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Statement API failed' });
  }
}
