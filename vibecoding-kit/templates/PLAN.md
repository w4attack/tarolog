# plan.md: Development plan
> HOW and in WHAT ORDER. Derived from `spec.md`. One task at a time. Size > M must be split.
> Status legend: [ ] todo | [~] in progress | [x] done | [!] blocked

## Conventions
- Task ID: `T-001`... | Size: S (<30 min) / M (<2 h) / L (split it!)
- "Parallel-safe": yes = touches independent files/modules (can go to a sub-agent / worktree)

## M0: Project setup (always first)
- [ ] **T-001** Initialize Git, `.gitignore`, folder structure, `.env.example`
  - Size: S | Parallel-safe: no | Refs: n/a
  - Done when: `git log` shows the initial commit; tree is clean
- [ ] **T-002** Set up test runner and a trivial passing test; document run/test commands in `agents.md`
  - Size: S | Parallel-safe: no
  - Done when: test command runs and is green
- [ ] **T-003** Create `README.md` skeleton
  - Size: S | Parallel-safe: yes

> Milestone gate M0: tag `stable-M0`, report, approval (modes A/B).

## M1: <core logic / data layer>
- [ ] **T-010** <name>
  - Refs: FR-1 | Size: M | Parallel-safe: yes/no | Depends on: T-002
  - Tests to write first: <list from acceptance criteria AC-1.1, AC-1.2...>
  - Done when: <acceptance criteria> + full suite green + committed
- [ ] **T-011** ...

> Milestone gate M1: tag `stable-M1`, full suite, report, approval.

## M2: <main features / UI>
- [ ] **T-020** ...

## M-final: Polish and release
- [ ] **T-900** Edge-case sweep from `spec.md` section 9 (tests for each)
- [ ] **T-910** Visual run on mobile + desktop viewports (if UI): scenarios, screenshots, console errors
- [ ] **T-920** Security pass (secrets, validation, dependencies, debug leftovers)
- [ ] **T-930** Independent review (new chat, `prompts/REVIEWER.md`); fix findings as new tasks
- [ ] **T-940** Final README, handover note, tag `v1.0.0`

## Parallel work map (only if orchestration is used)
| Group | Tasks | Touch (files/modules) | Conflicts with |
|---|---|---|---|
| G1 | T-020, T-021 | `src/ui/*` | none |
