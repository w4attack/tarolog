# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: Tarolog | Phase: M7 release complete — T-920 findings fixed, T-930 final visual/performance smoke, T-940 docs + tag `v1.0.0` (Owner pending on deferred SQL/RPC items) | Autonomy: **C (autopilot, Owner approved 2026-12-18)**
- Current milestone: M7 complete (code/docs/tag ready; live Supabase wiring and Owner-approved SQL/RPC remain blocked) | Current task: final report / Owner decision on deferred SQL + T-914
- Last commit: `c496c10` (T-930 favicon/artifacts) + docs commit for T-940 | Last stable tag: `v1.0.0`
- Tests: **1164 total — all passing (89 files)**; lint (`tsc -b`), typecheck and build pass
- Recent commits: T-920 adapters `4f5d0e1`; T-920 profile fields + reading autosave `9a2dd3a`; T-930 favicon + final artifacts `c496c10`; T-061 `ae067af`; T-062 `cf628dc`; T-063 `cb053a9`; docs M6 `291cbea`; stable-M6

## Tasks
| ID | Name | Status | Commit |
|---|---|---|---|
| T-001 | Init git, structure, .gitignore, .env.example | done | cf6e4e3 |
| T-002 | Vite+React+TS scaffold + Vitest smoke test | done | 4dc9e2d |
| T-003 | README skeleton | done | cf6e4e3 |
| T-010 | Canonical 78-card deck data | done | a6da472 |
| T-011 | Card meanings RU/EN upright+reversed | done | da81993 |
| T-012 | Five canonical spreads | done | 8644424 |
| T-013 | Drawing engine (seeded, canon orientation) | done | 159a6b4 |
| T-014 | Interpretation builder | done | f7dcfd9 |
| T-020 | Supabase schema + RLS migration | done | 5a0d414 |
| T-021 | Supabase client + AuthService | done | 5811a2d |
| T-022 | Seed generation (deck/spreads/flags/config) | done | baf7039 |
| T-030 | Catalog UI (list, detail, 404, RU/EN) | done | d7fa7af |
| T-031 | Reading flow UI (draw + result) | done | 5f7fff9 |
| T-032 | Reading history (list, open, clear) | done | 0fd9e57 |
| T-033 | Purchase demo flow (order + unlock) | done | 64be23f |
| T-034 | Weekly free spread (atomic claim) | done | 43656f9 |
| T-035 | Favorites (add/remove/list, idempotent) | done | 6bdb391 |
| T-036 | Stars: balance, ledger, no-negative adjust, greyed spend | done | 9063423 |
| T-037 | Language switcher: menu (default) + toggle modes | done | 2c674cd |
| T-040 | Consultant UI (question, count 1/3/7/10, draw, save) | done | 09682cf (merge of 4e65822, 3bc73cf) |
| T-041 | Consultant edge cases (empty hint, 300-char limit, redraw reset, guest save) | done | 09682cf |
| T-050 | Admin shell + RBAC guard, lazy admin chunk | done | 65dcb89 (3278a06) |
| T-060 | Theme system (CSS vars, OS default, toggle, reload persistence) | done | 6a426c3 (29074ec) |
| T-900a | Edge sweep engine/content/i18n + 3 real bug fixes | done | 45b26a7 (d7651bb) |
| T-900b | Edge sweep API services (6 offline/throw fixes) | done | 1a24836 (095786f, ff7021a; auth merge fix 359b2ec) |
| T-900c | Edge sweep UI screens (25 tests) | done | 03309c6 (c8fad63) |
| T-910 | Security/dependency audit (read-only) | partial (audit done, fixes T-913..T-915 pending) | — |
| T-911 | `user_id` in favorites/readings Supabase inserts | done | 4279cbf |
| T-912 | Single owner on INSERT (trigger + partial unique index) + .gitattributes | done | 9f8a408 |
| T-913 | Input validation hardening (consultant 300, favorites keys, weekly spread whitelist, stars bounds, auth email/password bounds) | done | 8089617 (5636e86, cd4c29e) |
| T-916 | UI edge fixes (empty-state actions, retry, removed-spread guard, rejections, double-tap) | done (browser check pending) | 002923e (8821bd9, d699258) |
| T-051 | Role management (matrix service/adapter/RolesPage) | done | 08ec302 (97f0100, ec54c05, 1b2e52e) |
| T-052 | Users management (list/search/block/unblock) | done | 4ec1f8b (2617460, 8b2cb8f, dec9540) |
| T-053 | Manual spread grant (idempotent) | done | 43e6a61 (61cd866, cd35461) |
| T-056 | Pricing & subscription config | done | 324dd6f (b53873b, d147c4e) |
| T-058 | Stats dashboard | done | 6149cca (990f60c, b2b0289) |
| T-054a | Content editor page | done (page+tests, wired) | 1c5a0c3 |
| T-054b | Spreads admin page | done (page+tests, wired) | 1c5a0c3 |
| T-054b | Spreads admin + engine overrides/inactive hidden | done (wired via props; live config fetch/RPC blocked) | 1c5a0c3, d76b451 |
| T-055 | Feature toggles page + switcher mode + greyed features app-wide | done (wired via `features` prop) | 1c5a0c3, 466fb3f |
| T-057 | Transactions log page + CSV export | done (page+tests, wired) | 1c5a0c3, cfbf2ec |
| T-059 | CSV export (transactions + stats) | done | 4d37504 |
| T-915 | Hygiene (lint=tsc, sourcemap off, no secrets; SQL policy note pending Owner OK) | done (SQL note open) | 28a7758 |
| T-061 | i18n infra: persistence, account LanguageApi, RU fallback | done | ae067af |
| T-062 | RU/EN translation pass + EN-only screen tests | done | cf628dc |
| T-063 | Responsive pass mobile header wrap + 44px targets | done | cb053a9 |
| T-064 | Visual verification mobile+desktop | done | cb053a9 (artifacts m5/m6) |
| T-920 | Independent review + fixes (own-scope adapters, profile fields, reading autosave, mapping cleanup) | done | `4f5d0e1`, `9a2dd3a` |
| T-921 | FR-2 profile fields: `ProfileApi` display name, language/theme/stars display, history/favorites links | done | `9a2dd3a` |
| T-922 | Auto-save spread readings to history when signed in (S-3/FR-2) | done | `9a2dd3a` |
| T-930 | Final visual + performance smoke (production preview, headless Edge, favicon 404 fix) | done | `c496c10` |
| T-940 | Final README, handover, progress final, tag `v1.0.0` | done | docs commit / tag `v1.0.0` |

## Next steps (max 3)
1. Owner review of deferred T-920 items: SQL `profiles` DELETE revoke + staff policy review (T-915/D-016), sign-up profile-row trigger, `app_config` weekly config loader, tri-state entitlement errors, live auth/RPC wiring.
2. T-914 major dependency upgrade (`react-router-dom` v7, dev-chain majors) — needs Owner OK.
3. Send the final report through the alert bot (`C:\Users\msale\Desktop\alertBOT`).

## Blocked / waiting for the Owner
- D-017 (T-920 deferrals): sign-up profile-row trigger, `app_config` weekly config loader, tri-state entitlement error handling, live auth/RPC wiring — all need Owner-approved SQL/RPC or live project; no SQL/RLS changed.
- D-015 is closed (2026-12-20, Owner chose A; `tx-esc` fixture got `currency: undefined`, `cfbf2ec`; full suite green). D-013 is closed (2026-12-19, option A; `edge.test.ts:518` expects `invalid-spread`).
- **T-915 SQL policy note (needs Owner OK for RLS edit)**: `supabase/migrations/0001_init.sql` has `profiles: own rows` `for all using (auth.uid() = id)` with column-limited grants, but no explicit `revoke delete on profiles from anon, authenticated`; staff-read policies across tables need a review pass. No SQL changed (RLS is the admin shield; no SQL merge without Owner OK).
- A real Supabase project (URL/anon key) is needed to run auth against live data. App currently renders with defaults (guest; adapters unused; admin pages render localized empty/unavailable states).
- Live star issue/adjust needs a server-side write path (RLS denies client writes) → Owner-approved SQL RPC migration required.
- Live admin writes (roles/users block/grant/pricing/stats counts, grant/transaction_log inserts) also need Owner-approved RPC/policies; `profiles` read is own-row only.
- T-914: major dependency upgrade (`react-router-dom` v7, dev-chain majors) is breaking → needs Owner OK before merge.
- AC-7.3 `transaction_log` write path also needs Owner-approved RPC/policy.

## Known issues
- Deferred T-920 items (D-017): profiles row creation on sign-up, weekly `app_config` loader, entitlement read error swallowed as `false`, live auth/RPC wiring. Fixed: own-scope adapter filters, FR-2 profile fields/display name, spread reading auto-save to history.
- T-911/T-912/T-915 DB fixes are in `supabase/migrations/0001_init.sql` but not applied to any live DB.
- `seed.test.ts` CRLF flakiness mitigated by `.gitattributes` (LF); fresh Windows checkouts should now be LF.
- Alert bot `@ahsksbdbdn_bot` (C:\Users\msale\Desktop\alertBOT) running, remembers subscribers; token was pasted in chat → Owner advised to revoke via BotFather.
- Lighthouse CLI is not installed; final T-930 smoke used performance timings (FCP ~0.33s mobile / ~0.14s desktop, ~85 KB initial) instead of a Lighthouse score.

## In-flight subagents
- None active. All W3 page jobs ended (some cut off before committing); lead finished the 4 pages locally from their committed test suites: ContentPage (31 tests), SpreadsAdminPage (19), TogglesPage (26), TransactionsPage (19, 1 red D-015 fixture conflict). Commit `1c5a0c3`.
- Merged W3 services: T-055 toggles `78868fd` (93b60e9, a4d330d; 23 tests), T-054a content `9d263c5` (fd2cbc2, 5e3118a; 70 tests), T-054b spreads `75a0406` (1f9e2a0, b083dc4; 63 tests), T-057 transactions `858b724` (7ecf9b5, f1d0d0d; 41 tests). Note: real column is `spreads.active` (not `is_active`); owner/admin write for spreads/toggles/content/pricing; transactions view owner/admin/moderator (RLS excludes support).
- Lead done: T-059 CSV helpers (`src/ui/csv.ts`, 5 tests, `a054ca7`, `a8bd1ad`) + transactions export. T-054a `applyMeaningOverrides` still needs engine wiring (AC-14.1 end-to-end).
- Wired admin routes: `/admin` (home), `/admin/roles`, `/admin/users`, `/admin/grant`, `/admin/content`, `/admin/spreads`, `/admin/toggles`, `/admin/pricing`, `/admin/transactions`, `/admin/stats`; nav has spreads (`adminNavSpreads`) and features (`adminNavFeatures`) links. `AdminSection` resolves `currentRole` from optional `roles` prop; optional `apis`/`currentUserId` props ready for live adapters (`AdminApis` has contentAdmin/spreadsAdmin/togglesAdmin/transactionsAdmin). Wiring tests in `src/ui/admin.test.tsx` (15 pass).
- Lesson: child runs stop at ~10 min; split each task into service+adapter and page jobs and tell children to commit immediately after each file group. `App.tsx`/`strings.ts` were the only conflict spots (both sides kept).

## How to run (current)
- Install: `npm install`
- Run: `npm run dev`
- Test: `npm test`
- Build: `npm run build`

## Handoff block (for a new chat or another model)
- Read first: `AGENTS.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: **v1.0.0 release ready** (M7). T-920 review findings fixed: own-scope filters in personal Supabase adapters (`4f5d0e1`), FR-2 profile fields/display-name API + reading history auto-save (`9a2dd3a`), favicon 404 removed + final artifacts (`c496c10`). T-930 final headless Edge walkthrough on production preview (390x844 + 1440x900): 0 overflow, 0 console errors, 5 catalog links, 3 consultant cards, guest admin 403, RU→EN; FCP ~0.33s mobile / ~0.14s desktop, ~85 KB initial (Lighthouse CLI not installed). Full suite **1164 tests / 89 files green**; lint/typecheck/build green. README rewritten; D-017 records deferrals. Next: Owner decisions on deferred SQL/RPC items + T-914; send final report via alert bot.
- Watch out: app still boots as guest (`signedIn=false`); live auth UI + adapter wiring in `src/main.tsx` are not connected (no live Supabase project). Admin pages are wired via props; live data/actions need Owner-approved RPC/policies (RLS own-row profiles, no transaction_log/grant inserts); staff browser check blocked without live role API (guest `/admin` → 403 verified). Sign-up profile-row trigger, `app_config` weekly loader, tri-state entitlement errors are deferred (D-017); no SQL/RLS changed.
- Watch out: child subagents must not edit `plan.md`/`progress.md`/`spec.md`/`decisions.md`/`AGENTS.md`; lead updates docs. `src/App.tsx` and `src/i18n/strings.ts` are the main merge-conflict spots. Each delegated run is cut after ~10 min → tell them to commit early. Fresh worktrees on Windows need `npm install`; `.gitattributes` pins LF. AC-7.3 (purchase → transaction_log) and live star issue/adjust need Owner-approved server-side RPC; weekly access does NOT write an entitlement row (claim row is source of truth).
- Do NOT: edit `spec.md` without the Owner's OK; run `git reset --hard`; delete docs.
- Watch out: git repo was initialized inside the project folder (`C:\Users\msale\Desktop\tarolog`) — the parent home dir has its own unrelated git repo, do not mix them. Windows case-insensitive filesystem: AGENTS.md / agents.md are the same file — keep the name `AGENTS.md`.

## Session log (newest first)
- 2026-12-20 opencode: M7 release done — T-920 review fixed with Owner permission for adapter test updates: own-scope `.eq('user_id'/'id')` on history/stars/purchase reads (`4f5d0e1`, also cleaned no-op transaction type mapping); T-921/T-922 profile display-name API + FR-2 fields/links on `/profile` and auto-save of spread readings to history when signed in (`9a2dd3a`, +14 tests); T-930 final visual/performance smoke on production preview (390x844 + 1440x900, 0 overflow, 0 console errors; fixed favicon 404 via inline data URI, `c496c10`; artifacts `artifacts/final-*.png`; FCP ~0.33s mobile/~0.14s desktop, ~85 KB initial; Lighthouse CLI not installed); T-940 README rewrite, D-017 deferrals, progress/handover final, tag `v1.0.0`. Full suite **1164 tests / 89 files green**; lint/typecheck/build green. Deferred to Owner: sign-up profile trigger, `app_config` loader, tri-state entitlement errors, T-915 SQL policy review, T-914 deps, live auth/RPC wiring.
- 2026-12-20 opencode: M6 done — T-061 (`ae067af`): `tarolog.lang` persistence, `LanguageApi` on `profiles.language`, RU fallback `resolveStrings`, pre-paint html lang, 22 new tests; T-062: stats demo tag moved to catalog + EN-only screen tests (8 routes + drawn reading, no Cyrillic); T-063 (`cb053a9`): mobile header wrap + 44px touch targets, 8 guest routes overflow 0; T-064: headless Edge walkthrough 390x844 + 1440x900 green, 0 console errors, screenshots `artifacts/m5-*`/`m6-mobile-*`. Full suite **1151 tests / 86 files green**; lint/typecheck/build green. Tagged `stable-M6`.
- 2026-12-20 opencode: M5 browser check via headless Edge (Playwright from global skill) at 390x844 + 1440x900 — catalog (5 links), single-pull detail, draw reading, consultant (3 cards), profile guest, admin guest 403, RU→EN switch («Spread catalog»); 0 horizontal overflow on every screen, 0 console errors; screenshots `artifacts/m5-*.png`. Tagged `stable-M5`.
- 2026-12-20 opencode: W3 leftovers finished — D-015 closed (Owner A; `cfbf2ec`); T-059 stats CSV export (`StatsPage` localized rows + download, 3 tests; `4d37504`); T-055 greyed features app-wide via `features` prop (`466fb3f`: consultant link/route, language switcher, stars spending toggle, RU/EN hints, 7 tests); T-054 AC-14.1/14.2 wiring (`d76b451`: `buildReading(..., { overrides })` threaded through reading, spread, consultant, history pages; `inactiveSpreads` filters catalog and direct spread route; 10 tests); T-915 (`28a7758`: `npm run lint` = `tsc -b` per D-016, `sourcemap:false`, `.gitattributes` kept, no secrets tracked; SQL profiles DELETE revoke/staff-policy review documented, no SQL changed). Full suite **1119 tests / 82 files all green**; lint/typecheck/build green. No subagents active.
- 2026-12-20 opencode: finished interrupted W3 page jobs locally — ContentPage fixed (moderator can load, save forbidden by API; base-meaning markup matches test; local length validation without `maxLength` truncation), wrote SpreadsAdminPage + TransactionsPage (CSV builder/export via `src/ui/csv.ts`), wired all 4 routes + nav (`/admin/spreads`, `/admin/toggles`), added 7 wiring tests. Commit `1c5a0c3`. Full suite 1099: 1098 pass, 1 red D-015 (test fixture default currency vs expected empty); typecheck + build green. No subagents active.
- 2026-12-18 opencode: W3 services merged — T-055 toggles `78868fd`, T-054a content `9d263c5` (70 tests), T-054b spreads `75a0406` (63 tests). Full suite 948 tests: 947 pass, 1 red D-013; typecheck+build green. Launched 3 small page jobs (ContentPage `50cf57f1`, SpreadsAdminPage `25f55b32`, TogglesPage+switcher mode `83b2dcd0`) while transactions service `f107592c` finishes. Note: schema column is `spreads.active`; owner/admin writes only.
- 2026-12-18 opencode: W3 started with 4 small service+adapter jobs in parallel (T-054a content `4972adcd`, T-054b spreads `289f15a3`, T-055 toggles `00280b2a`, T-057 transactions `f107592c`; max 4 to avoid lag). Lead added T-059 CSV helpers (`src/ui/csv.ts`: RFC4180 escaping, CRLF rows, safe dated filename, BOM download; 5 tests; commits `a054ca7`, `a8bd1ad`). D-013 still open (1 red test).
- 2026-12-18 opencode: W2 merged & wired — T-056 `324dd6f`, T-058 `6149cca`, T-052 `4ec1f8b`, T-916 `002923e`, T-053 `43e6a61`, T-900b `1a24836` (auth conflict resolved manually in `359b2ec`, keeping T-913 validation + T-900b offline handling), T-051 `08ec302`. `src/ui/admin/AdminSection.tsx` now lazy-loads 5 pages, resolves `currentRole` from `roles` prop, optional `apis`/`currentUserId`; routes `/admin/roles|users|grant|pricing|stats`; `/admin/grant` added to `AdminShell` nav. Added 8 wiring tests in `src/ui/admin.test.tsx` (23 pass). Full suite 787: 786 pass, **1 red = D-013** (`weekly.validation.test.ts` vs `edge.test.ts:518` on `claim('')`); typecheck+build green. Guest `/admin` re-checked in browser after wiring: «Доступ запрещён», no admin nav, no horizontal overflow. W3 split into smaller jobs in `plan.md`; no active children; waiting for Owner A/B on D-013 and visual check for admin pages blocked by lack of live staff role.
- 2026-12-18 opencode: T-913 merged (`8089617`, base `5636e86`+`cd4c29e`); 36 validation tests added (consultant question ≤300 trimmed + `validationQuestionTooLong`, favorites targetType/targetKey, weekly known spread keys, stars operation bounds max 1e6, auth email/password 6–72 bounds). Full suite 390/390 (49 files), typecheck+build green. Stars concurrency atomicity still requires Owner-approved server RPC. Bot PID 21916 alive, dev server 200. Waiting on remaining W2 children + T-916 + T-900b.
- 2026-12-18 opencode: W1 merge + audit fixes — T-911 (user_id in favorites/readings inserts, `4279cbf`), T-912 (owner INSERT trigger + partial unique index, `9f8a408`) + `.gitattributes` (LF). Merged branches: T-040+041 `09682cf`, T-060 `6a426c3` (resolved App.tsx/strings.ts append conflicts), T-050 `65dcb89` (same conflicts), T-900a `45b26a7`, T-900c `03309c6`. One stale test (T-900c expected `/admin` → 404) aligned with T-050 fail-closed 403 (`33cf433`, disclosed; D-012). 354 tests / 44 files green, typecheck + build green (lazy `AdminSection` chunk 1.94 kB). Browser check 390x844 + 1440x900: nav 5 items wraps mobile / one row desktop, no horizontal overflow, theme light↔dark persists after reload, consultant 3-card draw + guest save hint, guest `/admin` 403 («Доступ запрещён»), RU/EN switch; screenshots `artifacts/m4-*.png`. Audit findings turned into T-913..T-915, edge findings into T-916. `.gitattributes` added.
- 2026-12-18 opencode: T-037 language switcher (Owner-requested, added to plan) — `switcherMode` module (localStorage `tarolog.langSwitcherMode`, default menu, unknown value → menu), `LangSwitcher` component: menu mode = trigger «RU ▾» → popup with RU/EN menuitems (outside-click/Escape close, pick switches + closes), toggle mode = old one-click button showing target lang; header now renders LangSwitcher; 1 i18n key/lang; mode-setting UI assigned to T-055 (admin, M5). Updated one T-030 catalog test («header toggle» → «header menu») because the Owner changed the default behavior — disclosed in report. Visual check: menu RU screenshot + menu EN screenshot (`artifacts/t037-*.png`), toggle mode DOM-verified (stored setting → one click switches, no menu), mobile 390 + desktop 1280 no overflow, no error overlay; screenshot channel died mid-check (2 shots captured). 232 tests green.
- 2026-12-18 opencode: T-036 stars — StarsDb port + StarsService (issue positive ints only; adjust rejects 0/fractional; no-negative rule: next<0 → `insufficient-stars` + no ledger write; injectable `now`; ledger chains balance_after), createSupabaseStarsDb (reads own `profiles.stars_balance` + `star_ledger` newest-first; `applyChange` → `server-side-required` because RLS/column grants deny client writes — live issuance needs Owner-approved RPC), ProfilePage `/profile` (guest hint, balance AC-17.1, ledger history with ISO dates, spend button disabled + «в разработке» AC-17.3 via `spendEnabled` prop default false, error alert), header link «Профиль» (nav gap 1rem→0.75rem so 4 items fit at 359px), 8 i18n keys/lang, stars+spendEnabled props threaded App→ProfilePage. Visual check via temporary (reverted) in-memory StarsService: RU/EN balance 12 + 2 ledger entries + disabled spend, mobile 390 no h-scroll, desktop 1280, light appearance no breakage, 0 failed resources, console clean (only Router future-flag warnings); 3 screenshots in `artifacts/`. 222 tests green. Note: profile surface built inside T-036 (plan has no separate profile-screen task; AC-17.1/17.3 require it).
- 2026-12-18 opencode: T-035 favorites — FavoritesDb port + FavoritesService (add/remove idempotent, toggle = read+add/remove, insert 23505 → conflict → favorited, injectable `now`), createSupabaseFavoritesDb (select ordered desc, snake_case, delete by target_type+target_key; RLS `favorites: own rows` already from T-020), FavoriteButton (guest click → sign-in prompt per AC-1.4, pending guard = single toggle on double-tap, error alert keeps state), FavoritesPage (/favorites route: spread links via getSpread, reading links → /history/:id, per-row remove, empty/loading/error/guest states), header link «Избранное», reading toggle on HistoryReadingPage, 8 i18n keys/lang, favorites prop threaded App→pages. Visual check via temporary (reverted) in-memory wiring: RU/EN add→toggle→remove on list, mobile 390px no h-scroll (header fits 3 links), desktop EN, console clean; 3 screenshots in `artifacts/`. 200 tests green.
- 2026-12-18 opencode: T-034 weekly free spread — week math (`weekStartIso`/`nextWeekResetIso`, injectable boundary default Mon 00:00 UTC), WeeklyService (getFreeState/claim with injectable `now`, eligibility first, 23505 → blocked, missing claim row + no conflict → error), createSupabaseWeeklyDb adapter, new RLS policy `weekly_claims: owner insert` (own user only, no security definer), SpreadDetail weekly gate (free/claimed/spent/guest/claim error, atomic per-week claim), 5 i18n keys/lang, weekly prop threaded App→Page→Detail. Fixed stale `unlockedNow` confirm on spread switch (reset effect on spread.key + regression test). Visual check via temporary (reverted) demo wiring: RU/EN free→claim→draw, spent message with reset date, mobile no h-scroll, dark mode no breakage, console clean; 6 screenshots in `artifacts/`. 174 tests green. Decisions: no entitlement row for weekly (claim row is truth); app_config loader deferred to T-056.
- 2026-12-16 opencode: T-033 purchase demo — PaymentGateway interface + DemoGateway (NG-1), PurchaseService (deterministic idempotency key user:spread, double-tap = one order, already-unlocked short-circuit), createSupabasePurchaseDb (orders insert, 23505 → existing row, entitlements grant, 23505 → ok), new RLS policy `entitlements: purchase insert` (own user + paid order for same spread, no security definer), SpreadDetail gates paid spreads (guest prompt / buy button / confirmation / draw), 6 i18n strings. Browser: RU/EN buy→unlock→draw on desktop+mobile, AC-7.2 reopen, no horizontal scroll; screenshot channel died mid-check (3 shots in `artifacts/`, rest verified via DOM). 133 tests green. AC-7.3 → deferred to T-050.
- 2026-12-16 opencode: T-032 reading history — HistoryService (list/open/clear over HistoryApi), createSupabaseHistoryDb adapter (readings + reading_cards batch insert, nested select), ReadingView extracted (testid reading-entries), HistoryListPage/HistoryReadingPage (guest hint, empty/error/loading, unknown id → NotFound, rebuild via buildReading), routes /history + /history/:id, header link. Visual check mobile+desktop RU+EN, console clean, screenshots in `artifacts/`. 110 tests green.
- 2026-12-16 opencode: T-031 reading flow — ReadingFlow (draw → localized reading, redraw, injectable drawFn), flip animation with prefers-reduced-motion, wired into spread detail. Visual check mobile+desktop, redraw verified (new cards), screenshots in `artifacts/`. 90 tests green.
- 2026-12-16 opencode: T-030 catalog UI — LangProvider (RU/EN toggle), format helpers (RU plurals, prices), buildCatalog (inactive hidden, prices), pages + HashRouter routes (list/detail/404), visual check mobile+desktop, screenshots in `artifacts/`. New deps: react-router-dom@6, @testing-library/react+dom. 83 tests green.
- 2026-12-16 opencode: M2 complete — T-020 schema/RLS migration (15 tables, owner protection trigger, guest-denied policies, 9 tests), T-021 Supabase client + AuthService (13 tests), T-022 generated seed.sql from M1 content (4 tests). New deps: @supabase/supabase-js, @types/node. 61 tests green. Tagged `stable-M2`.
- 2026-12-16 opencode: M1 complete — T-010 deck (78 cards), T-011 meanings RU/EN, T-012 five spreads, T-013 seeded draw engine (≈1/3 reversed, tolerance-tested), T-014 reading builder. 32 tests green, typecheck+build pass. Tagged `stable-M1`.
- 2026-12-16 opencode: M0 finished — build artifacts kept out of git (`tsBuildInfoFile`/`outDir` in `node_modules/.tmp`), `typecheck` fixed, tests and build green, untracked root emit files removed. Tagged `stable-M0`.
- 2026-12-16 nemotron-3-ultra: M0 complete — Vite+React+TS scaffolded, Vitest + happy-dom configured, smoke test passes, build succeeds. Ready for `stable-M0` tag.
- 2026-12-16 deepseek-v4-flash: Phase 0 settings captured; Phase 1 interview done; Phase 2 docs created (spec, plan, AGENTS.md, progress, decisions, README, .gitignore, .env.example); git repo initialized; awaiting approval.