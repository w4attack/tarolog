# QUICK PROMPTS: copy-paste for common moments
> The agent has already read `agents.md`. These are short triggers for the usual situations.

## Continue
```
Continue with the next task from plan.md following agents.md. Re-read progress.md first.
```

## Status
```
Give me a status: what is done, what is in progress, what is next, what is blocked, known issues, test state, last commit. Max 10 lines, plain words.
```

## Add a new feature or change something (the right way)
```
I want to change/add: <describe>. Do NOT code yet. 1) Ask me clarifying questions (3-5, with options). 2) Propose the exact changes to spec.md and plan.md (new/changed FR and tasks). 3) Wait for my approval. Then update the files, commit, and implement via the normal task workflow.
```

## Fix a bug (test first)
```
Bug: <what I did, what I expected, what happened, error text/screenshot>. Do this: 1) Reproduce it. 2) Write a failing test that captures the bug. 3) Find the root cause (read the real error / git diff, no guessing). 4) Minimal fix. 5) Full suite green. 6) Commit "fix: ...". 7) Report in plain words. Three failed attempts → stop and ask.
```

## It broke; go back
```
Something is broken. Show me `git status` and `git diff` summary and the last 5 commits (one line each). Explain in plain words what changed since the last good state. Propose: (a) quick fix, or (b) rollback to commit/tag <...> and what would be lost. Wait for my choice before doing anything destructive.
```

## Explain simply
```
Explain what you just did and why, in plain words, as if I have never programmed. Max 8 lines. Then tell me what I should check myself.
```

## Check against spec (self-audit before milestone approval)
```
Audit the current code against spec.md: table of FR/AC → implemented? tested? Then list anything implemented that is NOT in spec.md. Do not change anything, only report.
```

## Security check
```
Run a security pass: secrets in code/history/logs, .env ignored, .env.example present, input validation, risky dependencies, debug leftovers, data loss risks. Report findings with severity; fix only after I approve.
```

## Add visual testing
```
This project has a UI. Set up browser-based checking (Playwright MCP or the tool's built-in browser; verify against current documentation, don't rely on memory). Then run the main user scenario on a mobile viewport (about 390x844) and a desktop viewport: screenshots, console errors, layout issues. Fix what is found, re-run, report.
```

## Switch the Owner settings
```
Change my settings in agents.md: Autonomy mode → <A/B/C>. Confirm what changes in your behavior.
```

## Context getting long
```
Do the handoff: update progress.md fully, commit, and give me the resume text for a fresh chat.
```
