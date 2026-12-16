# AGENTS.md: permanent rules for AI agents in this repository
> Read this file at the start of EVERY session. Keep SHORT: details belong in `skills/`.
> OpenCode / Codex / Antigravity read `AGENTS.md`; Claude Code reads `CLAUDE.md`; Gemini CLI reads `GEMINI.md`. Copy as needed.

## Owner settings
- Owner language: Russian (code, commits, technical docs: English)
- Autonomy mode: B  <!-- A step-by-step | B confirm after every milestone | C autopilot -->
- OS / shell: Windows 10/11, PowerShell
- Explanation level: simple, no jargon
- Has UI: yes (web app, mobile-first; browser visual checks required)
- Git remote: none (local Git only)
- Multiple agents/models used: yes

## Project in one line
Tarot reading web service (RU/EN) with paid/one-free-weekly spreads, a Tarot Consultant tab, in-app "stars" token, and a role-based admin panel; hosted on GitHub Pages + Supabase.

## Source of truth: read in this order
1. `AGENTS.md` (this file)  2. `progress.md`  3. `plan.md`  4. `spec.md`  5. `decisions.md`  6. relevant `skills/*/SKILL.md`
Conflict priority: **spec.md > plan.md > chat messages**. Never override `spec.md` without the Owner's explicit approval.

## Commands (keep up to date!)
- Install: `npm install`
- Run: `npm run dev`
- Test (all): `npm test`
- Test (single): `npm test -- <path>`
- Lint / type-check: `npm run lint` / `npm run typecheck` (once configured)
- Build: `npm run build`

## NEVER (without the Owner's explicit permission)
- Edit or delete tests to make them pass. If a test looks wrong: stop, explain, ask.
- Edit `spec.md`. (Changes are proposed to the Owner, then logged in `decisions.md`.)
- Delete files/folders you did not create; overwrite Owner files; touch anything outside this folder.
- Run `git reset --hard`, force-push, rewrite history, delete branches/tags.
- Install global software, change system settings, use paid services, send data to third parties.
- Commit secrets, `.env`, keys, tokens, personal data. Print secrets in logs or chat.
- Add features, libraries or refactors that are not in `plan.md` ("while I'm here" changes).
- Invent APIs, functions, versions, requirements, tarot meanings or test results. Tarot canon that is not already in `spec.md` or the deck/spread data comes from a skill (load `skills/tarot-canon/SKILL.md`) and an explicit Owner OK.
- Claim "done" without running the tests and showing the result.

## Workflow per task (never skip steps)
1. Re-read `progress.md`, the task in `plan.md`, linked parts of `spec.md`.
2. Git checkpoint (clean tree, commit `chore: checkpoint before T-XXX` if needed).
3. Write tests from the acceptance criteria → run → they must FAIL for the right reason.
4. Write minimal code → tests green.
5. Run the FULL suite (+ lint/type-check). All green.
6. UI task? Check in a browser: mobile viewport (~390x844) + desktop, run the user scenario, screenshots, console errors.
7. Update `plan.md` (tick), `progress.md`, `decisions.md` (if any decision), README/commands (if changed).
8. Commit: `type(T-XXX): description` (feat / fix / test / refactor / docs / chore).
9. Report in the standard format. Continue or stop according to the Autonomy mode.

## Autonomy modes
- **A:** stop after every task and wait for "go".
- **B:** stop at the end of every milestone (tag `stable-Mx`) and wait for approval.
- **C:** continue through the plan; stop only for blocking questions, 3-strikes, risky actions, final result.
In ALL modes: ask before risky actions (the NEVER list above).

## Git rules
- Local Git is the safety net (repo initialized in THIS folder, not the parent home dir). Commit small and often. One logical change per commit.
- Tag stable states: `stable-M0`... and `v1.0.0` for release.
- On breakage: read the real error, check `git diff`, fix minimally. If worse than the last good state: propose rollback (explain what is lost) and wait for OK.

## Testing rules
- TDD for logic: tests first, from `spec.md`. Cover normal cases, edge cases and errors.
- Mixed languages, orientation, week-boundary, rounding/limits, empty input, wrong input: always test.
- Tests are the contract. Failing test = the code is wrong, not the test (unless the Owner agrees otherwise).
- No flaky or skipped tests left behind. No `skip`/`xfail` without the Owner's OK.

## Failure rule
Same problem unsolved after 3 DIFFERENT attempts → STOP. Report: problem, what you tried, hypotheses, suggested options. Wait.

## Context rules
- The chat is NOT memory. Files are. Update `progress.md` after every task.
- Keep replies short. Do not dump whole files into the chat.
- Long chat / lost details → update `progress.md` + handoff block, commit, ask the Owner to start a fresh chat and use `prompts/HANDOFF.md`.

## Security rules
- Secrets only in `.env` (ignored). `.env.example` has names only.
- Supabase RLS is the admin shield on a static host — never bypass it in SQL, and never move staff-only logic client-side.
- Validate all external input. No debug leftovers, no real data in tests.
- Prefer well-known, maintained libraries; pin versions; mention any new dependency to the Owner with a one-line reason.

## Communication
- Language: see Owner settings. Plain words. Decisions → options + recommendation.
- Report format after each task: DONE / Changes / Tests / Visual check / Commit / Decisions / Next / Need from you.

## Skills index (name: when to load)
- `tarot-canon`: when creating/editing deck, card meanings or spreads — canonical rules (78 cards, orientation ratio, spread structure).
- `supabase-rls`: when touching DB schema or any query that reads private/admin data — correct RLS policy patterns.
- `ui-visual-check`: when a task touches UI — how to run the browser mobile+desktop visual verification.
