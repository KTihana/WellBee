# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-18. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`) — shipped **Signal → Ripple → Nudge** cross-domain engine, editable **Every day** ticks on Today, **Sleep `7 / 30 / All`** chart range, and **Doctor Report Short** active-supplements summary.
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **Treadmill `m:ss` Time Input & Recent Workout Detail Sheet Fix** — Added `DurationBox` (`m:ss` with `:` + exact `durationSec` persistence) in `NumBox.tsx` / `ExerciseRows.tsx` / `WorkoutView.tsx`, and stacked exercises cleanly with hairline dividers in `WeekCard.tsx` (`.fit-detail`) so long set lists never crush exercise names.
2. **Fitness Routine Deletion, Treadmill/Cardio Logger, Per-Set Editing, Workout/Calendar Dedup & UI Polish (`b0ab2d8`)** — Fixed stale-ref routine deletion bug in `RoutineEditor.tsx`, added Life Fitness treadmill/cardio logging, inline per-set editing, workout/calendar dedup, Calendar alignment, Nutrition calories row, `Every day` inline `Edit` + bordered `.ui-input`, and removed Supplements spacing text.
2. **AI Meal Vitamins/B12, Mono Flow Swatches & 1-Piece Search (`c08eebd`, `5c46f53`, `ea2f526`)** — Fixed AI Coach & Meal Scanner micronutrient logging + `NutrientEditor`, grayscale flow swatches in Mono, and 1-piece default / catalogue-first food search.
3. **GitHub Showcase Refresh (`docs/showcase/*.png`)** — Regenerated all 9 README showcase screenshots (`860×2008` @ 2×) showing the new **Today's connections** card, **Sleep `7 / 30 / All`**, and updated **AI Coach** composer.
4. **`a3749a1` / `8c21a6d`** — Created [docs/style-guide.md](./docs/style-guide.md) and unified `RipplesCard` + `TodayTeasCard` with WellBee's aesthetic.
5. **`b341772`** — Signal → Ripple → Nudge, Editable Every Day, Sleep 7/30/All & Short Report.

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/features/fitness/ src/lib/fitness/ src/lib/live.test.ts src/features/nutrition/ src/lib/calendar.test.ts`: **35/35 files (323/323 tests) passed**
- `npm run build`: **succeeded**
- Headless Chrome (`390×844` Light & Mono): **0px overflow** across Today, Every day Edit sheet, Nutrition, Fitness, and Calendar.

## 4. Next 3 Steps
1. Test the new **Today's connections** card, **Every day** `Edit` sheet, **Sleep `7 / 30 / All`**, and **Doctor Report Short** on phone / APK build.
2. Run `npx playwright install` if headless browser checks are needed locally.
3. Pick next item from [todo.md](./todo.md) or user feedback.
