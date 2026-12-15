# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-15. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`), latest local commit includes **Nutrition › Teas** (`#/nutrition/teas`) with separate tea inventory, brew guide + steep timer, 1-tap brew (Water + Caffeine cutoff + Diary + stock sync), tasting notes/favourites, AI photo scan, and live Daily Vitamins & Tea interactions.
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **Pending commit** — Removed **Eaten today** from Today (`Today.tsx`, `Settings.tsx`), removed **Light & rhythm** from Sleep (`SleepPage.tsx`), upgraded Sleep chart with `7 / 14 / 30 nights` range, uniform 2-line date ticks, and non-breaking `h` units (`WeekChart.tsx`, `sleep.ts`, `sleep.css`, `strings.ts`), and lowered AI Coach composer flush above the keyboard (`AppShell.tsx`, `components.css`, `coach.css`).
2. **`10a5cc9`** — Fixed AI Coach mobile right-edge clipping (`grid-template-columns: minmax(0, 1fr)`) and redesigned composer into a full-width auto-growing textarea with a bottom `[Photo] ... [Mic] [Send]` bar ([CoachPage.tsx](./src/features/coach/CoachPage.tsx), [coach.css](./src/features/coach/coach.css)).
3. **`30c1ad3`** — Added visible `Calories (kcal)` / `Protein (g)` / `Carbs (g)` / `Fat (g)` labels above each Nutrition per 100g input in [ProductPhotoScannerSheet.tsx](./src/features/scanner/ProductPhotoScannerSheet.tsx), [scanner.css](./src/features/scanner/scanner.css), and [strings.ts](./src/features/scanner/strings.ts).
4. **`cb966e1`** — Added multimodal photo upload to **AI Coach** chat (`CoachPage.tsx`, `server/ai.js`, `coach.css`, `strings.ts`) and wired supplement calories (`kcalPer100`, e.g. Bio Weizenkeime 367 kcal/100g) into Nutrition Diary & AI scanner (`entities.ts`, `foodSync.ts`, `supplements/actions.ts`, `SuppSheet.tsx`, `saveScannedProduct.ts`).
5. **`35fa241`** — Removed standalone *Daily vitamins & tea* box and placed live vitamin wait/pairing cues directly on each tea item ([TeasPage.tsx](./src/features/teas/TeasPage.tsx), [strings.ts](./src/features/teas/strings.ts), [teas.css](./src/styles/teas.css)).

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/lib/supplements/ src/lib/ai/ src/features/supplements/`: **12/12 files (81/81 tests) passed**
- `npm run build`: **succeeded**
- Headless Chrome (`390×844` Light/Mono HR + `1280×800` Desktop on `#/coach`): **0px overflow, 0 runtime errors, photo attach enables Send**

## 4. Next 3 Steps
1. Push to `origin/main` when the user asks so GitHub Actions builds the updated `WellBee.apk`.
2. Try adding/scanning teas in **Nutrition › Teas** and brewing a cup alongside daily vitamins to see live Iron/Mineral/Magnesium timing cues.
3. Pick next item from [todo.md](./todo.md) or user phone feedback.
