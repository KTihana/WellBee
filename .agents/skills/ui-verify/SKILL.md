---
name: ui-verify
description: >-
  Use this skill whenever verifying UI changes, taking screenshots, or running
  layout and design checks in WellBee. Enforces headless-only execution,
  phone-first light/mono pixel checks, and spacing/movable guard scripts.
---

# WellBee Headless UI Verification Protocol

Visual polish and effortless simplicity are mandatory in WellBee. Load this skill whenever you or a worker finishes a UI change.

## 1. Golden Rules
- **Headless Only**: All Playwright scripts and browser checks MUST run headless. Never open a visible browser window.
- **Screenshots Directory Only**: Save all PNGs to `/Users/tihanakrnac/Desktop/WellBee/screenshots/` (gitignored). Never write screenshots to `/tmp` or elsewhere.
- **Phone First (`390x844`)**: Every changed screen must be checked on **Phone (`390x844`) in Light AND Mono (B&W) themes**, plus **Desktop (`1280x800`)**, in both **EN** and **HR** when copy changes.

## 2. Step-by-Step Verification Sequence

1. **Ensure Dev Server is Running on Port 3000**:
   - Check with `lsof -nP -iTCP:3000 -sTCP:LISTEN`.
   - Only if not running, start it: `nohup npm run dev > server.log 2>&1 & echo $! > server.pid`.
2. **Fast Static & Unit Checks**:
   - `npm run typecheck`
   - `npx vitest run <changed-domain-paths>`
3. **Capture & Read Headless Screenshots**:
   - Run `npm run screenshot [route] [name]` (or a targeted script in `scripts/shots/`).
   - Call `read_file` on the generated `screenshots/<name>-<timestamp>.png` file to visually inspect:
     - Optical centring of icons/glyphs (SVG + flex/grid centring).
     - Identical page side margins, card padding, card gaps, and nav/FAB gaps.
     - No cramped, truncated, or 2-row wrapped button/pill labels (especially in Croatian `hr`).
     - Compact left-aligned `DaySwitcher` under the title (never full-width).
4. **Run Layout & Consistency Guard Scripts**:
   - `npm run check:spacing` — verifies token-based gaps/paddings across screens.
   - `npm run check:movable` — verifies all sub-tab cards are inside `SortableStack`.
   - `npm run check:snug` / `npm run check:padding` / `npm run check:wide` — when modifying card stacks, desktop columns, or padding.
5. **Report Concisely**:
   - State the exact check commands passed and list the absolute paths of the inspected screenshots in `screenshots/`.
