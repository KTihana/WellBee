# Elevate fitness reference (what to rebuild Fitness from)

**Update 2026-11-10:** Fitness was rebuilt from this doc. The user then decided to remove Zone 2 / Easy cardio everywhere (it is not in Elevate); only Steps stay as an activity row. Walks and cardio still save as workouts and count in This week and Recent workouts. Mentions of Zone 2 below are history.

Written 2026-11-10 after the user said "i dont like fitness at all ... remake the whole thing, do it like Elevate". Research only; no app code changed. `project WellBee/dna/` was not touched.

All PNGs are in `screenshots/elevate-fitness/` (gitignored), headless Chromium. Prefix key: `r2-` = Elevate mobile redesign 2 (35 boards), `fc-` = Finalchoices (43 boards), `old-` = JPG/PNG the old Expo app shipped, `olddist-` = the old Expo web bundle `WellBee-App/wellbee-mobile/dist` rendered at 390x844 @2x, `cur-` = current WellBee. The number in a file name is the board/page number in the HTML/PDF (HTML order = PDF order).

## 0. Sources and which wins

| Source | What it holds for fitness |
|---|---|
| `Elevate mobile redesign 2.pdf/.html` | 35 phone boards, plain + "Mix" variant. Fitness boards: 9 Fitness, 13 Mix-Fitness, 19 New routine, 20 Workout, 22 Mix-New routine, 23 Mix-Workout, 24 Mix-Progress, 25 Progress; Today (1, 5) and DNA (32, 34) carry fitness bits. |
| `Finalchoices.pdf/.html` | 43 boards = the same 35 phone boards + 8 "Laptop" boards. Fitness: 11 Fitness, 15 Mix-Fitness, 23 New routine, 24 Workout, 26 Mix-New routine, 27 Mix-Workout, 28 Mix-Progress, 31 Progress, 20 Laptop-Fitness. Also 9 Laptop-Today, 40 Laptop-DNA. I diffed the extracted text of every fitness phone board against redesign 2: identical. So Finalchoices SUPERSEDES redesign 2 only by adding desktop boards and by marking the black-border ("Mix") variant as chosen (see `docs/design-spec.md` section 1). |
| `WellBee-App/wellbee-mobile/dist` (older built Expo app, still called "elevate") | Real, working Fitness: Overview / Routines / Progress, workout sheet. Richer data than the mockups (recent workouts, week bars, calendar sessions, notes). Earlier look: green/violet, not the peach style. |
| `WellBee-App/wellbee-mobile/screenshots`, `releases/screenshots`, `design/refine-v2/fitness-final.png` | Earlier screenshots of the same Fitness tab (`old-*.png`). |
| `docs/design-spec.md`, `docs/reference-materials.md` | Summaries; confirmed against the renders. |

Not found: the `elevate-concepts/` JPGs ("DNA daily workout", "in-game action", "GEPQ dashboard") do NOT exist in this folder (no `lifestyle/` dir, no `dist/elevate-concepts`). Searched `*concept*`: only logo concepts and two "all tabs" concept PNGs in `WellBee-App/design/`. Grepped the Expo bundle for xp / level / streak / achievement / gepq / in-game: no game mechanics exist (the only "xp" hit is a minified identifier). Elevate fitness is NOT gamified; its "progress" is last-time values, an overload hint, a strength line chart and personal records.

Chosen visual style = Mix: peach-to-pink gradient, 2px near-black outline on every card/chip/button, black pill nav, pink "+" FAB, pink-to-coral hero for Fitness (`#FFB4D5 -> #FFA9A0`), chip tint `#FFE0EC`.

## (a) Screen-by-screen inventory

### A1. Fitness home (phone) - `fc-15-mix-fitness.png` (chosen), `fc-11-fitness.png` (plain), `r2-13-mix-fitness.png`
- Header: small eyebrow "Body tab", big title "Fitness". Pill sub-tabs under it: Fitness (active, black) / Sleep / Cycle (the Body group).
- Hero card (pink-coral gradient, outlined): eyebrow "Next workout", title "Leg day", meta "11 Nov, 17:30 - 4 exercises, 13 sets", bottom row "2 workouts - 90 min this week" and a black "Start" pill.
- Card "Your routines": header with "+ New" link; rows "Leg day [Edit]", "Incline treadmill walk, 10-12% [Edit]".
- Card of DNA training tips: each row = gene chip (ACTN3 GG, GDF5 AA, OPRM1 GG) + one-line advice ("Fast-twitch glutes: 8-12 reps, 2 s pause"; "Knee care: 10-12% incline walk, not running"; "Strong endorphin response to training") + an "Add" pill (not on the last, info-only one).
- Black floating bottom nav (Today, Calendar, Food, Body, Care) and a pink "+" FAB.
- Interactions: Start launches the workout; Edit opens the routine; Add puts the tip into the plan (Today/calendar).

### A2. Fitness with Overview / Routines / Progress sub-tabs - `fc-31-progress.png`, `fc-28-mix-progress.png`
The Progress boards show a second sub-tab row: Overview / Routines / Progress (the tab "Fitness" has these three inside). So Fitness = hero + three views. Overview = A1; Routines = list of routines; Progress = A5.

### A3. New routine (builder) - `fc-26-mix-new-routine.png`, `fc-23-new-routine.png`, `r2-22-mix-new-routine.png`
- Eyebrow "Fitness", title "New routine". Name field card (prefilled "Leg day").
- Card of add-chips: "Picked for your DNA" ("+ Hip thrust (ACTN3)", "+ Romanian deadlift (GDF5)", "+ Leg press (GDF5)"), "Science-backed basics" ("+ Squat", "+ Split squat", "+ Glute bridge"), black "+ Write your own".
- Per-exercise card "1. Hip thrust", "Last: 10 x 40 kg", four number boxes: Sets, Reps, kg, Rest s (4 / 10 / 40 / 90).
- Footer: black "Save routine" + pink "Schedule" (puts it on the calendar).

### A4. Live workout - `fc-27-mix-workout.png`, `fc-24-workout.png`, `r2-23-mix-workout.png`
Full-screen, no nav. Top row "Close" (left) and "24:10 elapsed" (right). Title "Leg day"; "Exercise 1 of 4 - 2 of 13 sets done" with a thin progress track. Hero card (current exercise): "Now - last time 10 x 40 kg", big name "Hip thrust", "Sets filled from last time", black "Same as last time" pill, and the progressive-overload hint "Ready for more? Try 42.5 kg". Set list card: "Set 1 - 10 x 40 kg" with a checkbox each; the current set is bold. DNA cue card: gene chips with cue ("ACTN3 GG - Fast-twitch glutes: pause 2 s at the top", "GDF5 AA - Knee care: keep shins vertical"). "Rest timer 1:12 [Skip]" card. "Up next: Romanian deadlift, 3 sets". Full-width black "Finish workout".

### A5. Progress - `fc-31-progress.png`, `fc-28-mix-progress.png`, `r2-24-mix-progress.png`
- Card "Strength": right label "Leg press, best 75 kg"; exercise chips (Leg press, Hip thrust, "+ Exercise"); black line chart with dots; range chips 1M / 3M (active) / 1Y.
- Card "Body weight": "+ Log" pill, big value ("[Your weight] kg" placeholder), caption "Weekly average, with an optional goal line", small pink line.
- Row "Personal records [See all]".

### A6. Desktop Fitness - `fc-20-laptop-fitness.png`
Black rounded sidebar (logo "elevate", Today, Calendar, Food, Fitness, Sleep, Cycle, Skin, Shopping, DNA, white "Check in" button). Header "Body / Fitness" with a black "+ New routine" button top right. Three columns (about 1.1fr 1fr 1fr): (1) hero "Leg day" + "Sets filled from last time" + "Start workout", then "Your routines" (Leg day / Full body / Knee-Safe Lower Body with "4 exercises" counts); (2) Strength chart card with exercise chips, then Body weight card; (3) "Training and your DNA" tips with Add.

### A7. Fitness bits elsewhere
- Today phone `fc-01-today.png`: stats strip "2 workouts this week"; plan item "Incline walk, 35 min" (tickable); quick action "Start workout"; suggestion cards with Add.
- Laptop Today (board 9): "Your DNA today" includes "ACTN3 GG - Glutes: 8-12 reps, 2 s pause".
- DNA screens (boards 32/34/40): Training group = ACTN3 GG, GDF5 AA, OPRM1 GG with source + evidence strength on tap.
- Log-symptoms/cycle phase is linked to training in text only ("Day 18 Luteal").

### A8. Old built Elevate app (working, richer) - `olddist-02-fitness-overview-tall.png`, `olddist-03-routines-tall.png`, `olddist-04-progress-tall.png`, `olddist-05-workout-tall.png`, `old-02-fitness.jpg`, `old-connected-workout.png`, `old-design-fitness-final.png`
- Overview tab: dark-green hero "MOVEMENT, YOUR WAY / Leg day / 4 exercises - 13 sets - 13 Nov at 17:30 / 2 workouts this week / Start workout" (becomes "Keep your momentum." + "Resume workout" when a session is open). Tabs Overview / Routines / Progress. Cards: "Your DNA Training Blueprint" (ACTN3 GG, GDF5 AA, OPRM1 GG chips: heavy glute tension 8-12 reps 2 s peak, 10-12% incline walk, 5 g creatine + citrulline); "This week" with minutes of movement (e.g. 90) and 7-day bars; "On your calendar - Your next planned sessions" list with dates; "Recent workouts" list (title, date, 45 min).
- Routines tab: cards per routine with name, "4 exercises - 13 sets", DNA note, edit pencil, "Start workout" + "Schedule". Seeded routines: Leg day (Hip thrust 4x10 40 kg 90 s, Romanian deadlift 3x10 35, Bulgarian split squat 3x10 16, Glute abduction 3x12 45 60 s), Full body (Lat pulldown, Seated row, Shoulder press, Cable glute kickback), Knee-Safe Lower Body (3 exercises). Exercise name list in the bundle: Squat, Hip thrust, Romanian deadlift, Bulgarian split squat, Leg press, Leg curl, Glute abduction, Glute bridge, Cable glute kickback, Walking lunge, Bench press, Lat pulldown, Seated row, Shoulder press, Push-up, Plank, Incline treadmill walk.
- Progress tab: "Strength progress - your best loads, exercise by exercise" (Leg press, 75 kg best, line chart); "Body weight - an optional record" with "+ Log".
- Workout sheet ("Your workout"): per exercise name, gene shield line ("GDF5 Joint Shield: shin vertical"), "Rest 90s", ACTN3 180 s chip; per-set rep and kg inputs prefilled from the routine with a round done-tick; elapsed line "0 min - Ready when you are. Your progress is saved as you go."; optional Notes; "Only checked sets are added to workout history."; Cancel / Finish workout / Discard workout.
- Phase-aware training copy lives in the bundle ("Progressive Glute Overload ... PR window" in follicular, lighter in luteal).

## (b) Full Elevate fitness feature list
1. Fitness is one of three Body sub-tabs (Fitness / Sleep / Cycle) and has its own Overview / Routines / Progress views.
2. "Next workout" hero: routine, date and time, exercise and set counts, one-tap Start (Resume when a session is open).
3. Weekly stats: workouts this week, minutes this week, 7-day minutes bar chart.
4. Routines: list, "+ New", Edit, Start, Schedule (to calendar), counts of exercises and sets, short note per routine.
5. Routine builder: name, add exercises from "Picked for your DNA", "Science-backed basics" and "Write your own"; per-exercise sets / reps / kg / rest with last-time values; Save routine; Schedule.
6. Planned sessions come from the calendar ("On your calendar"), incl. incline treadmill walk days; a Today plan item "Incline walk, 35 min".
7. Live workout: elapsed clock, exercise N of M, sets-done progress, per-set tick list prefilled from last time, "Same as last time" shortcut, progressive-overload hint (+2.5 kg), rest timer with Skip, gene cues per exercise, "Up next", Finish, plus Discard and optional notes. Progress saved as you go; only ticked sets reach history.
8. History: recent workouts list (title, date, duration).
9. Progress: per-exercise strength line chart with 1M/3M/1Y, best load, "+ Exercise" to chart another, personal records list.
10. Body weight (optional): "+ Log", weekly average, optional goal line.
11. DNA training layer: gene chips (ACTN3, GDF5, OPRM1, also RSPO3/LYPLAL1 in the old app) with one-line advice and an "Add" to plan, shown on Fitness, in the workout, on Today and in the DNA tab.
12. Cycle awareness (old app): phase-based training advice.
13. Desktop layout of the same (A6).
14. NOT in Elevate: XP, levels, streak flames, badges, leaderboards, GEPQ dashboards, calorie-burn estimates, step counters, Zone 2 tracking, body measurements. (The three concept JPG names suggest a game-like idea existed, but those files are not here.)

## (c) Gap table: Elevate vs current WellBee

Current WellBee Fitness (`src/features/fitness/`, route `#/fitness`; `cur-fitness-fresh-phone.png`, `cur-fitness-plan-phone.png`, `cur-fitness-plan-desktop.png`): a questionnaire card ("Suggested for you": strength days / minutes / home or gym / equipment, Show my plan, Use the usual), then after choosing a 7-day strip with "Use this" / "Edit", then Activity card (Zone 2 minutes +10/+20/+30, Steps +1,000 / Type total) and Body card (weight stepper + Log, "More"). Once a plan is in use: Today card (workout + Start), This week strip, Edit plan link, phase tip. Live workout exists separately at `/live/:itemId/:date` (src/features/live); routines at `#/calendar/routines`.

| Elevate feature | Current WellBee | Status |
|---|---|---|
| Fitness as Body sub-tab with Overview / Routines / Progress | single scroll page, no sub-tabs; no Body group | missing / different |
| Hero "Next workout" with name, time, counts, Start | `TodayCard` after a plan exists; first-run shows a form instead of the workout | partial |
| Workouts-this-week + minutes this week + 7-day bars | `WeekStrip` shows planned days (icons), no minutes bars, no "this week" totals | partial |
| "Your routines" list with + New / Edit / Start / Schedule | routines only under `#/calendar/routines`, not on Fitness | missing on page |
| Routine builder (DNA picks, basics, own, sets/reps/kg/rest, last time) | RoutineSheet + ExercisePicker exist elsewhere (59-exercise library) | partial (not reachable from Fitness, different UI) |
| Live workout with last-time prefill, Same as last time, overload hint, rest timer, Up next, cues | built (`src/features/live`, progress coach, rest bar, library cues) | has (restyle to match A4) |
| Recent workouts list | none on Fitness (workouts are logged, not listed) | missing |
| Strength chart per exercise, 1M/3M/1Y, best load | none (`progress.ts` computes suggestions, no chart UI) | missing |
| Personal records list | none | missing |
| Body weight card with weekly average + goal line | BodyCard: EMA trend, 30-day chart, measurements | has / different (richer) |
| DNA training tips with Add | `dnaFitness` feeds the plan "Why?"; no gene chip list with Add on Fitness | partial |
| Training from calendar ("On your calendar") | WeekStrip + Today card read calendar occurrences | partial |
| Desktop 3-column layout | 2-column `fitp-grid` | different |
| Cycle-aware training | lighter-day logic in plan + PhaseTip | has |

In current WellBee but NOT in Elevate (candidates to drop or hide): the first-run questionnaire (strength days, minutes, place, equipment chips) as the main content; Activity card with Zone 2 minutes and Steps; body tape measurements; "Ask once" plan flow and plan editor on the main screen; "Why?" evidence panels on the main page; Fitness icon-per-day week plan preview.

## (d) Proposed rebuild outline (match Elevate, keep our rules)

Rules kept: spacing tokens only, thickness tokens (2px outline per `docs/ui-consistency.md`), shared `components/ui`, SVG icons centred, phone first, light + night, EN/HR strings. Simplicity: one primary action per screen, every number prefilled, nothing required.

Screens
1. **Fitness** (`#/fitness`), one screen, Body-group pill tabs `Fitness / Sleep / Cycle` if the Body group is adopted, else just the title. Inside Fitness a pill sub-tab row `Overview / Routines / Progress` (remembered).
   - Overview: hero (next workout, 1-tap Start, "Resume" if a session is open; empty state = "Start a quick workout" built from the plan generator, no questionnaire), "This week" (workouts, minutes, 7 bars), DNA/phase tip card with Add, "Recent workouts" (last 4).
   - Routines: cards (name, counts, one-line why, Start, Schedule, edit pencil), "+ New".
   - Progress: Strength card (exercise chips, line chart, 1M/3M/1Y, best), Body weight card (+ Log, weekly average, optional goal), Personal records (See all).
2. **New / edit routine** sheet or page (A3): name, add chips (DNA picks, basics, search library, write your own), per-exercise Sets/Reps/kg/Rest prefilled with last time, Save, Schedule.
3. **Live workout** (A4): keep the existing route and logic, restyle to the Elevate layout (hero for the current exercise, set ticks, cue card, rest timer card, Up next, Finish).
4. **Desktop**: 3 columns per A6 (hero + routines | strength + weight | DNA tips).

Components (new unless noted): `FitnessHero`, `WeekMinutes` (bar chart; reuse `TrendChart` axes), `RoutineCard`, `ExerciseChips`, `StrengthChart` (line, range chips), `PRList`, `RecentWorkouts`, `GeneTipRow` (chip + text + Add), `SetTickList` and `RestTimerCard` (restyle of live). Reuse `SectionHeader`, `Card`, `Button`, pill tabs, `WeekStrip` cell style.

Data (already in the db): `Workout` (title, date, durationMin, exercises with sets reps weightKg done), `Routine` and `RoutineStep`, `CalendarItem` for scheduling, `BodyEntry`, `ActivityDay`. New derived (no schema change): per-exercise best/series from `workouts`, weekly minutes from `workouts.durationMin`, PRs (best weight x reps per exercise, with a `liftsUp` style comparison), recent list. No new stores needed.

Smart defaults: first open with no routine shows the plan generator's session as the hero (Start works immediately); sets prefilled from last time; plan/routines schedule themselves; "Use this" only needed once. Progressive disclosure: evidence "Why?", gene detail, measurements and Zone 2/steps live under "More".

## (e) Reusable from current code, and what to drop

Keep and reuse
- `src/lib/fitness/library.ts` + `src/data/fitness/exercises.json`: 59-exercise library (EN/HR names, cues, easier/harder swaps, defaults). Feeds the builder chips and live cues.
- `src/lib/fitness/plan.ts` (`generatePlan`, `lighterDays`, `DEFAULTS`, EVIDENCE) and `dna.ts` (`dnaFitness`): generates the default routine/hero, cycle-lighter days, DNA picks.
- `src/lib/fitness/progress.ts` (progress coach: `suggest`, `applySuggestion`, `liftsUp`, `recentSessions`, `repRangeFor`): powers "Ready for more? Try 42.5 kg", "Same as last time" and PR detection.
- `src/lib/live.ts`, `src/features/live/*` (session, rest timer, summary, draft restore, wake lock): the live workout engine; restyle only.
- `src/lib/routines.ts`, `src/features/calendar/RoutineSheet.tsx`, `ExercisePicker.tsx`: routine model and editor to re-skin as A3.
- `BodyCard` + `src/lib/fitness.ts` (`trendSeries` EMA, `weeklyChange`, `lastDays`) and `TrendChart.tsx`: becomes the Body weight card (Elevate's "weekly average + goal" = our EMA trend); chart code reused for the strength chart.
- `WeekStrip.tsx` cells and `planHooks.ts` (`useFitnessWeek`): feed hero, This week, Today.
- `ActivityCard` data (`activityLog`, `zone2Minutes`, steps) kept in the db and moved under "More" (the plan still uses Zone 2 days).

Drop or demote
- The first-run questionnaire (`SuggestCard`/`AskPlan` as the page's first content): replace by a ready hero; keep "ask once" behind Edit/More.
- Activity card on the main page (Zone 2 and steps chips): not in Elevate; move under More.
- Measurements and extra Body options on the main card: keep under "More".
- Main-page "Why?" blocks and the plan preview strip as primary content.
- Gamification: none exists in Elevate, so none to add.

## Open questions
1. Body group: Elevate has Fitness / Sleep / Cycle as sub-tabs of one "Body" tab; our nav has separate tabs. Adopt the Body group on phone?
2. Elevate shows Zone 2 minutes and steps nowhere; keep them (under More) or retire?
3. Redesign 2 vs Finalchoices: no disagreement on fitness content (text identical). Finalchoices only adds the 8 desktop boards and settles on the black-border variant. The old Expo app's green/violet look is superseded.
4. The "elevate-concepts" JPGs (DNA daily workout, in-game action, GEPQ dashboard) are not on disk here; if the user means a game-style training idea, those files are needed.
5. Mockup placeholders ("[Your weight] kg", "[add source]") show weight and evidence are intentionally empty until the user supplies them.
