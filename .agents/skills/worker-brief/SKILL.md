---
name: worker-brief
description: >-
  Use this skill when delegating tasks to subagents (invoke_subagent) or swarm
  workers (swarm) in WellBee. Provides token-lean brief templates, model tier
  selection rules, and output caps so workers finish fast without re-indexing
  the repository.
---

# Low-Token Worker Briefing Protocol

Every subagent (`invoke_subagent`) or swarm worker (`swarm`) starts with **zero conversation history**. If a brief is vague, the worker wastes 10K–40K tokens running broad searches across the repo. Follow this protocol to cut worker token usage by ~70% while maximizing output quality.

## 1. Pre-Brief Checklist (Orchestrator)
1. Look up the target domain in [INDEX.md](../../../INDEX.md) to get exact `src/features/*` and `src/lib/*` paths.
2. Check [LESSONS.md](../../../LESSONS.md) for any domain-specific traps to paste into the brief.
3. Ensure **zero file overlap** between concurrent workers (if two tasks touch `src/i18n/hr.json` or a shared component, either sequence them or assign `hr.json` to one worker after the other finishes).

## 2. Choose the Cheapest Capable Model Tier

| Task Type | `invoke_subagent` | `swarm` (`add`) |
| :--- | :--- | :--- |
| **Scout / Lookup / Test Runner / 1-File Copy** | `TypeName: "research"`, `Model: "flash_lite"` or `"flash"` | `model: "gemini-3.8-flash-medium"` or `"gemini-4-hydrogen-low"` |
| **Standard Feature / UI / Test Authoring** | `TypeName: "self"`, `Model: "flash"` or `"inherit"` | `model: "gemini-4-hydrogen-high"` or `"gemini-4-argon-low"` |
| **Complex Multi-File Refactor / WebKit Bug** | `TypeName: "self"`, `Model: "pro"` or `"inherit"` | `model: "gemini-4-argon-medium"` or `"claude-sonnet-5-5-medium"` |
| **2x Failed Bug Escalation Only** | `TypeName: "self"`, `Model: "pro"` | `model: "gemini-4-argon-high"` or `"claude-opus-5-5-high"` |

## 3. Copy-Paste Brief Templates

### Template A: Scout / Doc Extractor (`flash_lite` / `flash`)
```text
ROLE: Fast Read-Only Scout.
OWNERSHIP: Read-only inspection of <exact paths>.
TASK:
1. Find <specific symbol / section / i18n keys> in <file paths>.
2. Use line-bounded reads (StartLine/EndLine) for files > 200 lines.
OUTPUT CONTRACT: Reply in <= 12 lines with exact file:line ranges and bullet findings. No prose preamble.
```

### Template B: Feature / UI Builder (`hydrogen-high` / `argon-low`)
```text
ROLE: Feature & UI Builder for <Domain>.
OWNERSHIP: You own <exact files to edit>. Do NOT touch <files owned by other workers> or src/features/sleep/.
CONTEXT & RULES:
- Reuse shared primitives from src/components/ui/ (Segmented, SortableStack, DaySwitcher, Disclosure).
- All cards must remain inside SortableStack.
- Spacing/thicknesses strictly from tokens (docs/ui-consistency.md).
- Headless only: never open visible browsers. Save screenshots only to screenshots/.
- Domain gotchas: <paste 1-2 lines from LESSONS.md>.
TASK:
1. <Exact change 1>
2. <Exact change 2>
VERIFY:
- Run `npm run typecheck` and `npx vitest run <target test path>`.
- If UI changed: capture & read headless phone (390x844 light + mono) and desktop (1280x800) screenshots in `screenshots/`, and run `npm run check:spacing` + `npm run check:movable`.
OUTPUT CONTRACT: Reply in <= 15 lines: files changed, test/check pass counts, screenshot paths inspected, and any open questions.
```

### Template C: Batch Verifier (`gemini-3.8-flash-medium` / `hydrogen-low`)
```text
ROLE: Headless Verification Runner.
OWNERSHIP: Read-only verification + screenshots/. Do not edit src/.
TASK:
1. Run `npm run typecheck` and `npx vitest run <paths>`.
2. Run `<check:spacing / check:snug / check:movable>`.
3. Take headless screenshots for `<routes>` (390x844 light/mono + 1280x800) into `screenshots/`, read each PNG, and check alignment, margins, and HR text wrapping.
OUTPUT CONTRACT: Reply in <= 15 lines with pass/fail table, exact error lines if any failed, and verified screenshot paths.
```
