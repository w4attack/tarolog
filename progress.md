# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: Tarolog | Phase: M0 Done | Autonomy: B
- Current milestone: M0 complete | Current task: M0 gate
- Last commit: (M0 commit) | Last stable tag: stable-M0
- Tests: 1 passing (smoke); typecheck and build pass

## Tasks
| ID | Name | Status | Commit |
|---|---|---|---|
| T-001 | Init git, structure, .gitignore, .env.example | done | cf6e4e3 |
| T-002 | Vite+React+TS scaffold + Vitest smoke test | done | M0 commit |
| T-003 | README skeleton | done | cf6e4e3 |

## Next steps (max 3)
1. Await Owner approval for M1 (mode B).
2. M1: canon content + drawing engine (T-010..T-014).
3. M2: Supabase backend foundation (T-020..T-022).

## Blocked / waiting for the Owner
- M0 gate approval to proceed to M1.

## Known issues
- None.

## How to run (current)
- Install: `npm install`
- Run: `npm run dev`
- Test: `npm test`
- Build: `npm run build`

## Handoff block (for a new chat or another model)
- Read first: `AGENTS.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: M0 complete (Vite+React+TS scaffolded, Vitest smoke test green, build passes). Awaiting Owner approval to proceed to M1.
- Do NOT: edit `spec.md` without the Owner's OK; run `git reset --hard`; delete docs.
- Watch out: git repo was initialized inside the project folder (`C:\Users\msale\Desktop\tarolog`) — the parent home dir has its own unrelated git repo, do not mix them. Windows case-insensitive filesystem: AGENTS.md / agents.md are the same file — keep the name `AGENTS.md`.

## Session log (newest first)
- 2026-12-16 opencode: M0 finished — build artifacts kept out of git (`tsBuildInfoFile`/`outDir` in `node_modules/.tmp`), `typecheck` fixed, tests and build green, untracked root emit files removed. Tagged `stable-M0`.
- 2026-12-16 nemotron-3-ultra: M0 complete — Vite+React+TS scaffolded, Vitest + happy-dom configured, smoke test passes, build succeeds. Ready for `stable-M0` tag.
- 2026-12-16 deepseek-v4-flash: Phase 0 settings captured; Phase 1 interview done; Phase 2 docs created (spec, plan, AGENTS.md, progress, decisions, README, .gitignore, .env.example); git repo initialized; awaiting approval.