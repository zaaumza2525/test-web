/**
 * Vercel Serverless Function: Per-User Isolated Cloud Sync (Phone <-> PC)
 * Prefers Supabase (public.user_ledgers keyed strictly by user_id) with Vercel Blob fallback.
 *
 * GET      /api/sync?ownerId=<id> -> returns strictly that user's ledger state
 * POST/PUT /api/sync?ownerId=<id> -> persists strictly that user's ledger state
 */
import { put, list } from '@vercel/blob';
import {
  isSupabaseConfigured,
  getSupabaseClient,
  ensureDefaultUsers,
} from './_supabase.js';

const DEFAULT_BLOB_PATH = 'krittaya-ledger/state-v1.json';

function cleanOwnerId(raw) {
  const clean = String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return clean || 'krittaya';
}

function getBlobPath(ownerId) {
  const clean = cleanOwnerId(ownerId);
  if (!clean || clean === 'krittaya') return DEFAULT_BLOB_PATH;
  return `krittaya-ledger/state-${clean}.json`;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const useSupabase = isSupabaseConfigured();
  const useBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  if (!useSupabase && !useBlob) {
    return res.status(503).json({
      ok: false,
      error: 'Cloud sync storage is not configured on server',
    });
  }

  const ownerId = cleanOwnerId(req.query?.ownerId || req.body?.ownerId || 'krittaya');

  try {
    if (useSupabase) {
      const supabase = getSupabaseClient();
      await ensureDefaultUsers(supabase);

      if (req.method === 'GET') {
        const { data: row, error } = await supabase
          .from('user_ledgers')
          .select('*')
          .eq('user_id', ownerId)
          .maybeSingle();
        if (error) throw error;

        if (!row) {
          return res.status(200).json({ ok: true, storage: 'supabase', data: null });
        }

        const rawPeopleMap =
          row.people_map && typeof row.people_map === 'object' ? { ...row.people_map } : {};
        const unpackedSubs = Array.isArray(rawPeopleMap.__subscriptions__)
          ? rawPeopleMap.__subscriptions__
          : [];
        const unpackedAuditLogs = Array.isArray(rawPeopleMap.__auditLogs__)
          ? rawPeopleMap.__auditLogs__
          : [];
        const unpackedPendingSubmissions = Array.isArray(rawPeopleMap.__pendingSubmissions__)
          ? rawPeopleMap.__pendingSubmissions__
          : [];
        delete rawPeopleMap.__subscriptions__;
        delete rawPeopleMap.__auditLogs__;
        delete rawPeopleMap.__pendingSubmissions__;
        delete rawPeopleMap.__sharedLinks__;

        return res.status(200).json({
          ok: true,
          storage: 'supabase',
          data: {
            ownerId: row.user_id,
            owner: row.owner_name || '',
            transactions: Array.isArray(row.transactions) ? row.transactions : [],
            peopleMap: rawPeopleMap,
            savedAccounts: Array.isArray(row.saved_accounts) ? row.saved_accounts : [],
            trashItems: Array.isArray(row.trash_items) ? row.trash_items : [],
            barSplits: Array.isArray(row.bar_splits) ? row.bar_splits : [],
            subscriptions: unpackedSubs,
            auditLogs: unpackedAuditLogs,
            pendingSubmissions: unpackedPendingSubmissions,
            ownerQrImage: typeof row.owner_qr_image === 'string' ? row.owner_qr_image : '',
            updatedAt: Number(row.updated_at) || 0,
          },
        });
      }

      if (req.method === 'POST' || req.method === 'PUT') {
        const body = req.body || {};
        const { data: userRow, error: userErr } = await supabase
          .from('app_users')
          .select('id, name')
          .eq('id', ownerId)
          .maybeSingle();
        if (userErr) throw userErr;

        if (!userRow) {
          return res.status(404).json({
            ok: false,
            error: `ไม่พบผู้ใช้ ${ownerId} ในระบบ`,
          });
        }

        // Preserve server-side __sharedLinks__ when client pushes state
        const { data: existingLedger } = await supabase
          .from('user_ledgers')
          .select('people_map')
          .eq('user_id', ownerId)
          .maybeSingle();
        const existingSharedLinks =
          existingLedger?.people_map && typeof existingLedger.people_map.__sharedLinks__ === 'object'
            ? existingLedger.people_map.__sharedLinks__
            : null;

        const updatedAt = Number(body.updatedAt) || Date.now();
        const packedPeopleMap =
          body.peopleMap && typeof body.peopleMap === 'object' ? { ...body.peopleMap } : {};
        if (Array.isArray(body.subscriptions)) {
          packedPeopleMap.__subscriptions__ = body.subscriptions;
        }
        if (Array.isArray(body.auditLogs)) {
          packedPeopleMap.__auditLogs__ = body.auditLogs.slice(0, 300);
        }
        if (Array.isArray(body.pendingSubmissions)) {
          packedPeopleMap.__pendingSubmissions__ = body.pendingSubmissions.slice(0, 50);
        }
        if (existingSharedLinks) {
          packedPeopleMap.__sharedLinks__ = existingSharedLinks;
        }
        const ledgerRow = {
          user_id: ownerId,
          owner_name: String(body.owner || userRow.name || ''),
          transactions: Array.isArray(body.transactions) ? body.transactions : [],
          people_map: packedPeopleMap,
          saved_accounts: Array.isArray(body.savedAccounts) ? body.savedAccounts : [],
          trash_items: Array.isArray(body.trashItems) ? body.trashItems : [],
          bar_splits: Array.isArray(body.barSplits) ? body.barSplits : [],
          owner_qr_image: typeof body.ownerQrImage === 'string' ? body.ownerQrImage : '',
          updated_at: updatedAt,
          updated_at_iso: new Date().toISOString(),
        };

        const { error: upsertErr } = await supabase
          .from('user_ledgers')
          .upsert(ledgerRow, { onConflict: 'user_id' });
        if (upsertErr) throw upsertErr;

        return res.status(200).json({ ok: true, storage: 'supabase', updatedAt });
      }

      return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    // Vercel Blob fallback
    const blobPath = getBlobPath(ownerId);

    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: blobPath, limit: 5 });
      const target = blobs.find((b) => b.pathname === blobPath) || blobs[0];
      if (!target?.url) {
        return res.status(200).json({ ok: true, storage: 'blob', data: null });
      }
      const sep = target.url.includes('?') ? '&' : '?';
      const resp = await fetch(`${target.url}${sep}t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!resp.ok) {
        return res.status(200).json({ ok: true, storage: 'blob', data: null });
      }
      const data = await resp.json();
      return res.status(200).json({ ok: true, storage: 'blob', data });
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const body = req.body || {};
      const payload = {
        ownerId: String(ownerId || 'krittaya'),
        owner: body.owner || 'กฤตยะ ปั๋นแก้ว',
        transactions: Array.isArray(body.transactions) ? body.transactions : [],
        peopleMap: body.peopleMap && typeof body.peopleMap === 'object' ? body.peopleMap : {},
        savedAccounts: Array.isArray(body.savedAccounts) ? body.savedAccounts : [],
        trashItems: Array.isArray(body.trashItems) ? body.trashItems : [],
        barSplits: Array.isArray(body.barSplits) ? body.barSplits : [],
        subscriptions: Array.isArray(body.subscriptions) ? body.subscriptions : [],
        ownerQrImage: typeof body.ownerQrImage === 'string' ? body.ownerQrImage : '',
        adminPin:
          typeof body.adminPin === 'string' && body.adminPin.length >= 4 ? body.adminPin : '000000',
        updatedAt: Number(body.updatedAt) || Date.now(),
      };

      await put(blobPath, JSON.stringify(payload), {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json',
        cacheControlMaxAge: 0,
      });

      return res.status(200).json({ ok: true, storage: 'blob', updatedAt: payload.updatedAt });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Cloud sync failed',
    });
  }
}
