# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-14. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`), latest local commit includes **Nutrition › Teas** (`#/nutrition/teas`) with separate tea inventory, brew guide + steep timer, 1-tap brew (Water + Caffeine cutoff + Diary + stock sync), tasting notes/favourites, AI photo scan, and live Daily Vitamins & Tea interactions.
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **Pending commit** — Added **Nutrition › Teas** (`#/nutrition/teas`) with separate tea inventory (`kind: 'tea'`), tea wishlist, 8 tea types & caffeine filters, brew guide + steep timer, 1-tap Brew (Water + Caffeine cutoff + Diary + stock decrement), tasting notes/origin/brand/rating/favourites, AI photo scan (`hintDomain: 'tea'`), live Daily Vitamins & Tea interactions on Teas & Supplements, and AI Coach context ([TeasPage.tsx](./src/features/teas/TeasPage.tsx), [TeaSheet.tsx](./src/features/teas/TeaSheet.tsx), [SteepTimerBar.tsx](./src/features/teas/SteepTimerBar.tsx), [catalog.ts](./src/lib/teas/catalog.ts), [interactions.ts](./src/lib/teas/interactions.ts), [teas.css](./src/styles/teas.css)).
2. **`03356a1`** — Added 1-tap **Log now** (`Zabilježi`) primary button beside **Start timer** (`Tajmer`) on the Cold shower card in [PracticeTab.tsx](./src/features/mind/PracticeTab.tsx) & [practiceStrings.ts](./src/features/mind/practiceStrings.ts).
3. **`32920f0`** — Removed duplicate full-width `Estimate meal (AI)` button from [AddFoodSheet.tsx](./src/features/nutrition/AddFoodSheet.tsx).
4. **`99d0d88`** — Saved noticed barcodes from AI food & meal photo scans directly into the local encrypted `products` barcode database.
5. **`0e61d94`** — Made horizontal swiping between sub-tabs easier and more responsive in [AppShell.tsx](./src/components/layout/AppShell.tsx).

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/lib/teas/ src/lib/inventory/ src/lib/ai/ src/features/supplements/`: **12/12 files (76/76 tests) passed**
- `npm run build`: **succeeded**
- Headless Playwright (`390×844` Light/Mono + `1280×800` Desktop): **0px overflow, 0 runtime errors, 0 tea bleed into Food Inventory**

## 4. Next 3 Steps
1. Push to `origin/main` when the user asks so GitHub Actions builds the updated `WellBee.apk`.
2. Try adding/scanning teas in **Nutrition › Teas** and brewing a cup alongside daily vitamins to see live Iron/Mineral/Magnesium timing cues.
3. Pick next item from [todo.md](./todo.md) or user phone feedback.
