/**
 * Vercel Serverless Function: Multi-User Auth & Registry Sync
 * Prefers Supabase (app_users + user_ledgers) when configured, with Vercel Blob fallback.
 *
 * GET  /api/owners -> returns sanitized users list (without passwords)
 * POST /api/owners -> actions: 'login' | 'register' | 'reset_password' | 'update_self' (or legacy owners Blob update)
 * PUT  /api/owners -> actions: 'update_self' | 'reset_password' (or legacy owners Blob update)
 */
import { put, list } from '@vercel/blob';
import {
  isSupabaseConfigured,
  getSupabaseClient,
  ensureDefaultUsers,
  ensureBuiltInOwnersList,
  rowToOwner,
} from './_supabase.js';

const OWNERS_BLOB_PATH = 'krittaya-ledger/owners-v1.json';

async function readBlobOwners() {
  const { blobs } = await list({ prefix: OWNERS_BLOB_PATH, limit: 5 });
  const target = blobs.find((b) => b.pathname === OWNERS_BLOB_PATH) || blobs[0];
  if (!target?.url) {
    return ensureBuiltInOwnersList([]);
  }
  const sep = target.url.includes('?') ? '&' : '?';
  const resp = await fetch(`${target.url}${sep}t=${Date.now()}`, { cache: 'no-store' });
  if (!resp.ok) {
    return ensureBuiltInOwnersList([]);
  }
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

function matchUserByIdentifier(user, rawIdentifier) {
  const idLower = String(rawIdentifier || '').trim().toLowerCase();
  const idDigits = String(rawIdentifier || '').replace(/\D/g, '');
  if (!idLower) return false;
  const u = String(user.username || '').trim().toLowerCase();
  const em = String(user.email || '').trim().toLowerCase();
  const ph = String(user.phone_number ?? user.phone ?? user.number ?? '').replace(/\D/g, '');
  const nm = String(user.name || '').trim().toLowerCase();
  if (u && u === idLower) return true;
  if (em && em === idLower) return true;
  if (idDigits.length >= 8 && ph && ph === idDigits) return true;
  if (nm && nm === idLower) return true;
  return false;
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
      error: 'Cloud owners storage is not configured on server',
    });
  }

  try {
    const supabase = useSupabase ? getSupabaseClient() : null;
    const storage = useSupabase ? 'supabase' : 'blob';

    if (req.method === 'GET') {
      if (supabase) {
        await ensureDefaultUsers(supabase);
        const { data, error } = await supabase
          .from('app_users')
          .select('id, name, username, email, phone_number, role, is_default, created_at, updated_at')
          .order('created_at', { ascending: true });
        if (error) throw error;
        const owners = (data || []).map((r) => rowToOwner(r, false));
        return res.status(200).json({ ok: true, storage, data: { owners } });
      }

      const rawOwners = await readBlobOwners();
      const owners = rawOwners.map((o) => rowToOwner(o, false));
      return res.status(200).json({ ok: true, storage, data: { owners } });
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const body = req.body || {};
      const action = String(body.action || '').trim();

      if (action === 'login') {
        const identifier = String(body.identifier || '').trim();
        const password = String(body.password || '');
        if (!identifier || !password) {
          return res.status(400).json({ ok: false, error: 'กรุณากรอกข้อมูลเข้าสู่ระบบให้ครบถ้วน' });
        }

        let allUsers = [];
        if (supabase) {
          await ensureDefaultUsers(supabase);
          const { data, error } = await supabase.from('app_users').select('*');
          if (error) throw error;
          allUsers = data || [];
        } else {
          allUsers = await readBlobOwners();
        }

        const matched = allUsers.find((u) => matchUserByIdentifier(u, identifier));
        if (!matched) {
          return res.status(401).json({
            ok: false,
            error: 'ไม่พบบัญชีผู้ใช้ กรุณาตรวจสอบ Username / อีเมล / เบอร์โทร',
          });
        }
        const expectedPass = String(matched.password ?? matched.pin ?? '');
        if (password !== expectedPass) {
          return res.status(401).json({
            ok: false,
            error: 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
          });
        }

        return res.status(200).json({
          ok: true,
          storage,
          user: rowToOwner(matched, true),
        });
      }

      if (action === 'register') {
        const cleanName = String(body.name || '').trim();
        const cleanUsername = String(body.username || '').trim();
        const cleanEmail = String(body.email || '').trim().toLowerCase();
        const cleanPhone = String(body.phone ?? body.number ?? '').trim();
        const password = String(body.password || '');

        if (!cleanName) {
          return res.status(400).json({ ok: false, error: 'กรุณาระบุชื่อ-นามสกุล' });
        }
        if (!cleanUsername || cleanUsername.length < 3) {
          return res.status(400).json({ ok: false, error: 'กรุณาตั้ง Username อย่างน้อย 3 ตัวอักษร' });
        }
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return res.status(400).json({ ok: false, error: 'กรุณากรอกอีเมลให้ถูกต้อง' });
        }
        if (!password || password.length < 6) {
          return res.status(400).json({ ok: false, error: 'กรุณาตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร' });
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
            return res.status(409).json({ ok: false, error: 'Username นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น' });
          }
          if (
            (existingRows || []).some(
              (u) => String(u.email || '').trim().toLowerCase() === cleanEmail
            )
          ) {
            return res.status(409).json({ ok: false, error: 'อีเมลนี้มีบัญชีอยู่แล้ว' });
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
              role: 'user',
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

          return res.status(200).json({
            ok: true,
            storage,
            user: rowToOwner(inserted, true),
          });
        }

        const rawOwners = await readBlobOwners();
        if (
          rawOwners.some(
            (o) => String(o.username || '').trim().toLowerCase() === cleanUsername.toLowerCase()
          )
        ) {
          return res.status(409).json({ ok: false, error: 'Username นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น' });
        }
        if (
          rawOwners.some((o) => String(o.email || '').trim().toLowerCase() === cleanEmail)
        ) {
          return res.status(409).json({ ok: false, error: 'อีเมลนี้มีบัญชีอยู่แล้ว' });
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
          role: 'user',
          createdAt: Date.now(),
        };
        await writeBlobOwners([...rawOwners, newUser]);
        return res.status(200).json({ ok: true, storage, user: rowToOwner(newUser, true) });
      }

      if (action === 'reset_password') {
        const userId = String(body.userId || '').trim();
        const cleanEmail = String(body.email || '').trim().toLowerCase();
        const newPassword = String(body.newPassword || '');

        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return res.status(400).json({ ok: false, error: 'กรุณาระบุอีเมลให้ถูกต้อง' });
        }
        if (!newPassword || newPassword.length < 6) {
          return res.status(400).json({ ok: false, error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' });
        }

        if (supabase) {
          await ensureDefaultUsers(supabase);
          const { data: users, error: findErr } = await supabase.from('app_users').select('*');
          if (findErr) throw findErr;
          const target = (users || []).find((u) => {
            if (userId && u.id !== userId) return false;
            return String(u.email || '').trim().toLowerCase() === cleanEmail;
          });
          if (!target) {
            return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีที่ตรงกับอีเมลนี้' });
          }
          const { data: updated, error: updErr } = await supabase
            .from('app_users')
            .update({
              password: newPassword,
              updated_at: new Date().toISOString(),
            })
            .eq('id', target.id)
            .select('*')
            .single();
          if (updErr) throw updErr;
          return res.status(200).json({
            ok: true,
            storage,
            user: rowToOwner(updated, false),
          });
        }

        const rawOwners = await readBlobOwners();
        const target = rawOwners.find((o) => {
          if (userId && o.id !== userId) return false;
          return String(o.email || '').trim().toLowerCase() === cleanEmail;
        });
        if (!target) {
          return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีที่ตรงกับอีเมลนี้' });
        }
        const nextOwners = rawOwners.map((o) =>
          o.id === target.id ? { ...o, password: newPassword, pin: newPassword } : o
        );
        await writeBlobOwners(nextOwners);
        return res.status(200).json({
          ok: true,
          storage,
          user: rowToOwner({ ...target, password: newPassword }, false),
        });
      }

      if (action === 'update_self') {
        const userId = String(body.userId || '').trim();
        const currentPassword = String(body.currentPassword || '');
        if (!userId || !currentPassword) {
          return res.status(401).json({ ok: false, error: 'กรุณายืนยันรหัสผ่านปัจจุบัน' });
        }

        const updates = body.updates && typeof body.updates === 'object' ? body.updates : body;
        const nextUsername =
          typeof updates.username === 'string' ? updates.username.trim() : undefined;
        const nextEmail =
          typeof updates.email === 'string' ? updates.email.trim().toLowerCase() : undefined;
        const nextPhone =
          updates.phone !== undefined || updates.number !== undefined
            ? String(updates.phone ?? updates.number ?? '').trim()
            : undefined;
        const nextPassword =
          typeof updates.newPassword === 'string' && updates.newPassword.length > 0
            ? updates.newPassword
            : undefined;

        if (nextUsername !== undefined && nextUsername.length > 0 && nextUsername.length < 3) {
          return res.status(400).json({ ok: false, error: 'Username ต้องมีอย่างน้อย 3 ตัวอักษร' });
        }
        if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
          return res.status(400).json({ ok: false, error: 'รูปแบบอีเมลไม่ถูกต้อง' });
        }
        if (nextPassword !== undefined && nextPassword.length < 6) {
          return res.status(400).json({ ok: false, error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' });
        }

        if (supabase) {
          await ensureDefaultUsers(supabase);
          const { data: allRows, error: listErr } = await supabase.from('app_users').select('*');
          if (listErr) throw listErr;
          const target = (allRows || []).find((u) => u.id === userId);
          if (!target) {
            return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีผู้ใช้' });
          }
          if (String(target.password || '') !== currentPassword) {
            return res.status(401).json({ ok: false, error: 'รหัสผ่านเดิมไม่ถูกต้อง' });
          }
          if (
            nextUsername &&
            (allRows || []).some(
              (u) =>
                u.id !== userId &&
                String(u.username || '').trim().toLowerCase() === nextUsername.toLowerCase()
            )
          ) {
            return res.status(409).json({ ok: false, error: 'Username นี้ถูกใช้งานแล้ว' });
          }
          if (
            nextEmail &&
            (allRows || []).some(
              (u) =>
                u.id !== userId &&
                String(u.email || '').trim().toLowerCase() === nextEmail
            )
          ) {
            return res.status(409).json({ ok: false, error: 'อีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว' });
          }

          const patch = { updated_at: new Date().toISOString() };
          if (nextUsername !== undefined) patch.username = nextUsername;
          if (nextEmail !== undefined) patch.email = nextEmail;
          if (nextPhone !== undefined) patch.phone_number = nextPhone;
          if (nextPassword !== undefined) patch.password = nextPassword;

          const { data: updated, error: updErr } = await supabase
            .from('app_users')
            .update(patch)
            .eq('id', userId)
            .select('*')
            .single();
          if (updErr) throw updErr;
          return res.status(200).json({
            ok: true,
            storage,
            user: rowToOwner(updated, true),
          });
        }

        const rawOwners = await readBlobOwners();
        const target = rawOwners.find((o) => o.id === userId);
        if (!target) {
          return res.status(404).json({ ok: false, error: 'ไม่พบบัญชีผู้ใช้' });
        }
        if (String(target.password ?? target.pin ?? '') !== currentPassword) {
          return res.status(401).json({ ok: false, error: 'รหัสผ่านเดิมไม่ถูกต้อง' });
        }
        if (
          nextUsername &&
          rawOwners.some(
            (o) =>
              o.id !== userId &&
              String(o.username || '').trim().toLowerCase() === nextUsername.toLowerCase()
          )
        ) {
          return res.status(409).json({ ok: false, error: 'Username นี้ถูกใช้งานแล้ว' });
        }
        if (
          nextEmail &&
          rawOwners.some(
            (o) => o.id !== userId && String(o.email || '').trim().toLowerCase() === nextEmail
          )
        ) {
          return res.status(409).json({ ok: false, error: 'อีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว' });
        }
        const updatedObj = {
          ...target,
          ...(nextUsername !== undefined ? { username: nextUsername } : {}),
          ...(nextEmail !== undefined ? { email: nextEmail } : {}),
          ...(nextPhone !== undefined ? { phone: nextPhone, number: nextPhone } : {}),
          ...(nextPassword !== undefined ? { password: nextPassword, pin: nextPassword } : {}),
        };
        const nextOwners = rawOwners.map((o) => (o.id === userId ? updatedObj : o));
        await writeBlobOwners(nextOwners);
        return res.status(200).json({
          ok: true,
          storage,
          user: rowToOwner(updatedObj, true),
        });
      }

      // Legacy Blob fallback payload ({ owners })
      if (!supabase && Array.isArray(body.owners)) {
        const payload = await writeBlobOwners(body.owners);
        return res.status(200).json({ ok: true, storage, updatedAt: payload.updatedAt });
      }

      return res.status(400).json({
        ok: false,
        error: 'Unsupported owners request action',
      });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Owners sync failed',
    });
  }
}
