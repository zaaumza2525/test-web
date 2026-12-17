/**
 * Vercel Serverless Function: Automatic Cross-Device Cloud Sync (Phone <-> PC)
 * Backed by Vercel Blob (BLOB_READ_WRITE_TOKEN).
 * GET /api/sync -> returns latest synced ledger state
 * POST/PUT /api/sync -> persists updated ledger state
 */
import { put, list } from '@vercel/blob';

const DEFAULT_BLOB_PATH = 'krittaya-ledger/state-v1.json';

function getBlobPath(ownerId) {
  const clean = String(ownerId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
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

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({
      ok: false,
      error: 'Cloud sync storage is not configured on server',
    });
  }

  const ownerId = req.query?.ownerId || req.body?.ownerId || 'krittaya';
  const blobPath = getBlobPath(ownerId);

  try {
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: blobPath, limit: 5 });
      const target = blobs.find((b) => b.pathname === blobPath) || blobs[0];
      if (!target?.url) {
        return res.status(200).json({ ok: true, data: null });
      }
      const sep = target.url.includes('?') ? '&' : '?';
      const resp = await fetch(`${target.url}${sep}t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!resp.ok) {
        return res.status(200).json({ ok: true, data: null });
      }
      const data = await resp.json();
      return res.status(200).json({ ok: true, data });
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
        ownerQrImage: typeof body.ownerQrImage === 'string' ? body.ownerQrImage : '',
        adminPin: typeof body.adminPin === 'string' && body.adminPin.length >= 4 ? body.adminPin : '000000',
        updatedAt: Number(body.updatedAt) || Date.now(),
      };

      await put(blobPath, JSON.stringify(payload), {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json',
        cacheControlMaxAge: 0,
      });

      return res.status(200).json({ ok: true, updatedAt: payload.updatedAt });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Cloud sync failed',
    });
  }
}
