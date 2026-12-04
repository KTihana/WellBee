---
name: session-handoff
description: >-
  Use this skill at the end of a completed work batch, before recommending
  /compact or /clear, or when resuming a fresh session. Keeps STATE.md,
  LESSONS.md, IDEAS.md, and todo.md lean and synchronized.
---

# Session Handoff & Context Compaction Protocol

To keep token usage low across sessions without losing a single detail, run this lightweight maintenance pass after completing a feature/batch or when context grows large.

## 1. Resuming a Session (Start of Conversation)
1. Read [STATE.md](../../../STATE.md) (`<= 80 lines`) to see where the last session stopped.
2. Run `git status --short` and `git log -n 5 --oneline` to confirm working tree state matches `STATE.md`.
3. Only read [todo.md](../../../todo.md) or [LESSONS.md](../../../LESSONS.md) if needed for the user's current request.

## 2. End-of-Turn / Post-Batch Update
1. **Update [STATE.md](../../../STATE.md) (Sliding Window `<= 80 lines`)**:
   - Overwrite stale historical narratives (older details live in `git log` and `todo.md`).
   - Keep strictly to 5 sections:
     1. `## Current Goal & Working Tree Status` (clean vs uncommitted files)
     2. `## Just Completed (Last 3–5 Commits)`
     3. `## In-Flight / Open Verification Gaps`
     4. `## Next 3 Priorities`
     5. `## Waiting on User / Open Questions`
2. **Log New Traps in [LESSONS.md](../../../LESSONS.md)**:
   - Did the user correct a design choice, or did a check script catch a non-obvious bug? Add a 1-line rule to `LESSONS.md`.
3. **Park Unapproved Ideas in [IDEAS.md](../../../IDEAS.md)**:
   - Move any newly discovered "nice-to-have" audit items into `IDEAS.md` so `STATE.md` stays action-focused.
4. **Tick [todo.md](../../../todo.md)**:
   - Mark completed items `[x]` once committed and verified.
5. **Recommend `/compact`**:
   - If the session has accumulated many tool calls or worker rounds, tell the user: *"State is saved in `STATE.md` — you can run `/compact` now to free up context tokens."*
