-- AC-11.2: blocked accounts cannot perform protected actions.
-- Blocked users may still read their own profile row so the client can show a
-- readable "account blocked" message on sign-in; every write and staff action
-- is gated on the active-user check below.

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and not p.is_blocked
  );
$$;

revoke all on function public.is_active_user() from public, anon, authenticated;
grant execute on function public.is_active_user() to authenticated;

-- profiles: own read stays open (for the blocked message); own update is gated.
drop policy if exists "profiles: own rows" on public.profiles;
create policy "profiles: own read"
  on public.profiles for select
  using (auth.uid() = id);
create policy "profiles: own update"
  on public.profiles for update
  using (auth.uid() = id and public.is_active_user())
  with check (auth.uid() = id and public.is_active_user());

-- readings
drop policy if exists "readings: own rows" on public.readings;
create policy "readings: own rows"
  on public.readings for all
  using (auth.uid() = user_id and public.is_active_user())
  with check (auth.uid() = user_id and public.is_active_user());
drop policy if exists "readings: staff read" on public.readings;
create policy "readings: staff read"
  on public.readings for select
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator') and not p.is_blocked
  ));

-- reading_cards
drop policy if exists "reading_cards: own reading" on public.reading_cards;
create policy "reading_cards: own reading"
  on public.reading_cards for all
  using (
    public.is_active_user()
    and exists (
      select 1 from public.readings r
      where r.id = reading_id and r.user_id = auth.uid()
    )
  )
  with check (
    public.is_active_user()
    and exists (
      select 1 from public.readings r
      where r.id = reading_id and r.user_id = auth.uid()
    )
  );
drop policy if exists "reading_cards: staff read" on public.reading_cards;
create policy "reading_cards: staff read"
  on public.reading_cards for select
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator') and not p.is_blocked
  ));

-- favorites
drop policy if exists "favorites: own rows" on public.favorites;
create policy "favorites: own rows"
  on public.favorites for all
  using (auth.uid() = user_id and public.is_active_user())
  with check (auth.uid() = user_id and public.is_active_user());

-- orders
drop policy if exists "orders: own rows" on public.orders;
create policy "orders: own rows"
  on public.orders for all
  using (auth.uid() = user_id and public.is_active_user())
  with check (auth.uid() = user_id and public.is_active_user());
drop policy if exists "orders: staff read" on public.orders;
create policy "orders: staff read"
  on public.orders for select
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator') and not p.is_blocked
  ));

-- entitlements
drop policy if exists "entitlements: own rows" on public.entitlements;
create policy "entitlements: own rows"
  on public.entitlements for select
  using (auth.uid() = user_id and public.is_active_user());
drop policy if exists "entitlements: purchase insert" on public.entitlements;
create policy "entitlements: purchase insert"
  on public.entitlements for insert
  with check (
    auth.uid() = user_id
    and public.is_active_user()
    and source = 'purchase'
    and exists (
      select 1 from public.orders o
      where o.user_id = auth.uid()
        and o.spread_key = entitlements.spread_key
        and o.status = 'paid'
    )
  );
drop policy if exists "entitlements: staff read" on public.entitlements;
create policy "entitlements: staff read"
  on public.entitlements for select
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator') and not p.is_blocked
  ));

-- weekly_claims
drop policy if exists "weekly_claims: own rows" on public.weekly_claims;
create policy "weekly_claims: own rows"
  on public.weekly_claims for select
  using (auth.uid() = user_id and public.is_active_user());
drop policy if exists "weekly_claims: owner insert" on public.weekly_claims;
create policy "weekly_claims: owner insert"
  on public.weekly_claims for insert
  with check (auth.uid() = user_id and public.is_active_user());
drop policy if exists "weekly_claims: staff read" on public.weekly_claims;
create policy "weekly_claims: staff read"
  on public.weekly_claims for select
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator') and not p.is_blocked
  ));

-- star_ledger
drop policy if exists "star_ledger: own rows" on public.star_ledger;
create policy "star_ledger: own rows"
  on public.star_ledger for select
  using (auth.uid() = user_id and public.is_active_user());
drop policy if exists "star_ledger: staff read" on public.star_ledger;
create policy "star_ledger: staff read"
  on public.star_ledger for select
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator') and not p.is_blocked
  ));

-- transaction_log
drop policy if exists "transaction_log: staff read" on public.transaction_log;
create policy "transaction_log: staff read"
  on public.transaction_log for select
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin', 'moderator') and not p.is_blocked
  ));

-- staff content/config writes
drop policy if exists "deck_cards: staff update" on public.deck_cards;
create policy "deck_cards: staff update"
  on public.deck_cards for update
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ));

drop policy if exists "spreads: staff update" on public.spreads;
create policy "spreads: staff update"
  on public.spreads for update
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ));

drop policy if exists "spread_positions: staff update" on public.spread_positions;
create policy "spread_positions: staff update"
  on public.spread_positions for update
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ));

drop policy if exists "feature_flags: staff write" on public.feature_flags;
create policy "feature_flags: staff write"
  on public.feature_flags for update
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ));
drop policy if exists "feature_flags: staff insert" on public.feature_flags;
create policy "feature_flags: staff insert"
  on public.feature_flags for insert
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ));

drop policy if exists "app_config: staff write" on public.app_config;
create policy "app_config: staff write"
  on public.app_config for update
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ));
drop policy if exists "app_config: staff insert" on public.app_config;
create policy "app_config: staff insert"
  on public.app_config for insert
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner', 'admin') and not p.is_blocked
  ));
