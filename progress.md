# progress.md: Living status
> Update after EVERY task. This file lets any chat/model/agent continue with zero loss.

## Current state
- Project: Tarolog | Phase: 2 Docs | Autonomy: B
- Current milestone: M0 | Current task: T-001 (pending)
- Last commit: (initial docs commit pending) | Last stable tag: none
- Tests: none yet (Vitest setup is T-002)

## Tasks
| ID | Name | Status | Commit |
|---|---|---|---|
| T-001 | Init git, structure, .gitignore, .env.example | done |  |
| T-002 | Vite+React+TS scaffold + Vitest smoke test | todo |  |
| T-003 | README skeleton | todo |  |

## Next steps (max 3)
1. Get Owner approval of `spec.md` + `plan.md`.
2. After approval: run M0 (T-002 scaffold, T-003 README), tag `stable-M0`.
3. M1: canon content + drawing engine.

## Blocked / waiting for the Owner
- Approval of the summary of `spec.md` and `plan.md` (Phase 2 gate).

## Known issues
- None yet.

## How to run (current)
- Install: `npm install` (not yet run — scaffold comes in T-002)
- Run: `npm run dev`
- Test: `npm test`

## Handoff block (for a new chat or another model)
- Read first: `AGENTS.md`, `progress.md`, `plan.md`, `spec.md`, `decisions.md`.
- Where we stopped: Phase 2 documents created; awaiting Owner approval before M0.
- Do NOT: edit `spec.md` without the Owner's OK; run `git reset --hard`; delete docs.
- Watch out: git repo was initialized inside the project folder (`C:\Users\msale\Desktop\tarolog`) — the parent home dir has its own unrelated git repo, do not mix them. Windows case-insensitive filesystem: AGENTS.md / agents.md are the same file — keep the name `AGENTS.md`.

## Session log (newest first)
- 2026-12-16 deepseek-v4-flash: Phase 0 settings captured; Phase 1 interview done; Phase 2 docs created (spec, plan, AGENTS.md, progress, decisions, README, .gitignore, .env.example); git repo initialized; awaiting approval.
