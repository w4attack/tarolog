# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: Tarolog | Phase: M1 Done | Autonomy: B
- Current milestone: M1 complete | Current task: M1 gate
- Last commit: (M1 commit) | Last stable tag: stable-M1
- Tests: 32 passing (deck, meanings, spreads, draw, reading, smoke); typecheck and build pass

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

## Next steps (max 3)
1. Await Owner approval for M2 (mode B).
2. M2: Supabase backend foundation (T-020..T-022): schema+RLS, client/auth, seeds.
3. M3: core user features (catalog, reading flow, purchases).

## Blocked / waiting for the Owner
- M1 gate approval to proceed to M2.

## Known issues
- None.

## How to run (current)
- Install: `npm install`
- Run: `npm run dev`
- Test: `npm test`
- Build: `npm run build`

## Handoff block (for a new chat or another model)
- Read first: `AGENTS.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: M1 complete (deck/meanings/spreads content + seeded drawing engine + interpretation builder, 32 tests green). Awaiting Owner approval to proceed to M2.
- Do NOT: edit `spec.md` without the Owner's OK; run `git reset --hard`; delete docs.
- Watch out: git repo was initialized inside the project folder (`C:\Users\msale\Desktop\tarolog`) — the parent home dir has its own unrelated git repo, do not mix them. Windows case-insensitive filesystem: AGENTS.md / agents.md are the same file — keep the name `AGENTS.md`.

## Session log (newest first)
- 2026-12-16 opencode: M1 complete — T-010 deck (78 cards), T-011 meanings RU/EN, T-012 five spreads, T-013 seeded draw engine (≈1/3 reversed, tolerance-tested), T-014 reading builder. 32 tests green, typecheck+build pass. Tagged `stable-M1`.
- 2026-12-16 opencode: M0 finished — build artifacts kept out of git (`tsBuildInfoFile`/`outDir` in `node_modules/.tmp`), `typecheck` fixed, tests and build green, untracked root emit files removed. Tagged `stable-M0`.
- 2026-12-16 nemotron-3-ultra: M0 complete — Vite+React+TS scaffolded, Vitest + happy-dom configured, smoke test passes, build succeeds. Ready for `stable-M0` tag.
- 2026-12-16 deepseek-v4-flash: Phase 0 settings captured; Phase 1 interview done; Phase 2 docs created (spec, plan, AGENTS.md, progress, decisions, README, .gitignore, .env.example); git repo initialized; awaiting approval.