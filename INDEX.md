# WellBee Zero-Search Codebase Map (`INDEX.md`)

_Use this index to locate exact files before reading or briefing workers. Never run broad repo searches when the path is listed here._

---

## 1. Feature Domains (`src/features/` ↔ `src/lib/` ↔ `docs/`)

| Domain | UI Feature Folder (`src/features/`) | Logic & Store (`src/lib/`) | Spec / Reference Doc (`docs/`) | Targeted Test Command |
| :--- | :--- | :--- | :--- | :--- |
| **Today & Home** | `src/features/today/` (`RipplesCard`), `warm/`, `pending/` | `src/lib/sections.ts`, `adherence.ts`, `cardOrder.ts`, `trackedDays.ts`, `src/lib/ripples/` | `docs/style-guide.md`, `docs/design-spec.md`, `docs/ui-consistency.md` | `npx vitest run src/lib/ripples/ src/lib/sections.test.ts src/lib/cardOrder.test.ts` |
| **Skincare** | `src/features/skincare/`, `products/` | `src/lib/skin/`, `products/`, `careDays.ts`, `careHistory.ts`, `progressPhotos.ts`, `uv.ts` | `docs/skincare-spec.md`, `docs/catalog-sources.md` | `npx vitest run src/features/skincare/ src/lib/skin/` |
| **Hair care** | `src/features/haircare/` | `src/lib/hair/`, `careDays.ts`, `progressPhotos.ts` | `docs/haircare-spec.md` | `npx vitest run src/features/haircare/ src/lib/hair/` |
| **Teeth** | `src/features/teeth/` | `src/lib/teeth.ts`, `teethCatalog.ts`, `teethData.ts`, `teethRecommend.ts`, `teethReport.ts` | `docs/teeth-sources.md` | `npx vitest run src/lib/teeth.test.ts src/lib/teethReport.test.ts` |
| **Nutrition, Gut, Teas & Water** | `src/features/nutrition/`, `recipes/`, `inventory/`, `teas/`, `supplements/`, `water/` | `src/lib/diet.ts`, `foods/`, `recipes/`, `inventory/`, `teas/`, `supplements/`, `gut.ts`, `meal-window.ts`, `eating-status.ts`, `caffeine.ts` | `docs/food-sources.md`, `docs/photo-food.md` | `npx vitest run src/lib/teas/ src/lib/diet.test.ts src/lib/gut.test.ts src/lib/meal-window.test.ts` |
| **Fitness** | `src/features/fitness/` | `src/lib/fitness/`, `fitness.ts`, `goals.ts` | `docs/elevate-fitness-reference.md` | `npx vitest run src/lib/fitness.test.ts` |
| **Mind, Calm & Habits** | `src/features/mind/`, `calm/`, `habits/`, `experiments/` | `src/lib/mind/`, `mood-insights.ts`, `stress.ts`, `habits.ts`, `habitPatterns.ts`, `focusPatterns.test.ts`, `mindReport.ts` | `docs/mind-sources.md` | `npx vitest run src/lib/mood-insights.test.ts src/lib/stress.test.ts src/lib/habits.test.ts` |
| **Sleep & Dreams** *(Hands-off!)* | `src/features/sleep/` | `src/lib/sleep.ts`, `sleep-insights.ts`, `dream-links.ts` | `docs/sleep-insights.md` | `npx vitest run src/lib/sleep.test.ts src/lib/sleep-insights.test.ts` |
| **Cycle** | `src/features/cycle/` | `src/lib/cycle.ts`, `cycle-history.ts`, `cycle-insights.ts`, `cycleFlags.ts`, `phase-plan.ts` | `docs/spec-summary.md` | `npx vitest run src/lib/cycle.test.ts src/lib/cycle-history.test.ts` |
| **Health, Labs, Peptides & Report** | `src/features/health/`, `labs/`, `peptides/`, `review/`, `report/`, `pdf/` | `src/lib/labs/`, `peptides.ts`, `checkups.ts`, `readings.ts`, `medicalHistory.ts`, `doctorReport.ts`, `visitPrep.ts`, `pdf/` | `docs/peptides-dosing-research.md`, `docs/peptides-sources.md` | `npx vitest run src/lib/peptides.test.ts src/lib/readings.test.ts src/lib/doctorReport.test.ts` |
| **DNA** | `src/features/dna/` | `src/lib/dna/` | `docs/dna-engine.md`, `docs/dna-integration.md`, `docs/aura-dna-ideas.md` | `npx vitest run src/lib/dna/` |
| **Calendar & Routines** | `src/features/calendar/`, `routine/` | `src/lib/calendar.ts`, `recurrence.ts`, `routines.ts`, `routine/`, `ics.ts`, `skipExcused.ts` | `docs/ui-consistency.md` | `npx vitest run src/lib/calendar.test.ts src/lib/recurrence.test.ts src/lib/routines.test.ts` |
| **Settings, Sync, Lock & Backup** | `src/features/customize/`, `backup/`, `sync/`, `lock/`, `setup/`, `reminders/`, `sample/` | `src/lib/db/`, `crypto/`, `backup/`, `sync/`, `reminders/`, `profile.ts`, `theme/`, `sample/` | `docs/data-model.md`, `docs/data-safety.md`, `docs/sync.md`, `docs/stable-cutover.md` | `npx vitest run src/lib/profile.test.ts` |
| **AI Coach & Photo Product Scanner** | `src/features/coach/`, `src/features/scanner/` (`ProductPhotoScannerSheet`, `MealReview`, `HaulLabReview`), `src/features/sleep/` (`DreamAiReflect`, `DreamInsightsSheet`), `src/features/routine/PlanAiCard.tsx` | `src/lib/ai/context.ts`, `productScanner.ts`, `visionSuite.ts`, `buyCheck.ts`, `dreamAi.ts`, `planAi.ts`, `saveScannedProduct.ts`, `saveVisionResult.ts`, `server/ai.js` | `STATE.md` | `npx vitest run src/lib/ai/` |

---

## 2. Shared UI Primitives (`src/components/ui/`)

Always reuse these instead of custom markup:
- **Layout & Cards**: `Card.tsx`, `SortableStack.tsx` (`sortable.css`), `SectionHeader.tsx`, `SubTabs.tsx`, `ListRow.tsx`, `SwipeRow.tsx`, `Disclosure.tsx`, `ConfirmSheet.tsx`
- **Controls & Inputs**: `Button.tsx`, `Segmented.tsx` (app-wide 3-step control; supports `disabled`), `Chip.tsx`, `Stepper.tsx`, `TimeStepper.tsx`, `TimeField.tsx`, `TimeRange.tsx`, `DaySwitcher.tsx` (compact left date picker under title), `StartedField.tsx`, `SwitchRow.tsx`, `Tick.tsx`
- **Indicators & Icons**: `ProgressRing.tsx`, `StackedMacroBar.tsx`, `Tag.tsx`, `DnaBadge.tsx`, `FaceIcons.tsx`, `FaceRow.tsx`, `FavoriteStar.tsx`, `RemoveButton.tsx`, `ClearButton.tsx`, `CloseButton.tsx`, `SeeLink.tsx`
- **Showcase Route**: `#/kit` (dev-only component showcase)

---

## 3. Localization (`src/i18n/`)

- `src/i18n/en.json` & `src/i18n/hr.json` — Keep keys in strict parity. Read with line ranges (`grep -n` first, then `read_file` with `StartLine`/`EndLine`).
- `docs/hr-glossary.md` — Canonical Croatian terminology (natural HR, never raw anglicisms like "Mikroneedling" → use "Mikroigličanje").

---

## 4. Verification & Check Scripts (`package.json`)

| Check | Command | When to Run |
| :--- | :--- | :--- |
| **Typecheck** | `npm run typecheck` | After every code edit (fast, mandatory before commit). |
| **Targeted Unit Tests** | `npx vitest run <dir-or-file>` | After editing any `src/lib/*` or `src/features/*` file. |
| **Headless Screenshot** | `npm run screenshot [route] [name]` | Saves to `screenshots/<name>-<timestamp>.png`. Read PNG to verify. |
| **Layout & Spacing Guards** | `npm run check:spacing`, `npm run check:padding`, `npm run check:snug`, `npm run check:wide` | After any UI, CSS, card, or layout change. |
| **Movable Cards Guard** | `npm run check:movable` | After adding/modifying any tab or card (all cards must be inside `SortableStack`). |
| **Nav & Tabs Guards** | `npm run check:nav`, `npm run check:tabs`, `npm run check:shift`, `npm run check:ticks` | After modifying navigation, sub-tabs, or list rows. |
| **Contrast & i18n** | `npm run check:contrast`, `npm run check:i18n` | `check:i18n` takes >10m; run standalone in a background Tier 0 worker. |
