# HANDOFF: save state and continue in a new chat / another model

## A) SAVE STATE (paste into the CURRENT chat when it gets long or before switching)

```
Stop coding now. Prepare a clean handoff:
1. Update progress.md completely (current state, tasks table, next steps, blocked, known issues, how to run, handoff block, session log).
2. Update plan.md checkboxes and decisions.md if needed.
3. Make sure all tests were run; commit everything: "docs: handoff snapshot" (and tag if a milestone is complete).
4. Reply with ONLY a STATE BLOCK (project, mode, autonomy, OS, current milestone/task, last commit, done list, next task, open questions) and the exact sentence I should paste into a new chat.
(If you cannot access files: output the full current content of progress.md in a code block, and the files that changed.)
```

## B) RESUME (paste into the NEW chat / NEW model as the first message)

```
You are continuing an existing software project with me (the Owner). I am NOT a programmer. Talk to me in <Russian>.
Do NOT write code yet. First:
1. Read, in this order: agents.md, progress.md, plan.md, spec.md, decisions.md (and skills/ index).
   (If you cannot access files, I will paste them below, along with the STATE BLOCK.)
2. Reply with: what the project is (1 line), where we stopped, the next task, open questions or blockers, anything inconsistent between the files and the STATE BLOCK.
3. Wait for my "go". Then continue strictly by agents.md (checkpoint → tests first → code → full suite → commit → report).
Never rely on anything that is not in the files. If something is unclear: ask, do not guess.

<paste the STATE BLOCK here>
```

## C) Switching to a different tool
Copy `agents.md` under the name the tool reads (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`) or say: "Read AGENTS.md first".
