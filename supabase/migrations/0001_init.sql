-- 0001_init.sql — Tarolog base schema + RLS
-- Skill: skills/supabase-rls/SKILL.md
-- Principles applied:
--   * RLS enabled on EVERY table; Supabase default is deny, every table gets explicit policies.
--   * Role checks read profiles.role in SQL against auth.uid(); no client-forged claims.
--   * Row owners use auth.uid() = user_id; staff read via profiles.role in (...).
--   * Functions below run with default invoker rights (no elevated-rights functions).
--   * Client privileges on profiles are column-limited so a signup cannot set role/stars.

-- ============================================================
-- Roles catalog
-- ============================================================
create table roles (
  name text primary key check (name in ('owner', 'admin', 'moderator', 'support', 'user')),
  rank integer not null unique,
  description text not null default ''
);

insert into roles (name, rank, description) values
  ('owner', 100, 'Single product owner; cannot be demoted or deleted'),
  ('admin', 80, 'Manages moderators and support, full admin panel'),
  ('moderator', 60, 'Content and users moderation'),
  ('support', 40, 'Support tools, manual grants'),
  ('user', 0, 'Regular customer');

-- ============================================================
-- Profiles (1:1 with auth.users)
-- ============================================================
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  language text not null default 'ru' check (language in ('ru', 'en')),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  stars_balance integer not null default 0 check (stars_balance >= 0),
  role text not null default 'user' references roles (name),
  is_blocked boolean not null default false,
  created_at timestamptz not null default now()
);

-- Owner is unique and cannot be demoted/removed from within the product (FR-10 AC-10.1).
create function prevent_owner_demotion() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' and old.role = 'owner' then
    raise exception 'Owner account cannot be deleted';
  end if;
  if tg_op = 'UPDATE' and old.role = 'owner' and new.role is distinct from 'owner' then
    raise exception 'Owner cannot be demoted';
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.role = 'owner'
     and exists (select 1 from profiles p where p.role = 'owner' and p.id <> new.id) then
    raise exception 'Only one owner account is allowed';
  end if;
  return new;
end;
$$;

create trigger prevent_owner_demotion
  before update or delete on profiles
  for each row execute function prevent_owner_demotion();

create trigger prevent_owner_insert
  before insert on profiles
  for each row execute function prevent_owner_demotion();

create unique index profiles_single_owner_idx on profiles (role) where role = 'owner';

-- Clients may only write their own profile and only non-privileged columns.
revoke insert on profiles from anon, authenticated;
revoke update on profiles from anon, authenticated;
grant insert (id, display_name, language, theme) on profiles to authenticated;
grant update (display_name, language, theme) on profiles to authenticated;

-- ============================================================
-- Content (public read; staff write; seeded by supabase/seed.sql)
-- ============================================================
create table deck_cards (
  key text primary key,
  name_ru text not null,
  name_en text not null,
  arcana text not null check (arcana in ('major', 'minor')),
  suit text check (suit is null or suit in ('wands', 'cups', 'swords', 'pents')),
  number integer not null check (number between 0 and 21),
  keyword_ru text not null,
  keyword_en text not null,
  upright_ru text not null,
  upright_en text not null,
  reversed_ru text not null,
  reversed_en text not null,
  updated_at timestamptz not null default now()
);

create table spreads (
  key text primary key,
  name_ru text not null,
  name_en text not null,
  card_count integer not null check (card_count between 1 and 78),
  active boolean not null default true,
  price_amount numeric(10, 2) check (price_amount is null or price_amount >= 0),
  currency_code text not null default 'RUB',
  created_at timestamptz not null default now()
);

create table spread_positions (
  spread_key text not null references spreads (key) on delete cascade,
  position_index integer not null check (position_index >= 1),
  name_ru text not null,
  name_en text not null,
  meaning_ru text not null,
  meaning_en text not null,
  primary key (spread_key, position_index)
);

-- ============================================================
-- User data (private)
-- ============================================================
create table readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  spread_key text not null references spreads (key),
  lang text not null default 'ru' check (lang in ('ru', 'en')),
  question text check (question is null or char_length(question) <= 300),
  seed bigint,
  created_at timestamptz not null default now()
);
create index readings_user_created_idx on readings (user_id, created_at desc);

create table reading_cards (
  reading_id uuid not null references readings (id) on delete cascade,
  position_index integer not null check (position_index >= 1),
  card_key text not null references deck_cards (key),
  orientation text not null check (orientation in ('upright', 'reversed')),
  primary key (reading_id, position_index)
);

create table favorites (
  user_id uuid not null references profiles (id) on delete cascade,
  target_type text not null check (target_type in ('spread', 'reading')),
  target_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_key)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  spread_key text not null references spreads (key),
  amount numeric(10, 2) not null check (amount >= 0),
  currency_code text not null,
  status text not null default 'paid' check (status in ('pending', 'paid', 'failed', 'refunded')),
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index orders_user_created_idx on orders (user_id, created_at desc);

create table entitlements (
  user_id uuid not null references profiles (id) on delete cascade,
  spread_key text not null references spreads (key),
  source text not null check (source in ('purchase', 'weekly', 'grant')),
  granted_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, spread_key, source)
);

create table weekly_claims (
  user_id uuid not null references profiles (id) on delete cascade,
  week_start date not null,
  spread_key text references spreads (key),
  created_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

create table star_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  delta integer not null check (delta <> 0),
  balance_after integer not null check (balance_after >= 0),
  reason text not null default '',
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index star_ledger_user_created_idx on star_ledger (user_id, created_at desc);

create table transaction_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles (id) on delete set null,
  type text not null check (type in ('purchase', 'grant', 'stars_issue', 'stars_adjust', 'weekly_claim')),
  subject text not null default '',
  amount numeric(10, 2),
  currency_code text,
  staff_id uuid references profiles (id) on delete set null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index transaction_log_created_idx on transaction_log (created_at desc);

-- ============================================================
-- Config (public read, staff write)
-- ============================================================
create table feature_flags (
  key text primary key,
  enabled boolean not null default false,
  hint_ru text not null default '',
  hint_en text not null default '',
  updated_at timestamptz not null default now()
);

create table app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ============================================================
-- Row Level Security — enabled on EVERY table
-- ============================================================
alter table roles enable row level security;
alter table profiles enable row level security;
alter table deck_cards enable row level security;
alter table spreads enable row level security;
alter table spread_positions enable row level security;
alter table readings enable row level security;
alter table reading_cards enable row level security;
alter table favorites enable row level security;
alter table orders enable row level security;
alter table entitlements enable row level security;
alter table weekly_claims enable row level security;
alter table star_ledger enable row level security;
alter table transaction_log enable row level security;
alter table feature_flags enable row level security;
alter table app_config enable row level security;

-- ============================================================
-- Policies
-- ============================================================

-- roles: everyone may read the catalog; writes are service-side only.
create policy "roles: public read"
  on roles for select using (true);

-- profiles: own rows only for clients. Staff read of OTHER profiles is added
-- when the admin users screen lands (needs an elevated helper; Owner approval).
create policy "profiles: own rows"
  on profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Content tables: public read; staff (owner/admin) update via server-checked policies.
create policy "deck_cards: public read"
  on deck_cards for select using (true);
create policy "deck_cards: staff update"
  on deck_cards for update
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ))
  with check (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ));

create policy "spreads: public read"
  on spreads for select using (true);
create policy "spreads: staff update"
  on spreads for update
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ))
  with check (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ));

create policy "spread_positions: public read"
  on spread_positions for select using (true);
create policy "spread_positions: staff update"
  on spread_positions for update
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ))
  with check (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ));

-- readings: owner full access; staff (owner/admin/moderator) read for support.
create policy "readings: own rows"
  on readings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "readings: staff read"
  on readings for select
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator')
  ));

-- reading_cards: same visibility as their parent reading.
create policy "reading_cards: own reading"
  on reading_cards for all
  using (exists (
    select 1 from readings r
    where r.id = reading_id and r.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from readings r
    where r.id = reading_id and r.user_id = auth.uid()
  ));
create policy "reading_cards: staff read"
  on reading_cards for select
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator')
  ));

-- favorites: owner only.
create policy "favorites: own rows"
  on favorites for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- orders: owner insert/select (demo checkout is client-driven, idempotency_key
-- unique enforces single order per double-tap); staff read for the log.
create policy "orders: own rows"
  on orders for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "orders: staff read"
  on orders for select
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator')
  ));

-- entitlements: owner reads own unlocks. A purchase grant is client-driven
-- (demo checkout): allowed only when the same user has a paid order for the
-- same spread; orders.idempotency_key unique keeps double-tap to one order.
create policy "entitlements: own rows"
  on entitlements for select using (auth.uid() = user_id);
create policy "entitlements: purchase insert"
  on entitlements for insert
  with check (
    auth.uid() = user_id
    and source = 'purchase'
    and exists (
      select 1 from orders o
      where o.user_id = auth.uid()
        and o.spread_key = entitlements.spread_key
        and o.status = 'paid'
    )
  );
create policy "entitlements: staff read"
  on entitlements for select
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator')
  ));

-- weekly_claims: owner reads own claims; the owner inserts their own claim.
-- Atomicity comes from the primary key (user_id, week_start): a second
-- insert in the same week fails with a unique violation and is treated as
-- a blocked claim (FR-8, AC-8.2/8.3).
create policy "weekly_claims: own rows"
  on weekly_claims for select using (auth.uid() = user_id);
create policy "weekly_claims: owner insert"
  on weekly_claims for insert
  with check (auth.uid() = user_id);
create policy "weekly_claims: staff read"
  on weekly_claims for select
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator')
  ));

-- star_ledger: owner reads own ledger; issuance is staff/server-side later.
create policy "star_ledger: own rows"
  on star_ledger for select using (auth.uid() = user_id);
create policy "star_ledger: staff read"
  on star_ledger for select
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator')
  ));

-- transaction_log: staff only (FR-16). No client write.
create policy "transaction_log: staff read"
  on transaction_log for select
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator')
  ));

-- feature_flags / app_config: readable by everyone (the app needs them),
-- writable by owner/admin only (FR-14, FR-15).
create policy "feature_flags: public read"
  on feature_flags for select using (true);
create policy "feature_flags: staff write"
  on feature_flags for update
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ))
  with check (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ));
create policy "feature_flags: staff insert"
  on feature_flags for insert
  with check (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ));

create policy "app_config: public read"
  on app_config for select using (true);
create policy "app_config: staff write"
  on app_config for update
  using (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ))
  with check (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ));
create policy "app_config: staff insert"
  on app_config for insert
  with check (exists (
    select 1 from profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin')
  ));
