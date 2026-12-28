-- 0006_stars_admin.sql — admin stars issuance/adjustment RPCs (T-961 draft)
-- Requires the Owner's explicit approval before applying to hosted Supabase.
--
-- Why SECURITY DEFINER is required: profiles.stars_balance is not client-
-- writable, star_ledger has no client insert policy, and transaction_log is
-- read-only to staff. These functions are the narrow server-side gate:
-- they validate auth.uid() against public.profiles.role/is_blocked, pin the
-- search path, lock the target row, reject negative balances, and record both
-- the ledger movement and the transaction log entry in one transaction.

-- 1. Staff (owner/admin) list: profiles with current star balances.
create or replace function public.admin_list_star_profiles()
returns table (
  id uuid,
  display_name text,
  email text,
  role text,
  is_blocked boolean,
  stars_balance integer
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
    p.stars_balance
  from public.profiles p
  left join auth.users u on u.id = p.id
  where exists (
    select 1
    from public.profiles actor
    where actor.id = auth.uid()
      and actor.role in ('owner', 'admin')
      and not actor.is_blocked
  )
  order by p.created_at asc, p.id asc
$$;

-- 2. Atomic stars issue/adjust: updates balance, appends exactly one
-- star_ledger row and one transaction_log row. The actor always comes from
-- auth.uid(), never from the client. Balance can never go below zero.
create or replace function public.admin_change_stars(
  p_user_id uuid,
  p_delta integer,
  p_type text,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid;
  v_actor_role text;
  v_target_role text;
  v_balance integer;
  v_next integer;
  v_reason text;
begin
  v_actor := auth.uid();
  v_reason := btrim(coalesce(p_reason, ''));

  select actor.role
    into v_actor_role
  from public.profiles actor
  where actor.id = v_actor
    and actor.role in ('owner', 'admin')
    and not actor.is_blocked;

  if v_actor_role is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_type is null or p_type not in ('stars_issue', 'stars_adjust') then
    raise exception 'invalid-type' using errcode = '22023';
  end if;

  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000000 then
    raise exception 'invalid-amount' using errcode = '22023';
  end if;

  if p_type = 'stars_issue' and p_delta <= 0 then
    raise exception 'invalid-amount' using errcode = '22023';
  end if;

  if length(v_reason) > 200 then
    raise exception 'invalid-reason' using errcode = '22023';
  end if;

  select target.role, target.stars_balance
    into v_target_role, v_balance
  from public.profiles target
  where target.id = p_user_id
  for update;

  if not found then
    raise exception 'user-not-found' using errcode = 'P0002';
  end if;

  if v_target_role = 'owner' and v_actor_role = 'admin' then
    raise exception 'owner-protected' using errcode = '42501';
  end if;

  v_next := v_balance + p_delta;
  if v_next < 0 then
    raise exception 'insufficient-stars' using errcode = '22023';
  end if;

  update public.profiles
  set stars_balance = v_next
  where id = p_user_id;

  insert into public.star_ledger (user_id, delta, balance_after, reason, created_by)
  values (
    p_user_id,
    p_delta,
    v_next,
    case when v_reason = '' then 'admin-adjustment' else v_reason end,
    v_actor
  );

  insert into public.transaction_log (user_id, type, subject, staff_id, meta)
  values (
    p_user_id,
    p_type,
    case when v_reason = '' then 'stars' else v_reason end,
    v_actor,
    jsonb_build_object(
      'delta', p_delta,
      'balance_after', v_next,
      'reason', v_reason
    )
  );

  return jsonb_build_object(
    'status', 'ok',
    'balance', v_next,
    'delta', p_delta
  );
end;
$$;

-- Only signed-in users may call these RPCs; role checks happen inside each function.
revoke all on function public.admin_list_star_profiles() from public, anon, authenticated;
grant execute on function public.admin_list_star_profiles() to authenticated;

revoke all on function public.admin_change_stars(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.admin_change_stars(uuid, integer, text, text) to authenticated;
