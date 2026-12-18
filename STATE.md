# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-18. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`) — shipped **Signal → Ripple → Nudge** cross-domain engine, editable **Every day** ticks on Today, **Sleep `7 / 30 / All`** chart range, and **Doctor Report Short** active-supplements summary.
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **AI Meal Vitamins/B12, Mono Flow Swatches & 1-Piece Search (`c08eebd`, `5c46f53`, `ea2f526`)** — Fixed AI Coach & Meal Scanner micronutrient logging + `NutrientEditor`, grayscale flow swatches in Mono, and 1-piece default / catalogue-first food search.
2. **GitHub Showcase Refresh (`docs/showcase/*.png`)** — Regenerated all 9 README showcase screenshots (`860×2008` @ 2×) showing the new **Today's connections** card, **Sleep `7 / 30 / All`**, and updated **AI Coach** composer.
2. **`a3749a1` / `8c21a6d`** — Created [docs/style-guide.md](./docs/style-guide.md) and unified `RipplesCard` + `TodayTeasCard` with WellBee's aesthetic.
2. **`b341772`** — Signal → Ripple → Nudge, Editable Every Day, Sleep 7/30/All & Short Report.
2. **Ran-out products fix** (`ranOut.ts`, `rows.ts`).
3. **`0142345`** — Redesigned **Today › Teas** card (`TodayTeasCard.tsx`, `teas.css`, `strings.ts`).
4. **`ee1187f`** — Added **Sleep** (hours) and **Energy** trend charts in **Mind › Mood**.
5. **`603e667`** — Sleep multi-week chart & flush keyboard Coach composer.

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/features/nutrition/supplementNutrients.test.ts src/lib/ai/productScanner.test.ts src/features/supplements/`: **5/5 files (44/44 tests) passed**
- `npm run build`: **succeeded**
- Uncommitted: supplement photo `actives` extraction & `nutrientsFromSupplement` mapping (ready to commit/push).
- Headless Chrome (`390×844` Light & Mono): **0px overflow**, verified hourly Supplements plan (`08:00` / `13:00` / `21:00`), shopping list `×` remove, and centered `900 ms` `Undone` toast.

## 4. Next 3 Steps
1. Test the new **Today's connections** card, **Every day** `Edit` sheet, **Sleep `7 / 30 / All`**, and **Doctor Report Short** on phone / APK build.
2. Run `npx playwright install` if headless browser checks are needed locally.
3. Pick next item from [todo.md](./todo.md) or user feedback.
