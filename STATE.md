# WellBee — Session State (`STATE.md`)
_Last updated: 2026-12-06. Harness: see [AGENTS.md](./AGENTS.md), [PROGRESS.md](./PROGRESS.md), [INDEX.md](./INDEX.md), [LESSONS.md](./LESSONS.md), [IDEAS.md](./IDEAS.md), [todo.md](./todo.md)._

---

## 1. Active Goal & Workspace Status
- **Repo**: `https://github.com/KTihana/WellBee` (`main`), latest local commit pending push (last pushed: `c893f94`).
- **APK CI**: `.github/workflows/build-apk.yml` auto-builds signed `WellBee.apk` (persistent debug keystore `android/app/wellbee-debug.keystore`, auto-incrementing `versionCode`) and publishes to `releases/tag/latest`.
- **Untracked scratch files (leave untouched, do not commit)**: `WellBee logo and loading screen.html`, `WellBee – logo and loading screen.html`, `scripts/audit-phone.mjs`.

## 2. Recent Commits (Last 5)
1. **Local (unpushed)** — Redesigned Microneedling **Sessions** history card ([NeedleSessions.tsx](./src/features/skincare/NeedleSessions.tsx), [moreStrings.ts](./src/features/skincare/moreStrings.ts), [skincare.css](./src/styles/skincare.css)): header count (`N logged`), vertical theme accent bar per session, bold date + relative time (`Yesterday` / `2 weeks ago`), product subtitle, structured `DEPTH` / `NEEDLE` / `WHERE` specs, `TREATED` areas section, and visual `REDNESS` timeline (`Day 0` → `Day 1` → `Day 2`) with theme-adaptive severity dots. Verified Light/Mono/HR phone (`390x844`) & Desktop (`1280x800`), `0px` overflow, `typecheck`, `check:spacing`, `build`, and 15/15 skin tests (165/165).
2. **`c893f94`** — Redesigned Microneedling **Next session** card ([TreatmentsCard.tsx](./src/features/skincare/TreatmentsCard.tsx), [SkinToday.tsx](./src/features/skincare/SkinToday.tsx), [moreStrings.ts](./src/features/skincare/moreStrings.ts), [skincare.css](./src/styles/skincare.css)).
3. **`26325b7`** — Redrew WellBee launcher & web app icon in pure vectors on a pinkish gradient with zero white box (`ic_launcher_foreground_bee.xml`, `ic_launcher_bg_gradient.xml`, `favicon.svg`, regenerated PNGs).
4. **`bef8b8d`** — Cleaned up Microneedling **Next session** card initial layout.
5. **`0c3bd0c`** — 10-item batch: shorter toasts (`1.8s`/`3s`), AI expired product scan warning, bilingual allergies & family history pickers, per-food micronutrients under `More`, post-microneedling AM+PM active pause, product usage frequency & cooldown scheduling (`frequency.ts`), flexible custom nap minutes, pumpkin seed oil staple, and sub-tab swipe (`AppShell.tsx`).

## 3. Verification Status
- `npm run typecheck`: **0 errors**
- `npm run check:spacing`: **0 violations**
- `npx vitest run src/lib/skin/ src/features/skincare/`: **15/15 files (165/165 tests) passed**
- `npm run build`: **succeeded**
- Headless Chrome phone (`390x844`) Light EN, Mono EN, Light HR & Desktop (`1280x800`) screenshots verified (`0px` overflow).

## 4. Next 3 Steps
1. Wait ~3 min for GitHub Actions to publish `WellBee.apk` from `c893f94`, then update in-app via **Settings → App update** (data persists across updates).
2. Verify on phone: new vector bee launcher icon + redesigned Microneedling Next session card & Skincare Today recovery banner.
3. Pick next item from [todo.md](./todo.md) or user phone feedback.
