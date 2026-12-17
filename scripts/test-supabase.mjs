/**
 * Verification script for Supabase per-user isolation, credentials storage (user, password, email, number),
 * Bar Split categories (bucket / other+customCategory / member paid status), and Admin operations.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/test-supabase.mjs
 */
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import ownersHandler from '../api/owners.js';
import syncHandler from '../api/sync.js';
import adminHandler from '../api/admin.js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const TEST_A = 'test_iso_a';
const TEST_B = 'test_iso_b';
let apiCreatedUserId = '';

async function cleanup() {
  await supabase.from('app_users').delete().in('id', [TEST_A, TEST_B]);
  await supabase.from('app_users').delete().eq('username', 'api_iso_user_test');
  if (apiCreatedUserId) {
    await supabase.from('app_users').delete().eq('id', apiCreatedUserId);
  }
}

async function invokeHandler(handler, { method = 'GET', query = {}, headers = {}, body = {} } = {}) {
  const lowerHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    lowerHeaders[String(k).toLowerCase()] = v;
  }
  const req = { method, query, headers: lowerHeaders, body };
  const res = {
    statusCode: 200,
    _headers: {},
    _body: null,
    setHeader(k, v) {
      this._headers[String(k).toLowerCase()] = v;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this._body = payload;
      return this;
    },
    end(payload) {
      if (payload !== undefined) this._body = payload;
      return this;
    },
  };
  await handler(req, res);
  return { status: res.statusCode, body: res._body, headers: res._headers };
}

async function main() {
  console.log('1. Checking built-in seed users (admin & krittaya)...');
  const { data: seedUsers, error: seedErr } = await supabase
    .from('app_users')
    .select('id, username, role')
    .in('id', ['admin', 'krittaya']);
  assert.ifError(seedErr);
  assert.ok(seedUsers.some((u) => u.id === 'admin' && u.role === 'admin'), 'admin user must exist with admin role');
  assert.ok(seedUsers.some((u) => u.id === 'krittaya'), 'krittaya user must exist');

  await cleanup();

  console.log('2. Creating two isolated test users with username, password, email, phone_number...');
  const nowIso = new Date().toISOString();
  const { error: insErr } = await supabase.from('app_users').insert([
    {
      id: TEST_A,
      name: 'User Isolation A',
      username: 'test_iso_user_a',
      password: 'PasswordA123!',
      email: 'user_a@example.com',
      phone_number: '0811111111',
      role: 'user',
      is_default: false,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: TEST_B,
      name: 'User Isolation B',
      username: 'test_iso_user_b',
      password: 'PasswordB456!',
      email: 'user_b@example.com',
      phone_number: '0822222222',
      role: 'user',
      is_default: false,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ]);
  assert.ifError(insErr);

  console.log('3. Writing isolated user_ledgers data for A and B (including bucket, other, paid status, treatedBy)...');
  const ledgerA = {
    user_id: TEST_A,
    owner_name: 'User Isolation A',
    transactions: [{ id: 'tx-a1', personName: 'Alice', type: 'debt_they_owe', amount: 500, date: '2026-12-17', time: '20:00' }],
    people_map: { Alice: { name: 'Alice', nickname: 'เอ', note: 'test-A-only' } },
    saved_accounts: [],
    trash_items: [],
    bar_splits: [
      {
        id: 'bar-a1',
        venueName: 'Thachang A',
        date: '2026-12-17',
        members: [
          { id: 'm1', name: 'Mark', paid: true },
          { id: 'm2', name: 'Boss', paid: false },
          { id: 'm3', name: 'Film', paid: false, treatedBy: 'm1' },
        ],
        items: [
          { id: 'i1', category: 'bucket', label: 'Sangsom Bucket', qty: 1, unitPrice: 350, amount: 350, consumers: [] },
          { id: 'i2', category: 'other', customCategory: 'กับแกล้ม', label: 'เอ็นข้อไก่ทอด', qty: 1, unitPrice: 150, amount: 150, consumers: ['m2'] },
        ],
      },
    ],
    owner_qr_image: '',
    updated_at: Date.now(),
  };

  const ledgerB = {
    user_id: TEST_B,
    owner_name: 'User Isolation B',
    transactions: [{ id: 'tx-b1', personName: 'Bob', type: 'debt_i_owe', amount: 900, date: '2026-12-17', time: '21:00' }],
    people_map: { Bob: { name: 'Bob', nickname: 'บี', note: 'test-B-only' } },
    saved_accounts: [],
    trash_items: [],
    bar_splits: [],
    owner_qr_image: '',
    updated_at: Date.now(),
  };

  const { error: ledErr } = await supabase.from('user_ledgers').upsert([ledgerA, ledgerB], { onConflict: 'user_id' });
  assert.ifError(ledErr);

  console.log('4. Verifying strict per-user isolation (zero cross-user leakage)...');
  const { data: gotA, error: errA } = await supabase.from('user_ledgers').select('*').eq('user_id', TEST_A).single();
  const { data: gotB, error: errB } = await supabase.from('user_ledgers').select('*').eq('user_id', TEST_B).single();
  assert.ifError(errA);
  assert.ifError(errB);

  assert.equal(gotA.transactions.length, 1);
  assert.equal(gotA.transactions[0].personName, 'Alice');
  assert.equal(gotA.bar_splits[0].members[0].paid, true);
  assert.equal(gotA.bar_splits[0].members[2].treatedBy, 'm1');
  assert.equal(gotA.bar_splits[0].items[1].customCategory, 'กับแกล้ม');
  assert.ok(!JSON.stringify(gotA).includes('Bob'), 'User A ledger must never contain User B data');

  assert.equal(gotB.transactions.length, 1);
  assert.equal(gotB.transactions[0].personName, 'Bob');
  assert.equal(gotB.bar_splits.length, 0);
  assert.ok(!JSON.stringify(gotB).includes('Alice'), 'User B ledger must never contain User A data');

  console.log('5. Verifying Admin read-all and update operations...');
  const { data: allUsers, error: allErr } = await supabase
    .from('app_users')
    .select('id, username, password, email, phone_number, role');
  assert.ifError(allErr);
  const foundA = allUsers.find((u) => u.id === TEST_A);
  assert.equal(foundA.email, 'user_a@example.com');
  assert.equal(foundA.phone_number, '0811111111');
  assert.equal(foundA.password, 'PasswordA123!');

  const { error: updErr } = await supabase
    .from('app_users')
    .update({ phone_number: '0899999999', updated_at: new Date().toISOString() })
    .eq('id', TEST_A);
  assert.ifError(updErr);

  const { data: afterUpd } = await supabase.from('app_users').select('phone_number').eq('id', TEST_A).single();
  assert.equal(afterUpd.phone_number, '0899999999');

  console.log('6. Cleaning up direct-DB test users and verifying cascade delete on user_ledgers...');
  await supabase.from('app_users').delete().in('id', [TEST_A, TEST_B]);
  const { data: orphanLedger } = await supabase.from('user_ledgers').select('user_id').in('user_id', [TEST_A, TEST_B]);
  assert.equal(orphanLedger.length, 0, 'Deleting app_users must cascade-delete user_ledgers');

  console.log('7. Testing Serverless API handlers (/api/owners, /api/sync, /api/admin) against live Supabase...');
  const regRes = await invokeHandler(ownersHandler, {
    method: 'POST',
    body: {
      action: 'register',
      name: 'API Iso User',
      username: 'api_iso_user_test',
      password: 'ApiUser123!',
      email: 'api_iso@example.com',
      number: '0833333333',
    },
  });
  assert.equal(regRes.status, 200);
  assert.equal(regRes.body.ok, true);
  assert.equal(regRes.body.storage, 'supabase');
  apiCreatedUserId = regRes.body.user.id;
  assert.ok(apiCreatedUserId, 'Created user must return an id');

  const loginOk = await invokeHandler(ownersHandler, {
    method: 'POST',
    body: { action: 'login', identifier: 'api_iso_user_test', password: 'ApiUser123!' },
  });
  assert.equal(loginOk.status, 200);
  assert.equal(loginOk.body.user.id, apiCreatedUserId);
  assert.equal(loginOk.body.user.email, 'api_iso@example.com');
  assert.equal(loginOk.body.user.number, '0833333333');

  const loginBad = await invokeHandler(ownersHandler, {
    method: 'POST',
    body: { action: 'login', identifier: 'api_iso_user_test', password: 'WrongPassword!' },
  });
  assert.equal(loginBad.status, 401);

  const syncPut = await invokeHandler(syncHandler, {
    method: 'PUT',
    query: { ownerId: apiCreatedUserId },
    body: {
      owner: 'API Iso User',
      transactions: [
        { id: 'api-tx-1', personName: 'API_PRIVATE_DEBT', type: 'debt_they_owe', amount: 450, date: '2026-12-17', time: '22:00' },
      ],
      peopleMap: { API_PRIVATE_DEBT: { name: 'API_PRIVATE_DEBT', note: 'iso' } },
      savedAccounts: [],
      trashItems: [],
      barSplits: [
        {
          id: 'api-bar-1',
          venueName: 'Warm Up Cafe',
          date: '2026-12-17',
          members: [
            { id: 'm1', name: 'กฤต', paid: false },
            { id: 'm2', name: 'มาร์ค', paid: true, treatedBy: 'm1' },
          ],
          items: [
            { id: 'it1', category: 'bucket', label: 'บัคเก็ตแสงโสม', qty: 1, unitPrice: 300, amount: 300, consumers: [] },
            { id: 'it2', category: 'other', customCategory: 'ค่าน้ำแข็ง', label: 'น้ำแข็ง 2 ถัง', qty: 2, unitPrice: 30, amount: 60, consumers: ['m1', 'm2'] },
          ],
        },
      ],
      ownerQrImage: '',
    },
  });
  assert.equal(syncPut.status, 200);
  assert.equal(syncPut.body.storage, 'supabase');

  const syncGetOwn = await invokeHandler(syncHandler, {
    method: 'GET',
    query: { ownerId: apiCreatedUserId },
  });
  assert.equal(syncGetOwn.status, 200);
  assert.equal(syncGetOwn.body.data.transactions[0].personName, 'API_PRIVATE_DEBT');
  assert.equal(syncGetOwn.body.data.barSplits[0].members[1].treatedBy, 'm1');
  assert.equal(syncGetOwn.body.data.barSplits[0].items[1].customCategory, 'ค่าน้ำแข็ง');

  const syncGetOther = await invokeHandler(syncHandler, {
    method: 'GET',
    query: { ownerId: 'krittaya' },
  });
  assert.equal(syncGetOther.status, 200);
  assert.ok(!JSON.stringify(syncGetOther.body).includes('API_PRIVATE_DEBT'), 'krittaya ledger must not contain test user ledger data');

  const adminDenied = await invokeHandler(adminHandler, {
    method: 'GET',
    headers: { 'x-admin-id': apiCreatedUserId, 'x-admin-password': 'ApiUser123!' },
  });
  assert.equal(adminDenied.status, 403);

  const adminGet = await invokeHandler(adminHandler, {
    method: 'GET',
    headers: { 'x-admin-id': 'admin', 'x-admin-password': 'admin1234' },
  });
  assert.equal(adminGet.status, 200);
  assert.equal(adminGet.body.storage, 'supabase');
  const adminListedUser = adminGet.body.users.find((u) => u.id === apiCreatedUserId);
  assert.ok(adminListedUser, 'Admin list must include newly created user');
  assert.equal(adminListedUser.username, 'api_iso_user_test');
  assert.equal(adminListedUser.password, 'ApiUser123!');
  assert.equal(adminListedUser.email, 'api_iso@example.com');
  assert.equal(adminListedUser.number, '0833333333');
  assert.equal(adminGet.body.ledgersByUserId[apiCreatedUserId].transactions[0].personName, 'API_PRIVATE_DEBT');

  const adminPut = await invokeHandler(adminHandler, {
    method: 'PUT',
    headers: { 'x-admin-id': 'admin', 'x-admin-password': 'admin1234' },
    body: {
      userId: apiCreatedUserId,
      phone: '0877777777',
      email: 'api_iso_updated@example.com',
    },
  });
  assert.equal(adminPut.status, 200);
  assert.equal(adminPut.body.user.phone, '0877777777');
  assert.equal(adminPut.body.user.number, '0877777777');
  assert.equal(adminPut.body.user.email, 'api_iso_updated@example.com');

  const adminDel = await invokeHandler(adminHandler, {
    method: 'DELETE',
    query: { userId: apiCreatedUserId },
    headers: { 'x-admin-id': 'admin', 'x-admin-password': 'admin1234' },
  });
  assert.equal(adminDel.status, 200);
  assert.equal(adminDel.body.deletedUserId, apiCreatedUserId);

  const { data: remUsers } = await supabase.from('app_users').select('id').eq('id', apiCreatedUserId);
  const { data: remLedgers } = await supabase.from('user_ledgers').select('user_id').eq('user_id', apiCreatedUserId);
  assert.equal(remUsers.length, 0, 'Deleted API test user must not remain in app_users');
  assert.equal(remLedgers.length, 0, 'Deleted API test user ledger must cascade-delete');
  apiCreatedUserId = '';

  console.log('ALL SUPABASE ISOLATION & ADMIN TESTS PASSED!');
}

main()
  .catch(async (err) => {
    console.error('TEST FAILED:', err);
    await cleanup().catch(() => {});
    process.exit(1);
  });
