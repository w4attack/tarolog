# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: Tarolog | Phase: M3 complete, gate pending; T-037 (owner-requested) done | Autonomy: B
- Current milestone: M3 (gate awaiting approval) | Current task: T-037 done → Owner approval for M3, then M4
- Last commit: 2c674cd | Last stable tag: stable-M3
- Tests: 232 passing (content, engine, migration RLS, auth, seed, i18n, catalog, reading flow, history, purchase, week math, weekly claim, weekly UI, favorites, stars, lang switcher modes); typecheck and build pass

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

## Next steps (max 3)
1. M3 gate: wait for Owner approval of `stable-M3` report (sent 2026-12-18).
2. After "go": T-040 Consultant UI (M4).
3. T-055 (M5) gets the admin UI for the lang-switcher mode (menu/toggle).

## Blocked / waiting for the Owner
- A real Supabase project (URL/anon key) is needed to run auth against live data.
- Live star issue/adjust (admin) needs a server-side write path: RLS denies client writes to `star_ledger`/`profiles.stars_balance` by design. Needs an Owner-approved SQL RPC migration (SECURITY DEFINER or staff insert policy) — service + tests are ready, admin UI lands with M5.

## Known issues
- None.

## How to run (current)
- Install: `npm install`
- Run: `npm run dev`
- Test: `npm test`
- Build: `npm run build`

## Handoff block (for a new chat or another model)
- Read first: `AGENTS.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: T-037 language switcher done (232 tests green; menu mode default verified in browser RU/EN mobile, toggle mode verified via stored setting, desktop no overflow). M3 tagged `stable-M3` — Owner approval still pending. Next after "go": T-040 Consultant UI (M4).
- Watch out: app runs as guest (`signedIn=false`); auto-save of readings to history and the paid-spread UI are unreachable in the shipped app until auth UI + prices (T-056) exist — purchase, weekly AND profile/stars flows verified in browser via temporary (reverted) wiring + component tests. AC-7.3 (purchase → transaction_log) deferred to the FR-16 audit task (T-050): log is staff-only, needs a server-side write → requires Owner approval for `security definer` or an RPC. Live star issue/adjust has the same blocker (client writes denied by design; `createSupabaseStarsDb.applyChange` returns `server-side-required`). Weekly access does NOT write an entitlement row (claim row is the source of truth; `entitlements.source='weekly'` unused for now). Weekly config comes from code defaults matching seed app_config; app_config loader deferred to T-056.
- Do NOT: edit `spec.md` without the Owner's OK; run `git reset --hard`; delete docs.
- Watch out: git repo was initialized inside the project folder (`C:\Users\msale\Desktop\tarolog`) — the parent home dir has its own unrelated git repo, do not mix them. Windows case-insensitive filesystem: AGENTS.md / agents.md are the same file — keep the name `AGENTS.md`.

## Session log (newest first)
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