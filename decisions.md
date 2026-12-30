# decisions.md: Decision log

## D-001 Stack: Vite + React + TypeScript + Supabase
- Date: 2026-12-16 | Decided by: agent (approved by Owner: yes)
- Context: The Owner wants a fast, well-optimized site working on any device; hosting is GitHub Pages (static). Accounts across devices and real SQL were chosen.
- Options: 1) Vite + React + TS + Supabase (pros: fast, boring, ideal for static hosting, true SQL+auth; cons: none major for this size) 2) Next.js (pros: SSR, SEO; cons: heavier for GitHub Pages, overkill) 3) Astro (pros: content sites; cons: weaker for an interactive web app).
- Decision: Vite + React + TypeScript + Supabase (PostgreSQL + Auth + RLS).
- Reason: fastest load on phones, simple mental model, fits GitHub Pages, real multi-device accounts and SQL.
- Consequences / revisit when: adding SSR/SEO needs later; payment gateway (Platega) gets integrated.
- Status: active

## D-002 Authentication: email + password via Supabase Auth
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Context: The Owner explicitly wants one account usable from several devices ("вариант B"), rejecting browser-only local storage.
- Options: 1) Supabase accounts (multi-device) 2) local storage only (no multi-device).
- Decision: Supabase Auth, email + password.
- Reason: multi-device login is a must; Supabase gives it with RLS.
- Status: active

## D-003 Payments: demo mode v1, real gateway later
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Context: The Owner already chose a payment service (Platega or equivalent) but has no account/docs yet; prices and subscriptions to be set later.
- Options: 1) demo purchase now, clean gateway interface, connect Platega later 2) connect Platega immediately (blocked: no docs/keys).
- Decision: v1 records demo orders and unlocks entitlements; gateway interface designed so Platega plugs in without redesign.
- Consequences / revisit when: Owner provides Platega docs/API keys, or an alternative service.
- Status: active

## D-004 Admin panel: protected web section, not a local-only tool
- Date: 2026-12-16 | Decided by: Owner (option A) | Approved by: Owner: yes
- Context: Owner wants role hierarchy (owner > admin > moderator/support), stats, manual grants — but they feared secrets leaking from GitHub Pages.
- Options: 1) admin as a protected section of the web app, gated server-side by roles + RLS 2) local-only PC tool (breaks multi-role access).
- Decision: admin is part of the app, invisible to non-staff; protection is server-side (Supabase RLS), not client-side hiding.
- Reason: only server-side rules can really protect a static host; supports multiple staff roles/devices.
- Status: active

## D-005 Free spread: both modes, admin-configurable
- Date: 2026-12-16 | Decided by: Owner ("сделай и то и то") | Approved by: Owner: yes
- Context: "1 free spread per week for registered users"; unclear which type.
- Options: A) spread-of-the-week free for all; B) any spread free once a week per user.
- Decision: support both, configurable in admin; server-side atomic claim.
- Status: active

## D-006 Interpretations: canonical static content first, toggles for later
- Date: 2026-12-16 | Decided by: Owner (option A) | Approved by: Owner: yes
- Context: Where do card meanings come from.
- Options: 1) canonical built-in meanings (offline, no cost) 2) AI-generated (needs API/cost, external).
- Decision: canonical static content in v1; admin can later toggle other interpretation sources (greyed "in development").
- Status: active

## D-007 Deck: classic Rider-Waite 78 cards, extensible model
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Context: which deck and whether to support more.
- Decision: canonical 78-card deck ships; data model (deck field) allows adding others later via admin (greyed).
- Status: active

## D-008 Languages: RU + EN, default RU
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Decision: full RU and EN support, default Russian, persisted per account/device.
- Status: active

## D-009 Token: in-app "stars"
- Date: 2026-12-16 | Decided by: Owner | Approved by: Owner: yes
- Context: internal currency/token to exist from v1; purpose to be decided later.
- Decision: name "stars"; balance + ledger in v1; admin can issue/adjust; spending UI greyed "in development".
- Status: active

## D-010 Spreads initial set
- Date: 2026-12-16 | Decided by: Owner ("да, пока что этого хватит") | Approved by: Owner: yes
- Decision: Card of the Day (1), Single Pull (1), Three-Card past-present-future (3), Horsehoe (7), Celtic Cross (10); list editable in admin later.
- Status: active

## D-011 Audit/edge fixes batch (T-911, T-912)
- Date: 2026-12-18 | Decided by: lead (autopilot C) | Approved by: Owner: pending (in M4 report)
- Context: T-910 audit found adapters omitting `user_id` and an owner-protection trigger that never fires on INSERT.
- Decision: T-911 adds `user_id` to favorites/readings inserts (`4279cbf`); T-912 fixes the predicate to `exists (select 1 from profiles p where p.role = 'owner' and p.id <> new.id)`, adds a `before insert` trigger and partial unique index `profiles_single_owner_idx on profiles (role) where role = 'owner'` (`9f8a408`); `.gitattributes` pins LF so the seed test is stable on Windows.
- Consequence for Owner: updated `0001_init.sql` must be applied when a live Supabase project exists (not applied yet).

## D-012 Stale edge test aligned with T-050
- Date: 2026-12-18 | Decided by: lead | Approved by: Owner: pending (in M4 report)
- Context: `src/ui/edge.test.tsx` (T-900c, written before T-050) expected `/admin` → 404; T-050 deliberately makes `/admin/*` fail-closed 403 for guests (FR-10 / AC-10.3).
- Decision: that one test now asserts guest gets 403 Forbidden and no admin nav; 404 coverage for unknown routes stays. Disclosed to Owner; no other test was edited to pass.
- Status: active

## D-013 Weekly claim('') contract conflict (OPEN — Owner decision needed)
- Date: 2026-12-18 | Decided by: pending Owner | Approved by: Owner: no
- Context: merging T-900b exposed two contradictory tests for the same call WeeklyService.claim(''):
  - T-913 src/api/weekly.validation.test.ts:30-37 expects {status:'error', error:'invalid-spread'} (unknown/empty keys rejected before DB, any mode; mode `spread_of_week` too at line 48-54);
  - T-900b src/api/edge.test.ts:518 expects {status:'blocked', reason:'not-eligible'} (mode `spread_of_week`).
- Options: **A (recommended)** keep T-913 strict whitelist (invalid input → error invalid-spread) and allow fixing the one T-900b assertion; **B** keep T-900b semantics (unknown key → not-eligible) and weaken T-913 tests (in `any_spread` mode garbage keys would be accepted on claim).
- Decision: **A** — strict input validation wins; empty/invalid spread key on claim → `{status:'error', error:'invalid-spread'}`. Updated `src/api/edge.test.ts:518` to expect `invalid-spread` (Owner approved editing that single assertion on 2026-12-19).
- Status: closed (2026-12-19); full suite green.

## D-014 Admin pages wiring without live backend
- Date: 2026-12-18 | Decided by: lead (autopilot C) | Approved by: Owner: pending
- Context: W2 screens completed; app runs as guest (no live Supabase, roles API not wired in main.tsx).
- Decision: AdminSection lazy-loads RolesPage/UsersPage/GrantPage/PricingPage/StatsPage, resolves `currentRole` from optional `roles` prop passed from AppRoutes (same RoleApi as StaffGuard), accepts optional `apis` bundle and `currentUserId` for future live adapters; `/admin/grant` added to nav using `adminGrantTitle`. Pages degrade to localized no-api/unavailable states. 8 wiring tests added (src/ui/admin.test.tsx).
- Consequence: browser check of staff admin pages needs a live staff session/RPC; guest 403 path remains verified. Live adapter wiring needs Owner-approved RPC/policies (profiles own-row, no transaction_log/entitlements grant inserts).
- Status: active
## D-015 CSV export fixture conflict (CLOSED - Owner chose A)
- Date: 2026-12-20 | Decided by: lead | Approved by: Owner: yes (option A, 2026-12-20)
- Context: `src/pages/admin/TransactionsPage.test.tsx:426` uses `entry({ id: 'tx-esc', item: 'a,b "c"\nline', amount: 5 })`. The shared `entry()` helper defaults `currency: 'RUB'`, but the expectation at :430 has an empty currency cell (`,5,,`). The export test at :364 passes `currency: 'RUB'` explicitly and expects `RUB`, so the two cannot both hold.
- Options: **A (recommended)** add `currency: undefined` to the `tx-esc` fixture (likely intended omission in the test data); **B** expect `RUB` in the `tx-esc` CSV row. No legitimate CSV rule can distinguish the two rows by their data.
- Decision: **A** — added `currency: undefined` to the `tx-esc` fixture (`cfbf2ec`); no assertion changed.
- Status: closed (2026-12-20); full suite green.

## D-016 Lint gate without a new dependency (T-915)
- Date: 2026-12-20 | Decided by: lead (autopilot C) | Approved by: Owner: pending
- Context: T-915 asks for a lint script (ESLint or documented decision); adding ESLint would be a new dependency not in `plan.md`.
- Decision: `npm run lint` = `tsc -b` (same strict TypeScript gate as `typecheck`); no linter dependency added. Production build sourcemaps off (`vite.config.ts` `sourcemap: false`). No secrets tracked; `.env*` ignored except `.env.example` (names only).
- SQL policy review closed 2026-12-30 with Owner approval ("4 все сделай закрой старый хвост"): `0002_mvp.sql` revokes `profiles` DELETE from `anon, authenticated`; `0007_blocked_enforcement.sql` gates every staff read/write policy on role (`owner/admin/moderator` for reads, `owner/admin` for writes) and `not is_blocked`. Live hosted review verified: `profiles` table ACL for `authenticated` is SELECT-only (no DELETE/INSERT/UPDATE), column grants only `id`, `display_name`, `language`, `theme`, `admin_prefs`; no anon table grants on private tables; all staff policies match `0007`. Regression test `src/db/profile-delete-guard.test.ts`. No SQL change needed.
- Status: closed (2026-12-30)

## D-017 T-920 review follow-up and release notes
- Date: 2026-12-20 | Decided by: lead (autopilot C) | Approved by: Owner: pending
- Context: independent T-920 review found own-scope gaps in personal Supabase adapters, missing FR-2 profile fields/account display name, spread readings not auto-saved to history (S-3), sign-up profile row creation and `app_config` weekly loader not wired, and a low-impact entitlement error swallowing.
- Decision:
  - Fixed HIGH: `selectReadings`, `selectLedger`, `selectBalance` and `hasEntitlement` now filter by the signed-in `user_id`/`id`; adapter tests/mocks updated with Owner permission (`4f5d0e1`).
  - Fixed MED/LOW in code: `ProfileApi` + display-name edit and profile fields/links on `/profile` (`9a2dd3a`), spread draws auto-save to history when signed in (`9a2dd3a`), no-op transaction mapping cleaned (`4f5d0e1`).
  - Deferred to Owner-approved SQL/live wiring (no SQL or RLS changed): profiles INSERT trigger on sign-up, `app_config` loader for weekly mode config, and live auth/RPC wiring. Existing `0001_init.sql` still needs the pending T-915 policy review. Tri-state entitlement error handling is no longer deferred (fixed code-only in T-955 / D-021).
  - Release gate: T-930 final visual/performance smoke + T-940 docs/tag.
- Status: active

## D-018 Display preferences are client-side per browser (T-950/T-951)
- Date: 2026-12-20 | Decided by: lead (autopilot C) | Approved by: Owner: pending
- Context: the Owner asked for UI/visual settings in the admin panel (home button label, card reveal mode). The static app has no live backend/RPC writable from the browser, and the existing language-switcher mode setting already uses localStorage (`tarolog.langSwitcherMode`).
- Options: **A (chosen)** store display preferences in localStorage (`tarolog.homeLabelMode`, `tarolog.readingRevealMode`) with an admin UI gated by the existing staff role check; settings take effect on the current browser/device and update immediately (header listens for changes). **B** store globally in Supabase `app_config` (would require Owner-approved SQL/RPC and live wiring; not available now).
- Decision: **A** — same device-local pattern as the language switcher mode; defaults preserve current behavior (`home` label, all cards at once). Global admin propagation is deferred until Owner-approved Supabase config/RPC exists (see D-017).
- Status: active

## D-019 T-914 dependency upgrade and happy-dom 21 test storage shim
- Date: 2026-12-20 | Decided by: lead (autopilot C) | Approved by: Owner: yes (T-914 upgrade scope)
- Context: Owner approved T-914. Before upgrade `npm audit` showed 9 vulnerabilities (1 high, 4 critical, 4 moderate) in `react-router`/`react-router-dom`, `happy-dom`, `vitest`/`@vitest/mocker`/`tinypool`, and `esbuild`. Vite 8 pulls Rolldown; Node 24.13.1 and npm 11.8.0 satisfy engine requirements.
- Decision: pin exact versions (remove carets): `react-router-dom` 7.18.8, `vite` 8.4.4, `vitest` 5.1.2, `happy-dom` 21.0.4, `@vitejs/plugin-react` 6.3.1, plus exact versions for all remaining runtime/dev packages; regenerate `package-lock.json`. Result: `npm audit` reports 0 vulnerabilities.
- Compatibility note: happy-dom 21 wraps Storage in a Proxy whose `getOwnPropertyDescriptor`/`deleteProperty` traps prevent `vi.restoreAllMocks()` from restoring `vi.spyOn(window.localStorage, ...)`. Existing i18n tests were not edited. Added test-only facade `scripts/vitest.setup.ts` (wired via `vitest.config.ts` `setupFiles`) that delegates to happy-dom storage while keeping `Storage.prototype` spies functional.
- Environment note: npm 11.8.0 initially omitted optional `@rolldown/binding-win32-x64-msvc` on this Windows machine; explicit `npm install --no-save @rolldown/binding-win32-x64-msvc@1.5.1` fixed the local install. `package-lock.json` contains the optional entry for reproducible installs.
- Verification: 1180 tests / 93 files green; lint/typecheck/build green; headless Edge smoke at 390x844 and 1440x900 (home, history, reading draw, guest admin, dark desktop) with 0 overflow, 0 console errors, 0 failed requests.
- Status: active

## D-020 Auth page wiring and per-browser display controls (T-952..T-954)
- Date: 2026-12-20 | Decided by: lead (autopilot C) | Approved by: Owner: yes (Owner requested the UI/auth changes)
- Context: the Owner asked for a sign-in/sign-up page, admin-configurable theme control (icon / words / slider) and favorites icon (heart / bookmark), a star currency icon, and a cleaner visual design. The repo has no live Supabase project or `.env` yet, and display settings have no writable server config without Owner-approved SQL/RPC.
- Decision:
  - Auth UI is a real `/auth` route backed by the existing `AuthService`; `src/main.tsx` builds it from Vite env (`createAuthServiceFromEnv`). Without env configuration the page shows a clear unavailable state with disabled fields; with env it signs in/up and updates header/profile signed-in state.
  - Extend the D-018 localStorage pattern with `tarolog.themeControlMode` (`icon` default, `words`, `slider`) and `tarolog.favoritesIconMode` (`heart` default, `bookmark`), plus `tarolog-display-prefs-change` for live updates. Admin controls remain staff-gated in `TogglesPage`; no global server propagation yet.
  - Star currency uses the native `⭐` emoji with an Apple Color Emoji-first font stack (no bundled proprietary assets or new dependencies).
  - Visual refresh uses an original inline SVG icon set, light/dark editorial palette, and responsive CSS; no SQL/RLS or transport-layer behavior changed.
- Verification: 1194 tests / 97 files green; lint/typecheck/build green; Edge smoke at 390x844 and 1440x900 (home light/dark, words/slider/bookmark modes, guest auth/profile/favorites/history/consultant, spread detail/draw) with 0 overflow and 0 console/failed-request errors; screenshots `artifacts/redesign-*.png`.
- Status: active

## D-021 Entitlement read errors are surfaced, not treated as "not entitled" (T-955)
- Date: 2026-12-20 | Decided by: lead (autopilot C) | Approved by: Owner: yes (Owner said to continue remaining code work)
- Context: D-017 deferred tri-state entitlement handling; `supabase-purchase.ts` returned `false` on any entitlement select error, which could show a purchase button to an already-entitled user during an outage.
- Decision: `hasEntitlement` throws on select error; `PurchaseService.isUnlocked` propagates the rejection so `SpreadDetail` shows the localized network error with retry (existing T-916 path); `PurchaseService.purchase` catches entitlement read errors and returns `{ status: 'error', error }` without calling the payment gateway.
- Verification: new `src/api/purchase.errors.test.ts` (3 tests; no existing tests edited). Full suite 1197 tests / 98 files green; lint/typecheck/build green. No SQL/RLS, dependencies or UI changes. Commit `b872715`.
- Status: active

## D-022 Live Supabase project wiring and runtime configuration (T-956)
- Date: 2026-12-21 | Decided by: lead (autopilot C) | Approved by: Owner: yes (hosted SQL apply + live project setup approved in chat)
- Context: hosted project `xilcewgfkdoicckiaari` was fresh; local app had only auth wired. T-920/D-017 left the sign-up profile trigger, `app_config` weekly loader and live services for Owner-approved SQL/live wiring.
- Decision:
  - Applied `0001_init.sql`, `seed.sql`, `0002_mvp.sql` and `0003_api_grants.sql` through Supabase CLI. `0002` adds the `security definer` `handle_new_user()` trigger on `auth.users` insert and revokes `profiles` DELETE; `0003` grants public reads on content/config and authenticated write/read scopes needed by RLS. `security definer` is the approved, documented exception for the sign-up trigger.
  - One Supabase client is created at startup (`main.tsx`) to avoid multiple GoTrueClient instances; `RuntimeApp` forwards public/user/admin APIs to `AppRoutes`, creates user-scoped services only after the signed-in session user id, and loads public settings with safe local fallbacks.
  - Weekly/pricing config is not invented at runtime: missing `weekly_spread` keeps weekly unavailable; `NULL` prices hide purchase. These stay Owner decisions on the hosted DB.
- Verification: 1208 tests / 100 files; typecheck/lint/build; guest live browser smoke (mobile/desktop) with settings GET 200; wrong-password sign-in returned expected `Invalid login credentials` (400). Signed-in smoke pending confirmed email user.
- Status: active

## D-023 GitHub Pages deployment via Actions and repository Variables (T-957)
- Date: 2026-12-23 | Decided by: lead (autopilot C; Owner asked to do another task while SMTP is postponed) | Approved by: Owner: no explicit approval requested (planned deployment prep, no hosted changes)
- Context: Tarolog is a static Vite SPA with `base: '/tarolog/'` and no git remote yet. Supabase URL and anon key are build-time values; the anon key is public, but the service-role key must never enter the frontend or repository.
- Decision: add `.github/workflows/deploy.yml` triggered by pushes to `master` and manual dispatch. CI uses Node 24, `npm ci`, lint/typecheck, tests and production build, then uploads `dist` with GitHub Pages Actions. `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` come from GitHub Actions repository Variables and the build fails early if either is missing. Pages source must be set to `GitHub Actions`; repo should be named `tarolog` or Vite `base` must be updated. `HashRouter` needs no SPA rewrite.
- Verification: full suite 1208 tests / 100 files green; lint/typecheck/build green; `dist/index.html` asset URLs are under `/tarolog/`. Actual deployment pending Owner creating/pushing the GitHub repo, enabling Pages Actions, setting repository Variables, and updating Supabase Auth Site/Redirect URLs.
- Status: active

## D-024 Admin RPC for roles/users/grants/stats (T-959)
- Date: 2026-12-23 (draft) / 2026-12-24 (hosted apply) | Decided by: lead (autopilot C; Owner asked to move to a non-email task) | Approved by: Owner: yes (hosted apply approved in chat 2026-12-24 after SQL/scope explanation: "закрывай гештальт дальше")
- Context: T-958 wired live transactions reads, but roles/users/grants/stats admin APIs were blocked by own-row `profiles` RLS (no `email` column, no staff listing), denied grant/`transaction_log` writes, and a `countProfiles` that could only count the caller's row. Static hosting means authorization must be enforced server-side.
- Decision:
  - Add and apply `supabase/migrations/0004_admin_rpc.sql` to hosted `xilcewgfkdoicckiaari` with six `security definer` functions: `admin_list_profiles`, `admin_get_profile`, `admin_update_role`, `admin_update_user_blocked`, `admin_count_profiles`, `admin_grant_spread`. Each documents the security-definer reason, pins `search_path = public`, checks `auth.uid()` against `profiles.role` and `is_blocked`, and has execute revoked from `public`/`anon`/`authenticated` then granted only to `authenticated`.
  - `admin_list_profiles` joins `auth.users` for email; `admin_get_profile` allows own-row reads only for non-blocked users so service role checks return `forbidden`; role/block functions enforce the owner/admin matrix and owner protection in SQL; `admin_count_profiles` excludes `support`; `admin_grant_spread` inserts `entitlements` + `transaction_log` atomically and takes `staff_id`/`granted_by` from `auth.uid()` only (no client staff id).
  - Add new RPC adapters (`supabase-roles-admin-rpc.ts`, `supabase-users-admin-rpc.ts`, `supabase-grants-admin-rpc.ts`, `supabase-stats-admin-rpc.ts`) and wire roles/users/grants/stats into `createAdminApis(client, role, userId)`; `RuntimeApp` passes the signed-in user id as the role-service actor. Existing legacy adapters and their tests stay untouched; `GrantsAdminService` accepts an atomic port in addition to the legacy port.
  - No table grants or RLS policies changed. Hosted migration history now includes 0004. Known separate gaps: actual blocked sign-in enforcement, stars issue/adjust RPC, purchase `transaction_log` writes and a live staff-role browser smoke.
- Verification: 33 new tests across 8 files; full suite 1244 tests / 110 files green; lint/typecheck/build green (existing >500 kB chunk warning only). No existing tests edited. Local code commit `4be89d1`. Hosted apply via `npx supabase db push --remote --yes` applied only `0004_admin_rpc.sql`; migration list matches 0001-0004; anon POST to each RPC returned `401` with code `42501` `permission denied for function ...`, confirming the functions exist and public/anon execute is blocked.
- Status: applied to hosted (2026-12-24); live staff-role browser smoke pending a staff account.

## D-025 Paid-order `transaction_log` trigger draft (T-960)
- Date: 2026-12-24 | Decided by: lead (autopilot C; Owner said "продолжай работу") | Approved by: Owner: yes (2026-12-30, "ну все делай, продолжай работу дальше"; applied hosted same day)
- Context: AC-7.3/AC-16.1 require every demo purchase to be recorded in `transaction_log`, but clients have no INSERT privilege/policy there and the existing purchase flow only inserts `orders` + `entitlements`. A static host cannot safely write the log client-side.
- Decision:
  - Add `supabase/migrations/0005_purchase_transaction_log.sql` (draft 2026-12-24; applied hosted 2026-12-30 — see Hosted apply) with `public.log_purchase_transaction()` as `security definer` and pinned `search_path = public`, executed by an `after insert` trigger on `public.orders` only when `new.status = 'paid'`.
  - The trigger inserts one `transaction_log` row: `user_id = new.user_id`, `type = 'purchase'`, `subject = new.spread_key`, `amount = new.amount`, `currency_code = new.currency_code`, `meta = {order_id, spread_key, idempotency_key}`. The unique `orders.idempotency_key` keeps double-tap to one order, so one paid order produces one log row.
  - Execute on the trigger helper is revoked from `public`, `anon`, `authenticated`; no client write grants or RLS policies change.
- Verification: 4 static SQL contract tests in `src/db/purchase-log-migration.test.ts` (function security/search path, paid-only trigger, log fields, non-callability); full suite 1248 tests / 111 files green; lint/typecheck/build green. No existing tests edited. Code commit `32e62f0`.
- Hosted apply: 2026-12-30 after Owner said "ну все делай, продолжай работу дальше" in response to the list of remaining Owner-approval items; `supabase db push --remote --yes` applied `0005` (first attempt hit a pooler connection error, retry succeeded; `supabase migration list --remote` shows 0005 remote). Live paid-order insert check still pending spread prices (purchase UI hidden while prices are NULL); trigger SQL is covered by static tests and applied.
- Status: applied hosted 2026-12-30.

## D-026 Admin stars issue/adjust RPC draft + UI (T-961)
- Date: 2026-12-24 | Decided by: lead (autopilot C; Owner asked to continue non-email gaps) | Approved by: Owner: yes (2026-12-30, "ну все делай, продолжай работу дальше"; applied hosted same day)
- Context: after the demo purchase log and admin RPC work, staff still had no server-side path to issue or adjust stars: `star_ledger` and `profiles.stars_balance` deny client writes, and admin needs a target profile list with balances. A static host cannot safely update balances from the browser.
- Decision:
  - Add `supabase/migrations/0006_stars_admin.sql` (draft 2026-12-24; applied hosted 2026-12-30 — see Hosted apply) with `admin_list_star_profiles()` and `admin_change_stars(p_user_id uuid, p_delta integer, p_type text, p_reason text default '')`, both `security definer` with pinned `search_path = public`, owner/admin-only actor checks and blocked-actor rejection; execute revoked from `public`/`anon`/`authenticated`, granted only to `authenticated`.
  - `admin_change_stars` accepts `stars_issue` or `stars_adjust`, validates non-zero integer delta up to `1000000` (positive for issue) and reason length <= 200, locks the target profile `for update`, rejects negative resulting balance (`insufficient-stars`) and owner targets (`owner-protected`), then atomically updates `profiles.stars_balance`, inserts a `star_ledger` row with `created_by` and a `transaction_log` row with server-derived `staff_id` and delta/balance/reason metadata.
  - Add `AdminStarsService` (`src/api/admin/starsAdmin.ts`) with role guard, input validation, name/email filtering and mapped errors, `StarsAdminApi`/`AdminStarsDb` ports, `createSupabaseStarsAdminRpcDb` calling the two RPCs, `/admin/stars` `StarsPage` with issue/adjust mode, amount/reason validation and status/error states, plus nav/route/runtime wiring and RU/EN strings. No table grants or RLS policies changed; existing legacy adapters and tests untouched.
- Verification: 6 new test files / 36 new tests (`starsAdmin`, RPC adapter, migration contract, `StarsPage`, admin route, runtime wiring); full suite 1284 tests / 117 files green; lint/typecheck/build green (existing >500 kB chunk warning only); no existing tests edited. Code commit `1e18f69`. One full-suite run hit a pre-existing `ContentPage.test.tsx` timing flake; passed alone and on full rerun.
- Hosted apply: 2026-12-30 after Owner said "ну все делай, продолжай работу дальше"; `supabase db push --remote --yes` applied `0006` (migration list shows 0001-0006 remote). Verified live with the anon key: both RPCs return `401` `42501 permission denied for function` for anon; authenticated non-staff call of `admin_list_star_profiles` returns `200 []` and `admin_change_stars` returns `403 {"code":"42501","message":"forbidden"}`. Real owner/admin stars issue/adjust smoke still needs a staff account.
- Status: applied hosted 2026-12-30; live staff-role browser smoke pending a staff account.

## D-027 Username login with synthetic email; real email linking marked "in development" (T-962)
- Date: 2026-12-29 | Decided by: lead (autopilot C) | Approved by: Owner: yes (Owner requested username login; email linking planned later in settings and marked "in development")
- Context: Supabase Auth requires an email/phone identifier, while the Owner wants users to register and sign in with a username and password only; linking a real email is deferred and should be visibly marked "in development". Hosted GoTrue rejects synthetic domains (`email_address_invalid`) when email confirmation is enabled and tries to send a confirmation mail.
- Options: 1) username mapped to a deterministic internal email `<normalized>@tarolog.local` (no DB schema change, works immediately once confirmation is disabled) 2) separate username table + Edge Function/RPC (more moving parts, deploy dependency) 3) phone/OTP auth (not requested).
- Decision: Option 1. `normalizeUsername` = trim + lowercase; rule `^[a-z0-9_]{3,24}$`; `AUTH_USERNAME_MIN=3`, `AUTH_USERNAME_MAX=24`, `AUTH_USERNAME_EMAIL_DOMAIN='tarolog.local'`; `usernameToEmail` is deterministic. `AuthService` gains `signUpWithUsername`/`signInWithUsername` sharing validation/core with the existing `signUp`/`signIn`, which stay intact for future email linking and existing tests. Passwords keep 6–72 chars. `AuthPage` uses a username field (`autoComplete="username"`, hint) and existing error/confirmation UI; `spec.md` FR-1/FR-2 updated. `ProfilePage` adds an Email row with RU «Привязка в разработке» / EN "Linking in development" (`data-testid="profile-email"`). Existing `profiles.display_name` default is `''`, so the synthetic email is never shown.
- Consequences / revisit when: the hosted Supabase project must keep **Confirm email disabled** (Authentication → Sign In / Providers → Email; disabled 2026-12-30) — otherwise sign-up to `@tarolog.local` returns `email_address_invalid` / needs an unreachable mailbox. When real email linking is added later, changing the auth email would break username login unless a username→user mapping is stored (e.g. `profiles.username` with case-insensitive unique index + lookup RPC/Edge Function) or username is only used for a lookup layer; design that migration before implementing email linking. Existing `@example.com` smoke user remains separate and still logs in by email.
- Verification: new `src/api/auth.username.test.ts` and `src/ui/profile.email.test.tsx`, `src/pages/AuthPage.test.tsx` updated to the username contract; 16 new tests, full suite 1300 tests / 119 files green, lint/typecheck/build green (existing >500 kB chunk warning only); headless Edge 390x844 + 1440x900 `/auth`: field enabled, label/hint, client validation error, wrong-credentials API error `Invalid login credentials` (expected 400), sign-up mode heading, 0 horizontal overflow; screenshots `artifacts/t962-*.png`. No SQL/RLS changes. Code commit `2a5447c`.
- Live enablement (2026-12-30, after Owner said "ну все делай, продолжай работу дальше"): toggled hosted Auth `auth.email.enable_confirmations` from `true` to `false` via a minimal `supabase config push --remote=xilcewgfkdoicckiaari --yes` from a temp config declaring only that key (diff preview showed one update; 10 undeclared remote properties left unchanged). `/auth/v1/settings` now reports `mailer_autoconfirm=true`. Headless Edge live smoke 390x844 + 1440x900 passed: fresh sign-up `smoke_t962_signup` (password not stored in docs) redirected to `#/profile`, profile row created by trigger (`role=user`, `stars_balance=0`, `language=ru`, `theme=system`, `is_blocked=false`, empty `display_name`, auth email `smoke_t962_signup@tarolog.local`); displayed «Привязка в разработке» Email row; display name saved as `Smoke T962` and persisted across reload, sign-out, login with uppercase username `SMOKE_T962_SIGNUP` and desktop viewport; DB row confirmed via user-scoped REST `profiles` read; 0 overflow, 0 console errors; screenshots `artifacts/t962-live-*.png`. Earlier login-only smoke also passed for `smoke_t962_1230` (created by the first signup attempt before its post-signup check hit a transient Node network timeout). Both temp accounts remain in hosted Auth for Owner cleanup.
- Status: active; live username sign-up/sign-in/DB smoke passed 2026-12-30.

## D-028 Blocked-account enforcement via active-user RLS helper + client sign-in guard (T-963, AC-11.2)
- Date: 2026-12-30 | Decided by: lead (autopilot C) | Approved by: Owner: yes (2026-12-30, "ок делай. чо вообщем осталось сделать?" after the proposal)
- Context: `profiles.is_blocked` existed and admin RPC `admin_update_user_blocked` (0004) only stopped blocked staff actors; a blocked user with a valid password could still sign in and keep a session. Supabase's Password Verification auth hook is Teams/Enterprise-only, and directly editing `auth.users.banned_until` from SQL was avoided because postgres grants there are uncertain.
- Decision:
  - Add `supabase/migrations/0007_blocked_enforcement.sql` with `public.is_active_user()`: `stable security definer`, pinned `search_path = public`, returns whether the caller's profile exists and `is_blocked = false`; execute revoked from `public, anon, authenticated` and granted only to `authenticated`.
  - Replace `profiles: own rows` with `profiles: own read` (SELECT own row, no active guard, so a blocked user can read `is_blocked` and see a readable message) and `profiles: own update` (gated on `public.is_active_user()`). Gate all personal policies on `public.is_active_user()` (readings, reading_cards, favorites, orders, entitlements read/purchase insert, weekly_claims read/insert, star_ledger read) and add `not p.is_blocked` to staff policies (content/config writes, staff reads, transaction_log). Admin RPCs from 0004/0006 already reject blocked actors.
  - `AuthService` gains an optional `accountBlocked` gate: after successful sign-in and on `restore()`, a blocked account is signed out, status becomes `signedOut`, and sign-in returns `{ ok:false, blocked:true, error:'account-blocked' }`; gate errors fail open because server RLS is the shield. Live `createAuthService` gate calls `getUser()` then a own-scope `profiles.select('is_blocked').maybeSingle()`. `AuthPage` maps `blocked` to localized `authBlocked` (RU «Аккаунт заблокирован администратором.», EN "Your account has been blocked by an administrator.").
- Consequences: a blocked user cannot sign in through the app and loses any restored session; any session token obtained outside the app gets no protected reads/writes or staff actions via RLS. Sign-up is not gated. "Cannot sign in" is not enforced by GoTrue itself without a server-side Auth hook/ban; revisit if the project moves to a plan/API that supports Auth hooks or if direct-token blocking becomes required. Owner cannot be blocked (unchanged 0004 RPC).
- Verification: targeted TDD red→green for 4 new test files / 14 new tests (static SQL contract, AuthService blocked/restore/fail-open, runtime gate, AuthPage RU message); full suite 1314 tests / 123 files green; lint/typecheck/build green (existing >500 kB chunk warning only); no existing tests edited. Code commit `1c97b56`. Hosted apply 2026-12-30: `supabase db push --remote --yes` applied `0007`; migration list shows 0001–0007 remote. Live checks: anon RPC `is_active_user` → 401 `42501 permission denied`; authenticated smoke user → 200 `true`; own profile select → 200 `is_blocked:false`. Blocked-message browser check mobile 390x844 + desktop 1440x900 with the profile response intercepted as `is_blocked:true`: RU message shown, no navigation to profile, no auth token left; screenshots `artifacts/t963-blocked-*.png`. Real blocked-account live flow still needs a staff account to call `admin_update_user_blocked`.
- Status: active; applied hosted 2026-12-30; real blocked-user live check pending a staff account.

## D-029 Admin settings overlay (interface 1), separate admin theme, subscription plans (T-964)
- Date: 2026-12-30 | Decided by: lead (autopilot C) | Approved by: Owner: yes (reference spec + "поехали")
- Context: Owner wants admin settings in one place as a floating dark overlay like the T3 Code reference, with a gear button, optional redirect mode (`/admin/settings`), interface 1/2 selector plus density presets, a separate admin theme with an optional "one theme for site and admin" sync (per user, persisted in browser and profile), editable subscription plan positions, and usernames shown next to audit/purchase entries.
- Decision:
  - `src/ui/admin/adminPrefs.ts` stores admin prefs in localStorage keys `tarolog.admin.*` (defaults: interface `v1`, density `comfortable`, redirect off, admin theme `dark`, sync off) and syncs the same object to `profiles.admin_prefs` (`0008_admin_prefs.sql`, additive column + `grant update(admin_prefs)`; applied hosted).
  - `AdminSection` applies the admin theme to `<html data-theme>` while mounted and restores the site theme on unmount; when sync is on, site and admin theme share one value via `ThemeProvider`.
  - `SettingsOverlay` (overlay or `/admin/settings` page) has the reference layout (252px sidebar, search, grouped sections, breadcrumbs, right-aligned toggles/selects, Restore defaults, ×). Existing admin pages are reused as panes; General edits display prefs + redirect mode, Appearance edits interface/density/theme/sync. The top nav stays rendered in both interfaces for existing route tests/links.
  - Subscription plans are a JSON list under `app_config` key `subscription_plans` (validated: name <= 60, amount 0..1,000,000, currency RUB/USD/EUR, period month/year/forever, max 20; owner/admin only). No new table yet.
  - Audit usernames are derived in the transactions pane from `usersAdmin.listUsers()` (email local part `<username>@tarolog.local` or display name); `TransactionsPage` accepts an optional `resolveActor` prop.
- Consequences: profile admin prefs require `0008` (applied hosted; sync is best-effort and fails soft). `VITE_BASE`/Vercel: `vite.config.ts` uses base `/` when `process.env.VERCEL` is set, `/tarolog/` otherwise (GitHub Pages unchanged). Admin pages are statically imported by `SettingsOverlay`, so the lazy admin chunk now contains all admin pages (build warning only). Staff account `owner_093wp3` (role owner) exists in hosted Auth; its password was shared in chat and must be changed.
- Verification: 15 new tests in 4 files; full suite 1329/127 green; lint/typecheck/build green; migration 0008 applied hosted. Browser visual check of the overlay, Vercel/GitHub deploy, and live staff flows are still pending.
- Status: active; UI/theme/plans done, deploy + browser check pending.
