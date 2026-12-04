# Plan

## WellBee

- **Goal:** a personal wellbeing web app for ONE user, Tihana. Brand name: "WellBee" (never "Elevate").
- **Modules:** Today, Calendar, Nutrition (diary, recipes, shopping list by store), Body (fitness, sleep and dreams, cycle), Care (skin, hair later), DNA, Labs, Connections. Same feature set as the previous app (`project WellBee/WellBee-App`, under review); WellBee adds DNA and the new look. We do not build on the old app.
- **Sources:** the user's spec files live in `project WellBee/` (gitignored). Summaries: `docs/spec-summary.md`, `docs/reference-materials.md`, `docs/design-spec.md`; reference renders in `docs/design-ref/`. DNA design (in progress): `docs/dna-engine.md`, `docs/dna-markers.seed.json`. AURA ideas: `docs/aura-dna-ideas.md`.
- **Hosting:** extends the existing Express 5 server (port 3000, LAN http://192.168.0.69:3000; `npm run dev`). Express stays the single server: Vite middleware in dev, serves `dist/` in prod. No second server or project.
- **Status (2026-11-12, overnight run):** Built and committed: foundation, Nutrition (diary, food DB, water, Inventory, Supplements, Recipes), Today (check-ins, Pills checklist, eating window), Calendar (Month/Week/Day, routines, reminders), Sleep, Cycle, Fitness, Stress, DNA readability, UI consistency, themes, device sync (review round 5 approved; untested on a phone), Restart, drag-and-drop cards, Croatian pass, Skincare phases 1-4, Hair care, privacy review fixes; overnight 2026-11-12: Skin and Hair redesign (pill sub-tabs), products catalog, Fitness tabs, Nutrition and DNA wiring, Calendar items, Labs, Check-ups, Review, voice food logging, seasonal produce, recipe suggestions. Next: user review; open questions in `STATE.md`. See `todo.md`.

### Decisions (2026-11-08)

- **(superseded 2026-11-08 by Night sunrise + Moving sky, see below)** ~~**Themes (built).** Settings > Appearance > Theme: Light (default peach-pink), Dark (plum/black gradient, light peach 2px outline, pink/orange kept, strong fills inverted), Auto by time (dark 20:00, light 07:00, editable, re-checked every minute and on focus), Cycle phase (light base; background gradient + accent + hero tokens per phase: menstrual reds, follicular = default pink-orange, ovulatory gold/amber, luteal plum/purple; indicator card "Phase · day N" on Today). Tokens: `src/styles/themes.css` under `:root[data-theme]` / `[data-accent]`; logic in `src/lib/theme/`; `useCyclePhase()` returns null until cycle data exists. Only `theme` is mirrored to plain localStorage (like `lang`); inline script in index.html prevents a flash. Dev params: `?theme=dark`, `?phase=luteal`. Contrast check: `node scripts/check-contrast.mjs` (all WCAG AA).~~
- **Priority 1 is the DNA engine.** It reads raw DNA files (MyHeritage, 23andMe, AncestryDNA, VCF, etc.), checks disease-risk markers, and recommends a VEGETARIAN diet that accounts for genetic variants.
- **DNA affects every module.** The user must see which gene/rsID causes which result.
- **Offline:** all DNA processing runs on the device with no network calls. Data stays on the device; no login.
- **Connected app:** logged nutrition affects the rest of the app. Every recommendation has a "Why?" trace (DNA markers + labs + logs + cycle phase). A Connections screen shows the links.
- **Value priority:** labs > DNA > defaults. Labs override DNA predictions.
- **Disease-risk markers** are shown openly on the DNA screen with caveats ("not a diagnosis, confirm with a doctor"), the evidence level and sources.
- **Labs:** manual blood-test entry with history. **Built** (Me > Labs, 2026-11-12).
- **Cycle sync:** targets, training and sleep advice shift by cycle phase, combined with DNA.
- **Security:** PIN or biometric lock. All data encrypted at rest on the device. Backups are an encrypted export file.
- **Food data:** bundled offline database, vegetarian focus, full micronutrients (B12, iron, zinc, choline, omega-3, iodine), based on public USDA data plus common Croatian products.
- **Old content:** the Tihana/Vjerka guides are not related to WellBee. The `lifestyle/` folder (AURA prototype) is mined for DNA ideas, then deleted.
- **Languages:** English and Croatian, switchable.
- **Stack:** React, TypeScript, Vite, Tailwind v4, hash router, i18next, Zustand, date-fns. Storage goes through an adapter; encrypted IndexedDB is planned.
- **Later:** package as an Android APK with Capacitor.
- **Data export (PDF):** human-readable, nicely formatted PDF generated fully offline on the device. Period: this week / this month / custom / since start. Contains summary charts & averages (calories, macros, nutrient gaps, sleep, workouts, cycle), then day-by-day food, sleep, exercise and cycle logs, DNA markers used (and what they changed), and lab results with trends. No password. Language follows app language (EN/HR). On Android: save/share via Capacitor Filesystem + Share.
- **Diet:** vegetarian (default; editable: lacto-ovo, lacto, ovo, vegan, pescatarian, everything). DNA tolerance markers can still limit dairy etc. (2026-11-13: user said vegetarian, not lacto-ovo "just yet"; nothing assumed about dairy or eggs.)
- **Untested markers:** never guess and never show guesswork; markers not on the user's chip are simply left out of results (no imputation, no "likely" values).
- **Pregnancy:** "trying / pregnant" switch, off by default; adjusts targets, supplements and skin-ingredient safety app-wide.
- **DNA storage:** keep all ~600k genotypes encrypted on device so marker DB updates re-analyse without re-import.
- **Skin shelf:** products + offline ingredient DB; flags clashes, pregnancy-unsafe ingredients, DNA links; AM/PM routines rotated by cycle phase; opened-product expiry (PAO).
- **Skin photo journal:** guided same-light/angle photos, side-by-side comparison, tagged with routine/cycle/sleep/diet; encrypted on device.
- **Supplement manager:** stack from DNA + labs + diet gaps + cycle; timing rules, interaction warnings, reminders, running-low alerts; each item has "Why?"; dropped when labs say not needed.
- **UV/weather advice:** city-level location only to a public weather API (no health/DNA data); optional, app works offline without it.
- **Wearables:** Android Health Connect (steps, HR, HRV, sleep) in the APK phase.
- **Check-up planner:** screening reminders from age + DNA + labs, "doctor visit prep" page; in Calendar and PDF. **Built** (Me > Check-ups, HZJZ defaults by age; calendar tick marks done everywhere). PDF part open.
- **Meal timing window** from chronotype/glucose genes, cycle and sleep; **stress & breathing** module (mood/stress log, guided breathing); **pantry & smart shopping** (expiry, list auto-filled to close nutrient gaps).
- **Skipped:** biological-age (PhenoAge) score.
- **Goal:** the one connected app for longevity and skincare goals.
- **Built-in DNA (no upload):** WellBee is for Tihana only. A local build script (e.g. `npm run dna:build`) reads `project WellBee/dna/MyHeritage_raw_dna_data.csv` once, encrypts all genotypes with a key derived from her app PIN (AES-256-GCM), and writes a gitignored package (e.g. `private/dna.enc`) that is bundled into the web build and APK. The app auto-loads and decrypts it on PIN unlock. Never in git, never unencrypted on the network. Manual file import stays available as a fallback for future/second files.
- **Nutrition logging:** offline search + favourites + meal templates; recipe builder (per-portion nutrients); barcode scan (Croatian products offline, unknown barcodes optionally looked up on Open Food Facts, barcode only); voice logging EN/HR (best in APK). **Built** (Add food mic, on-device Whisper; one phrase becomes one pre-filled row per food).
- **Nutrition depth:** vegetarian protein quality (essential amino acids, combination suggestions); absorption-aware iron/zinc (vit C boost, coffee/tea penalty, soaking tips, DNA + cycle); plant diversity 30/week + fibre + polyphenols; hydration (DNA, workouts, weather, cycle); caffeine & alcohol with DNA cutoffs; glycemic load per meal + meal-order tips.
- **Food photo + barcode (user, 2026-11-09; later Nutrition step, after Today + Calendar).**
  - Photo suggestions: an on-device food-recognition model, no cloud and works offline. A small model (~5–20 MB) runs in the browser/APK, e.g. ONNX Runtime Web or TF.js, a Food-101-class classifier.
  - The camera flow: tap camera, the app suggests the top 3 foods, the user taps one (or searches), the portion is pre-filled with quick gram chips, then log. Always user-confirmed.
  - Accuracy is limited for mixed and Croatian dishes and portions; copy says it's an estimate.
  - Barcode scan (no AI): use the camera BarcodeDetector API, with a JS fallback, and Open Food Facts (ODbL; add to About attributions). Scanned products are cached locally for offline use.
  - Photos are never uploaded.
- **Fitness (built):** pill sub-tabs Today | Plan | Progress | Photos | Body. DNA-tuned weekly plan generator (goals, home/gym equipment, time; power/endurance genes -> rep ranges, recovery genes -> rest days, tendon genes -> warm-ups); own routine builder; offline exercise library with form cues + swaps; progressive overload coach in live workouts (rest timer, last numbers, add weight/reps). Longevity: walks. Body: weight (smoothed trend) & measurements, body progress photos (encrypted), mobility & posture routines. **Skipped:** readiness score, pain/injury log, longevity self-tests.
- **Sleep:** morning check-in: sleep quality as a 1–2 tap emoji scale, bed/wake pre-filled, wake-ups and rested behind More; Health Connect sync in APK (stages, HR, HRV); dream diary with a lucid-dream yes/no toggle (plus vividness/nightmare, linked to food, stress, cycle); night-disturbance tags (heat, noise, bathroom, hot flushes, cramps, screens, alcohol). DNA sleep window (chronotype genes + cycle + logs -> wind-down, lights-out, wake, caffeine cutoff, last meal) with "Why?". Sleep insights card (what helped/hurt, link strength shown honestly). Wind-down routine (linked to PM skincare, supplements, breathing). Sleep debt & regularity. **Skipped:** smart alarm, sleep sounds. **Decided 2026-11-09 (user):** YES: watch/phone sync via Health Connect (stages, HR, HRV), part of the APK phase; dream links (dreams vs late meals, mood/stress, cycle phase, short nights), shown only with enough data and honest link strength; cycle-phase sleep (how sleep changes across the cycle, phase-aware tips), built with the Cycle module; smart caffeine cutoff (gentle heads-up when caffeine is logged after the sleep window's last-caffeine time); DNA chronotype nudges the sleep window slightly, labelled "weak evidence" in Why?, and logged nights override it quickly. NO: CBT-I programme, bedtime nudge, morning light nudge, evidence pass for sleep advice and breathing.
- **Science baseline (not DNA-only):** every recommendation = official guideline baseline (European first: EFSA + WHO; NIH/IOM, AASM, ACSM, AHA, dermatology consensus where Europe has none) -> strong longevity research (meta-analyses/RCTs/cohorts) can shape advice, emerging research only as optional labelled tips -> DNA modifies -> labs override -> logs fine-tune; clamped to safe upper limits. Evidence badge (Strong/Moderate/Emerging) on every tip + "Why?" panel (guideline, DNA, labs, logs, sources). Design: docs/evidence-engine.md, docs/evidence/{baseline,research}.json (in progress).
- **Cycle:** natural cycle (no hormonal contraception). Logging = flow + symptoms (cramps, bloating, headaches, breast tenderness, cravings, energy, mood, libido, sleep, breakouts) in one quick daily sheet; no BBT/LH/mucus, no PMS-score or pain-relief log. Period + estimated ovulation prediction from history. Pattern-based prevention: recurring patterns trigger proactive changes in skin, food, sleep, training (each with "Why?"). Cycle health flags (irregular/missed cycles, very heavy bleeding -> ferritin lab, severe pain, PCOS-like pattern + PCOS genes) -> doctor suggestion, in Check-ups and PDF.
- **Skincare and Hair care (redesign 2026-11-11, user decision; built, follow-ups 2026-11-12):** pill sub-tabs like Nutrition. Skin care: Today | Plan | Products | Progress | Massage | Microneedling. Hair care: Today | Plan | Products | Progress. Removed: weather/UV tips, dermatologist report, Insights. Skin and Hair DNA cards return on Progress, shown only when DNA exists. Routines are suggested from the shelf and editable; nothing repeats within a tab.
- **Hair care tab** (own top-level tab after Skincare, same pill sub-tabs as Skin care): hair and scalp routines, wash days, treatments; products from Inventory. DNA "Skin & hair" stays one DNA section.
- **Inventory tab** (renamed from Shopping): (a) **Inventory**: everything the user owns (pantry food with expiry, supplements with stock count, skincare products with opened date/PAO), single source for meal plans, supplement manager and skincare routines; (b) **Shopping list** grouped by store, then aisle category (Konzum, Lidl, Kaufland, Spar, Plodine, Studenac, dm, Müller, ljekarna; usual store per product), product photos, Bought tick (bought items move into Inventory). Auto-fill: meal-plan ingredients minus pantry, pantry low/expiring, nutrient gaps (vegetarian foods with 'Why?'), supplements running low, skincare running out/expired. Smart product checks (vegetarian rules: rennet, gelatin, carmine; DNA/tolerances: lactose, histamine, gluten; skincare ingredient rules + pregnancy setting) with green/caution/avoid label, reason, and alternative. Recommended healthy foods (science-backed, incl. graded 'How Not to Die' Daily Dozen) with bundled, dated EUR price ESTIMATES the user can correct; manual prices remembered per store; monthly spend. Skipped: big-button shop mode, share-as-text.
- **DNA tab:** overview of key strengths & sensitivities, then sections (Nutrition, Health risks, Medicines, Fitness, Sleep & mind, Hormones & cycle, Skin & hair, Carrier status) with search + evidence filter. Each marker: gene, rsID, her genotype, how common it is (EUR/global), plain-language meaning, what it changes in the app, evidence badge, sources. Hidden/untested markers never shown. "What my DNA changed" view (every app change caused by DNA, grouped by module, linked both ways). Medicines card (CPIC-based, "discuss with your doctor", printable, in PDF). Plain-language explainer cards. Combined risk scores (polygenic, per condition, clear caveats; needs published weights, only conditions with enough markers on chip). Traits (eye colour, lactose ancestry, caffeine, bitter taste etc.); no ancestry percentages (not reliable -> not shown). Skipped: DNA update log.
- **Today tab:** summary card = nutrition left (kcal, protein, top nutrient gap), cycle day & phase, movement (steps, workouts this week). "Your plan" = simple checklist (no timeline) generated from all modules (supplements, AM/PM skincare, workout, meals, water, wind-down, check-ups), editable. Default view (simplification pass): today's top 3 actions with "Why?" + evidence badge + "Add to plan", the short checklist and the check-in buttons. Check-ins are separate small cards: sleep in the morning (1–2 taps, emoji scale; dreams + lucid toggle behind More) and mood in the evening (1–2 taps, emoji scale; breathing suggestion offered after the tap). Cycle & symptoms card appears ONLY after the user marks that her period has started (and stays during the period). No other prompts. Daily Dozen tracker (auto-filled from food logs), nutrition-left bars, Weather/UV strip (if weather enabled) and streaks & weekly wins (no guilt messages) fold into a collapsed "More today" section. Skipped: last-night sleep in summary, evening reflection.
- **House rules (user-approved defaults, editable in settings, labelled as WellBee choices):** alcohol <= 7 drinks/week; no caffeine within 8 h of bedtime; vegetarian iron food goal 28.8 mg (x1.8); bed/wake within +/-60 min; protein >= 1.2 g/kg on strength days; 8,000 steps/day; soft caps 7 eggs/week, 3 dairy servings/day.
- **Evidence library done (f505462):** docs/evidence-engine.md, docs/evidence/{baseline,research}.json (51 baseline + 9 screening + 13 pregnancy overrides; 76 research items: 16 Strong / 40 Moderate / 20 Emerging; 18 How-Not-to-Die items graded on primary studies). Generators in scripts/evidence/. Gaps: HR strings, non-cervical Croatian screening unverified, 41 new targets to add to registry, align dna-engine.md choline to EFSA 400 mg.
- **Navigation (decided, replaces provisional; sub-tab notes updated 2026-11-12):** 9 top-level items = Today · Calendar · Nutrition · Fitness · Sleep · Skincare · Hair care · Cycle · Me. Phone: floating black bottom bar that scrolls sideways with all 9 items (no More sheet; selection never moves the bar; `npm run check:nav`); every label fits at 390px. Desktop (>=900px): sidebar lists all 9 with lucide icons, wordmark, "Check in" at the bottom. Nutrition (Diary default, Recipes, Inventory, Supplements), Fitness (Today, Plan, Progress, Photos, Body), Skincare, Hair care and Me (Customize, DNA, Labs, Check-ups, Review, Settings) have in-page pill sub-tabs; Sleep and Cycle are plain pages. Skincare and Hair care use pill sub-tabs (see Skincare and Hair care above). Calendar (`#/calendar`, formerly Plan) holds Check-ups and Routines as extra options ("+ Check-up", "+ Routine"), not sub-tabs. The Body group is removed (`#/body/*` redirects to the new pages; `#/plan` redirects to `#/calendar`). **Stress is not in the nav** (mood/stress via quick-add only); Connections is hidden (no spec beyond "shows the links"; route `#/me/connections` kept). Language toggle lives in Settings only. Quick-add is a "Check in" sheet (Food, Water, Workout, Mood/Stress, Period started, Skincare done, Supplement taken). It opens from the square + button in the phone top bar (next to Search) and from the "Check in" button in the desktop sidebar. There is no floating button.
- **Lock:** 6+ digit PIN + fingerprint (Android). Argon2id; random data key (DEK) encrypts data and the DNA package, DEK wrapped by the PIN so the PIN can change without rebuilding. Web Crypto needs a secure context: LAN testing over HTTPS (local cert) or localhost.
- **PDF export (built 2026-11-12):** Me > Review card "Doctor report": period 1 / 3 / 12 months (default 3), "Include my DNA" round tick OFF every time (strong/moderate results in plain words, never genotypes), one "This file isn't protected." line. Made on the device with the browser's print sheet (Save as PDF / Save to Files; works in Safari, no font or library to bundle, Croatian letters always right). Sections only with data: basics, blood tests, cycle, check-ups, supplements, sleep, weight. No medicines card (medicines were removed from DNA). APK: window.print needs a native share/print bridge in the APK phase.
- **Pregnancy:** Off / Trying (folate, iodine, skin-ingredient safety, alcohol off) / Pregnant (all safety overrides, cycle tracking paused, no weight-loss or intense plans). Breastfeeding later.
- **Croatian content:** machine-translate pass done (DNA, evidence, food, UI; commits listed in todo.md); native-speaker check still open. Data files get hr fields.
- **No guesswork (strict):** no combined/polygenic risk scores in v1; one compact "Not tested on your chip" card listing important absent markers (APOE, HFE, BRCA, ...) with which clinical test answers them; no per-marker guesses.
- **Online opt-ins:** DNA/health data never leave the device; weather (city only) and barcode lookup (barcode only) are separate settings toggles; strict CSP for the DNA worker.
- **Calendar (connected to everything; built):** routine suggestions ('Use this'), N-times-a-week, drag & drop between days, per-occurrence edit, .ics export (next 120 days), shared Add-to-calendar toggle. Month (mood/type dots), Week (drag-friendly) and Day agenda views. Routines (workouts, skincare, supplements) reach the Calendar only after the user taps "Use this" on a suggested routine; after that they are fully editable, with repeat rules (N times/week, specific days, every X days). Custom routines created in Calendar. Drag & drop items between days. Tap item -> detail view; workouts open a live session (tick exercises, rest timer, swap/add exercise, log weight/reps); skincare opens step-by-step. Auto items: cycle overlay (period, predicted period, phase colours), check-ups & lab tests. **Mood overlay toggle:** each mood has a colour; when on, each day is coloured by that day's mood. Gentle smart scheduling warnings (recovery genes, active-ingredient clashes, late-luteal hard training) with "Why?" + move-to-suggested-day; never blocks. Local reminders (Android notifications; browser while open). Completed history (done solid, skipped faded; past workouts show lifts). Export to phone calendar (.ics / Android calendar) with note that those calendars sync online. Skipped: product expiry in calendar.
- **Build order (numbers match todo.md):** 1) lock + encryption + data model/storage, 2) navigation + quick-add + Settings, 3) DNA tab + engine, 4) Nutrition + food DB, 5) Today + Calendar, 6) Sleep, Cycle, Fitness, Stress, 7) Skincare + Hair care + Inventory, 8) Labs, Supplements, Check-ups, Connections, PDF, 9) machine-translate to HR, 10) evidence follow-ups, 11) Android APK + Health Connect, 12) review the previous app.
- **Prices done (59832c8):** docs/inventory/price-estimates.json, 203 items (171 from public Croatian price lists via cijene.dev archives, 32 manual estimates), refresh scripts in scripts/prices/. NN 101/2026 may change retailer price-list obligation from 17 Nov 2026: re-check.
- **Extra features (user, 2026-11-08):** BUILD NOW: first-launch setup (goals, height/weight, bed/wake, skin type & concerns, equipment, last period start); weekly encrypted-backup reminder; undo + edit on every log (shared logging layer); accessibility (text size, reduced motion); global search (foods, recipes, routines, DNA markers, settings). LATER: personal experiments (n-of-1, honest before/during comparison; **building**, decided 2026-11-12); progress review available ANY time (week/month/all, not only Sundays) with wins, patterns, next focus; **built** (Me > Review, Sunday/1st card on Today); recipe suggestions from inventory + gaps + cycle phase (**built**, 'For you' on Recipes); goals & milestones (**building**, decided 2026-11-12); seasonal Croatian produce (**built**, 'In season now'); travel mode (**not wanted now**, 2026-11-12). Monthly photo reminder (**building**, decided 2026-11-12; uses the reminder infrastructure). WITH NUTRITION: eating-out quick log (rough portions). WITH PDF: doctor-share one-page summary. APK PHASE: lab results from photo (on-device OCR), home-screen widgets (plan, phase colour + label, water). DB updates as an offline update file (**not wanted now**, 2026-11-12).
- **(superseded 2026-11-08 by Night sunrise + Moving sky, see below)** ~~**Themes (340be44):** Light / Dark / Auto by time (20:00-07:00, editable) / Cycle phase (menstrual red, follicular = default pink-orange, ovulatory gold, luteal purple) with phase label chip ("Luteal · day 19").~~
- **DNA markers:** 432 entries / 396 unique rsIDs across seed + docs/dna-markers/*.json. Markers with unverified effect direction are NOT shown or used until curated (never guess).
- **Simplicity principle (2026-11-08, user):** "This app must be so easy to use that it's inviting every day."
  - Smart defaults over choices: the app pre-fills, predicts and schedules; the user confirms.
  - Daily actions take 1–2 taps; repeats (meals, routines, supplements) are one tap.
  - Progressive disclosure: advanced options and evidence stay behind "More" / "Why?". One primary action per screen.
  - Everything automatic (backups, reminders, plan generation, targets, cycle predictions). No housekeeping for the user.
  - All inputs optional and skippable; ask once, in context, only when a feature first needs the info. No long forms.
  - Friendly, short copy; no guilt.
  - Full rule: CLAUDE.md "Simplicity rule".
  - Consequence: first-launch setup is at most ~4 skippable screens (goals chips, height/weight/age, last period start, backup folder + code). Everything else is defaulted (lacto-ovo, pregnancy Off, bed 23:00 / wake 07:00) and asked later in context.
- **Automatic weekly backup (2026-11-08, user):**
  - Runs on its own every week, encrypted.
  - Folder chosen once, during setup (skippable).
  - A separate backup code, set once and different from the PIN, so a backup can be restored on a new device.
  - Keeps the last 8 backups.
  - If setup was skipped, a gentle reminder card shows after 7 days. Otherwise the only UI is a small "Backup saved" toast.
- **Simplification pass (2026-11-08, user answers):**
  - **Today:** by default shows only today's top 3 actions, a short checklist and the check-in buttons. Daily Dozen, UV strip, streaks and nutrition bars fold into a collapsed "More today" section.
  - **Routines** (workouts, skincare, supplements): WellBee *suggests* a routine built from DNA, goals, cycle and inventory. Nothing goes on the Calendar until the user taps "Use this". After that it is fully editable.
  - **Food logging:** the top of Diary shows one-tap "Same as yesterday" plus time-of-day suggestions (her usual breakfast, etc.). Search, barcode, recipes and voice sit behind a single "Add food" button.
  - **Check-ins:** separate small cards: sleep in the morning, mood in the evening, each 1–2 taps (emoji scale). Symptoms only when she marks her period. No other prompts.
    - The evening card shows mood, and ALSO the sleep log if last night's sleep wasn't logged yet.
    - ~~Mood is NEVER asked in the morning; the morning card is sleep only.~~ **Superseded 2026-11-09:** mood is available all day on Today (see User decisions 2026-11-09).
  - Existing plan text updated to agree: Sleep check-in, Today tab, Calendar routines and auto items.
- **Dream diary voice input (2026-11-08, user).**
  - The dream diary entry can be typed, or she can tap a microphone icon (SVG, centred) to dictate. The text is inserted into the page as she speaks and stays editable.
  - Speech-to-text runs on-device in EN and HR, and the audio never leaves the device; no Google or online speech API.
  - Planned as a multilingual Whisper model running in the browser (WASM/WebGPU), about a 200 MB one-time download, bundled in the APK later. Text appears in chunks every few seconds.
  - The language follows the app language, with a small EN/HR toggle beside the mic.
  - The lucid-dream toggle stays as previously decided.
  - Journal rework (2026-11-09, user): no delete button (clear the page to remove, swipe in All pages); full-screen = one night per spread, a long dream flows onto the right page and further spreads, a night can hold several dreams ("Another dream from this night..."); vividness as hearts; bookmark ribbon with a slight bend; pages stay straight.
  - Simplicity: one tap to start, one tap to stop. If the model isn't downloaded yet, the first mic tap downloads it in the background while she types.

- **Dark theme "Night sunrise" (user, 2026-11-08; removed 2026-11-10).** Replaced the old plum dark theme.
  - Warm near-black background with a peach-to-pink glow on top.
  - Charcoal cards with cream outlines.
  - Bright gradient hero and FAB with black text.
  - Cream pill buttons.
- **Moving sky theme (user, 2026-11-08; removed 2026-11-10, see Themes).**
  - The background follows the real time of day: morning sunrise, the sun band sinking through the day, sunset colours, then night.
  - Cards switch light and dark at real dusk and dawn (civil twilight, computed offline for her city, default Zagreb).
  - Settings > Theme offers Sky (default), Light and Dark. "Auto by time" is replaced by Sky.
  - Black & white theme (user, 2026-11-09): 4th choice (HR "Crno-bijelo"): white page, black ink and fills, greys for data colours, no phase tint (phase-colours switch hidden). Optional later idea: inverted black version.
  - (removed 2026-11-10) The "Cycle phase colours" toggle is gone; the app is no longer tinted by phase.
- **Calm moments (user, 2026-11-08).**
  - A "Breathe" entry in the + quick sheet.
  - A smart, gentle Today nudge, at most once a day: after a low evening mood, before bedtime, or on a busy calendar day.
  - Exercises: guided breathing (calm 5/5, box 4-4-4-4, sigh reset), a 5-second look-around, 5-4-3-2-1 grounding, and a 60 s text body scan.
  - Sessions are logged. A "Why?" disclosure carries the evidence.
- **Food DB (user, 2026-11-08).**
  - USDA (3,591 vegetarian foods) plus Open Food Facts Croatia (1,070 products), about 350 kB gzip in total (measured: usda.json 295 kB, off.json 64 kB), with 100% Croatian names (machine-translated, marked).
  - GI only where verified against the University of Sydney GI database (11 foods). Everything else is null.
  - Missing nutrients stay null and show as "unknown". Iodine is shown as "not tracked from food".
  - The ODbL attribution goes in Settings > About.
- **Phone first and spacing (user, 2026-11-09).** Every UI change: phone 390x844 in light and night, pixel-checked. One spacing token set for card gaps, card padding, side margins and nav/FAB gap; desktop grid gap = phone stack gap; no one-off spacing; a check script (`npm run check:spacing`) flags raw spacing outside the tokens file.
- **Nutrition summary (user, 2026-11-09).** Energy ring gets the bold black outline like cards (cream at night). Protein, carbs and fat shown by default; fibre and micros behind "More". Carb and fat gram targets = EFSA %E ranges (baseline.json) x energy target, shown as a range band with "Why?". Protein 0.83 g/kg with weight.
- **"What I ate today" (user, 2026-11-09).** Diary always shows all 4 meal sections, even empty, each with a "+" and per-meal kcal. Items appear instantly after quick log or Add food. Today gets a compact "Eaten today" list linking to Diary. Phone first.
- **Day switcher (user, 2026-11-09).** Compact centred pill "< Today >" replaces the full-width bar: arrows beside the label, same pill tokens as other pills, SVG chevrons optically centred. Label: "Today", "Yesterday" or short date ("Sat 8 Nov"; HR "sub, 8. stu"). Next arrow disabled on today. Reusable for Calendar and Sleep.
- **Build decisions (2026-11-09, phase 1 of Today + Calendar).**
  - **Calendar:** Month, Week and Day views. Add sheet asks for a title only; time, repeat (Once / Some days / Every X days) and duration are chips or pills with defaults. Detail sheet: done, skip, edit, delete, with Undo. Edit and delete affect the whole series for now (per-occurrence edit is a later phase).
  - **Routines:** a Routine is a reusable template (steps, defaults, source user or WellBee). Putting one on the calendar and taking it off keeps the history. Routine list at `#/calendar/routines`.
  - **Mood overlay:** a "Mood" toggle in Calendar (remembered) tints days by that day's mood; shared MoodLegend.
  - **Today:** summary (kcal left ring, protein), time-aware check-ins (sleep in the morning, mood in the evening; breathing offer after a low mood), Your plan, Eaten today, Water, collapsed More today. Top-3 actions are a placeholder until a data source exists.
  - **Food units:** g | pieces toggle per food, only where a real piece weight exists; the app remembers the unit per food.
  - **Ate out "Light" removed** (see below); the legacy XS value reads as S.
  - **Dev http fallback:** plain-http LAN has no WebCrypto. Dev-only plaintext fallback keeps saves working on http; real data is used on https://192.168.0.69:3443 only.
- ~~**Ate out "Light" (user, 2026-11-09).** A 4th size "Light" (HR "Lagano"), about 400-600 kcal.~~ **Dropped by user 2026-11-09:** "lets not do light at all, not needed." Ate out is S/M/L again (Urban 2016); stored XS entries are read as S.

### User decisions (2026-11-09)

- **Mood all day on Today:** the mood card is available at any time of day (latest entry wins). Replaces "mood never asked in the morning". No week strip ("today is about today").
- **Desktop gap stays 10px** (matches the phone stack gap).
- **Ate out "Light" dropped** (see the struck-through entry above).
- **Round buttons:** outline only, 36px visual, 44px tap target (`.icon-btn`).
- **Wording:** "Remove" everywhere (HR "Ukloni"); noun-first toasts.
- **Plus button:** the floating FAB is removed (see below). The square + in the phone top bar is 44px, with an SVG Plus icon, centred.
- **DNA Croatian copy:** informal "ti".
- **DNA import:** no separate password. Re-enter the app PIN on import and store the whole genotype file, encrypted with the DEK. The bundled `dna:build` package stays optional and never nags.
- **Reminders:** optional, off by default (see Reminders below).
- **Sleep wording:** "Recommended sleep window" (with Why?).

### User decisions (2026-11-09, evening)

- **Cycle page:** a big ring (cycle position, period and fertile segments, today marker, "Day N" + phase); then "Period in about N days"; a Period started / Period ended button; "This phase" with 3 tips (food, training, sleep), each with Why?; a strip of recent and predicted days.
- **Logging the period:** a Today smart card "Period started today?" with Yes / Not yet, shown from 2 days before the predicted start. The period log card sits on Today during the period. The Cycle page always has the button.
- **Daily log:** flow as 4 drop icons, plus symptom chips that toggle. Saved on tap. All optional.
- **First Cycle build (phase A and phase B):**
  - Phase A (done): engine, Cycle page, Today card, log.
  - Phase B (done): Calendar cycle overlay; health flags (irregular or missed cycles; very heavy bleeding -> ferritin; severe pain -> doctor); pattern insights (only with enough cycles, honest strength); one phase tip each in Nutrition, Fitness, Sleep (cycle-phase sleep) and Skincare.
- **Phone FAB (+) removed** (the user did not like it). Quick-add actions move to in-page buttons and Today cards.
- **Sub-navigation** (Diary / Recipes / Inventory; DNA / Labs / ...) stays as pill buttons. An underline tab bar was tried and rejected. Filter chips are now hairline and quieter.
- **DNA readability:** one short card per finding: headline, one plain meaning sentence, one "->" tip. Why? hides the gene and evidence. Warm, simple tone (EN and HR).
- **DNA page controls:** one-line disclaimer with Why?; Segmented "In short / Results / What changed"; search plus one Filter button (sheet). A medical-accuracy review's must-fixes are being applied.
- **Sleep "Last 7 nights":** the card uses the normal card surface (0a898a8). Bars are coloured by the night's mood/quality colour (in progress).
- **Switch:** ON = filled track, knob right with a check; OFF = outlined, knob left (fda3991).
- **Done:** PIN-off review fixes (23b68cd); DNA badges next to DNA-changed values (5e5c5d8).

### User decisions (2026-11-10)

- **Recommended eating window:** labelled "Recommended", one-tap "Use this", and a Today status line with eating or not-eating hours and time left (no notification) (11f3ad3).
- **Themes:** dark and Sky removed. Sunset (was Light), Lavender, Meadow and Black & white. Selected/pressed is black in every theme (7dc35d9, 74f370a).
- **Fitness:** the Elevate way (Overview, Routines, Progress; ready routines with no questionnaire; live workout). Easy cardio / Zone 2 removed. Reference: `docs/elevate-fitness-reference.md`.
- **Nutrition Inventory (done: 6cd7f78, 05027be, 9f1f223):** fridge and pantry with freshness and "Use soon"; items added by shopping-list tick, barcode scan and one-tap usuals; "Cook with what you have" (+1–2 buys); a use-soon nudge on Today; supplement stock with auto refill (b14eec0); shopping list grouped by the cheapest Croatian store.
- **Device sync:** approved in review round 5 (8213d4f and follow-ups; `docs/sync.md`). Still to test on a real phone and in Safari.
- **Restart (done):** Me > Settings, hold 2 s. Deletes all logs and resets settings and card order on all paired devices. Keeps DNA, profile basics, PIN/pairing, own recipes, skincare shelf, inventory, routines, calendar plans, shopping list and supplements.
- **Cards and order (done):** drag-and-drop cards on every page except Skin care, long-press 450 ms, order synced per page (`pref:order:<page>`), Reset in Customize. Two-column break chosen by height.
- **Croatian (done, follow-ups open):** full HR pass plus `npm run check:i18n`; `docs/hr-glossary.md`. The user's mom uses Croatian only on her own phone; language follows the device. Native-speaker check still open.
- **Recipes round 2 (mostly done):** 48 original whole-food plant-based starters (How Not to Die spirit, no copying); food-group chips, filters, paste parser, Edit a copy. Search provider committed (029bae5, dd9f6f3).
- **Skincare phases 1-4 (done, commits in todo.md):** now being redesigned (2026-11-11). Spec: `docs/skincare-spec.md`; decisions 2026-11-10 still apply where not superseded.

### Theme (superseded 2026-11-10 by the Themes bullet under Reminders; black-border "Mix" variant kept for history, FinalChoices.pdf)

- Peach-to-pink gradient background; white cards with a 2px #0B0A0F border; black nav; pink/orange accent.
- Overrides the eucalyptus/sage/gold palette in the old spec.
- Tokens defined once (CSS custom properties / Tailwind theme); grouped component styles (buttons, cards, inputs, lists, nav) with variants; mobile-first and responsive.

### Navigation

See Decisions 'Navigation (decided)'. Implemented in `src/components/layout/nav.ts` (8 items, nested hash routes `#/calendar`, `#/me/settings`, legacy redirects, quick-add items).

### Open questions

- No design yet for Overview.
- Which DNA formats are must-have for v1 (the brief lists MyHeritage, 23andMe, AncestryDNA, VCF)?
- Possibly out of scope for v1: photo food recognition, watch sleep sync (barcode scanning is built, 3f35fb1).
- 11 usable markers lack a European frequency: hide "how common" or fill it from dbSNP.
- Verify the NN 101/2026 price-list rule change after 17 Nov 2026.
- Previous app (project WellBee/WellBee-App) review pending until the upload is complete.
- Desktop gap stays 10px (matches phone stack gap) (user, 2026-11-09).
- Easy cardio / Zone 2 removed everywhere (user decision 2026-11-10).

## History, reviews and doctor report (decided 2026-11-13)

Status 2026-11-13: History, period reviews, on-device PDF (review + doctor report) and the expanded doctor report are built (commits c9ae32a, 9609839, 1237a11 and the doctor-report commit). The new trackers are built (2026-11-13): Health > Symptoms (symptom diary, sick days, digestion with a per-movement bowel log and frequency), Health > My history (allergies moved out of the profile list, mirrored back for the food filters), visit prep on Health > Review, waist/hips and resting pulse in Check-ups. Report hook: `src/lib/trackersReport.ts` (`trackerSections`, `questionsForReport`), wired in ReportCard. Unverified, so not shown: WHO waist-to-hip cut-offs, an NHS 'usual' bowel frequency. Still open: the backup-pruning question. Hooks ready: `questions` and `extra` sections in `src/features/report/reportDoc.ts`, `weights` in `src/features/review/period.ts`.

- **History: keep everything.** Nothing is ever dropped automatically.
  - Dated change history for current-state records: same-day weight, medications and treatments, supplement stack, skin and hair routines, goals, check-up results, profile answers.
  - Remove the 10-version edit cap (`HISTORY_LIMIT = 10` in `src/lib/log/service.ts`).
  - Live workout drafts are not dropped after 3 days. Keep them, or turn them into a partial workout.
  - Backup pruning (`BACKUP_KEEP = 8` in `src/lib/backup/schedule.ts`) stays, because backups are copies, not data. **Open question:** keep pruning at 8, or keep every backup?
- **Reviews (Health › Review):** Week | Month segmented control with ‹ › arrows to any past period. Covers food, water, sleep, mood and stress, workouts and exercises done, steps, supplements taken, skin and hair routine done, cycle, home readings, labs, weight, goals and experiments. A "Download PDF" button.
- **Doctor report ("a doctor's dream"):** adds medications and treatments (current and stopped, with dates), all home readings including pulse and temperature, full lab history over time, any period including all time, cycle detail and symptoms (flow, BBT, ovulation and pregnancy tests, mood and stress summary), allergies and diet, and everything from the new trackers. DNA stays off by default.
- **New trackers (each optional, 1-2 taps):**
  - Symptom diary: symptom, 0-10 severity, body area, duration, trigger.
  - Sick days and fever.
  - Digestion: Bristol stool scale and bloating.
  - Medical history: diagnoses, surgeries, allergies with reaction, vaccinations with dates, family history.
  - Optional monthly PHQ-2 / GAD-2 mood screens.
  - Visit prep: a "questions for my doctor" list printed at the top of the report, plus notes after the visit.
  - Body measurements (waist, hips, waist-to-hip ratio) and resting morning pulse.

## Mind and Peptides sections (decided 2026-11-13)

Status: queued after hair microneedling, cycle flow/cramps/colour (in progress), history and reviews, and the doctor trackers.

- **Placement:** both are their own nav sections, like Sleep or Cycle. Each can be switched on or off in Customize. Mind is on by default. Peptides is off until the user turns it on.
- **Mind (mental health).** User request: "a place where i can vent, put mood and give me other recommendations".
  - **Vent:** private journal / free-text entry, encrypted and on-device only. Never sent anywhere. Not in the doctor report unless the user ticks it.
  - **Mood:** mood and stress trends (week/month) built from the daily Feeling and Stress answers, with notes. Today keeps the quick check-in.
  - **Screens:** monthly PHQ-2 / GAD-2 with a trend. When scores are high, show a "talk to someone" line. Crisis contacts for Croatia: 112, plus verified Croatian helplines.
  - **Calm tools:** breathing / calm sessions move here, together with the quick journal.
  - **Recommendations:** on-device and rule-based, each with a source (sleep, movement, daylight, social contact, breathing). Based on recent mood, stress, sleep, steps and cycle phase. No data leaves the device.
- **Peptides.**
  - **Injection log and schedule:** date, mg, site rotation. Weekly Calendar reminder. Next dose shown on Today.
  - **Side effects and vitals:** one tap after each dose. Weight, resting pulse and BP trend. Included in the doctor report.
  - **Safety guide:** sourced, per peptide, starting with retatrutide. Covers investigational status (verify current status), trial step-up dosing as published, side effects, red flags, who should not use it, labs to ask for, and the risk of unregulated "research peptides". Recommends a prescriber or a clinical trial.
  - **Pregnancy rules:** warn automatically when pregnancy mode is Trying or Pregnant. Note the reduced oral-contraceptive reliability seen with tirzepatide.
  - **Vial and supply tracker:** strength, reconstitution notes, doses left, expiry, fridge reminder.

## Habits & context (decided 2026-11-13)
User: "i do smoke weed sometimes, id like to be able to log that somewhere too so all data is most accurate."
- **Trackers (built):** cannabis (time, smoke / vape / edible, a little / usual / a lot), alcohol (drinks + time), caffeine timing (coffee / tea / energy drink + time), painkillers and OTC (ibuprofen, paracetamol, antihistamine, other + dose), late screens (yes/no), day tags (travel, sick, party, exam, night shift, other).
- **Reuse, no duplicates:** bedtime stays in the sleep log (`SleepEntry.bedTime`); the sleep log's `alcoholDrinks`, `caffeineLastTime` and "screens" disturbance and the food log's caffeinated entries (`isCaffeinated`, the DNA caffeine marker still reads the food log) are read by the patterns, so nothing is asked twice. The Coffee chip is a quick log of timing; it does not log food.
- **Today:** one "Anything else today?" card (chips: Cannabis, Alcohol, Coffee, Painkiller, Late screens, Tag). One tap logs now with smart defaults (cannabis smoke / usual, last choice remembered); a second tap on a logged chip opens a tiny sheet (time, how, how much, add another, Remove with Undo, Earlier days). Count sits in a reserved slot: no resize. Sortable like other cards; hidden with Customize > Cards on Today > Habits (`hiddenSections` contains `habits`).
- **Data:** store `habitLog` (DB v11, no plain date index, ciphertext only, synced, cleared by Restart, in encrypted backups). One row per tap, never overwritten. `category`: `private` (cannabis, alcohol; nicotine later), `otc` (painkillers), `general`.
- **Doctor report:** painkillers / OTC under "Painkillers and other medicines I took" by default; `private` never included (an include toggle comes later).
- **Pregnancy (Trying / Pregnant):** one gentle NHS-sourced line in the cannabis and alcohol sheet (NHS pages fetched 2026-11-13: "recommended not to drink alcohol"; illegal drugs incl. cannabis "could have a serious effect on your unborn baby"). The NHS pages do not say "no safe amount", so that wording is not used.
- **Patterns (Health > Review, Month only):** nights/days after cannabis, alcohol, late caffeine (from 14:00), late screens vs without, for sleep minutes, dream recall, low mood, high stress, pulse, cycle symptoms. Rules: last 90 days, at least 5 days on each side, a minimum difference (30 min sleep, 3 bpm, 1 symptom, 20 points rate), days tagged travel / sick / party / exam / night shift / other left out, strongest outcome per habit, at most 3, plain counts, no causation. Pure code in `src/lib/habitPatterns.ts` with tests.
- **History:** per entry and per day in the sheet's "Earlier" list. A Mind > Mood view comes with the Mind section (not built yet; add a link then).

### Mind phase 1 and phase 2 (built 2026-11-13)
- **Phase 1 built:** nav section Mind (Brain icon, under Health, switchable in Customize, on by default) with pill sub-tabs Today, Journal, Mood, Check-in, Calm. Vent box saves only on Save ("Let it go" stores nothing; draft in memory only). Journal (searchable, swipe to remove + Undo). Mood week/month charts. Weekly PHQ-2/GAD-2 check-in, one question per screen, soft-word summary, scores under Details, trend and history, calm support line from 3 up. Calm exercises moved here (old /calm and /breathe redirect). Rule-based recommendations with verified NHS sources. Support contacts: 112, Plavi telefon, TESA. Stores `ventLog`, `screenings` (DB v10, encrypted, no plain date). Sources: docs/mind-sources.md.
- **Phase 2 built 2026-11-13 (DB v19, store `mindLog`, one encrypted row per tap, never overwritten; sources docs/mind-sources.md):** on Mind Today: Energy and drive faces + Company (None / A bit / A lot) card; Cycle mood chips (second half of the cycle only, inspired by DRSP, not the form); "Having a hard moment" (sheet: strength default Strong + optional trigger chips, one tap opens Calm); Good things (up to 3 lines, from 17:00); What helps me (needs 2 answers, more than half helped; also counts Calm's Yes/No); Sunday summary card (Sun and Mon, also in Health > Review week view). "Did it help?" Yes / A bit / No after Vent save (in place of the buttons) and after a finished meditation. Check-in tab: monthly burnout check = Copenhagen Burnout Inventory personal burnout (free, attributed, frequency scale as published, words only). Mood tab: Mood by cycle phase, Hard moments (pattern from 3, swipe to remove), Good things list. Doctor report: `mindCycle`, `mindHard`, `mindGood` areas, all off by default (`mindForReport` in src/lib/mind/care.ts, sections in src/lib/mindReport.ts). Left out: scores and streaks, a Calm "A bit" answer (Calm keeps Yes / No), the DRSP form itself, an agree/disagree burnout scale.

## Teeth & gums (decided 2026-11-13)
User: "I have unhealthy gums and i brush every day idk what im doing wrong ... I need a really good plan on how to care for teeth. I also want to be able to track when i brushed teeth, when i flossed, when i used mouth wash ... also if i brushed tongue or not". Then: "we need gums bleeding for each section, it didnt bleed today in morning but it might when i floss". Then: "why cant i do brand for floss?"
- Section **Teeth** (nav after Hair care, on by default, switchable in Customize). Pill tabs Today, Plan, Products, Gums, Guide, built from the shared routine components (StepList, RoutineCard, StepSheet, ReadyCard, Shelf, ProductsPanel + AddProductSheet kind `teeth`, WeekStrip).
- Routines (all editable): Morning brush + tongue; After lunch mouthwash and salt-water rinse (optional, away from brushing, per the NHS); Evening between the teeth, brush ("spit, don't rinse"), tongue.
- Every tick is its own `teethLog` record with its time (never overwritten; an untick removes that record). Finished slots appear as done items in the Calendar. History: Plan week strip + day sheet (missed ticks can be added afterwards).
- **Bleeding is recorded per step**: ticking a brush or interdental step shows "Bleeding? None / A little / A lot" in a reserved row (no resize); stored on that tick; skipped = unknown, never "none". The Gums tab shows the trend per kind of cleaning (morning brushing, evening brushing, between the teeth) as words and bars, no score. The calm "worth a check with your dentist or hygienist" line (no number, NHS "see a dentist if your gums bleed") appears when bleeding stays in at least half of the answers over two fortnights although she cleaned between the teeth on 8+ of the last 14 days. The optional evening chips (swollen, tender, bad taste or breath, sensitive teeth) stay on Today.
- Dentist: the Check-ups dentist entry is the one source (Gums tab shows last and next visit, "I went today", edit).
- Brush timer: 2 minutes, four 30 s quadrant cues, no sound; ticks the brush step with the seconds.
- Products: toothpaste, brush or head (reminder 3 months after it was new), interdental brush (size in mm), floss, mouthwash, tongue scraper; every type has brand, name (and size for interdental) in the add flow and the edit sheet. Catalog: Oral-B, Colgate, Sensodyne, Parodontax, elmex, meridol, Curaprox, TePe, GUM (Sunstar), Listerine, Philips Sonicare, Dentalux.
- Guide: ten short cards, each with sources and the day checked (docs/teeth-sources.md). Left out because no page could confirm them: modified Bass / 45 degree angle, "soft" only bristles, replace the brush every 3 months as advice (kept only as the Products reminder), "sugar frequency matters more than amount", chlorhexidine "only on a dentist's advice", bleeding duration number, hormones/pregnancy raising gum bleeding, cannabis and gum disease (only generic smoking line).
- Data: DB stores `teethShelf`, `teethLog` (v15; self-heal in v16). Hooks for the History/PDF and sample-data workers: `teethForReport(range, data)` in src/lib/teeth.ts (pure) with `loadTeethForReport(range)` in src/lib/teethData.ts, and `seedTeeth(rng, db, { today })` in src/lib/sample/seedTeeth.ts.

## Side tools: FileDrop

- **PAUSED:** side tool for working from the laptop; do not edit until the user explicitly asks.
- Separate LAN file-transfer tool at `/Volumes/KINGSTON/Projects/FileDrop` (own git repo, port 8080). Not part of WellBee; only touch it when the user asks.
- Has a desktop-style explorer, previews, whole-folder upload and security fixes (20a205f). Untested items are in `todo.md`.

## Working conventions

- **Orchestration:** the Opus session plans, briefs, verifies and reports. Haiku workers for simple tasks (max 10 at once); Sonnet workers for real implementation (max 5); Opus worker only after Sonnet fails.
- **Plan review:** every ~3 completed changes (or after a big plan change), the plan, todo and code are reviewed for contradictions and problems; findings are raised with the user as questions with suggested solutions.
- **Tracking:** `STATE.md`, `plan.md` and `todo.md` are kept tidy and updated each turn.
- **Testing:** browser tests and screenshots run headless only; never open a visible browser.
- **Screenshots:** save to `screenshots/` via `npm run screenshot`; PNGs are gitignored.
- **Git:** commit after each completed piece of work; do not push unless asked. Never commit `node_modules`, logs, `server.pid` or `.env`.
- **Output:** no Artifacts. Reports go in the terminal, concise markdown.
- **Setup, backup, accessibility (built):** 4-screen skippable setup (goals, body, cycle, backup folder + code), the rest asked in context via askOnce; automatic weekly encrypted backup (`.wbk`, separate backup code wrapped under the DEK, FS Access folder / download fallback / Capacitor stub, keep 8, DNA included by default); text size (4 steps, scaled type tokens, mirrored in localStorage) and reduced motion (OS default + override). Details in docs/data-model.md sections 8, 8b, 8c.

## Reminders (decided 2026-11-09: optional, off by default)
- Per item / routine a quiet "Remind me" switch (only with a time; all-day shows it disabled with "Pick a time to get a reminder"), then At time / 10 min / 30 min. Stored as `CalendarItem.remindMin` (0 | 10 | 30, absent = off) and `Routine.defaultRemindMin` (copied when put on the calendar). Moves and "Only this day" time changes shift the reminder (computed from the occurrence as shown); done / skipped days do not fire.
- Settings > Reminders: master switch "Allow reminders" (off). Turning on any reminder asks for notification permission once, at that moment, and turns the master switch on; denied or no secure context (plain http) shows one friendly line, the item setting stays saved but inactive. No nagging.
- Delivery today (web): `ReminderRunner` checks every minute, on focus and on calendar changes, while the app is open AND unlocked (data is encrypted, so a locked app cannot read titles). Notification (tag = occurrence key, click opens Calendar Day) plus an in-app toast when visible. "Fired" record in localStorage (`wellbee-reminders-fired`, ids + times only, 3 days).
- EXTENSION POINT: `src/lib/reminders/backend.ts` (`ReminderBackend`: permission / request / sync(planned)). `core.ts` (`planReminders`, pure, tested) produces the list; the web backend shows the due ones, the APK adds an android backend (Capacitor LocalNotifications: cancel + reschedule the planned list for the next 7 days on every calendar change and app start, request POST_NOTIFICATIONS / exact alarms) and registers it with `setReminderBackend` in `permission.ts`. No Capacitor yet.
- **Themes (user, 2026-11-10).** Dark/night and Sky are removed. Settings > Theme: Sunset (id `light`, HR Zalazak), Lavender (new, purple/blue light theme, HR Lavanda), Black & white. Saved dark/sky become Sunset. Black & white shows cycle states with fills and patterns (see docs/ui-consistency.md > Themes).

- **DNA integration (2026-11-11; built across sections 2026-11-12):** Nutrition and Supplements (82ea6a4), Cycle (f930db4), Fitness (66fd36d), Skin (def3ca8), Hair and Sleep use the shared API; medicines removed (c93fb3e). One shared API `src/lib/dna/recommend.ts` (+ `traits.ts`, hook `src/features/dna/useDnaRecs.ts`); spec and per-section wiring in `docs/dna-integration.md`. Only strong/moderate evidence changes defaults; preliminary only as "Early evidence" in Why?. No DNA means nothing DNA-related is shown. DNA page: each topic once, unusual first, "Nothing unusual (N)" folded, more strengths, new "Looks & body" section. AURA mining finished: nothing further to adopt beyond the table in docs/aura-dna-ideas.md.

- **Live UV (user-approved 2026-11-13):** privacy decision: the rounded location (1 decimal, about 10 km) goes to Open-Meteo (api.open-meteo.com) for UV only, via the Today chip. Nothing else leaves the device: no identifiers, no health data, no referrer, no cookies. The rounded location and the cached forecast stay in the encrypted `kv` store (device only, never synced), refreshed at most every ~3 h while the app is open. Settings: "Live UV" switch and "Forget location". Chip: always "UV n · Low" (WHO categories); "UV n · SPF 30+" (or the DNA minimum) when UV now or later today is 3+ or an active (retinoid/AHA) is on the skin. Code: `src/lib/uv.ts`, `src/features/skincare/{SpfNote,UvSheet,uvStore,LiveUvRows}`; e2e `scripts/e2e-uv.mjs` (mocked API and geolocation).

## Peptides section (built 2026-11-13)
- Nav section `peptides` after Mind, OFF by default (opt-in token `on:peptides` in `hiddenSections`, see `sectionOff` / `toggleSection` in src/lib/sections.ts; Customize > Sections). Pills Today | Log | Supplies | Guide.
- Stores `peptideSetup` (peptides and vials) and `peptideLog` (one row per dose and per after-dose check), DB v18, encrypted, no plain date, synced, cleared by Restart. Pure logic and report in src/lib/peptides.ts (site rotation, vial maths, schedule, vitals, `peptidesForReport`); sample seed `seedPeptides`.
- Weekly schedule via the shared AddToCalendarToggle (calendar item `peptide:<id>`, archived when off). Main Today shows a one-line card only when a dose is due. Doctor report: Include chip "Peptides" (shown once a dose exists), default on.
- Guide: sourced folds, Sources list with the checked date. Sources and omissions: docs/peptides-sources.md.
