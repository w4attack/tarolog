# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: Tarolog | Phase: M3 in progress | Autonomy: B
- Current milestone: M3 | Current task: T-033 done, T-034 next
- Last commit: 64be23f | Last stable tag: stable-M2
- Tests: 133 passing (content, engine, migration RLS, auth, seed, i18n, catalog, reading flow, history, purchase); typecheck and build pass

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

## Next steps (max 3)
1. T-034: weekly free spread (server-side atomic, two admin modes).
2. T-035..T-036 (favorites, stars), then M3 gate → tag `stable-M3`.

## Blocked / waiting for the Owner
- A real Supabase project (URL/anon key) is needed to run auth against live data.

## Known issues
- None.

## How to run (current)
- Install: `npm install`
- Run: `npm run dev`
- Test: `npm test`
- Build: `npm run build`

## Handoff block (for a new chat or another model)
- Read first: `AGENTS.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: T-033 purchase demo done (133 tests green, browser scenario verified RU/EN desktop+mobile). Next: T-034 weekly free spread.
- Watch out: app runs as guest (`signedIn=false`); auto-save of readings to history and the paid-spread UI are unreachable in the shipped app until auth UI + prices (T-056) exist — purchase flow verified in browser via temporary (reverted) wiring + component tests. AC-7.3 (purchase → transaction_log) deferred to the FR-16 audit task (T-050): log is staff-only, needs a server-side write → requires Owner approval for `security definer` or an RPC.
- Do NOT: edit `spec.md` without the Owner's OK; run `git reset --hard`; delete docs.
- Watch out: git repo was initialized inside the project folder (`C:\Users\msale\Desktop\tarolog`) — the parent home dir has its own unrelated git repo, do not mix them. Windows case-insensitive filesystem: AGENTS.md / agents.md are the same file — keep the name `AGENTS.md`.

## Session log (newest first)
- 2026-12-16 opencode: T-033 purchase demo — PaymentGateway interface + DemoGateway (NG-1), PurchaseService (deterministic idempotency key user:spread, double-tap = one order, already-unlocked short-circuit), createSupabasePurchaseDb (orders insert, 23505 → existing row, entitlements grant, 23505 → ok), new RLS policy `entitlements: purchase insert` (own user + paid order for same spread, no security definer), SpreadDetail gates paid spreads (guest prompt / buy button / confirmation / draw), 6 i18n strings. Browser: RU/EN buy→unlock→draw on desktop+mobile, AC-7.2 reopen, no horizontal scroll; screenshot channel died mid-check (3 shots in `artifacts/`, rest verified via DOM). 133 tests green. AC-7.3 → deferred to T-050.
- 2026-12-16 opencode: T-032 reading history — HistoryService (list/open/clear over HistoryApi), createSupabaseHistoryDb adapter (readings + reading_cards batch insert, nested select), ReadingView extracted (testid reading-entries), HistoryListPage/HistoryReadingPage (guest hint, empty/error/loading, unknown id → NotFound, rebuild via buildReading), routes /history + /history/:id, header link. Visual check mobile+desktop RU+EN, console clean, screenshots in `artifacts/`. 110 tests green.
- 2026-12-16 opencode: T-031 reading flow — ReadingFlow (draw → localized reading, redraw, injectable drawFn), flip animation with prefers-reduced-motion, wired into spread detail. Visual check mobile+desktop, redraw verified (new cards), screenshots in `artifacts/`. 90 tests green.
- 2026-12-16 opencode: T-030 catalog UI — LangProvider (RU/EN toggle), format helpers (RU plurals, prices), buildCatalog (inactive hidden, prices), pages + HashRouter routes (list/detail/404), visual check mobile+desktop, screenshots in `artifacts/`. New deps: react-router-dom@6, @testing-library/react+dom. 83 tests green.
- 2026-12-16 opencode: M2 complete — T-020 schema/RLS migration (15 tables, owner protection trigger, guest-denied policies, 9 tests), T-021 Supabase client + AuthService (13 tests), T-022 generated seed.sql from M1 content (4 tests). New deps: @supabase/supabase-js, @types/node. 61 tests green. Tagged `stable-M2`.
- 2026-12-16 opencode: M1 complete — T-010 deck (78 cards), T-011 meanings RU/EN, T-012 five spreads, T-013 seeded draw engine (≈1/3 reversed, tolerance-tested), T-014 reading builder. 32 tests green, typecheck+build pass. Tagged `stable-M1`.
- 2026-12-16 opencode: M0 finished — build artifacts kept out of git (`tsBuildInfoFile`/`outDir` in `node_modules/.tmp`), `typecheck` fixed, tests and build green, untracked root emit files removed. Tagged `stable-M0`.
- 2026-12-16 nemotron-3-ultra: M0 complete — Vite+React+TS scaffolded, Vitest + happy-dom configured, smoke test passes, build succeeds. Ready for `stable-M0` tag.
- 2026-12-16 deepseek-v4-flash: Phase 0 settings captured; Phase 1 interview done; Phase 2 docs created (spec, plan, AGENTS.md, progress, decisions, README, .gitignore, .env.example); git repo initialized; awaiting approval.