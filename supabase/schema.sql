-- Supabase PostgreSQL Schema for Private Debt & Bar Split Ledger
-- Strict per-user isolation: each user owns one row in public.app_users and one isolated row in public.user_ledgers.

create table if not exists public.app_users (
  id text primary key,
  name text not null,
  username text not null unique,
  password text not null,
  email text not null default '',
  phone_number text not null default '',
  role text not null default 'user' check (role in ('admin', 'user')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_app_users_username_lower on public.app_users (lower(username));
create index if not exists idx_app_users_email_lower on public.app_users (lower(email));

create table if not exists public.user_ledgers (
  user_id text primary key references public.app_users(id) on delete cascade,
  owner_name text not null default '',
  transactions jsonb not null default '[]'::jsonb,
  people_map jsonb not null default '{}'::jsonb,
  saved_accounts jsonb not null default '[]'::jsonb,
  trash_items jsonb not null default '[]'::jsonb,
  bar_splits jsonb not null default '[]'::jsonb,
  owner_qr_image text not null default '',
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at_iso timestamptz not null default now()
);

alter table public.app_users enable row level security;
alter table public.user_ledgers enable row level security;

-- Default built-in Admin & Owner accounts (idempotent seed)
insert into public.app_users (id, name, username, password, email, phone_number, role, is_default)
values
  ('admin', 'ผู้ดูแลระบบ (Admin)', 'admin', 'admin1234', 'admin@ledger.local', '0000000000', 'admin', true),
  ('krittaya', 'กฤตยะ ปั๋นแก้ว', 'krittaya', '000000', '', '', 'user', true)
on conflict (id) do nothing;
