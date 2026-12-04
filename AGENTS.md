# WellBee Agent Harness (`AGENTS.md`)

WellBee is a local-first health & care web/APK app (`/Users/tihanakrnac/Desktop/WellBee`).
Stack: Node 24 + Express 5 (`server.js`) + Vite + React 19 + TS + Tailwind v4 (`src/`) + IndexedDB (`idb`) + Capacitor Android.

---

## 1. Markdown Memory System (Read Before Acting)

To keep context under ~30K tokens while preserving 100% continuity, state is split across 5 focused files:

| File | Role | When to Read | When to Update | Size Cap |
| :--- | :--- | :--- | :--- | :--- |
| **[STATE.md](./STATE.md)** | **Relay Baton**: Active goal, uncommitted tree state, in-flight work, next 3 steps, blockers. | Start of every new session / after `/compact`. | End of every completed turn (overwrite stale history; keep only last 5 commits). | `<= 80 lines` |
| **[PROGRESS.md](./PROGRESS.md)** | **Live Build Matrix**: Feature-by-feature status (`Done`, `Verify`, `In Progress`, `Queued`) + active batch checklist. | Start of session & after finishing any feature/check batch. | After every completed work/test batch so zero build progress is ever lost. | `<= 90 lines` |
| **[INDEX.md](./INDEX.md)** | **Zero-Search Map**: Feature → `src/features/*`, `src/lib/*`, UI primitives, check scripts, docs. | Before searching the repo or briefing a worker. | When adding a new feature folder, UI primitive, or check script. | `<= 120 lines` |
| **[LESSONS.md](./LESSONS.md)** | **Mistake Ledger**: User rules, UI traps, engine quirks, and "never repeat this" fixes. | Before planning UI/feature work; quote relevant bullets in worker briefs. | Whenever the user corrects behavior or a non-obvious bug is solved. | `<= 100 lines` |
| **[todo.md](./todo.md)** | **Committed Backlog**: Approved tasks only, grouped by `In progress`, `Now`, `Queued`, `Phone`. | When picking the next task or checking scope. | Tick `[x]` when committed & verified; prune old `[x]` weekly (git log has history). | Active items |
| **[IDEAS.md](./IDEAS.md)** | **Parking Lot / Inbox**: Unapproved ideas, audit observations, UX brainstorms. | When the user asks for suggestions or audit items. | Immediately when an unrequested idea pops up mid-task (never derail current work). | Triage list |

---

## 2. Model Roster & Tiered Routing (Low Tokens, High Quality)

**Golden Rule**: Match model cost to cognitive load. Never spend Tier 2/3 quota on file discovery, log reading, or running check scripts.

### A. Subagents (`invoke_subagent` — Fast Isolated Context)
| Tier / `Model` Param | Best At | What They Should Do | Output Contract |
| :--- | :--- | :--- | :--- |
| **Scout / Lite** (`flash_lite` / `flash` on `research`) | Fast grep, reading large docs (`docs/*.md`), i18n key diffing, summarizing test failures. | Locate exact file paths + line numbers; extract spec rules from 40KB docs so the main session never reads them raw. | `<= 15 lines`: exact `path:line` + bullet digest. |
| **Browser** (`flash` on `browser`) | Live webview verification if explicitly needed (note: WellBee UI checks use headless Playwright scripts first). | Interactive web tasks when requested by user. | Host-verified summary + screenshot path. |
| **Specialist** (`inherit` / `pro` on `self`) | Isolated single-feature implementation or test debugging that doesn't need a full multi-agent board. | Edit 1–3 files, run `typecheck` + targeted `vitest`, return diff summary. | `<= 20 lines`: files changed, commands passed, open edge cases. |

### B. Swarm Workers (`swarm` — Parallel Multi-Feature Execution)
| Tier & Models | Quota Profile | Best At | Max Parallel & Escalation Rule |
| :--- | :--- | :--- | :--- |
| **Tier 0: Fast Scout & Verifier**<br>`gemini-3.8-flash-medium`<br>`gemini-4-hydrogen-low` | **100% / Fast reset** (Cheapest) | Running `typecheck`, `vitest`, `check:spacing/snug/movable/i18n`; reading/summarizing files; 1-file copy/HR string edits; git status/diff checks. | **Up to 6**. Default choice for read-only audits, test runners, and mechanical fixes. |
| **Tier 1: Daily Feature & UI Builder**<br>`gemini-4-hydrogen-high`<br>`gemini-4-hydrogen-xhigh`<br>`gemini-4-argon-low` | **67%–100%** (High efficiency) | Standard multi-file React/TS/Tailwind work, `SortableStack` wiring, writing unit/e2e tests, taking & pixel-checking headless screenshots (`390x844` & `1280x800`). | **Up to 4** (`workspace: "share"` if editing concurrently). Give exact files from `INDEX.md`. |
| **Tier 2: Orchestrator & Complex Logic**<br>`gemini-4-argon-medium` (Main)<br>`claude-sonnet-5-5-medium` | **Moderate** (Preserve) | **Main session orchestrator** (planning, non-overlapping file splits, judging screenshots, updating `STATE.md`). Complex cross-tab state, IndexedDB/sync, tricky CSS/WebKit layout fixes. | **Main + 1–2 workers**. Orchestrator does **not** run noisy loops or bulk edits inline. |
| **Tier 3: Surgical Escalation**<br>`gemini-4-argon-high`<br>`claude-opus-5-5-high` | **Tight weekly quota** (36%–67%) | **Escalation only**: bugs Tier 1/2 failed twice (e.g. `DbReplacedError` races, crypto/PIN lock edge cases, WebKit layout bugs). | **Max 1**. Pass `< 30 lines` of distilled repro + failed attempts. |

---

## 3. Token-Saving Discipline (Context Diet)

1. **Zero-Search Briefing**: Check [INDEX.md](./INDEX.md) first. Give every subagent/worker the exact `src/features/<area>/...` paths, line ranges, and target test command (`npx vitest run <path>`) in its brief so it skips repo-wide exploration.
2. **Line-Bounded Reads**: Always pass `StartLine` and `EndLine` to `read_file` on files `> 200` lines (especially `plan.md`, `docs/ui-consistency.md`, `docs/data-model.md`, `src/i18n/*.json`).
3. **Targeted Checks First**: Run single-domain tests (`npx vitest run src/lib/skin/`) during iteration; run full `npm run check:*` suites once per batch via a Tier 0/1 verifier worker.
4. **Strict Worker Reply Cap**: Every worker brief must end with: *"Reply in <= 15 lines: files changed, verification output (pass/fail counts), and screenshot paths."*
5. **No Artifacts**: Never create Antigravity Artifact files (`UserFacing: true`). Output all plans, reports, and summaries directly in the terminal reply as concise Markdown.
6. **Automatic Context Guard & Mandatory Footer**:
   - `.agents/hooks.json` (`context-guard.mjs`) monitors live transcript size (`~110K` warn / `~180K` critical) and file freshness on every turn.
   - Save what we are making into `PROGRESS.md` and `STATE.md` after every completed batch.
   - End every work reply with a 1-line **Context & Progress Footer**:
     `📌 Saved: STATE.md & PROGRESS.md | Context: [Healthy / Getting Heavy — run /compact or open a new chat with: "Read STATE.md and PROGRESS.md and continue"]`

---

## 4. Non-Negotiable Project Rules

### UI Quality (Mandatory)
- **Visual Polish**: Every UI change must be pixel-checked headless before reporting done (see `.agents/skills/ui-verify/SKILL.md`).
- **Phone First**: Capture & inspect phone (`390x844`) screenshots in **Light AND Mono (B&W)** themes, plus desktop (`1280x800`), saved only to `screenshots/`.
- **Tokens Only**: Spacing and line thicknesses come strictly from shared tokens (`docs/ui-consistency.md`). Reuse components from `src/components/ui/` (`Card`, `Button`, `Chip`, `Segmented`, `SortableStack`, `DaySwitcher`, `Disclosure`).
- **Optical Centring**: Icons/glyphs (e.g. FAB `+`) use SVG + flex/grid centring, never raw text characters.

### Simplicity (Mandatory)
- **"So easy it's inviting every day"**: Smart defaults over choices; 1–2 taps for daily actions; repeating items are one-tap repeats.
- **Progressive Disclosure**: Advanced details, evidence, and settings stay behind `More` / `Why?` (`Disclosure`). One primary action per screen; every input optional/skippable; friendly, jargon-free copy.

### Dev Server, Testing & Git
- **Dev Server**: Runs on port 3000 (`http://192.168.0.69:3000`, HTTPS `https://192.168.0.69:3443`). Check with `lsof -nP -iTCP:3000 -sTCP:LISTEN` before starting; never spawn duplicate servers.
- **Headless Only**: All Playwright/browser checks run **headless**. Never open visible browser windows.
- **Git**: Branch `main`. Commit completed, typechecked units with clear messages; never push unless asked; never commit `node_modules`, `screenshots/*.png`, `certs/`, `WellBee-keys/`, `.env`, `server.log`, or `server.pid`.
