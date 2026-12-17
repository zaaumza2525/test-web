/**
 * Vercel Serverless Function: Multi-Owner Registry Sync (Register / Login / Forgot PIN)
 * Backed by Vercel Blob (BLOB_READ_WRITE_TOKEN).
 * GET /api/owners -> returns synced owners list
 * PUT/POST /api/owners -> persists updated owners list
 */
import { put, list } from '@vercel/blob';

const OWNERS_BLOB_PATH = 'krittaya-ledger/owners-v1.json';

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
      error: 'Cloud owners storage is not configured on server',
    });
  }

  try {
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: OWNERS_BLOB_PATH, limit: 5 });
      const target = blobs.find((b) => b.pathname === OWNERS_BLOB_PATH) || blobs[0];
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
      const owners = Array.isArray(body.owners) ? body.owners : [];
      const payload = {
        owners,
        updatedAt: Number(body.updatedAt) || Date.now(),
      };

      await put(OWNERS_BLOB_PATH, JSON.stringify(payload), {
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
      error: err?.message || 'Owners sync failed',
    });
  }
}
