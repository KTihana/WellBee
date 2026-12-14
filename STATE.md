# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-14. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`), latest local commit includes **Nutrition › Teas** (`#/nutrition/teas`) with separate tea inventory, brew guide + steep timer, 1-tap brew (Water + Caffeine cutoff + Diary + stock sync), tasting notes/favourites, AI photo scan, and live Daily Vitamins & Tea interactions.
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **Pending commit** — Redesigned **Nutrition › Teas** & **Tea details** from `WellBee – Tea section redesign.html` (`TeaCupIcon`, `TeaSwatch`, 3-cup visual strip, `Best for [slot]` card, `Steep (min)`, inline `Amount left` + `bags` monitoring, `Show N more`), made Photo 1 & 2 open Camera first in AI Scanner, and added automatic German→EN/HR label translation + tea bag count extraction ([TeaCupIcon.tsx](./src/features/teas/TeaCupIcon.tsx), [TeasPage.tsx](./src/features/teas/TeasPage.tsx), [TeaSheet.tsx](./src/features/teas/TeaSheet.tsx), [ProductPhotoScannerSheet.tsx](./src/features/scanner/ProductPhotoScannerSheet.tsx), [productScanner.ts](./src/lib/ai/productScanner.ts), [visionSuite.ts](./src/lib/ai/visionSuite.ts)).
2. **`a695c59`** — Fixed stuck last-digit input bug when clearing grams/quantities in [MealReview.tsx](./src/features/scanner/MealReview.tsx), [ProductPhotoScannerSheet.tsx](./src/features/scanner/ProductPhotoScannerSheet.tsx), and [HaulLabReview.tsx](./src/features/scanner/HaulLabReview.tsx).
3. **`bde7a35`** — Added dedicated **Today › Teas** card (`TodayTeasCard.tsx`) with Morning / Midday / Afternoon / Evening tea recommendations (`src/lib/teas/recommend.ts`, respecting caffeine cutoff), 1-tap tea logging for the selected day, and Settings visibility toggle.
4. **`911985a`** — Added **Nutrition › Teas** (`#/nutrition/teas`) with separate tea inventory (`kind: 'tea'`), tea wishlist, 8 tea types & caffeine filters, brew guide + steep timer, 1-tap Brew (Water + Caffeine cutoff + Diary + stock decrement), tasting notes/origin/brand/rating/favourites, AI photo scan (`hintDomain: 'tea'`), live Daily Vitamins & Tea interactions on Teas & Supplements, and AI Coach context.
5. **`03356a1`** — Added 1-tap **Log now** (`Zabilježi`) primary button beside **Start timer** (`Tajmer`) on the Cold shower card.

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/lib/teas/ src/lib/inventory/ src/lib/ai/ src/features/supplements/`: **12/12 files (79/79 tests) passed**
- `npm run build`: **succeeded**
- Headless Playwright (`390×844` Light/Mono + `1280×800` Desktop): **0px overflow, 0 runtime errors, 0 tea bleed into Food Inventory**

## 4. Next 3 Steps
1. Push to `origin/main` when the user asks so GitHub Actions builds the updated `WellBee.apk`.
2. Try adding/scanning teas in **Nutrition › Teas** and brewing a cup alongside daily vitamins to see live Iron/Mineral/Magnesium timing cues.
3. Pick next item from [todo.md](./todo.md) or user phone feedback.
