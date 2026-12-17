/**
 * Shared Supabase helper & built-in user normalization for Vercel Serverless Functions.
 * Underscore-prefixed so Vercel does not treat it as an API route.
 */
import { createClient } from '@supabase/supabase-js';

export const DEFAULT_ADMIN_ID = 'admin';
export const DEFAULT_OWNER_ID = 'krittaya';

export const DEFAULT_ADMIN = {
  id: DEFAULT_ADMIN_ID,
  name: 'ผู้ดูแลระบบ (Admin)',
  username: 'admin',
  email: 'admin@ledger.local',
  phone: '0000000000',
  number: '0000000000',
  password: 'admin1234',
  pin: 'admin1234',
  role: 'admin',
  isDefault: true,
};

export const DEFAULT_OWNER = {
  id: DEFAULT_OWNER_ID,
  name: 'กฤตยะ ปั๋นแก้ว',
  username: 'krittaya',
  email: '',
  phone: '',
  number: '',
  password: '000000',
  pin: '000000',
  role: 'user',
  isDefault: true,
};

export function isSupabaseConfigured() {
  return Boolean(
    process.env.SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)
  );
}

export function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('Supabase environment variables are not configured');
  }
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function rowToOwner(row, includePassword = false) {
  if (!row) return null;
  const phoneVal = String(row.phone_number ?? row.phone ?? row.number ?? '');
  const roleVal = row.role === 'admin' || row.id === DEFAULT_ADMIN_ID ? 'admin' : 'user';
  const base = {
    id: String(row.id),
    name: String(row.name || ''),
    username: String(row.username || ''),
    email: String(row.email || ''),
    phone: phoneVal,
    number: phoneVal,
    role: roleVal,
    isDefault: Boolean(row.is_default ?? row.isDefault),
    createdAt: row.created_at ? new Date(row.created_at).getTime() : row.createdAt || undefined,
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : row.updatedAt || undefined,
  };
  if (includePassword) {
    const pass = String(row.password ?? row.pin ?? '');
    base.password = pass;
    base.pin = pass;
  }
  return base;
}

export function ownerToRow(owner) {
  const phoneVal = String(owner?.phone ?? owner?.number ?? owner?.phone_number ?? '').trim();
  const roleVal =
    owner?.role === 'admin' || owner?.id === DEFAULT_ADMIN_ID ? 'admin' : 'user';
  const passVal = String(owner?.password ?? owner?.pin ?? '000000');
  return {
    id: String(owner.id),
    name: String(owner.name || '').trim(),
    username: String(owner.username || '').trim(),
    password: passVal,
    email: String(owner.email || '').trim().toLowerCase(),
    phone_number: phoneVal,
    role: roleVal,
    is_default: Boolean(
      owner?.isDefault || owner?.id === DEFAULT_ADMIN_ID || owner?.id === DEFAULT_OWNER_ID
    ),
    updated_at: new Date().toISOString(),
  };
}

export function ensureBuiltInOwnersList(list) {
  const arr = Array.isArray(list) ? list : [];
  const normalized = arr.map((o) => {
    const phoneVal = String(o?.phone ?? o?.number ?? '');
    return {
      ...o,
      phone: phoneVal,
      number: phoneVal,
      role: o?.role === 'admin' || o?.id === DEFAULT_ADMIN_ID ? 'admin' : 'user',
    };
  });
  const hasAdmin = normalized.some((o) => o.id === DEFAULT_ADMIN_ID);
  const hasDefaultOwner = normalized.some((o) => o.id === DEFAULT_OWNER_ID);
  const result = [...normalized];
  if (!hasDefaultOwner) result.unshift({ ...DEFAULT_OWNER });
  if (!hasAdmin) result.unshift({ ...DEFAULT_ADMIN });
  return result;
}

export async function ensureDefaultUsers(supabase) {
  const { error } = await supabase
    .from('app_users')
    .upsert([ownerToRow(DEFAULT_ADMIN), ownerToRow(DEFAULT_OWNER)], {
      onConflict: 'id',
      ignoreDuplicates: true,
    });
  if (error) {
    throw new Error(error.message || 'Failed to ensure default users');
  }
}

export async function verifyAdminCredentials(req, supabase = null, blobOwners = null) {
  const rawAdminId = req.headers?.['x-admin-id'];
  const rawAdminPass = req.headers?.['x-admin-password'];
  const adminId = String(Array.isArray(rawAdminId) ? rawAdminId[0] : rawAdminId || '').trim();
  const adminPassword = String(
    Array.isArray(rawAdminPass) ? rawAdminPass[0] : rawAdminPass || ''
  );

  if (!adminId || !adminPassword) {
    return {
      ok: false,
      status: 401,
      error: 'กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ (Admin)',
    };
  }

  if (supabase) {
    await ensureDefaultUsers(supabase);
    const { data: row, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('id', adminId)
      .maybeSingle();
    if (error) {
      return { ok: false, status: 500, error: error.message || 'Admin verification failed' };
    }
    if (!row) {
      return { ok: false, status: 401, error: 'ไม่พบบัญชี Admin ที่ระบุ' };
    }
    const isAdmin = row.role === 'admin' || row.id === DEFAULT_ADMIN_ID;
    if (!isAdmin) {
      return { ok: false, status: 403, error: 'บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ (Admin)' };
    }
    if (String(row.password || '') !== adminPassword) {
      return { ok: false, status: 401, error: 'รหัสผ่าน Admin ไม่ถูกต้อง' };
    }
    return { ok: true, admin: rowToOwner(row, false) };
  }

  const list = ensureBuiltInOwnersList(blobOwners || []);
  const matched = list.find((o) => o.id === adminId);
  if (!matched) {
    return { ok: false, status: 401, error: 'ไม่พบบัญชี Admin ที่ระบุ' };
  }
  const isAdmin = matched.role === 'admin' || matched.id === DEFAULT_ADMIN_ID;
  if (!isAdmin) {
    return { ok: false, status: 403, error: 'บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ (Admin)' };
  }
  const expectedPass = String(matched.password ?? matched.pin ?? '');
  if (expectedPass !== adminPassword) {
    return { ok: false, status: 401, error: 'รหัสผ่าน Admin ไม่ถูกต้อง' };
  }
  return { ok: true, admin: rowToOwner(matched, false) };
}
