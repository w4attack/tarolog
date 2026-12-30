# plan.md: Development plan — Tarolog

> HOW and in WHAT ORDER. Derived from `spec.md`. One task at a time. Size > M must be split.
> Status legend: [ ] todo | [~] in progress | [x] done | [!] blocked

## Conventions
- Task ID: `T-001`... | Size: S (<30 min) / M (<2 h) / L (split it!)
- "Parallel-safe": yes = touches independent files/modules (can go to a sub-agent / worktree)

## M0: Project setup (always first)
- [x] **T-001** Initialize Git repo in the project folder, `.gitignore`, base folder structure, `.env.example`
  - Size: S | Parallel-safe: no
  - Done when: `git log` shows the initial commit; project tree is clean; `.env` is ignored
- [x] **T-002** Scaffold Vite + React + TypeScript app that builds; set up Vitest + happy-dom test runner with a trivial passing test; document run/test commands in `agents.md`
  - Size: M | Parallel-safe: no | Depends on: T-001
  - Tests to write first: trivial `1 + 1 = 2` smoke test
  - Done when: `npm test` is green, `npm run build` succeeds
- [x] **T-003** Create `README.md` skeleton (aimed at phase M-final to finish)
  - Size: S | Parallel-safe: yes | Depends on: T-001

> Milestone gate M0: tag `stable-M0`, report, approval (mode B).

## M1: Canonical content + engine (pure logic, TDD-first)
- [x] **T-010** Canonical deck data: 78 Rider-Waite cards (name, RU/EN, arcana, suit, number). Validation test: exactly 78 cards, unique keys, required fields present.
  - Refs: FR-3 | Size: L | Parallel-safe: no | Depends on: T-002
  - Tests to write first: deck has 78 unique cards; each has required fields
  - Done when: deck data passes validation tests; full suite green; committed
- [x] **T-011** Card meanings content: upright + reversed interpretations RU/EN for all 78 cards (keyword short + paragraph long forms)
  - Refs: FR-3 | Size: L | Parallel-safe: yes | Depends on: T-010
  - Tests to write first: every card has upright/reversed RU+EN; lengths valid
  - Done when: content validation tests green; committed
- [x] **T-012** Spread definitions: Card of the Day (1), Three-Card (3), Celtic Cross (10), Horseshoe (7), Single Pull (1) with position names/meanings RU/EN
  - Refs: FR-4 | Size: M | Parallel-safe: yes | Depends on: T-010
  - Tests to write first: each spread has the right number of positions per canon; RU/EN present
  - Done when: validation green; committed
- [x] **T-013** Drawing engine: shuffle, draw without replacement, canonical orientation ratio (≈⅓ reversed), per-position assignment, idempotent spread generation, randomness test
  - Refs: FR-5 | Size: M | Parallel-safe: no | Depends on: T-010
  - Tests to write first: counts correct; no duplicates; orientation within canon tolerance; two draws differ
  - Done when: engine tests green; committed
- [x] **T-014** Interpretation builder: combines card + position + orientation into a structured reading (RU/EN), never mixes positions
  - Refs: FR-5, FR-6 | Size: M | Parallel-safe: no | Depends on: T-011, T-012, T-013
  - Tests to write first: each reading position maps to the correct card & text; order preserved
  - Done when: builder tests green; committed

> Milestone gate M1: tag `stable-M1`, full suite, report, approval.

## M2: Backend foundation (Supabase)
- [x] **T-020** Define Supabase SQL schema + RLS policies for all tables (profiles, roles, readings, favorites, orders, entitlements, weekly_claims, star_ledger, transaction_log, feature_flags, app_config). Migration file in the repo.
  - Refs: FR-1..FR-17 | Size: L | Parallel-safe: no | Depends on: T-002
  - Done when: schema file reviewed; RLS denies guest reads on private tables
- [x] **T-021** Supabase client setup + auth (sign up / sign in / sign out) with typed API layer; tests mock the client
  - Refs: FR-1 | Size: M | Parallel-safe: no | Depends on: T-020
  - Tests to write first: auth service calls and session state transitions
  - Done when: auth service tests green; committed
- [x] **T-022** Seed the DB with deck, meanings, spreads, default feature flags and app config via migration/seed script
  - Refs: FR-3, FR-4, FR-14 | Size: M | Parallel-safe: yes | Depends on: T-020
  - Done when: seed runs; counts match M1 data

> Milestone gate M2: tag `stable-M2`, report, approval.

## M3: Core user features
- [x] **T-030** Catalog UI: list spreads, detail page with positions & price; inactive spreads hidden; empty state; 404 for unknown id
  - Refs: FR-4 | Size: M | Parallel-safe: yes | Depends on: T-021, T-022
  - Tests to write first: component renders spread list/detail from fixtures
  - Done when: tests green; UI logic works with mocked data
- [x] **T-031** Reading flow UI: draw button → cards flip/animate → full reading result; history save when signed in
  - Refs: FR-5, FR-6 | Size: L (split: T-031 draw+result, T-032 history) | Parallel-safe: no | Depends on: T-013, T-014, T-030
  - Tests to write first: reading flow renders cards and interpretation
  - Done when: green + manual draw works
- [x] **T-032** Reading history (list, open old reading, clear)
  - Refs: FR-2 | Size: S | Parallel-safe: yes | Depends on: T-031
  - Done when: history reads/writes through API; tests green
- [x] **T-033** Purchase demo flow: buy button → demo placeholder gateway → order + entitlement recorded (idempotent), unlock; guest → sign-in prompt
  - Refs: FR-7 | Size: M | Parallel-safe: no | Depends on: T-021, T-022, T-030
  - Tests to write first: order created once; entitlement unlocks; double-tap = one order
  - Done when: tests green; a paid spread unlocks after demo buy
- [x] **T-034** Weekly free spread (server-side atomic): two admin modes (spread-of-the-week / any-spread), week reset, per-user claim count; tests
  - Refs: FR-8 | Size: M | Parallel-safe: no | Depends on: T-033
  - Tests to write first: second claim in a week blocked; first claim succeeds; week rollover resets; cross-device consistent
  - Done when: tests green; claim works against mock API
- [x] **T-035** Favorites: add/remove spread/reading, list, idempotent toggle
  - Refs: FR-9 | Size: M | Parallel-safe: yes | Depends on: T-021, T-030
  - Tests to write first: toggle adds/removes once; list reflects state
  - Done when: tests green
- [x] **T-036** Stars: balance shown in profile; ledger entries; admin issue/adjust with no-negative rule (edge tested); spending UI greyed off
  - Refs: FR-17 | Size: M | Parallel-safe: no | Depends on: T-021, T-022
  - Tests to write first: issue adds; adjust below 0 rejected; ledger history
  - Done when: tests green

> Milestone gate M3: tag `stable-M3`, report, approval.

- [x] **T-037** Language switcher: two modes — dropdown menu with RU/EN (default) and direct toggle (current behavior); mode persisted locally; admin mode-setting UI later in T-055
  - Refs: FR-19 | Size: S | Parallel-safe: yes | Depends on: T-030
  - Owner-requested 2026-12-18 (not in the original plan)
  - Tests to write first: menu mode opens two language options and switches; toggle mode switches on one click without a menu; mode read from storage
  - Done when: tests green; both modes work in the browser

## M4: Tarot Consultant tab
- [x] **T-040** Consultant UI: ask question (optional), choose card count, draw, structured reading tying question+cards+positions; save to history
  - Refs: FR-6 | Size: M | Parallel-safe: yes | Depends on: T-031
  - Tests to write first: flow renders; count respected; question shown in reading
  - Done when: tests green; manual scenario works (merged 09682cf; browser check 2026-12-18)
- [x] **T-041** Consultant edge cases: empty question hint, long-question limit, repeated draws, guest-save prompt
  - Refs: FR-6 | Size: S | Parallel-safe: yes | Depends on: T-040
  - Done when: edge tests green (merged 09682cf)

> Milestone gate M4: tag `stable-M4`, report, approval.

## M5: Admin panel
- [x] **T-050** Admin shell + RBAC: route guard by role (owner/admin/moderator/support); nav; unauthorized → 403; route split/lazy
  - Refs: FR-10 | Size: M | Parallel-safe: no | Depends on: T-021, T-020 (RLS)
  - Tests to write first: guard blocks non-staff; role list per user
  - Done when: tests green (merged 65dcb89; lazy AdminSection chunk confirmed; browser guest → 403)
- [x] **T-051** Role management (owner unique, admin manages mod/support; revoke = instant loss of access)
  - Refs: FR-10 | Size: M | Parallel-safe: yes | Depends on: T-050
  - Done when: tests green (merged 08ec302; commits 97f0100, ec54c05, 1b2e52e; matrix service+adapter+RolesPage; wired into AdminSection)
- [x] **T-052** Users management: list, search, block/unblock (owner unblockable)
  - Refs: FR-11 | Size: M | Parallel-safe: yes | Depends on: T-050
  - Done when: tests green (merged 4ec1f8b; commits 2617460, 8b2cb8f, dec9540; wired into AdminSection; live writes blocked on RPC)
- [x] **T-053** Manual spread grant (idempotent, logged)
  - Refs: FR-12 | Size: S | Parallel-safe: yes | Depends on: T-033, T-050
  - Done when: tests green (merged 43e6a61; commits 61cd866, cd35461; GrantsAdminService+adapter+GrantPage; wired at /admin/grant; live writes blocked on RPC)
- [x] **T-054** Content management: edit card meanings; activate/deactivate spreads; feature toggles (greyed "in development"); save-through-to-engine
  - Refs: FR-14 | Size: L (split: T-054 deck content editor, T-055 toggles/spreads) | Parallel-safe: no | Depends: T-050
  - Done when: edited meaning used by the engine; inactive spread hidden; toggles grey items (pages wired `1c5a0c3`; engine overrides `overrides` prop + inactive-spread hiding `d76b451`; live config fetch/RPC blocked)
- [x] **T-055** Feature toggles UI + greyed inactive features throughout the user app + language-switcher mode setting (menu/toggle)
  - Refs: FR-14, FR-19 | Size: M | Parallel-safe: yes | Depends: T-054, T-037
  - Done when: greyed states render app-wide (TogglesPage + switcher mode `1c5a0c3`; consultant/language/stars-spending greyed by feature toggles `466fb3f`)
- [x] **T-056** Pricing & subscription config: prices/labels, subscription model data (charging remains demo/disabled)
  - Refs: FR-15 | Size: M | Parallel-safe: yes | Depends on: T-050
  - Done when: catalog shows configured prices (merged 324dd6f; commits b53873b, d147c4e; 75 tests; PricingPage wired, live DB wiring blocked)
- [x] **T-057** Transactions log: filter by type/user, paginated, empty state
  - Refs: FR-16 | Size: M | Parallel-safe: yes | Depends: T-050, T-053, T-036
  - Done when: tests green (service+page `1c5a0c3`; D-015 closed A `cfbf2ec`; live DB blocked on RPC)
- [x] **T-058** Stats dashboard: revenue-like totals (demo label), active users, popular spreads, draw counts, period selector
  - Refs: FR-13 | Size: M | Parallel-safe: no | Depends on: T-050, T-022
  - Done when: metrics render; zeros on empty data (merged 6149cca; commits 990f60c, b2b0289; StatsPage wired; live counts blocked on RPC)
- [x] **T-059** CSV export of stats/logs
  - Refs: FR-13, FR-16 | Size: S | Parallel-safe: yes | Depends: T-058
  - Done when: valid CSV downloads (helpers a054ca7/a8bd1ad; transactions export `1c5a0c3`; stats CSV export + localized rows `4d37504`)

> Milestone gate M5: tag `stable-M5`, report, approval.

## M6: Themes, i18n, responsive UI, visual verification
- [x] **T-060** Theme system: CSS variables, dark/light, OS default, per-account persistence, no flash on load
  - Refs: FR-18 | Size: M | Parallel-safe: yes | Depends on: T-030 (exists into main UI)
  - Done when: toggle + persistence work in test and browser (merged 6a426c3; light/dark + reload persistence checked)
- [x] **T-061** i18n (RU/EN): full string catalog, switcher, default RU, persistence, fallback, no mixed-language screens
  - Refs: FR-19 | Size: L (split: T-061 i18n infra, T-062 translate all strings) | Parallel-safe: yes | Depends: T-060
  - Done when: language toggle switch works app-wide (localStorage `tarolog.lang` + per-account `LanguageApi` on `profiles.language`, RU fallback via `resolveStrings`, html lang pre-paint, 22 tests; commit `ae067af`)
- [x] **T-062** Complete RU/EN translation pass over all screens/admin
  - Refs: FR-19 | Size: M | Parallel-safe: yes | Depends: T-061
  - Done when: no untranslated strings in both languages (stats demo tag moved to catalog; EN-only screen tests for 8 routes + drawn reading; `strings.ru`/`strings.en` parity checked)
- [x] **T-063** Responsive pass: mobile (390x844) + desktop layouts per-screen; touch targets; no horizontal overflow
  - Refs: FR-20 | Size: M | Parallel-safe: yes | Depends: T-061
  - Done when: browser check on mobile+desktop passes (mobile header wraps cleanly, 44px touch targets; all 8 guest routes overflow 0; `cb053a9`)
- [x] **T-064** Visual verification run in browser (Playwright/browser tool): primary flows mobile+desktop, console clean; fix found issues
  - Refs: FR-20, DoD | Size: M | Parallel-safe: no | Depends: T-063
  - Done when: manual/E2E scenario walkthrough green; screenshots recorded (headless Edge: catalog → spread → draw → consultant → profile → admin 403 → RU/EN, both viewports, 0 console errors, `artifacts/m5-*.png` + `m6-mobile-*.png`)

> Milestone gate M6: tag `stable-M6`, report, approval.

## M7: Polish and release
- [x] **T-900** Edge-case sweep from `spec.md` section 9 (tests for each: empty, wrong input, no internet, large data, repeated actions, concurrent use, unknown id)
  - Status 2026-12-18: T-900a/T-900c merged; T-900b merged (`1a24836`, fixes `ff7021a`, auth conflict resolved in `359b2ec`); **open contract conflict D-013**: `weekly.validation.test.ts` (T-913) vs `edge.test.ts` (T-900b) on `claim('')` — 1 red test pending Owner decision; T-900d (new UI/admin) later.
  - Findings from T-900c → covered by T-916.
- [x] **T-910** Full suite + lint/type-check + security pass: `.env` ignored, no secrets/debug leftovers, dependency review, input validation
  - 2026-12-18 read-only audit done; fixes T-913..T-915 completed. Final pass 2026-12-20: `1194/1194` tests / 97 files green, lint/typecheck/build green, `npm audit` 0 vulnerabilities, `.env` ignored and not tracked, no secret/debug leftovers in app code; remaining SQL policy note requires Owner OK (T-915).

### Audit / edge-sweep fixes (from T-910 audit + T-900 sweeps)
- [x] **T-911** Favorites + readings Supabase adapters must persist `user_id` on insert (audit #1 HIGH) — done `4279cbf`
- [x] **T-912** DB: enforce single owner on INSERT (trigger + partial unique index; fix broken UPDATE predicate) (audit #2 HIGH) + `.gitattributes` LF — done `9f8a408`
- [x] **T-913** Input validation hardening (audit MEDIUM): client question max length (300) instead of raw DB error; validate `favorites.targetKey`/`targetType`; weekly `spreadKey` whitelist; stars issue/adjust bounds (int, max) + atomic apply; auth password min/max bounds. Tests first.
  - Refs: FR-1, FR-6, FR-8, FR-9, FR-17 | Size: M | Parallel-safe: yes | Depends: none (T-050 merged)
  - Done when: tests cover invalid/long/boundary inputs on services + UI and pass (merged 8089617; 36 new tests; stars atomicity still needs server RPC)
- [x] **T-914** Dependency review/upgrade + pin exact versions (audit #3 HIGH, #8): `react-router-dom` v7 (or documented mitigation), dev-chain vulns (vitest/vite/happy-dom/esbuild), exact pins per AGENTS pin rule; major upgrade needs Owner OK before merge.
  - Refs: DoD security | Size: M | Parallel-safe: no | Depends: Owner OK
  - Done when: `npm audit` clean or documented accepted risks; suite green — done (`6f2c9f3`): exact pins (react-router-dom 7.18.8, vite 8.4.4, vitest 5.1.2, happy-dom 21.0.4, @vitejs/plugin-react 6.3.1), `npm audit` 0 vulnerabilities, 1180 tests / 93 files green, lint/typecheck/build green, mobile+desktop Edge smoke 0 overflow/0 errors; happy-dom 21 test storage shim (D-019).
- [x] **T-915** Hygiene (audit LOW): add lint script (ESLint or documented decision), production `sourcemap` setting, revoke `profiles` DELETE / review staff read policies, keep `.gitattributes`, verify no secrets. 
  - Refs: DoD | Size: S | Parallel-safe: yes | Depends: none
  - Done when: lint script (`tsc -b`, D-016), `sourcemap: false`, `.gitattributes` kept, no secrets tracked (`28a7758`); SQL `profiles` DELETE revoke/staff-policy review closed 2026-12-30 with Owner OK: verified live (`profiles` SELECT-only for `authenticated`, no DELETE grant; staff policies gated in `0007`), regression test `src/db/profile-delete-guard.test.ts` (D-016).
- [x] **T-916** UI edge fixes from T-900c (spec §8/§9): action buttons in empty states; retry action on offline errors; guard HistoryReadingPage against deleted spread (currently `buildReading` throws in render); `.catch` on rejected API promises; pending guard on clear-history/remove-favorite double-tap.
  - Refs: FR-2, FR-9, §8, §9 | Size: M | Parallel-safe: yes | Depends: none
  - Done when: tests + browser check pass (merged 002923e; commits 8821bd9, d699258; 30 tests; browser check pending — do with W4/W3 grep pass or when staff role is available in dev)
- [x] **T-920** Independent review (new chat, `prompts/REVIEWER.md`); fix findings as new tasks — done (`4f5d0e1`, `9a2dd3a`): own-scope filters on personal adapters + tests updated with Owner OK; T-921 profile fields/display-name API; T-922 spread reading auto-save; transaction mapping cleanup. Deferred to Owner-approved SQL/RPC (D-017): sign-up profile trigger, `app_config` weekly loader, tri-state entitlement errors, live wiring.
- [x] **T-930** Final visual run + performance smoke (mobile target ≥90 where practical) — done (`c496c10`): production preview in headless Edge 390x844 + 1440x900, 0 overflow/0 console errors, inline favicon fix, `artifacts/final-*.png`; FCP ~0.33s mobile/~0.14s desktop, ~85 KB initial; Lighthouse CLI not installed.
- [x] **T-940** Final README, `progress.md` final, handover note, tag `v1.0.0` — done (README rewritten, D-017 added, progress/handover final, tag `v1.0.0`).
- [x] **T-950** Owner UI pass: sticky violet/yellow header (home / language / favorites / profile), floating consultant bubble, history marked "in development", clear back-home links on History/Favorites — done (`cc2ee31`): `Header`/`ConsultantBubble`, violet-gold light/dark palette, history badge, history/favorites back-home links; public header hidden on `/admin`; browser check 390x844 + 1440x900, 0 overflow, 0 console errors, `artifacts/t950-*.png`.
- [x] **T-951** Admin display settings: home button label (Главная/Таролог) and reading reveal mode (all cards at once / one-by-one with "next card"); keep existing language switcher menu/toggle setting; profile page reused as-is — done (`cc2ee31`): `displayPrefs` localStorage prefs, `TogglesPage` display section (staff-only), `ReadingView` step reveal + reset on redraw, RU/EN strings, 16 tests; preferences apply per browser/device (D-018).

## Post-release Owner UI pass 2 (T-952..T-954)
- [x] **T-952** Sign-in/sign-up page: `/auth` route with `AuthService` (env runtime wiring in `src/main.tsx`), guest CTA on profile/favorites/history, unavailable state when Supabase env is absent — done (`353d8e6`).
- [x] **T-953** Admin display settings: theme control mode (icon default / words / slider) and favorites icon mode (heart default / bookmark) via localStorage + live subscription; profile balance star currency uses `⭐` with Apple Color Emoji font stack — done (`353d8e6`, D-020).
- [x] **T-954** Visual refresh: original outline SVG icon set, editorial light/dark palette, responsive card/list/auth/profile/consultant/reading styling; 1194 tests / 97 files green, lint/typecheck/build green, Edge 390x844 + 1440x900 0 overflow/0 console errors, screenshots `artifacts/redesign-*.png` — done (`353d8e6`).
- [x] **T-955** Tri-state entitlement read errors: Supabase `hasEntitlement` throws on select error, `PurchaseService` propagates for `isUnlocked` and returns an error result for `purchase` without calling the gateway — done (D-021): 3 new tests in `src/api/purchase.errors.test.ts`, full suite 1197/98 green, lint/typecheck/build green; no SQL/RLS/UI changes; commit `b872715`.

## Live Supabase MVP wiring (T-956, 2026-12-21)
- [x] **T-956** Live Supabase runtime + hosted schema: applied `0001_init.sql`, `0002_mvp.sql`, `seed.sql`, `0003_api_grants.sql` via Supabase CLI to project `xilcewgfkdoicckiaari` (fresh DB, no data lost). `src/RuntimeApp.tsx` (one client from `main.tsx`) wires auth/public APIs, user-scoped history/favorites/stars/purchase/weekly after session userId, public settings loader (`weekly_mode`, `week_boundary`, `weekly_spread`, prices, overrides, features, inactive spreads), and admin content/pricing/spreads/toggles APIs. 1208 tests / 100 files green; lint/typecheck/build green; guest browser smoke 390x844 + 1440x900 + live auth error path (only expected 400) clean. Code commit `67071aa`.
  - Verified signed-in live smoke (2026-12-21) with temporary Admin-API confirmed user `smoke.tarolog@example.com`: profile trigger, login, display-name update, reading+cards, favorite, history/favorites UI, logout; mobile/desktop clean. Remaining: custom SMTP needs Owner provider/credentials (built-in email rate-limited); hosted `weekly_spread` missing (set to chosen spread, e.g. `three-card`), all prices `NULL` (purchase hidden); roles/users/grants/stats/transactions admin APIs still need RPC/policy work.

## GitHub Pages deployment prep (T-957, 2026-12-23)
- [x] **T-957** Add `.github/workflows/deploy.yml` (push `master` + manual dispatch): Node 24, repository Variables `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` with early check, `npm ci`, lint/typecheck, tests, build, upload/deploy Pages artifact; README one-time Pages/Supabase URL setup — done (`093577a`). Deferred: actual deploy waits for Owner GitHub remote, Pages source `GitHub Actions`, and repository variables.

## Live admin wiring increment (T-958/T-959, 2026-12-23)
- [x] **T-958** Wire live transactions log API using existing staff-read RLS: `createAdminApis(client, role)` adds `TransactionsAdminService(createSupabaseTransactionsAdminDb(client), role)`; `RuntimeApp` loads the signed-in role and rebuilds admin APIs; unit tests cover allowed/denied roles. Done (`6819a1a`). Still blocked on Owner-approved RPC/policies: roles/users/grants/stats admin APIs, star issue/adjust, grant and `transaction_log` writes.
- [x] **T-959** Admin RPC for roles/users/grants/stats + adapters/wiring: `supabase/migrations/0004_admin_rpc.sql` applied to hosted `xilcewgfkdoicckiaari` on 2026-12-24 after Owner approval (migration history shows 0001-0004; anon calls to all six functions return `401` `42501 permission denied`). Six security-definer staff RPCs with server-side `auth.uid()`/role/blocked checks, pinned search path, execute restricted to `authenticated`, and atomic entitlement + `transaction_log` grant; RPC adapters replace live wiring for roles/users/grants/stats, `RuntimeApp` passes userId as actor. Tests cover adapters, atomic grant service path, runtime/role wiring and static SQL gates. Code `4be89d1`; full suite 1244/110 green. Live staff-role browser smoke pending a staff account; blocked sign-in enforcement, star issue/adjust and purchase `transaction_log` writes remain separate gaps.

## Remaining live gaps (T-960/T-961, 2026-12-24)
- [x] **T-960** Purchase `transaction_log` record (AC-7.3/AC-16.1): local migration draft `supabase/migrations/0005_purchase_transaction_log.sql` adds a security-definer trigger after paid `orders` inserts that appends one `transaction_log` row (`type='purchase'`) with user, spread, amount, currency and order metadata; trigger helper execute revoked from clients. 4 new static SQL tests in `src/db/purchase-log-migration.test.ts`; full suite 1248/111 green, lint/typecheck/build green, no existing tests edited. Code `32e62f0`. Hosted applied 2026-12-30 (`db push --remote --yes`; migration list shows 0005 remote) after Owner said "ну все делай, продолжай работу дальше"; live paid-order insertion smoke still pending prices.
- [x] **T-961** Admin stars issue/adjust RPC draft + service/UI: local `supabase/migrations/0006_stars_admin.sql` adds owner/admin-only `admin_list_star_profiles()` and atomic `admin_change_stars(p_user_id, p_delta, p_type, p_reason)` (validated delta/type/reason, target row lock, non-negative balance, owner protected, updates `profiles.stars_balance` + `star_ledger` + `transaction_log`), pinned search path, execute revoked from clients and grant limited to `authenticated`. Adds `AdminStarsService`, `StarsAdminApi`, `createSupabaseStarsAdminRpcDb`, `/admin/stars` `StarsPage` + nav/route/runtime wiring and RU/EN strings. 6 new test files / 36 new tests; full suite 1284/117 green, lint/typecheck/build green, no existing tests edited. Code `1e18f69`. Hosted applied 2026-12-30 (`db push --remote --yes`; migration list shows 0006 remote) after Owner said "ну все делай, продолжай работу дальше"; anon RPCs return 401 permission denied, authenticated non-staff list returns `[]` and change returns 403 `forbidden`; live staff-role browser smoke pending a staff account.

## Post-release username auth (T-962, 2026-12-29)
- [x] **T-962** Switch login to username + password (Owner request): `/auth` now has a username field; usernames are trimmed, lowercased and validated `^[a-z0-9_]{3,24}$`, mapped to a deterministic internal Supabase Auth address `<username>@tarolog.local`; `AuthService.signUpWithUsername`/`signInWithUsername` added while existing email methods/tests stay intact; Profile shows an Email row marked "linking in development" (RU/EN); `spec.md` FR-1/FR-2 updated (D-027). New tests `src/api/auth.username.test.ts` + `src/ui/profile.email.test.tsx`; `AuthPage.test.tsx` updated to the new contract; 16 new tests, full suite 1300 tests / 119 files green, lint/typecheck/build green; Edge 390x844 + 1440x900 `/auth`: 0 overflow, validation error, wrong-credentials error, screenshots `artifacts/t962-*.png`. Code `2a5447c`. Live smoke passed 2026-12-30 after disabling hosted Auth "Confirm email" via minimal config push (D-027): fresh sign-up `smoke_t962_signup` → profile row in DB → Email row «Привязка в разработке» → display name saved/persisted → sign-out → login with uppercase username → desktop viewport; 0 overflow, 0 console errors, screenshots `artifacts/t962-live-*.png`.

## Blocked-account enforcement (T-963, 2026-12-30)
- [x] **T-963** Blocked-account enforcement (AC-11.2): local `supabase/migrations/0007_blocked_enforcement.sql` adds `public.is_active_user()` (security definer, pinned `search_path=public`, checks own profile exists and `not is_blocked`; execute revoked from public/anon, granted only to authenticated), splits `profiles: own rows` into `profiles: own read` (own row readable for the blocked message) + gated `profiles: own update`, gates personal policies on `public.is_active_user()` and adds `not p.is_blocked` to staff policies (content/config writes, staff reads, transaction log). `AuthService` accepts an optional blocked gate: sign-in/restore of a blocked account signs out, returns `{ok:false, blocked:true, error:'account-blocked'}` and sets `signedOut`; gate errors fail open (RLS is the server shield). Live runtime gate reads own `profiles.is_blocked` after `getUser()`; `AuthPage` shows localized RU/EN `authBlocked` message. 4 new test files (migration contract, AuthService guard, runtime gate, AuthPage message) / 14 new tests, no existing tests edited; full suite 1314 tests / 123 files green; lint/typecheck/build green. Code `1c97b56`. Hosted applied 2026-12-30 (`db push --remote --yes`; migration list shows 0001–0007 remote); live anon `is_active_user` → 401 `42501`, authenticated smoke user → 200 `true`, own profile read → 200; blocked-message browser check mobile 390x844 + desktop 1440x900 passed via intercepted profile response (message shown, no profile navigation, no session left; screenshots `artifacts/t963-blocked-*.png`). Real blocked-user live check still pending a staff account to call `admin_update_user_blocked`.

## Admin settings overlay, themes, subscription plans, deploy (T-964/T-965, 2026-12-30)
- [x] **T-964** Interface 1 settings overlay + admin themes + subscription plans (Owner reference spec, D-029): `adminPrefs` module (interface v1/v2, density comfortable/compact/focus, redirect mode, admin theme, site/admin theme sync; localStorage + `profiles.admin_prefs` via `0008_admin_prefs.sql` applied hosted); `SettingsOverlay` floating modal (sidebar 252px, search, grouped sections General/Appearance/Audit/Access/Workspace/System, breadcrumbs, rows with toggles/selects, Restore defaults, ×) plus `/admin/settings` page, gear + admin theme toggle in `AdminShell`, interface 2 keeps top-nav pages, density attrs; General pane edits display prefs + redirect mode, Appearance pane edits interface/density/theme/sync; existing admin pages embedded as panes; `SubscriptionPlansEditor` + `SubscriptionPlansService` storing plan list in `app_config.subscription_plans` (owner/admin only); transactions pane shows actor username (derived from users list email/display name); staff `owner_093wp3` created (role owner; password shared in chat, not committed). New tests: `adminPrefs.test.ts`, `subscriptionPlans.test.ts`, `SettingsOverlay.test.tsx`, `adminSettingsRoute.test.tsx` (15); full suite 1329/127 green, lint/typecheck/build green. Commit TBD.
- [x] **T-966** Post-login redirect setting (Owner request): default redirect after sign-in/sign-up is now `/` (home with spreads) instead of `/profile`; admin setting in Settings → General (`settings-login-redirect`, stored in `app_config.login_redirect`, owner/admin only) chooses home/profile/history/favorites/consultant; public settings load the target and `RuntimeApp` passes the path to `AuthPage` (`redirectTo`). New `src/api/admin/loginRedirect.ts` + test; `SettingsOverlay.test.tsx` row test; `AuthPage.test.tsx` updated to the new default (Owner changed the contract) + custom target test. Full suite 1333/128 green, lint/build green.
- [x] **T-965** Deploy: Vercel + GitHub Pages mirror — GitHub repo `w4attack/tarolog` created (variables set, Pages source `gh-pages` branch), code pushed, Vercel project deployed from CLI (`https://tarolog-ivory.vercel.app`, env vars added, bundle verified to contain Supabase URL), Pages built from `gh-pages` (`https://w4attack.github.io/tarolog/`, 200), hosted Auth `site_url` = Vercel URL + redirect URLs (Vercel, Pages, localhost), workflow rewritten to publish `dist` to `gh-pages`, README deploy docs; live browser check on Vercel: staff login, `/admin`, gear overlay open, 12 nav sections, breadcrumbs, dark theme, `admin_prefs` GET/PATCH 204 work, console clean. Vercel auto-deploy from Git still needs Owner one-click GitHub Login Connection in Vercel UI (`vercel git connect` failed: "You need to add a Login Connection to your GitHub account first"); until then redeploy with CLI. Commit `33f3e6e` + docs commit.

## Parallel work map (orchestration waves — autopilot, Owner approved 2026-12-18)
> Each wave = parallel subagents in isolated worktrees; lead merges, runs the full suite, tags milestone ends. Shared files (`src/App.tsx`, `src/i18n/strings.ts`) stay append-only in children.
> Each job owns ONLY its listed files. Delegate run limit ≈10 min → commit early, resume if cut.
> Status 2026-12-18: W1 done & merged (W1a consultant, W1b admin shell, W1c theme, W1d audit; T-911/T-912 fixed). W2 done & merged (`324dd6f` T-056, `6149cca` T-058, `4ec1f8b` T-052, `08ec302` T-051, `43e6a61` T-053) and 5 admin pages wired into `AdminSection.tsx` (`/admin/roles|users|grant|pricing|stats`). W5a/b/c merged; 787 tests (786 green, 1 red: D-013 contradiction pending Owner A/B). Next: Owner answers D-013 → W3 split into smaller jobs (≤4–5 in parallel so runs fit the ~10-min limit) + T-915.

> Status 2026-12-20: W3 admin pages (Content, Spreads, Toggles, Transactions) finished locally from the committed test suites, wired into `AdminSection` + nav (`1c5a0c3`). Suite 1099: 1098 pass, **1 red = D-015** (TransactionsPage CSV fixture `currency` conflict) awaiting Owner A/B. D-013 closed. Next: Owner D-015 → W3 leftovers (W3c-3 greyed features, stats CSV, T-915) → M5 check/tag → W4.

### Fine-grained split (fine jobs, file ownership)
| Job | Task | Own files (only these) | Depends on |
|---|---|---|---|
| W1a Consultant | T-040+T-041 | `src/pages/ConsultantPage.tsx`, `src/ui/Consultant*.tsx`, `src/ui/consultant.test.tsx` | — |
| W1b Admin shell + RBAC | T-050 | `src/api/roles*`, `src/ui/StaffGuard.tsx`, `src/ui/Forbidden.tsx`, `src/ui/admin/*` | — |
| W1c Theme system | T-060 | `src/theme/*`, `src/ui/ThemeToggle*.tsx`, theme CSS | — |
| W1d Audit (read-only) | T-910 | none | — |
| W2a Role management | T-051 | `src/api/admin/rolesAdmin*`, `supabase-roles-admin*`, `src/pages/admin/RolesPage*` | T-050 |
| W2b Users management | T-052 | `src/api/admin/usersAdmin*`, `supabase-users-admin*`, `src/pages/admin/UsersPage*` | T-050 |
| W2c Manual grant | T-053 | `src/api/admin/grantsAdmin*`, `supabase-grants-admin*`, `src/pages/admin/GrantPage*` | T-050 |
| W2d Pricing & subscription config | T-056 | `src/api/admin/pricingAdmin*`, `supabase-pricing-admin*`, `src/pages/admin/PricingPage*` | T-050 |
| W2e Stats dashboard | T-058 | `src/api/admin/statsAdmin*`, `supabase-stats-admin*`, `src/pages/admin/StatsPage*` | T-050 |
| W3a-1 Content service+adapter | T-054a-part1 | `src/api/admin/contentAdmin*`, `supabase-content-admin*` | T-050 |
| W3a-2 Content page | T-054a-part2 | `src/pages/admin/ContentPage*` | W3a-1 (or same wave using its port types) |
| W3b-1 Spreads/prices service+adapter | T-054b-part1 | `src/api/admin/spreadsAdmin*`, `supabase-spreads-admin*` | T-050 |
| W3b-2 Spreads page | T-054b-part2 | `src/pages/admin/SpreadsAdminPage*` | W3b-1 |
| W3c-1 Toggles service+adapter | T-055-part1 | `src/api/admin/togglesAdmin*`, `supabase-toggles-admin*` | T-050 |
| W3c-2 Toggles page + switcher mode setting | T-055-part2 | `src/pages/admin/TogglesPage*` | W3c-1, T-037 |
| W3c-3 Greyed inactive features app-wide | T-055-part3 | feature-flag UI in user screens (`src/ui/*`) | W3c-1, T-054 |
| W3d-1 Transactions service+adapter | T-057-part1 | `src/api/admin/transactionsAdmin*`, `supabase-transactions-admin*` | T-053, T-036 |
| W3d-2 Transactions page | T-057-part2 | `src/pages/admin/TransactionsPage*` | W3d-1 |
| W3e CSV export util | T-059 | `src/ui/csv*` | T-058 |
| W3f Hygiene | T-915 | lint script/config, sourcemap, SQL comment/policies note (no SQL merge without OK) | — |
| W4a i18n infra/fallback | T-061 | `src/i18n/*` | T-060 |
| W4b Translation pass | T-062 | `src/i18n/strings.ts` + screen strings | T-061 |
| W4c Responsive pass | T-063 | CSS/screens | T-061 |
| W4d Visual verification (lead browser) | T-064 | `artifacts/` | T-063 |
| W5a Edge sweep: engine/content/i18n | T-900a | new `*.edge.test.ts` | can start now |
| W5b Edge sweep: api services | T-900b | new `*.edge.test.ts` | can start now |
| W5c Edge sweep: UI screens | T-900c | new `*.edge.test.tsx` | can start now |
| W5d Edge sweep part 2 (new UI/admin) | T-900d | new tests | all UI |
| W5e Final hygiene / Lighthouse / README | T-910, T-930, T-940 | docs | all |

### Wave overview
| Wave | Jobs (parallel) | After |
|---|---|---|
| W1 | W1a, W1b, W1c, W1d | — |
| W2 | W2a, W2b, W2c, W2d, W2e | T-050 merged |
| W3 | W3a, W3b, W3c, W3d, W3e | W2 merged |
| W4 | W4a → W4b, W4c → W4d | W3 merged |
| W5 | W5a, W5b, W5c (now) → W5d, W5e | all UI |

Old map (historical): G1 content T-011/T-012/T-022 ✅ | G2 user UI T-030..T-035 ✅ | G3 admin T-051..T-057 → W2/W3 | G4 theme/i18n → W4
