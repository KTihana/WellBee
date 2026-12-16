# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-16. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`) — shipped **Signal → Ripple → Nudge** cross-domain engine, editable **Every day** ticks on Today, **Sleep `7 / 30 / All`** chart range, and **Doctor Report Short** active-supplements summary.
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **Visual Style Guide + Aesthetic Unification (`docs/style-guide.md`)** — Created [docs/style-guide.md](./docs/style-guide.md) documenting WellBee's Mix black-border theme, typography, colors, buttons, chips, segmented controls, and hairline-list rule; replaced boxy inner borders in `RipplesCard` (`ripples.css`, `RipplesCard.tsx`) with clean hairline-divided rows and removed purple/accent text from `TodayTeasCard` (`teas.css`).
2. **`b341772`** — Signal → Ripple → Nudge, Editable Every Day, Sleep 7/30/All & Short Report.
2. **Ran-out products fix** (`ranOut.ts`, `rows.ts`).
3. **`0142345`** — Redesigned **Today › Teas** card (`TodayTeasCard.tsx`, `teas.css`, `strings.ts`).
4. **`ee1187f`** — Added **Sleep** (hours) and **Energy** trend charts in **Mind › Mood**.
5. **`603e667`** — Sleep multi-week chart & flush keyboard Coach composer.

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/lib/ripples/ src/features/nutrition/dailyStaples.test.ts src/features/nutrition/supplementNutrients.test.ts src/lib/sleep.test.ts src/features/report/reportDoc.test.ts src/lib/sync/stapleMerge.test.ts src/lib/teas/ src/lib/supplements/`: **9/9 files (96/96 tests) passed**
- `npm run build`: **succeeded**
- Note: `check:movable` / `screenshot` Playwright browser binaries are not installed (`npx playwright install` needed for headless screenshots).

## 4. Next 3 Steps
1. Test the new **Today's connections** card, **Every day** `Edit` sheet, **Sleep `7 / 30 / All`**, and **Doctor Report Short** on phone / APK build.
2. Run `npx playwright install` if headless browser checks are needed locally.
3. Pick next item from [todo.md](./todo.md) or user feedback.
