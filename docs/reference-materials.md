# WellBee reference materials (read-only survey)

Source folder: `/Volumes/KINGSTON/Projects/Tihana/WellBee/project WellBee/`. Nothing there was modified.

Duplicates (identical md5, skipped): `Elevate mobile redesign 2 (1).html/.pdf`, `(2).pdf`; `Finalchoices (1).*`; `CLAUDE_PROMPT_INSTRUCTIONS (1)/(2).md`; `crop_actual_bottoms (1).swift`.

Not asked about, but relevant and found in the same folder (not analysed in depth, only skimmed):
- `CLAUDE_PROMPT_INSTRUCTIONS.md` (22 KB): "Well Bee - Master System Specification". It is the authoritative spec: brand, existing codebase, DNA profile, Croatian supermarket knowledge base, "interconnected health graph", roadmap, TypeScript data model, weekly/monthly AI-ready review export. Palette there: eucalyptus #28564F, sage #8EB19D/#4E7764, honey gold #F5B942, ivory #F9FBF9, charcoal #30364E. Principles: zero silos between trackers, 100% client-side privacy (localStorage), offline-first.
- `README.md`: describes a "Project WellBee" tree (WellBee-App with wellbee-mobile Expo app and wellbee-app offline web app, lifestyle/, dna/). Only `lifestyle/` and `dna/` exist in this folder; the app code is not here.
- `dna/`: `MyHeritage_raw_dna_data.csv` (609,346 SNPs), zip, `analyze_dna_offline.py`, README mapping genes to advice. Highly sensitive personal data.
- `Finalchoices.html/.pdf` (4.4 MB / 11 MB): same bundler title "Elevate mobile redesign", apparently a later/final selection of the redesign. NOT reviewed; recommend someone looks at it before building, as it may supersede "redesign 2".

---

## A. Elevate mobile redesign 2 (PDF + HTML)

### What it is
- The PDF is 35 pages of 292x633 pt (phone-sized) screens. The HTML (title "Elevate mobile redesign") is a bundled, self-unpacking JS page of the same design canvas (no extractable CSS tokens in the shell; it is a packed bundle). Only the PDF was rendered and read.
- The 35 pages are about 20 unique screens shown in TWO visual variants: (1) soft pastel peach/pink gradient with white rounded cards and filled chips; (2) "bold" variant with thick black outlines and flat cards. Same content in both. It is a design exploration to choose a style from (hence "Finalchoices" afterwards).
- "Elevate" is the earlier name of the product (the spec says "Well Bee, originally Well-Bee / Elevate 2.0"). So this is a mobile UI redesign of the WellBee feature set: effectively the feature/screen spec for the app, an iteration on style, not a different product. Palette here (peach/coral/pink, black pill nav) differs from the spec's eucalyptus/sage/gold brand palette, so styling is an open question.
- Mobile-first, 5-tab bottom nav: Today, Calendar, Food, Body, Care, plus a floating coral "+" action button. Mock data: Sunday 8 November, user in cycle day 18 (luteal).

### Screens and content
1. **Today**: header stats (1,126 kcal left, Day 18 Luteal, 2 workouts this week); "Your plan" checklist, 1 of 4 done (Water with lemon 2.8 L, Incline walk 35 min, Retinol night step 2 of 4, Wind-down at 21:00); a DNA-driven suggestion card (CYP1A2 AC: caffeine cutoff 12:30, with Add); quick actions Log food / Start workout / Log symptoms.
2. **Calendar**: month grid (Nov 2026), selected day, "Add to day"; day items typed as Habit / Movement / Skin.
3. **Food** with sub-tabs Diary / Recipes / Pantry / List:
   - Diary: calorie ring (525), protein/carbs/fat bars vs targets (50/125 g, 40/160 g, 19/55 g), hunger selector (Quiet/Mild/Loud), meals by Breakfast/Lunch with real Croatian products and kcal (Dukat Lagano lactose-free yogurt 112, Zrnati cheese 48, Annapurna smoked tofu 195, Ledo bulgur and edamame 170), DNA insight cards (FTO AA, LCT GG).
   - Recipes: filter chips (Under 5 min, High protein, Kidney friendly, Lactose free); cards with time, protein, kcal, gene reasons, "Missing N items / Add to list". Examples: 3-Min Goddess Bowl (38 g protein, 385 kcal), 5-Min Egg, Rikula and Olive Oil Scramble, 4-Min Edamame and Smoked Tofu Bowl. Recipe detail: "Why it suits you" (BCMO1, CASR, PEMT), ingredients with Missing flags, "Add missing to list", "Log meal".
   - Shopping list: filter by store (All/Konzum/dm/Spar), product photo cards with brand/store, "Bought" toggle, "+ Add item"; tap photo opens full-screen viewer (1 of 4, prev/next, pinch zoom, retake photo). Pantry tab exists, no screen shown.
   - Log food sheet: meal selector; Scan barcode / Take photo / Search; "Read from your photo" returns items with portion and category (marks uncertain ones); optional detail chips (calories and macros, vitamin D, B12, iron, calcium, magnesium, omega-3); "Add 3 items to lunch"; recents.
4. **Body** with sub-tabs Fitness / Sleep / Cycle:
   - Fitness: next workout card (Leg day, 11 Nov 17:30, 4 exercises, 13 sets), weekly stats, routines list (+New, Edit), gene-based tips (ACTN3 GG, GDF5 AA, OPRM1 GG) each with Add. New routine builder: "Picked for your DNA" exercises (hip thrust, Romanian deadlift, leg press), "Science-backed basics" (squat, split squat, glute bridge), write your own; per-exercise sets/reps/kg/rest table with last-time values; Save routine / Schedule. Active workout screen: elapsed timer, exercise N of M, set checklist prefilled from last time, progressive overload hint (try 42.5 kg), rest timer with Skip, gene cues, "Up next", Finish workout. Progress: strength chart per exercise with 1M/3M/1Y ranges, body weight (weekly average, optional goal line, + Log), personal records.
   - Sleep: last 7 nights bars vs 8 h goal ("fills in by itself once a watch is connected"), dream diary (list + Write), gene tips (CYP1A2, SNAP25 melatonin sensitivity: dim screens from 21:00). Dream entry sheet: feeling (Calm/Happy/Strange/Scary/Sad), tags (Sea/Flying/Falling/People), lucid toggle, vividness, voice input (Speak), Save.
   - Cycle: phase ring (Period/Follicular/Ovulation/Luteal, Day 18), next period prediction (19-21 Nov), Log period, Log symptoms, symptom chips (Mood/Energy/Cramps/Skin).
5. **Care** with sub-tabs Skin / Hair / DNA:
   - Skin: "Tonight: Retinol night" (4 steps, about 10 min) with guided routine; 7-night schedule strip with drag-to-move (R retinol, C copper, A azelaic, G glycolic); "My shelf" of products with photos and "scan to add"; gene tips (BCMO1, BNC2). Guided step screen (step 3 of 4: product photo, instruction, Done/Skip, Next).
   - Hair tab exists (no screen shown).
   - DNA: list of gene insights grouped Training / Food / Sleep and skin (ACTN3, GDF5, FTO, LCT, CASR, CYP1A2, BCMO1); tap shows source and evidence strength.

### Features and data implied for WellBee
- Core concept: a personalised daily plan assembled from habits, workouts, skincare, food, sleep, cycle, and a DNA-based rule layer that produces short "suggestions" users can Add to the plan.
- Data entities: DayPlan/PlanItem (type habit/movement/skin/...), FoodEntry (item, grams, kcal, macros, optional micronutrients), Product catalogue (Croatian brands, store, photo), Recipe (time, macros, tags, ingredient list, gene reasons), PantryItem, ShoppingItem (store, bought), Routine/Exercise/Set/WorkoutLog with last-time values and PRs, BodyWeight log, SleepNight, Dream, CycleDay/PeriodLog/Symptom, SkinRoutine/Step/Shelf product, GeneInsight (gene, genotype, advice, evidence, source).
- Behaviours: calorie/macro targets, hunger rating, recipe-to-shopping-list diff against pantry, progressive overload suggestion, rest timer, cycle phase calculation and prediction, drag-reorder of skincare schedule, photo capture/viewer, barcode scan and photo-to-food recognition (these two need a camera/AI backend; likely out of scope for a first web version), watch sleep sync (also out of scope initially).
- Maps well to the spec's "interconnected health graph" (DNA rules feeding food, training, sleep, skin).

### Open questions
- Which visual variant (soft pastel vs bold outline) is chosen, and does it replace the spec's eucalyptus/sage/gold palette? Check `Finalchoices.pdf` first.
- Is WellBee web required to be mobile-only look, or separate desktop layout? (Design is phone only; project memory says separate desktop and mobile UI.)
- Is Elevate/Well Bee single-user (Tihana: cycle, DNA, retinol) or multi-profile (Vjerka has a different guide)? 
- Photo recognition, barcode, watch sync: in scope? Need data source for Croatian products (Konzum, dm, Spar, Lidl).
- Hair and Pantry screens are not designed.
- Numbers are mock (kcal left 1,126 with 525 eaten; protein target 125 g vs 95-110 g in the printed guide; see B).

---

## B. `lifestyle/` folder

### What it is
A set of personalised, printable Croatian wellness guides (content, not an app), plus the scripts and a small web prototype that generated them. Two people: **Tihana** (29, 160 cm, 68 kg; goal body recomposition, hormonal balance, glowing skin) and **Vjerka** (57, menopause, fatty liver, hypertension 140/90 on medication, kidney sand, cholesterol "6.2"). Content is health advice with supermarket/pharmacy products and prices in EUR (DM, Muller, Konzum, Spar, Lidl, Bio&Bio, Tvornica Zdrave Hrane).

### Vodic_Za_Tihanu.pdf (4 pages, A4)
- Goals: recomposition (lose 4-6 kg fat, build tone), collagen protection / glow.
- DNA nutrition: protein 95-110 g/day, insulin regulation (pair carbs with protein/fibre), antioxidants. Superfood: Brazil nut (selenium; 1-2 per day, about 9.90 EUR).
- Plate method 50% vegetables / 25% protein / 25% complex carbs.
- Supplements: magnesium glycinate 300 mg evening, omega-3 1000 mg, vitamin D3 2000 IU, zinc 15 mg + vitamin C (with where-to-buy and price).
- One-day meal plan (breakfast omelette/oats, lunch salmon/chicken + sweet potato, snack Greek yogurt + chia + green tea, dinner tuna/chickpea salad).
- Skincare: AM CeraVe Hydrating Cleanser, TO Niacinamide 10% + Zinc, TO Hyaluronic 2% + B5, CeraVe AM SPF 50; PM cleanser, TO Retinal 0.2% 3x/week, other nights TO Multi-Peptide + HA, TO NMF + HA cream. Product basket with prices (6.90-16.90 EUR).
- Home workout, 25 min, 3-4x/week: glute bridge, squat, reverse lunge, dead bug/bird-dog, plank (sets/reps given).
- Rituals: 10 min morning sun, facial lymph drainage, 8,000-10,000 steps.
- The README claims 10 modules (hair/microneedling, mind and focus, 25 supplements, peptides, habit tracker, shopping guide, recipes); the PDF has only 4 pages, so the HTML guide (not present) or the `dist/` app likely held more.

### Vodic_Za_Vjerku.pdf (5 pages, A4, "medical edition")
- Health profile explained with cited sources (Journal of Hepatology, AHA DASH, Cochrane, NAMS): fatty liver, blood pressure, kidney sand (citrate/lemon water), menopause.
- Supplements: magnesium glycinate 300-400 mg, omega-3 1000 mg, D3 2000 IU + K2 75 mcg, silymarin / nettle tea.
- 7 super-foods (Brazil nut, ground flaxseed, olive oil, lemon water, garlic, oat bran, beetroot) with dosing/price.
- Eat more / limit table; full-day menu with options (oat porridge or eggs; fish + veg or legume stew; snack apple/kefir + tea; light soup or cottage cheese dinner); hydration protocol 2-2.5 L.
- Anti-wrinkle routine (nasolabial folds): AM CeraVe, TO Hyaluronic, TO Matrixyl 10%, SPF 50; PM CeraVe cleanser, TO Retinol 0.5% in Squalane 2-3x/week with intro protocol (weeks 1-2: 2 nights; 3-4: every other night) and "sandwich method"; CeraVe ceramide cream. Product photo guide with prices.
- Gentle movement: 15-20 min walk after meals, chair squats, wall push-ups, shoulder rolls; three tips (sleep before 23:00, lemon water, face massage).
- Caution: this is real medical information about a named older person; privacy-sensitive. It is advice generated for the family, not clinically verified.

### Tech and files
- `index.html`: Vite entry (`/src/main.jsx`), title "AURA | Longevity, Skincare & Body Blueprint", dark slate theme, Nunito + Plus Jakarta Sans via Google Fonts. So the guide prototype was a React SPA branded "AURA".
- `tailwind.config.js`: Tailwind v3-style config with custom palettes `rosewood` (warm rose-brown) and `sage`, rounded font stack.
- `dist/`: built output (Vite hashed bundle `assets/index-*.js/.css`, Tailwind 3 CSS), plus `elevate-concepts/` (3 concept JPGs: DNA daily workout, in-game action, GEPQ dashboard), `owned/` (5 jpgs), `products/` (about 20+ product photos: Annapurna tofu, free-range eggs, Lagano yogurt, Ledo berries/edamame, Nutrigold Brazil nuts, whey, D3K2, omega-3, creatine-type supplements, Ducray shampoo etc.), `dna_phenotype_portrait*.jpg`. Note: no `src/` and no `package.json` exist, so the React source is NOT recoverable; only the built bundle.
- `node_modules/` (partial, no package.json, no .bin): postcss 8.5, autoprefixer, lucide-react (icons), tailwind-merge, rolldown/rollup (Vite 7+/8 toolchain), sucrase, chokidar. Tailwind itself and react are not installed there.
- `images/`: 21 product images (CeraVe cleanser/cream/SPF, The Ordinary range, Brazil nuts, omega-3, microneedling_clinical.jpg, multi_peptide etc.). Usable as WellBee product photos (check licensing; they are retail packshots).
- Python/Swift: `generate_vjerka_bw.py` (36 KB, HTML-to-PDF generator embedding images as base64, contains the Vjerka content), `build_html_and_pdf.py`, `rebuild_vjerka.py` (hardcoded path `/Users/tihanakrnac/Downloads/lifestyle/images`), Swift crop/text-bound helpers and `bottom_p*.png` (PDF layout debugging). Nothing needed to run for WellBee.
- `.qlpreview` folders are macOS Quick Look cache.

### How it relates to WellBee
- It is the content/knowledge source: supplement, skincare, nutrition, workout and habit content plus the product catalogue (names, stores, prices, photos) that the Elevate screens reference (Shelf photos, Konzum Rikula, Brazil nuts Nutrigold, Annapurna tofu, Ledo berries are all in `dist/products`/`images`). The Elevate mockup shows the same person (Tihana), with a more advanced DNA layer (see `dna/`).
- Inconsistencies to resolve: protein target 95-110 g (guide) vs 125 g (mockup, FTO insight); Tihana guide uses Retinal 0.2%, mockup uses Retinol 0.5% and a copper/azelaic/glycolic rotation; guide skincare is generic, mockup is cycle/DNA-aware; mockup recipes avoid dairy and spinach (lactose intolerance LCT, kidney/oxalate CASR) while the guide suggests Greek yogurt and spinach omelette. The mockup/spec (DNA-aware) is newer and should win.

### Features and data implied for WellBee
- Seed content: supplements (name, dose, timing, purpose, store, price), skincare routines (AM/PM, frequency, intro protocol), product catalogue with images, meal plans/options and plate-method rules, home workout list (exercise, sets, reps, cue), daily rituals/habits (sun, steps, lemon water, sleep before 23:00), hydration target, "eat more / limit" lists, evidence/source citations per tip.
- Per-profile content (Tihana vs Vjerka) implies multi-profile support or at least profile-scoped content packs; a printable/exportable guide view could be a feature.

### Open questions
- Is WellBee for Tihana only, or for the family (Vjerka too)? Vjerka's data includes medical conditions: needs a privacy/consent decision and a disclaimer.
- Where are the HTML guides (`Vodic_Za_Tihanu.html`) and the 10 modules mentioned in README (hair/microneedling, mind and focus, 25 supplements, peptides, calendar)? Not in this folder.
- Should the app UI language be Croatian, English, or both? Guides are Croatian; mockups and spec are English.
- Product photo and price data: static seed or user-maintained? Prices are approximate and will go stale.
- Medical claims in the guides are unverified; decide whether to ship them verbatim.
