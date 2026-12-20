-- 0003_api_grants.sql — table privileges for anon/authenticated (RLS remains the gate)

grant usage on schema public to anon, authenticated;

-- Public catalog read; staff writes are gated by RLS policies.
grant select on table public.roles to anon, authenticated;

grant select on table public.deck_cards to anon, authenticated;
grant select on table public.spreads to anon, authenticated;
grant select on table public.spread_positions to anon, authenticated;
grant update on table public.deck_cards to authenticated;
grant update on table public.spreads to authenticated;
grant update on table public.spread_positions to authenticated;

grant select on table public.feature_flags to anon, authenticated;
grant insert, update on table public.feature_flags to authenticated;

grant select on table public.app_config to anon, authenticated;
grant insert, update on table public.app_config to authenticated;

-- Own profile only; privileged columns stay non-writable by clients.
grant select on table public.profiles to authenticated;
grant insert (id, display_name, language, theme) on table public.profiles to authenticated;
grant update (display_name, language, theme) on table public.profiles to authenticated;

-- Private user data, gated by per-user RLS policies.
grant select, insert, update, delete on table public.readings to authenticated;
grant select, insert, update, delete on table public.reading_cards to authenticated;
grant select, insert, update, delete on table public.favorites to authenticated;
grant select, insert on table public.orders to authenticated;
grant select, insert on table public.entitlements to authenticated;
grant select, insert on table public.weekly_claims to authenticated;
grant select on table public.star_ledger to authenticated;
grant select on table public.transaction_log to authenticated;

-- Trigger helpers are not client-callable.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.prevent_owner_demotion() from public, anon, authenticated;
