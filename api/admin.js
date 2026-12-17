/**
 * Vercel Serverless Function: Admin Console API (View All Users & Ledgers, Create/Update/Delete Users)
 * Protected by x-admin-id + x-admin-password headers verified via verifyAdminCredentials().
 */
import { put, list } from '@vercel/blob';
import {
  DEFAULT_ADMIN_ID,
  isSupabaseConfigured,
  getSupabaseClient,
  ensureDefaultUsers,
  ensureBuiltInOwnersList,
  rowToOwner,
  verifyAdminCredentials,
} from './_supabase.js';

const OWNERS_BLOB_PATH = 'krittaya-ledger/owners-v1.json';
const DEFAULT_LEDGER_BLOB_PATH = 'krittaya-ledger/state-v1.json';

function getLedgerBlobPath(ownerId) {
  const clean = String(ownerId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean || clean === 'krittaya') return DEFAULT_LEDGER_BLOB_PATH;
  return `krittaya-ledger/state-${clean}.json`;
}

async function readBlobOwners() {
  const { blobs } = await list({ prefix: OWNERS_BLOB_PATH, limit: 5 });
  const target = blobs.find((b) => b.pathname === OWNERS_BLOB_PATH) || blobs[0];
  if (!target?.url) return ensureBuiltInOwnersList([]);
  const sep = target.url.includes('?') ? '&' : '?';
  const resp = await fetch(`${target.url}${sep}t=${Date.now()}`, { cache: 'no-store' });
  if (!resp.ok) return ensureBuiltInOwnersList([]);
  const data = await resp.json();
  return ensureBuiltInOwnersList(data?.owners);
}

async function writeBlobOwners(owners) {
  const payload = {
    owners: ensureBuiltInOwnersList(owners),
    updatedAt: Date.now(),
  };
  await put(OWNERS_BLOB_PATH, JSON.stringify(payload), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 0,
  });
  return payload;
}

async function readBlobLedger(ownerId) {
  const blobPath = getLedgerBlobPath(ownerId);
  const { blobs } = await list({ prefix: blobPath, limit: 5 });
  const target = blobs.find((b) => b.pathname === blobPath) || blobs[0];
  if (!target?.url) return null;
  const sep = target.url.includes('?') ? '&' : '?';
  const resp = await fetch(`${target.url}${sep}t=${Date.now()}`, { cache: 'no-store' });
  if (!resp.ok) return null;
  return await resp.json();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-id, x-admin-password');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const useSupabase = isSupabaseConfigured();
  const useBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  if (!useSupabase && !useBlob) {
    return res.status(503).json({
      ok: false,
      error: 'Cloud storage is not configured on server',
    });
  }

  try {
    const supabase = useSupabase ? getSupabaseClient() : null;
    const storage = useSupabase ? 'supabase' : 'blob';
    const blobOwners = !supabase ? await readBlobOwners() : null;

    const auth = await verifyAdminCredentials(req, supabase, blobOwners);
    if (!auth.ok) {
      return res.status(auth.status || 401).json({ ok: false, error: auth.error });
    }

    if (req.method === 'GET') {
      if (supabase) {
        const { data: userRows, error: userErr } = await supabase
          .from('app_users')
          .select('*')
          .order('role', { ascending: true })
          .order('created_at', { ascending: true });
        if (userErr) throw userErr;

        const { data: ledgerRows, error: ledgerErr } = await supabase
          .from('user_ledgers')
          .select('*');
        if (ledgerErr) throw ledgerErr;

        const users = (userRows || []).map((r) => rowToOwner(r, true));
        const ledgersByUserId = {};
        (ledgerRows || []).forEach((row) => {
          ledgersByUserId[row.user_id] = {
            ownerId: row.user_id,
            owner: row.owner_name || '',
            transactions: Array.isArray(row.transactions) ? row.transactions : [],
            peopleMap:
              row.people_map && typeof row.people_map === 'object' ? row.people_map : {},
            savedAccounts: Array.isArray(row.saved_accounts) ? row.saved_accounts : [],
            trashItems: Array.isArray(row.trash_items) ? row.trash_items : [],
            barSplits: Array.isArray(row.bar_splits) ? row.bar_splits : [],
            ownerQrImage: typeof row.owner_qr_image === 'string' ? row.owner_qr_image : '',
            updatedAt: Number(row.updated_at) || 0,
          };
        });

        return res.status(200).json({ ok: true, storage, users, ledgersByUserId });
      }

      const users = blobOwners.map((o) => rowToOwner(o, true));
      const ledgersByUserId = {};
      await Promise.all(
        users.map(async (u) => {
          const data = await readBlobLedger(u.id).catch(() => null);
          if (data) {
            ledgersByUserId[u.id] = data;
          }
        })
      );
      return res.status(200).json({ ok: true, storage, users, ledgersByUserId });
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const cleanName = String(body.name || '').trim();
      const cleanUsername = String(body.username || '').trim();
      const cleanEmail = String(body.email || '').trim().toLowerCase();
      const cleanPhone = String(body.phone ?? body.number ?? '').trim();
      const password = String(body.password || '');
      const role = body.role === 'admin' ? 'admin' : 'user';

      if (!cleanName) {
        return res.status(400).json({ ok: false, error: 'กรุณาระบุชื่อ-นามสกุล' });
      }
      if (!cleanUsername || cleanUsername.length < 3) {
        return res.status(400).json({ ok: false, error: 'Username ต้องมีอย่างน้อย 3 ตัวอักษร' });
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ ok: false, error: 'รูปแบบอีเมลไม่ถูกต้อง' });
      }
      if (!password || password.length < 6) {
        return res.status(400).json({ ok: false, error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' });
      }

      const newId = `owner-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

      if (supabase) {
        await ensureDefaultUsers(supabase);
        const { data: existingRows, error: listErr } = await supabase
          .from('app_users')
          .select('id, username, email');
        if (listErr) throw listErr;

        if (
          (existingRows || []).some(
            (u) => String(u.username || '').trim().toLowerCase() === cleanUsername.toLowerCase()
          )
        ) {
          return res.status(409).json({ ok: false, error: 'Username นี้ถูกใช้งานแล้ว' });
        }
        if (
          cleanEmail &&
          (existingRows || []).some(
            (u) => String(u.email || '').trim().toLowerCase() === cleanEmail
          )
        ) {
          return res.status(409).json({ ok: false, error: 'อีเมลนี้ถูกใช้งานแล้ว' });
        }

        const nowIso = new Date().toISOString();
        const { data: inserted, error: insertErr } = await supabase
          .from('app_users')
          .insert({
            id: newId,
            name: cleanName,
            username: cleanUsername,
            password,
            email: cleanEmail,
            phone_number: cleanPhone,
            role,
            is_default: false,
            created_at: nowIso,
            updated_at: nowIso,
          })
          .select('*')
          .single();
        if (insertErr) throw insertErr;

        const { error: ledgerErr } = await supabase.from('user_ledgers').upsert(
          {
            user_id: newId,
            owner_name: cleanName,
            transactions: [],
            people_map: {},
            saved_accounts: [],
            trash_items: [],
            bar_splits: [],
            owner_qr_image: '',
            updated_at: Date.now(),
            updated_at_iso: nowIso,
          },
          { onConflict: 'user_id' }
        );
        if (ledgerErr) throw ledgerErr;

        return res.status(200).json({ ok: true, storage, user: rowToOwner(inserted, true) });
      }

      if (
        blobOwners.some(
          (o) => String(o.username || '').trim().toLowerCase() === cleanUsername.toLowerCase()
        )
      ) {
        return res.status(409).json({ ok: false, error: 'Username นี้ถูกใช้งานแล้ว' });
      }
      if (
        cleanEmail &&
        blobOwners.some((o) => String(o.email || '').trim().toLowerCase() === cleanEmail)
      ) {
        return res.status(409).json({ ok: false, error: 'อีเมลนี้ถูกใช้งานแล้ว' });
      }
      const newUser = {
        id: newId,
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
      await writeBlobOwners([...blobOwners, newUser]);
      return res.status(200).json({ ok: true, storage, user: rowToOwner(newUser, true) });
    }

    if (req.method === 'PUT') {
      const body = req.body || {};
      const userId = String(body.userId || body.id || '').trim();
      if (!userId) {
        return res.status(400).json({ ok: false, error: 'กรุณาระบุ userId' });
      }

      const cleanName = typeof body.name === 'string' ? body.name.trim() : undefined;
      const cleanUsername = typeof body.username === 'string' ? body.username.trim() : undefined;
      const cleanEmail =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : undefined;
      const cleanPhone =
        body.phone !== undefined || body.number !== undefined
          ? String(body.phone ?? body.number ?? '').trim()
          : undefined;
      const nextPassword =
        typeof body.password === 'string' && body.password.length > 0 ? body.password : undefined;
      const requestedRole = body.role !== undefined ? (body.role === 'admin' ? 'admin' : 'user') : undefined;
      const safeRole =
        userId === DEFAULT_ADMIN_ID ? 'admin' : requestedRole;

      if (cleanName !== undefined && !cleanName) {
        return res.status(400).json({ ok: false, error: 'กรุณาระบุชื่อ-นามสกุล' });
      }
      if (cleanUsername !== undefined && cleanUsername.length < 3) {
        return res.status(400).json({ ok: false, error: 'Username ต้องมีอย่างน้อย 3 ตัวอักษร' });
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ ok: false, error: 'รูปแบบอีเมลไม่ถูกต้อง' });
      }
      if (nextPassword !== undefined && nextPassword.length < 6) {
        return res.status(400).json({ ok: false, error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' });
      }

      if (supabase) {
        const { data: allRows, error: listErr } = await supabase.from('app_users').select('*');
        if (listErr) throw listErr;
        const target = (allRows || []).find((u) => u.id === userId);
        if (!target) {
          return res.status(404).json({ ok: false, error: 'ไม่พบผู้ใช้ในระบบ' });
        }
        if (
          cleanUsername &&
          (allRows || []).some(
            (u) =>
              u.id !== userId &&
              String(u.username || '').trim().toLowerCase() === cleanUsername.toLowerCase()
          )
        ) {
          return res.status(409).json({ ok: false, error: 'Username นี้ถูกใช้งานแล้ว' });
        }
        if (
          cleanEmail &&
          (allRows || []).some(
            (u) => u.id !== userId && String(u.email || '').trim().toLowerCase() === cleanEmail
          )
        ) {
          return res.status(409).json({ ok: false, error: 'อีเมลนี้ถูกใช้งานแล้ว' });
        }

        const patch = { updated_at: new Date().toISOString() };
        if (cleanName !== undefined) patch.name = cleanName;
        if (cleanUsername !== undefined) patch.username = cleanUsername;
        if (cleanEmail !== undefined) patch.email = cleanEmail;
        if (cleanPhone !== undefined) patch.phone_number = cleanPhone;
        if (nextPassword !== undefined) patch.password = nextPassword;
        if (safeRole !== undefined) patch.role = safeRole;

        const { data: updated, error: updErr } = await supabase
          .from('app_users')
          .update(patch)
          .eq('id', userId)
          .select('*')
          .single();
        if (updErr) throw updErr;

        if (cleanName !== undefined) {
          await supabase
            .from('user_ledgers')
            .update({ owner_name: cleanName })
            .eq('user_id', userId);
        }

        return res.status(200).json({ ok: true, storage, user: rowToOwner(updated, true) });
      }

      const target = blobOwners.find((o) => o.id === userId);
      if (!target) {
        return res.status(404).json({ ok: false, error: 'ไม่พบผู้ใช้ในระบบ' });
      }
      if (
        cleanUsername &&
        blobOwners.some(
          (o) =>
            o.id !== userId &&
            String(o.username || '').trim().toLowerCase() === cleanUsername.toLowerCase()
        )
      ) {
        return res.status(409).json({ ok: false, error: 'Username นี้ถูกใช้งานแล้ว' });
      }
      if (
        cleanEmail &&
        blobOwners.some(
          (o) => o.id !== userId && String(o.email || '').trim().toLowerCase() === cleanEmail
        )
      ) {
        return res.status(409).json({ ok: false, error: 'อีเมลนี้ถูกใช้งานแล้ว' });
      }
      const updatedUser = {
        ...target,
        ...(cleanName !== undefined ? { name: cleanName } : {}),
        ...(cleanUsername !== undefined ? { username: cleanUsername } : {}),
        ...(cleanEmail !== undefined ? { email: cleanEmail } : {}),
        ...(cleanPhone !== undefined ? { phone: cleanPhone, number: cleanPhone } : {}),
        ...(nextPassword !== undefined ? { password: nextPassword, pin: nextPassword } : {}),
        ...(safeRole !== undefined ? { role: safeRole } : {}),
      };
      await writeBlobOwners(blobOwners.map((o) => (o.id === userId ? updatedUser : o)));
      return res.status(200).json({ ok: true, storage, user: rowToOwner(updatedUser, true) });
    }

    if (req.method === 'DELETE') {
      const userId = String(req.query?.userId || req.body?.userId || '').trim();
      if (!userId) {
        return res.status(400).json({ ok: false, error: 'กรุณาระบุ userId ที่ต้องการลบ' });
      }
      if (userId === DEFAULT_ADMIN_ID || userId === auth.admin.id) {
        return res.status(400).json({ ok: false, error: 'ไม่สามารถลบบัญชี Admin ที่ใช้งานอยู่ได้' });
      }

      if (supabase) {
        const { error: delErr } = await supabase.from('app_users').delete().eq('id', userId);
        if (delErr) throw delErr;
        return res.status(200).json({ ok: true, storage, deletedUserId: userId });
      }

      const nextOwners = blobOwners.filter((o) => o.id !== userId);
      await writeBlobOwners(nextOwners);
      return res.status(200).json({ ok: true, storage, deletedUserId: userId });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Admin API request failed',
    });
  }
}
