# WellBee Agent Harness (`CLAUDE.md` / `AGENTS.md`)

> **Note**: This file is synced with [AGENTS.md](./AGENTS.md) so both Antigravity (`AGENTS.md`) and Claude Code (`CLAUDE.md`) follow the exact same low-token multi-model harness.

WellBee is THE local-first health & care web/APK app in `/Users/tihanakrnac/Desktop/WellBee` (formerly `/Volumes/KINGSTON/Projects/Tihana/WellBee`).
Stack: Node 24 + Express 5 (`server.js`) + Vite + React 19 + TS + Tailwind v4 (`src/`) + IndexedDB (`idb`) + Capacitor Android.
*(FileDrop on port 8080 is a separate tool; never touch it unless explicitly asked.)*

---

## 1. Markdown Memory System (Read Before Acting)

To keep context under ~30K tokens while preserving 100% continuity, project memory is split across 5 focused files:

| File | Role | When to Read | When to Update | Size Cap |
| :--- | :--- | :--- | :--- | :--- |
| **[STATE.md](./STATE.md)** | **Relay Baton**: Active goal, uncommitted tree state, in-flight work, next 3 steps, blockers. | Start of every new session / after `/compact` or `/clear`. | End of every completed turn (overwrite stale history; keep only last 5 commits). | `<= 80 lines` |
| **[PROGRESS.md](./PROGRESS.md)** | **Live Build Matrix**: Feature-by-feature status (`Done`, `Verify`, `In Progress`, `Queued`) + active batch checklist. | Start of session & after finishing any feature/check batch. | After every completed work/test batch so zero build progress is ever lost. | `<= 90 lines` |
| **[INDEX.md](./INDEX.md)** | **Zero-Search Map**: Feature → `src/features/*`, `src/lib/*`, UI primitives, check scripts, docs. | Before searching the repo or briefing a worker. | When adding a new feature folder, UI primitive, or check script. | `<= 120 lines` |
| **[LESSONS.md](./LESSONS.md)** | **Mistake Ledger**: User rules, UI traps, engine quirks, and "never repeat this" fixes. | Before planning UI/feature work; quote relevant bullets in worker briefs. | Whenever the user corrects behavior or a non-obvious bug is solved. | `<= 100 lines` |
| **[todo.md](./todo.md)** | **Committed Backlog**: Approved tasks only, grouped by `In progress`, `Now`, `Queued`, `Phone`. | When picking the next task or checking scope. | Tick `[x]` when committed & verified; prune old `[x]` weekly (git log has history). | Active items |
| **[IDEAS.md](./IDEAS.md)** | **Parking Lot / Inbox**: Unapproved ideas, audit observations, UX brainstorms. | When the user asks for suggestions or audit items. | Immediately when an unrequested idea pops up mid-task (never derail current work). | Triage list |

---

## 2. Model Roster & Tiered Routing (Low Tokens, High Quality)

**Golden Rule**: The main session acts as **Orchestrator** (plans, briefs workers with exact paths from `INDEX.md`, verifies results, updates `STATE.md`, reports concisely). Match worker model cost to cognitive load:

| Tier | Antigravity Models (`swarm` / `invoke_subagent`) | Claude Code Equivalents | What They Are Best At & Should Do | Concurrency & Rules |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 0: Scout & Verifier** *(Cheapest / 100% Quota)* | `gemini-3.8-flash-medium`<br>`gemini-4-hydrogen-low`<br>Subagent: `flash_lite`, `flash` | `haiku-worker` | File lookups, reading & summarizing long docs, i18n key parity (`en.json` vs `hr.json`), small exact copy/string edits, git status/diff/log, running `typecheck` / `vitest` / `check:*`. | Max 6–10. Never use Tier 2/3 for file hunting or test running. |
| **Tier 1: Feature & UI Builder** *(High Quota Workhorse)* | `gemini-4-hydrogen-high`<br>`gemini-4-hydrogen-xhigh`<br>`gemini-4-argon-low` | `sonnet-worker` (standard) | Multi-file React/TS/Tailwind implementation, `SortableStack` card wiring, writing Vitest/Playwright tests, taking & pixel-checking headless screenshots (`390x844` & `1280x800`). | Max 4–5. Brief with exact file paths from `INDEX.md` and rules from `LESSONS.md`. |
| **Tier 2: Orchestrator & Deep Logic** *(Moderate Quota)* | `gemini-4-argon-medium` (Main)<br>`claude-sonnet-5-5-medium`<br>Subagent: `inherit` / `pro` | `sonnet-worker` (complex) / Main Orchestrator | **Main Orchestrator** planning & verification; complex cross-feature state, IndexedDB/sync/crypto logic, tricky CSS/WebKit layout debugging. | Main + 1–2 workers. Keep main context clean of raw logs. |
| **Tier 3: Surgical Escalation** *(Tight Weekly Quota)* | `gemini-4-argon-high`<br>`claude-opus-5-5-high` | `opus-worker` | **Escalation only** when Tier 1/2 failed twice on a hard bug (e.g. `DbReplacedError` races, subtle WebKit bugs, encryption edge cases). | Max 1. Pass `< 30 lines` of distilled repro + failed attempts. |

---

## 3. Token-Saving Discipline (Context Diet)

1. **Zero-Search Briefing**: Check [INDEX.md](./INDEX.md) first. Give every worker exact `src/features/<area>/...` paths, line ranges, and target test commands (`npx vitest run <path>`) so workers never re-index the repo.
2. **Line-Bounded Reads**: Always read large files (`plan.md`, `docs/ui-consistency.md`, `docs/data-model.md`, `src/i18n/*.json`) with line ranges (`StartLine`/`EndLine`), never whole-file dumps.
3. **Strict Worker Reply Cap**: End every worker brief with: *"Reply in <= 15 lines: files changed, test/check pass counts, and screenshot paths."*
4. **No Artifacts**: Do NOT publish Artifacts (user, 2026-11-08: "stop with artifacts"). Give plans, reports, summaries and results directly in the terminal reply in concise markdown.
5. **Context Hygiene**: Update `STATE.md` after each completed turn. When context grows large, remind the user to run `/compact` or `/clear`.

---

## 4. Non-Negotiable Project Rules

### Dev Server
- Start (only if port 3000 is not listening): `nohup npm run dev > server.log 2>&1 & echo $! > server.pid` (node --watch, port 3000, bound 0.0.0.0).
- Stop: `kill $(cat server.pid) 2>/dev/null; pkill -f "node --watch-path=./server.js server.js"`. Confirm with `lsof -nP -iTCP:3000 -sTCP:LISTEN`.
- LAN URLs: `http://192.168.0.69:3000` and secure `https://192.168.0.69:3443` (needed for PIN lock/WebCrypto outside localhost).

### Testing & Headless Screenshots
- **Headless Only**: All browser testing, screenshots, and UI checks run headless (Playwright Chromium/WebKit). Never open visible browser windows. Include `"headless only"` in every UI worker brief.
- **Screenshots**: Save ONLY to `screenshots/` in the project root (`npm run screenshot [path] [name]`). Read the PNG to pixel-check it and report its absolute path.

### UI Quality Rule (Mandatory)
- Every UI change must be pixel-checked on **Phone (`390x844`) in Light AND Mono (B&W) themes** plus **Desktop (`1280x800`)** before committing.
- Spacing and line thicknesses come ONLY from tokens (`docs/ui-consistency.md`). Reuse shared primitives from `src/components/ui/`.
- Icons/glyphs must be optically centred via flex/grid + SVG (never raw text characters like `+`).
- All cards on every sub-tab must live inside `SortableStack` (`npm run check:movable`).

### Simplicity Rule (Mandatory)
- **"This app must be so easy to use that it's inviting every day."**
- Smart defaults over choices; 1–2 taps for daily actions; one-tap repeats.
- Progressive disclosure: advanced options, evidence details, and settings stay behind `More` / `Why?`. One primary action per screen; all inputs optional/skippable; friendly copy with no jargon or guilt.
