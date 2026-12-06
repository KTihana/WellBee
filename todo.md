# Todo (WellBee)

_Updated 2026-12-06. Open work only; finished items are in git log / PROGRESS.md. Session detail: STATE.md._

_Sleep page + dream diary: hands off unless the user asks (user explicitly approved adding Morning sunlight + Blue-light/caffeine card in Sleep tab while keeping Dream Diary untouched)._

## Longevity, Good Skin, Long Hair & Sleep Roadmap (2026-12-06 — User Approved)
### Batch 1 — Sleep & Circadian Rhythm + Auto Blue-Light Mode
- [x] **Auto Blue-Light Night Mode in Settings**: Optional toggle + start/end hour (e.g. `21:00–07:00`) that automatically shifts WellBee into a warm, low-blue-light amber/night screen mode after the chosen hour to support melatonin & better sleep.
- [x] **Morning Sunlight & Circadian Anchor (Sleep tab)**: Dedicated movable card in Sleep (Dream Diary untouched) with 1-tap `Morning light (10 min)` + evening blue-light / caffeine cutoff tracking linked to Sleep quality trends.

### Batch 2 — Longevity & Fitness
- [ ] **Longevity Scorecard & Biomarker Optimal Ranges (Health › Labs / Review)**: Show "optimal" vs "normal" bands on key longevity labs (`Ferritin`, `Vit D`, `B12`, `HbA1c`, `ApoB`, `hs-CRP`, `TSH`, `Omega-3`) with trend arrows.
- [ ] **VO2 Max / Zone 2 & Strength Balance (Fitness › Progress)**: Weekly Zone 2 cardio minutes + strength days tracker inside Fitness › Progress.

### Batch 3 — Good Skin (Skincare › Progress)
- [ ] **Skin-Trigger Pattern Finder**: Automatically correlates flare-ups / redness / dryness with cycle phase, dairy/sugar, sleep, stress, or new products introduced in the last 14 days.
- [ ] **Collagen & Skin-Nutrient Tracker ("Skin Fuel")**: Combines Vitamin C, Zinc, Omega-3, Protein, and Hydration into a calm "Skin Fuel" meter on Skincare › Progress.

### Batch 4 — Long, Healthy Hair (Hair care › Progress)
- [ ] **Hair Length & Growth Photo Ruler**: Monthly back-of-head photo compare + cm/inch length log to track real cm/month growth rate over the year.
- [ ] **Hair-Growth Nutrient & Lab Guard**: Connects Ferritin (optimal >50–70 for hair), Zinc, B12, Vitamin D, Iron & daily Protein directly to Hair care › Progress with gentle alerts when low.

### Batch 5 — Weekly AI Digest
- [ ] **Weekly "What Worked This Week" AI Digest**: Calm Sunday card summarizing your best wins & 1 gentle tweak across sleep, skin, hair, and nutrition.

## Easy-on-the-Eyes App-Wide Redesign (2026-12-04 — User Approved All 9 Batches)
- [x] **Mood & Check-in (Remove Emoji/Face Overload)** *(User Approved)*: Replace 5-face `FaceRow` icons with:
  - **Mood**: Soft 5-dot tonal color/aura scale (sage → mint → sand → peach → rose; grayscale in Mono) + active word label + optional honest feeling tags (`Calm`, `Happy`, `Focused`, `Grateful`, `Tired`, `Anxious`, `Low`).
  - **Stress, Energy & Focus**: Clean 3-step `Low / Medium / High` shared `Segmented` bars (zero cartoon faces).
- [ ] **Settings (`SwitchRow`, `GoalsCard`)**: Convert 14+ Today/Nav-bar toggle boxes & goal rows to clean hairline-divided borderless rows (`Settings.tsx`, `GoalsCard.tsx`, `sheetfields.css`, `customize.css`).
- [ ] **Mind (`MoodBoardTab`, `AskQuestionCard`, `VentCard`, `Calm`)**: Hairline track rows + collapsible soft `+ Add song` composer on Mood Board; soft-tinted inputs and hairline-separated rows on Journal Q&A, Vent, and Calm options (`MoodBoardTab.tsx`, `AskQuestionCard.tsx`, `VentCard.tsx`, `MindTabs.tsx`, `moodboard.css`, `mind.css`, `calm.css`).
- [ ] **AI Coach (`CoachPage`)**: Center at calm `640px` reading width, soft-tinted bubbles & prompt cards without heavy 2px borders, hairline-divided `What AI sees` scope rows (`CoachPage.tsx`, `coach.css`).
- [x] **Today (`QuickLogCard`, `CheckInCard`)**: Unified soft composer for Quick Log with ghost mic/send icons; soften unselected check-in tiles (`QuickLogCard.tsx`, `CheckInCard.tsx`, `today.css`).
- [ ] **Nutrition (`InventoryPage`, `DiaryPage`, `SupplementsPage`)**: Single soft composer + ghost scan icons on Pantry, muted inline freshness labels, hairline dividers instead of bordered pills (`inventory.css`, `nutrition.css`, `supplements.css`).
- [ ] **Skincare, Hair care & Teeth (shared `StepsCard`, `products.css`, `teeth.css`)**: Replace dashed `+ Add step` circles with clean ghost `+` rows, soften 7 weekday chips & ingredient tags, soften Teeth timer quadrant boxes (`routine.css`, `products.css`, `teeth.css`).
- [ ] **Calendar (`CalendarPage`, `RoutinesPage`)**: Center single-column agenda at `560px` (`--card-single`) and replace heavy bordered row toggles with ghost toggles (`calendar.css`).
- [ ] **Fitness (`BodyTab`, `RoutineEditor`, `ExerciseAdd`)**: Unify `BodyTab` to centered `560px` hairline list; tuck `ExerciseAdd` behind `+ Add exercise` trigger with hairline search rows (`fitness.css`, `fitplan.css`).
- [ ] **Health, Gut, Cycle & DNA (`GutPage`, `CheckupsPage`, `CyclePage`, `DnaPage`)**: Soft-tinted unselected Gut tiles, ghost `+` buttons on suggested Check-ups, borderless active-phase tint on Cycle, softer gene/trait tags on DNA (`health.css`, `labs.css`, `cycle.css`, `dna.css`).

## Approved Tab-by-Tab Improvement Roadmap (2026-12-03 — User Approved All Except Sleep "Same as usual")
- **Today (Home)**
  - [ ] "Copy yesterday" 1-tap strip for repeating breakfast / supplements
  - [ ] Smart daily nudge (1 calm context-aware line at top: nutrient gaps, cycle phase, etc.)
  - [ ] Evening wrap-up drawer (after 20:00: Evening skincare, Teeth, Sleep/Mood check-in in one collapsible card)
- **Calendar**
  - [ ] 1-tap "Skip today" on routine items (travel / sick / rest day)
  - [ ] Drag-to-reschedule on Week/Day view
  - [ ] Unified "Add to calendar" for Fitness schedules & Skincare microneedling/massage sessions
- **Nutrition**
  - [ ] Pantry-aware meal ideas ("What can I make?" matching Pantry + remaining protein/vitamin gaps)
  - [ ] 1-tap "Repeat meal" ("Same as last time") next to Breakfast / Lunch / Dinner / Snacks
  - [ ] Weekly micronutrient check (iron, B12, zinc, omega-3, calcium across last 7 logged days + 1-tap Shopping list)
- **Fitness**
  - [ ] Auto-progression nudge (+1–2.5 kg or +1 rep after 2 workouts hitting target reps)
  - [ ] Smart floating Rest Timer bar (+30s / Skip + phone haptic vibration)
  - [ ] Cycle-aware workout tone (1-tap "Lighter version" on menstrual / late luteal days)
- **Sleep & Dreams** *(Note: NO "Same as usual" per user; keep handwritten book layout untouched!)*
  - [ ] Dream tag search & recurring motifs inside `All pages`
  - [x] **AI Dream Diary Suite (User Approved 2026-12-04 — lives inside `Reflect` / optional sheet, book layout untouched)**:
    - [x] **Multi-lens Interpret**: Jungian (archetypes, Shadow, compensation), Cognitive/Neuroscience (REM emotional processing, continuity & threat-simulation), Gestalt ("every part is you"), and Emotional/Somatic lens
    - [x] **Opt-in Waking-life Links**: Correlates vivid/intense dreams with that week's Cycle phase, Stress, Mood & Sleep quality
    - [x] **Personal Symbol Dictionary & Recurring Motifs**: Spots repeating symbols, places, people & themes across all dream pages
    - [x] **Interactive Follow-Up Q&A / Jungian Active Imagination**: Ask about a symbol or continue a dialogue, saved with the dream
    - [x] **1-tap Dream Tidy & Auto-Tags**: Softly titles the dream, extracts symbol tags, and cleans up sleepy voice dictation
    - [x] **Monthly Dream Digest**: Calm monthly synthesis of dream themes, emotional arc & waking-life parallels
- **Skincare**
  - [ ] Running-low & PAO expiry alerts → 1-tap "Add to shopping list"
  - [ ] Before / After split-slider comparison in Progress photos
  - [ ] Pregnancy/trying safety guard: flag/pause glycolic exfoliant nights (matching retinoid guard)
- **Hair care**
  - [ ] Smart wash-day countdown + pre-wash oil evening reminder
  - [ ] Wash-day result tags (Soft / Frizzy / Defined waves / Flat) to spot best product combos
  - [ ] Before / After split-slider for progress photos
- **Teeth**
  - [ ] Brush head / floss 3-month replacement countdown + 1-tap "Add to shopping list"
  - [ ] Dentist visit notes & cleanings history flowing into Doctor Report
- **Cycle**
  - [ ] Symptom-to-phase pattern summary (after 2+ cycles)
  - [ ] Predicted next 3 periods as soft dotted preview markers on Calendar
- **Health (Gut, Labs, Check-ups, Peptides, Report)**
  - [ ] Lab PDF / photo auto-extract into analyte rows (on-device OCR or AI)
  - [ ] Food ↔ Gut correlation hint (flagging recurring symptom triggers)
  - [ ] Doctor Report quick presets ("GP check-up", "Gynecologist", "Dermatologist")
- **Mind**
  - [ ] Journal & "Ask your question" keyword/date search + timeline
  - [ ] Vision Board / Mood Board 1-tap export as phone/desktop wallpaper PNG
  - [ ] Mood ↔ Sleep / Cycle / Protein 1-line pattern cards
- **DNA**
  - [ ] "What this means for my routine today" 1-line actionable badges inside Sleep, Nutrition, Skincare
  - [ ] Plain-English search across all DNA findings ("coffee", "sleep", "vitamin D", "skin")
- **App-Wide & Settings**
  - [x] AI Coach / Chat tab (live context snapshot, vitamin/nutrient gaps, pantry meal ideas, per-section privacy toggles, Gemini 3.5 Flash Lite, direct phone/APK support)
  - [x] **Smart Photo Product Scanner (Gemini Vision)**: Snap 1–2 photos (front + ingredients/label) on phone camera to auto-extract & add to **Skincare** (`skinShelf` + INCI + PAO), **Hair care** (`hairShelf` + ingredients + PAO), **Supplements / Vitamins** (`supplements` + dose + timing + gelatine check), **Teeth** (`teethShelf`), and **Pantry / Foods** (`inventory` + macros) — works in EN/HR/DE!
  - [x] **AI Photo Suite — User-Approved Upgrades (2026-12-04)**:
    - [x] **Store-aisle "Should I buy this?" check**: Snap a product in DM/Müller → AI checks routine clashes, pregnancy/trying safety, gelatin/vegetarian, DNA flags & if you already own something similar + 1-tap `Add to shelf` / `Add to shopping list` / `Skip`
    - [x] **Haul / receipt / shelfie batch scan**: Snap 1 photo of multiple items or a receipt → tick list of detected items → 1-tap bulk add to Skincare / Hair / Supplements / Teeth / Pantry
    - [x] **Meal plate photo → Nutrition Diary**: Snap a meal/snack photo → AI estimates items, portions, kcal & P/C/F (editable) → 1-tap log to Breakfast / Lunch / Dinner / Snack
    - [x] **Blood test / lab photo → Health › Labs**: Snap a paper lab sheet (EN/HR) → AI extracts analyte rows, values, units & reference ranges → 1-tap save
    - [x] **Universal "Scan anything" button on Today**: 1 camera button on Today that auto-routes any photo (product, haul/receipt, meal plate, or lab report) to the right WellBee tab automatically
  - [ ] Auto-backup reminder / 1-tap cloud-folder sync
  - [ ] Face ID / Passkey unlock after first PIN entry

## In progress (workers running)
- [ ] Hair wet/damp/dry sections + visible Skin tolerance row; then skin product rows (no repeated type, microneedling dashes, empty Last used mask card), "Rest night" line on recovery evenings, Hair Plan week list merged into month, HR fixes (Prikaži na Danas, Mikroigličanje, Uređeno wrap, legend only present kinds), shelf sorted by routine order
- [ ] Teeth + Health design:
  - [ ] gums chart readable
  - [ ] "Gums lately" symptoms
  - [ ] calmer This week
  - [ ] dentist wording same as Check-ups
  - [ ] shorter check-up cards
  - [ ] latest reading once
  - [ ] tidy Review card ("Iron from food was low this week")
  - [ ] normal dates in My history
- [ ] Mind + DNA design:
  - [ ] Journal 7 + Show all
  - [ ] Meditate like Cold
  - [ ] one 3-step control app-wide
  - [ ] jargon behind Why? on Reflection and the talk card once
  - [ ] DNA: no repeated overview, rows ~70px, compact What changed, Plain words as one card
- [ ] Fitness: make every card movable (SortableStack) on all sub-tabs
- [ ] Movable cards on every tab (user 2026-11-13): each worker does its own area (Skin/Hair incl. Products + Face masks card next to My shelf, Nutrition + Gut, Fitness, Teeth/Health, Mind/DNA)
- [ ] Skincare: Masks into Products ("Face masks" section) + mask count; "Used" counts down; last one leaves the shelf (Add to list / Undo); tube/jar masks only log
- [x] Nutrition: the 10 approved items
  - [x] Add food "No match": offer "Add '<query>' yourself" (name, kcal, optional P/C/F; saved as a custom food, appears in recents); prefill the Just-calories sheet with the query.
  - [x] Unknown carbs/fat show "–", not 0; hide the macro split when only one macro is known.
  - [x] Protein target for fat loss/strength: 1.2–1.6 g/kg (now the EFSA 0.83 g/kg); weekly rate-of-loss line from the Body weight trend with a gentle one-tap goal adjust.
  - [x] Better food search: generic/common items and recents first, dedupe near-identical names, hide a subtitle that repeats the title.
  - [x] Vegetarian nutrient focus: iron 16 mg, B12, zinc, omega-3, calcium with vegetarian targets; "partial data" marker instead of a bare "unknown" on every row.
  - [x] One shopping list (keep Inventory; remove the duplicate on Supplements; "Buy" on a shelf row adds to it).
  - [x] Recipes: first 8 + Show all; "Nothing to cook from yet" links to Inventory.
  - [x] Croatian wrapping on Diary ("nepoznato / 210–280 g", the "Masti" legend, a lone "g" unit: use a no-break space and an ellipsis).
  - [x] Gut card: "Urgent" as a normal tag, not bold; "Earlier poops" → "Earlier entries".
  - [x] Sample data: seed carbs, fat and fibre so the charts look right in sample mode (sample only).

## Done 2026-11-13
- [x] Health Peptides: out-of-doses first with Bought more, check defaults to today, fridge line once.
- [x] Health Review: one weekly summary, one PDF action, sleep as a word.
- [x] Health Check-ups: due doctor visits first, vitals grouped after, fasting glucose once.
- [x] Health Labs: compact rows with range marker and mini trend, chart in a sheet from 3 results.
- [x] Skin Plan: an active on 5-6 days shows "5 nights a week" (HR "5 večeri tjedno"); Plan step sub line is one line (3a0192c).
- [x] Skin tolerance level (Gentle / Standard / Experienced; Plan > More) with Why? sources and Undo; Experienced: azelaic every morning, retinoid Mon Tue Thu Fri Sat, exfoliant Wed, recovery Sun (7643bf1).
- [x] Settings: one page (data, profile, preferences, DNA, About; one language control; House rules removed), Backup in one line with More, order, sidebar fits all sections at 800px with edge fade, calendar dot key and Export under More, compact "ready to add" card with Review sheet, "Use this" → "Add" in calendar suggestions, common.more fix (dbd834b).
- [x] Mind/Sleep/Cycle/Cold shower pass (bfd08e1); Sleep restored as it was (4612729); Sleep titles/hours use the same size (fbf5571).
- [x] Looks global: one wide-button height, one chip size, Add rule, cream fills, round steppers, tabular numbers, one-row sub-tabs, title height, compact left date switcher, one empty state, 14px/700 card titles, wraps, DNA titles, desktop top offset (c0d73ae, b2e7e81, 45c8f37, 4c79140).
- [x] Row alignment: Your plan, Calendar, Teeth Bleeding chips (915e103).
- [x] Fitness approved items: Croatian exercise names, no contradictions (seeding skeleton, goal line, rest-day Start/Plan), Photos merged into Body, This-week strip removed, lighter strength chart (34a1c9f).

## Audit ideas not picked (maybe later)
- [ ] Phone bottom nav: an edge fade or cue that more sections exist beyond the 5 visible.
- [ ] Lock screen: centre the PIN card vertically; optional Face ID / passkey unlock after the first PIN.
- [ ] Desktop: align the page title top with the sidebar top; sub-pages show the group name (e.g. "Mind") instead of just "Today".
- [ ] Sample mode: show Backup/Devices disabled with "Off in sample data" instead of hiding them.
- [ ] Health sub-tabs: "Pregledi" vs "Pregled" look alike in HR; rename Review (e.g. "Sažetak") and fit the pills on one row.
- [ ] Mood faces select in orange/teal, not black: confirm whether that is intended.
- [ ] Check that nothing daily is hidden behind Today's "More today".
- [ ] Two audits still running (skin/hair/products, nutrition/fitness): their ideas go to the user as a second list.

## Care audit (skin/hair/teeth): to present to the user with the aesthetics list
- [ ] Sample hair calendar says "Every day" while Wash every = 3 days (check the sample seed).

## Not started
- [ ] SAFETY (will be fixed without asking): in pregnancy or trying mode, the plan still schedules the glycolic exfoliant night (src/lib/skin/plan.ts:61-63 drops only R); add a doctor-first note or drop it, consistent with clash.ts/recommend.ts.
- [ ] Note: the Experienced level has retinoid on back-to-back nights (Mon Tue, Thu Fri Sat). The user chose this schedule herself; only the Why? line should mention it.
- [ ] check:snug on Settings, Calendar and Today was not confirmed after dbd834b (it timed out); rerun on a quiet machine.
- [ ] Movable-cards sweep for Calendar, Cycle, Peptides, Today, Settings, plus a check script that fails on any card outside SortableStack
- [ ] Re-run check:snug, check:spacing, check:i18n for the fitness routes
- [ ] check:padding on /skincare/plan .skin-sched (14 top vs ~45 bottom), likely from the skin worker's MonthCard legend edits; verify after they commit.
- [ ] check-snug/check-padding crash on a WebKit ResizeObserver page error; make the scripts ignore that benign error.

## Now
- [ ] **Phone review #1 (2026-12-04)** — full change list in [docs/phone-review-2026-12-04.md](./docs/phone-review-2026-12-04.md) (§0 branding, §1 blank slate, §2 round ticks … §16 safe areas). Waiting for user's 2nd batch of screenshots before implementing.
- [ ] Stable cutover (Phase 2): user to do Settings > Backup > Back up now and grant Full Disk Access to the node binary; then run the steps in docs/stable-cutover.md.

## Queued
- [ ] Whole-app Croatian pass (glossary in docs/hr-glossary.md; teeth strings in src/features/teeth/strings.ts), incl. Nježno / Standardno / Iskusna koža; fix /nutrition/inventory supp.*/inv.* strings; native-speaker check still open.
- [ ] Reminders: local notifications in the APK.
- [ ] Cleanup: remove unused old fit.plan.* strings and quickRecents/quickRepeat.
- [ ] check:i18n: run on its own (takes over 10 minutes).
- [ ] Final quiet integration run: all check scripts (spacing, nav, tabs, shift, snug, wide, i18n) plus drag e2e; `check:shift` and `check:tabs` not re-run quietly yet.
- [ ] Fix 2 failing test files ("document is not defined": dna/protect, lock/pinOff). lockStore imports i18n.
- [ ] Regenerate sample PDFs (`node scripts/shots/sample-report.mjs webkit`) after trackers, teeth and peptides are wired.
- [ ] Re-apply scripts/shots/review.mjs edits lost in an earlier pass (restored to HEAD).
- [ ] Fitness starter-routine seeding after unlock (inside an error boundary; no router hooks).
- [ ] Teeth: gum bleeding per step; floss and dental brands. Open: `teethForReport`, `seedTeeth`. Teeth shelf: use StartedField + startWhen like skin ProductSheet.
- [ ] Retatrutide dosing research (docs/peptides-dosing-research.md), then "Trial schedule" table in the Peptides Guide.
- [ ] Short report: no duplicate supplements, "Puls (/min)", "Najčešći simptomi", page count at default selection.

## Phone and device
- [ ] APK "says it isn't working" on the real Android phone (2026-11-13). No details yet; fix after the sweep.
- [ ] Later: fix the APK, then publish via GitHub Releases. Ask the user before any push; repo must be private; never commit certs/, WellBee-keys, .env, user data or DNA files; audit git history for secrets first.
- [ ] Phone test on https://192.168.0.69:3443: sync, rest timer and vibration, wake lock, reminders, dictation, camera, barcode, print-to-PDF, Safari (also habits and voice on a real iPhone).
- [ ] Mind phase 2: phone check of the Sunday card on a real Sunday.
- [ ] Old phone data under the .113 origin: Backup on .113, Restore on .69.
- [ ] Fresh checkout needs `npm run models:fetch` before dream voice works.
- [ ] Laptop connection issue (unanswered).
- [ ] Android APK and Health Connect (PDF needs native bridge; lab photo OCR; widgets).
- [ ] Vite chunk-size warning; COOP/COEP headers block future third-party assets.

## Data to add
- [ ] User adds the "11 products ready to add" batch (real mode).

## Open questions
- [ ] Calendar "Skip today" button?
- [ ] Brazil nut + chia in pantry?
- [ ] Gelatine flagged in Zink + C / B-kompleks.

## Older backlog (not re-verified; check before starting)
- [ ] Mind: private encrypted journal (out of the report unless ticked); mood and stress trends; optional monthly PHQ-2 / GAD-2 with "talk to someone" line and Croatian crisis contacts; breathing sessions moved into Mind; Mind > Mood habit history per day.
- [ ] Doctor report: cannabis / alcohol toggle (private by default); nicotine tracker (category private).
- [ ] Peptides: pregnancy warning in Trying/Pregnant mode (incl. tirzepatide and oral-contraceptive note); re-check retatrutide status when Lilly files (planned Q1 2027) or on regulator news.
- [ ] Skincare: phone and desktop pixel-check, Safari check, user review. Hair and Skin user review pending.
- [ ] Device sync: needs a real phone and Safari test (approved in review round 5, docs/sync.md).
- [ ] Calendar: Fitness Schedule sheet and Skincare treatments card not yet on shared AddToCalendarButton.
- [ ] Cycle HR copy check; Mood patterns "Clear" wording; HR copy for stress, cycle, fitness, DNA and eating window.
- [ ] Breakfast and snack ate-out kcal ranges are WellBee estimates; revisit with a source.
- [ ] DNA: fitness rep range covered by unit tests only; curate effect direction for unverified markers.
- [ ] Teeth: month dots on Plan; notes per dentist visit (optional).

## Not WellBee
- FileDrop (/Volumes/KINGSTON/Projects/FileDrop) is paused and a separate tool. Its open items are not tracked here; do not touch unless the user asks.
