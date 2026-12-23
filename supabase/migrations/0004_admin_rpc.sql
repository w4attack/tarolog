-- 0004_admin_rpc.sql — admin staff RPCs (T-959 draft)
-- Requires the Owner's explicit approval before applying to hosted Supabase.
--
-- Why SECURITY DEFINER is required: static hosting exposes only the publishable
-- key. RLS intentionally allows a signed-in user to read only their own profile
-- and denies direct client writes to role/is_blocked, grants and transaction
-- logs. These functions are the narrow server-side gate: each one validates
-- auth.uid() against public.profiles.role and is_blocked, pins search_path to
-- public, and is executable only by the authenticated role.

-- 1. Staff list: profiles plus auth.users email. Read-only.
create or replace function public.admin_list_profiles()
returns table (
  id uuid,
  display_name text,
  email text,
  role text,
  is_blocked boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.display_name,
    coalesce(u.email, '') as email,
    p.role,
    p.is_blocked,
    p.created_at
  from public.profiles p
  left join auth.users u on u.id = p.id
  where exists (
    select 1
    from public.profiles actor
    where actor.id = auth.uid()
      and actor.role in ('owner', 'admin', 'moderator', 'support')
      and not actor.is_blocked
  )
  order by p.created_at asc, p.id asc
$$;

-- 2. Staff read of one profile; also lets a non-staff actor read their own row
-- so the service can return `forbidden` instead of a database error.
create or replace function public.admin_get_profile(p_user_id uuid)
returns table (
  id uuid,
  display_name text,
  email text,
  role text,
  is_blocked boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.display_name,
    coalesce(u.email, '') as email,
    p.role,
    p.is_blocked,
    p.created_at
  from public.profiles p
  left join auth.users u on u.id = p.id
  where p.id = p_user_id
    and (
      (p.id = auth.uid() and not p.is_blocked)
      or exists (
        select 1
        from public.profiles actor
        where actor.id = auth.uid()
          and actor.role in ('owner', 'admin', 'moderator', 'support')
          and not actor.is_blocked
      )
    )
$$;

-- 3. Role changes: owner manages admin/moderator/support/user; admin manages
-- regular users only, cannot touch other admins, cannot change own role, and
-- can never assign admin. The owner row is always protected.
create or replace function public.admin_update_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_target_role text;
  v_next_role text;
begin
  v_next_role := btrim(coalesce(p_role, ''));

  select actor.role
    into v_actor_role
  from public.profiles actor
  where actor.id = auth.uid()
    and not actor.is_blocked;

  if v_actor_role is null or v_actor_role not in ('owner', 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_next_role not in ('admin', 'moderator', 'support', 'user') then
    raise exception 'invalid-role' using errcode = '22023';
  end if;

  select target.role
    into v_target_role
  from public.profiles target
  where target.id = p_user_id;

  if not found then
    raise exception 'user-not-found' using errcode = 'P0002';
  end if;

  if v_target_role = 'owner' then
    raise exception 'owner-protected' using errcode = '42501';
  end if;

  if v_actor_role = 'admin' then
    if p_user_id = auth.uid() then
      raise exception 'self-change' using errcode = '42501';
    end if;
    if v_target_role = 'admin' then
      raise exception 'cannot-modify-admin' using errcode = '42501';
    end if;
    if v_next_role = 'admin' then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  end if;

  update public.profiles
  set role = v_next_role
  where id = p_user_id;
end;
$$;

-- 4. Block/unblock: owner manages any non-owner; admin manages regular users
-- only and cannot block themselves. The owner row is always protected.
create or replace function public.admin_update_user_blocked(p_user_id uuid, p_blocked boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_target_role text;
begin
  if p_blocked is null then
    raise exception 'invalid-input' using errcode = '22023';
  end if;

  select actor.role
    into v_actor_role
  from public.profiles actor
  where actor.id = auth.uid()
    and not actor.is_blocked;

  if v_actor_role is null or v_actor_role not in ('owner', 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select target.role
    into v_target_role
  from public.profiles target
  where target.id = p_user_id;

  if not found then
    raise exception 'user-not-found' using errcode = 'P0002';
  end if;

  if v_target_role = 'owner' then
    raise exception 'owner-protected' using errcode = '42501';
  end if;

  if v_actor_role = 'admin' and (p_user_id = auth.uid() or v_target_role <> 'user') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.profiles
  set is_blocked = p_blocked
  where id = p_user_id;
end;
$$;

-- 5. Aggregate count for stats; support is intentionally excluded.
create or replace function public.admin_count_profiles()
returns bigint
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_actor_role text;
  v_count bigint;
begin
  select actor.role
    into v_actor_role
  from public.profiles actor
  where actor.id = auth.uid()
    and not actor.is_blocked;

  if v_actor_role is null or v_actor_role not in ('owner', 'admin', 'moderator') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select count(*)::bigint into v_count from public.profiles;
  return v_count;
end;
$$;

-- 6. Atomic manual grant: entitlement + exactly one transaction_log row in one
-- transaction. staff_id/granted_by come from auth.uid(), never from the client.
create or replace function public.admin_grant_spread(
  p_user_id uuid,
  p_spread_key text,
  p_meta jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid;
  v_actor_role text;
  v_spread_key text;
  v_inserted integer;
begin
  v_actor := auth.uid();
  v_spread_key := btrim(coalesce(p_spread_key, ''));

  select actor.role
    into v_actor_role
  from public.profiles actor
  where actor.id = v_actor
    and not actor.is_blocked;

  if v_actor_role is null or v_actor_role not in ('owner', 'admin', 'moderator', 'support') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles target where target.id = p_user_id) then
    raise exception 'user-not-found' using errcode = 'P0002';
  end if;

  if v_spread_key = '' or not exists (
    select 1 from public.spreads spread where spread.key = v_spread_key
  ) then
    raise exception 'invalid-spread' using errcode = '22023';
  end if;

  if p_meta is not null and jsonb_typeof(p_meta) <> 'object' then
    raise exception 'invalid-input' using errcode = '22023';
  end if;

  perform 1 from public.profiles target where target.id = p_user_id for update;

  if exists (
    select 1
    from public.entitlements e
    where e.user_id = p_user_id
      and e.spread_key = v_spread_key
  ) then
    return jsonb_build_object('status', 'already-unlocked');
  end if;

  insert into public.entitlements (user_id, spread_key, source, granted_by)
  values (p_user_id, v_spread_key, 'grant', v_actor)
  on conflict (user_id, spread_key, source) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    return jsonb_build_object('status', 'already-unlocked');
  end if;

  insert into public.transaction_log (user_id, type, subject, staff_id, meta)
  values (p_user_id, 'grant', v_spread_key, v_actor, coalesce(p_meta, '{}'::jsonb));

  return jsonb_build_object('status', 'granted');
end;
$$;

-- Only signed-in users may call these RPCs; role checks happen inside each function.
revoke all on function public.admin_list_profiles() from public, anon, authenticated;
grant execute on function public.admin_list_profiles() to authenticated;

revoke all on function public.admin_get_profile(uuid) from public, anon, authenticated;
grant execute on function public.admin_get_profile(uuid) to authenticated;

revoke all on function public.admin_update_role(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_update_role(uuid, text) to authenticated;

revoke all on function public.admin_update_user_blocked(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_update_user_blocked(uuid, boolean) to authenticated;

revoke all on function public.admin_count_profiles() from public, anon, authenticated;
grant execute on function public.admin_count_profiles() to authenticated;

revoke all on function public.admin_grant_spread(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.admin_grant_spread(uuid, text, jsonb) to authenticated;
