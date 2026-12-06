# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-06. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`), latest local commit pending push (last pushed: `c893f94`).
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **Local (unpushed)** — Fixed live **Allergies → Doctor Report** sync & translation ([reportDoc.ts](./src/features/report/reportDoc.ts), [useReportData.ts](./src/features/report/useReportData.ts), [Setup.tsx](./src/features/setup/Setup.tsx)) + **Two-way Supplements ↔ Nutrition Diary sync** for food/protein supplements like *Iced coffee protein* ([foodSync.ts](./src/lib/supplements/foodSync.ts), [supplements/actions.ts](./src/features/supplements/actions.ts), [supplements/hooks.ts](./src/features/supplements/hooks.ts), [nutrition/actions.ts](./src/features/nutrition/actions.ts)). Verified `typecheck`, `build`, and 6/6 test files (42/42 tests).
2. **`d2ad195`** — Redesigned Microneedling **Sessions** history card ([NeedleSessions.tsx](./src/features/skincare/NeedleSessions.tsx), [moreStrings.ts](./src/features/skincare/moreStrings.ts), [skincare.css](./src/styles/skincare.css)).
3. **`c893f94`** — Redesigned Microneedling **Next session** card ([TreatmentsCard.tsx](./src/features/skincare/TreatmentsCard.tsx), [SkinToday.tsx](./src/features/skincare/SkinToday.tsx), [moreStrings.ts](./src/features/skincare/moreStrings.ts), [skincare.css](./src/styles/skincare.css)).
4. **`26325b7`** — Redrew WellBee launcher & web app icon in pure vectors on a pinkish gradient with zero white box.
5. **`bef8b8d`** — Cleaned up Microneedling **Next session** card initial layout.

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/lib/supplements/ src/features/report/`: **6/6 files (42/42 tests) passed**
- `npm run build`: **succeeded**
- Headless Chrome phone (`390x844`) Light EN, Mono EN, Light HR & Desktop (`1280x800`) screenshots verified (`0px` overflow).

## 4. Next 3 Steps
1. Wait ~3 min for GitHub Actions to publish `WellBee.apk` from `c893f94`, then update in-app via **Settings → App update** (data persists across updates).
2. Verify on phone: new vector bee launcher icon + redesigned Microneedling Next session card & Skincare Today recovery banner.
3. Pick next item from [todo.md](./todo.md) or user phone feedback.
