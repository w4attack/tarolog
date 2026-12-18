# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: Tarolog | Phase: W1 complete & merged (M4 done, T-050 shell, T-060 theme, audit fixes) | Autonomy: **C (autopilot, Owner approved 2026-12-18)**
- Current milestone: M4 (done, tag `stable-M4` with docs commit) | Current task: W2 in flight — 7 worktree subagents (T-051, T-052, T-053, T-056, T-058, T-913, T-916) + T-900b resumed in its worktree
- Last commit: `8089617` (merge T-913) | Last stable tag: stable-M4
- Tests: 390 passing (49 files); typecheck and build pass
- Merge/commit log since M3: T-911 `4279cbf`, T-912 `9f8a408`, T-040/T-041 merge `09682cf` (base `4e65822`,`3bc73cf`), T-060 merge `6a426c3` (`29074ec`), T-050 merge `65dcb89` (`3278a06`), T-900a merge `45b26a7` (`d7651bb`), T-900c merge `03309c6` (`c8fad63`), stale-test fix `33cf433`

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
| T-900b | Edge sweep API services | pending (failed ECONNRESET, resume) | — |
| T-900c | Edge sweep UI screens (25 tests) | done | 03309c6 (c8fad63) |
| T-910 | Security/dependency audit (read-only) | partial (audit done, fixes T-913..T-915 pending) | — |
| T-911 | `user_id` in favorites/readings Supabase inserts | done | 4279cbf |
| T-912 | Single owner on INSERT (trigger + partial unique index) + .gitattributes | done | 9f8a408 |
| T-913 | Input validation hardening (consultant 300, favorites keys, weekly spread whitelist, stars bounds, auth email/password bounds) | done | 8089617 (5636e86, cd4c29e) |

## Next steps (max 3)
1. Resume T-900b (`t3_thread_send`, ECONNRESET) and launch W2 (W2a T-051 … W2e T-058) + T-913..T-916 as parallel worktree subagents (≈10-min run limit → commit early).
2. Merge W2 branches one by one (resolve `App.tsx`/`strings.ts` append-only conflicts), full suite + typecheck + build + browser check after each; tag `stable-M5` when T-051..T-059 are done.
3. Launch W3 (T-054a/b, T-055, T-057, T-059) after W2; then W4 (i18n/responsive/visual), W5d, T-920 review, T-930, T-940, tag v1.0.0; send the final report through the alert bot (`C:\Users\msale\Desktop\alertBOT`).

## Blocked / waiting for the Owner
- A real Supabase project (URL/anon key) is needed to run auth against live data. App currently renders with defaults (guest; adapters unused).
- Live star issue/adjust needs a server-side write path (RLS denies client writes) → Owner-approved SQL RPC migration required.
- T-914: major dependency upgrade (`react-router-dom` v7, dev-chain majors) is breaking → needs Owner OK before merge.
- AC-7.3 `transaction_log` write path also needs Owner-approved RPC/policy.

## Known issues
- Pending audit/edge findings, turned into tasks T-913 (input validation), T-914 (deps/pins), T-915 (lint/hygiene), T-916 (empty-state actions, retry on offline error, deleted-spread crash in HistoryReadingPage, unhandled API rejections, double-tap guards).
- T-911/T-912 DB fixes are in `supabase/migrations/0001_init.sql` but not applied to any live DB.
- `seed.test.ts` CRLF flakiness mitigated by `.gitattributes` (LF); fresh Windows checkouts should now be LF.
- Alert bot `@ahsksbdbdn_bot` (C:\Users\msale\Desktop\alertBOT) running, remembers subscribers; token was pasted in chat → Owner advised to revoke via BotFather.

## In-flight subagents (2026-12-18, worktree branches off f57bf0d — merge when done)
| Job | Task | Branch / worktree | Child thread (delegate-task id) |
|---|---|---|---|
| W2a | T-051 role management | `t3/admin-role-management` (`t3-3d12d570`) | `a7c17814-bb59-4c66-b5be-535109b6c6df` |
| W2b | T-052 users management | `t3/admin-users-management` (`t3-c9654103`) | `8ebe07cb-7428-4885-8edc-7f165a568229` |
| W2c | T-053 manual grant | `t3/admin-manual-spread-grant` (`t3-5847070b`) | `538ec09b-e87d-4b78-b67c-1b5d668da1ee` |
| W2d | T-056 pricing/subscription | `t3/admin-pricing-subscription-config` (`t3-027d6b51`) | `bc542fcd-e667-44a2-9ad3-8820ce894586` |
| W2e | T-058 stats dashboard | `t3/t058-admin-stats-dashboard` (`t3-b871f45b`) | `a991dfa3-16b2-40f4-ac2b-423640232e76` |
| Fix | T-916 UI edge fixes | `t3/df540954` (`t3-df540954`) | `31ffa825-e63c-4395-9104-355e1d6dfffd` |
| W5b | T-900b API edge tests | `t3/a374f853` (`t3-a374f853`, resumed) | `c1621326-cbd9-49fb-b3c5-461d9f7b4d2c` |
> Children append only to `src/i18n/strings.ts` (prefixes: adminRoles, adminUsers, adminGrant, adminPricing, adminStats, validation, ux); they do NOT wire routes. After merges, lead wires `src/pages/admin/*Page.tsx` into `src/ui/admin/AdminSection.tsx` (+ `App.tsx` if needed) and re-runs tests+build+browser.
> Delegation UUIDs are full thread ids `thread:delegated-task:command%3Amcp%3A484d0646-a2c4-4a39-acd9-279e37d4baf3%3Adelegate-task%3A<id>`.

## How to run (current)
- Install: `npm install`
- Run: `npm run dev`
- Test: `npm test`
- Build: `npm run build`

## Handoff block (for a new chat or another model)
- Read first: `AGENTS.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: W1 merged into master — T-040/T-041 consultant tab, T-050 admin shell + RBAC, T-060 theme, T-900a/T-900c edge sweeps, audit fixes T-911/T-912. 354 tests green, typecheck + build green. Browser check done at 390x844 and 1440x900: 5 nav items wrap cleanly on mobile (no overflow), theme light/dark + persistence across reload, consultant draw + guest save hint, guest `/admin` → 403, RU/EN switching. Tagged `stable-M4`. Next: launch W2 + T-913..T-916, resume T-900b.
- Watch out: child subagents must not edit `plan.md`/`progress.md`/`spec.md`/`decisions.md`/`AGENTS.md`; lead updates docs and merges. `src/App.tsx` and `src/i18n/strings.ts` are the main merge-conflict spots — children append only. Each delegated run is cut after ~10 min → tell them to commit early. Fresh worktrees on Windows need `npm install`; check for CRLF in `supabase/seed.sql` (`.gitattributes` now pins LF). App runs as guest (`signedIn=false`); adapters exist but unused until auth UI / live Supabase config.
- Watch out: app runs as guest (`signedIn=false`); auto-save of readings to history and the paid-spread UI are unreachable in the shipped app until auth UI + prices (T-056) exist — purchase, weekly AND profile/stars flows verified in browser via temporary (reverted) wiring + component tests. AC-7.3 (purchase → transaction_log) deferred to the FR-16 audit task (T-050): log is staff-only, needs a server-side write → requires Owner approval for `security definer` or an RPC. Live star issue/adjust has the same blocker (client writes denied by design; `createSupabaseStarsDb.applyChange` returns `server-side-required`). Weekly access does NOT write an entitlement row (claim row is the source of truth; `entitlements.source='weekly'` unused for now). Weekly config comes from code defaults matching seed app_config; app_config loader deferred to T-056.
- Do NOT: edit `spec.md` without the Owner's OK; run `git reset --hard`; delete docs.
- Watch out: git repo was initialized inside the project folder (`C:\Users\msale\Desktop\tarolog`) — the parent home dir has its own unrelated git repo, do not mix them. Windows case-insensitive filesystem: AGENTS.md / agents.md are the same file — keep the name `AGENTS.md`.

## Session log (newest first)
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