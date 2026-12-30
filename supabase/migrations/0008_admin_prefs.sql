-- Admin settings persistence: per-user admin panel preferences (interface
-- variant, density, redirect mode, admin theme, theme sync). Existing own-row
-- update RLS still applies; only the new column is added to client grants.
alter table public.profiles
  add column if not exists admin_prefs jsonb not null default '{}'::jsonb;

grant update (admin_prefs) on table public.profiles to authenticated;
