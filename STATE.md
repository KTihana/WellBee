# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-06. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`), latest pushed commit includes Batch 1 (Auto Blue-Light Night Mode + Sleep Circadian card).
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **Batch 1 (pushed)** — **Auto Blue-Light Night Mode** ([blueLight.ts](./src/lib/theme/blueLight.ts), [theme/index.ts](./src/lib/theme/index.ts), [themes.css](./src/styles/themes.css), [Settings.tsx](./src/pages/Settings.tsx)) + **Sleep › Light & rhythm** card ([CircadianCard.tsx](./src/features/sleep/CircadianCard.tsx), [SleepPage.tsx](./src/features/sleep/SleepPage.tsx), [sleep.css](./src/styles/sleep.css), [sleep/strings.ts](./src/features/sleep/strings.ts), Dream Diary untouched). Verified Light/Mono/Night phone (`390x844`, `0px` overflow), `typecheck`, `check:spacing`, `build`, and `blueLight.test.ts` (3/3).
2. **`bb2333a`** — Fixed live **Allergies → Doctor Report** sync & translation + **Two-way Supplements ↔ Nutrition Diary sync** for food/protein supplements.
3. **`d2ad195`** — Redesigned Microneedling **Sessions** history card ([NeedleSessions.tsx](./src/features/skincare/NeedleSessions.tsx)).
4. **`c893f94`** — Redesigned Microneedling **Next session** card & Skincare Today recovery banner.
5. **`26325b7`** — Redrew WellBee launcher & web app icon in pure vectors on a pinkish gradient.

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/lib/supplements/ src/features/report/`: **6/6 files (42/42 tests) passed**
- `npm run build`: **succeeded**
- Headless Chrome phone (`390x844`) Light EN, Mono EN, Light HR & Desktop (`1280x800`) screenshots verified (`0px` overflow).

## 4. Next 3 Steps
1. Start **Batch 2** from [todo.md](./todo.md): **Longevity Scorecard & Biomarker Optimal Ranges** (Health › Labs / Review) + **VO2 Max / Zone 2 & Strength Balance** (Fitness › Progress).
2. Continue with **Batch 3** (Skin-Trigger Pattern Finder + Collagen & Skin Fuel meter on Skincare › Progress) and **Batch 4** (Hair Length & Growth Photo Ruler + Hair Nutrient/Lab Guard on Hair care › Progress).
3. Finish with **Batch 5** (Weekly "What Worked This Week" AI Digest).
