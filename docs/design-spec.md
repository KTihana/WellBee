# WellBee design spec: "Black border" style (extracted from FinalChoices)

> Note (2026-11-08): the mock tab names below are stale; the implemented navigation is Food->Nutrition, Skin->Skincare, Shopping->Inventory, Care->Me, grouped as in plan.md Decisions.


Sources: `project WellBee/FinalChoices.pdf` and `Finalchoices.html` (the `(1)` copies are byte-identical by md5 and were ignored). The HTML is a bundle of 43 nested pages whose real CSS and markup were unpacked, so every value below is exact CSS from the source, not read off an image. The design was drafted under the working name "elevate" (it appears as the desktop logo text); WellBee is the product name.

Reference renders (headless Chromium, 2x) are in `docs/design-ref/`: `phone-*.png` (390x844 CSS px) and `desktop-*.png` (1440x900).

## 1. Which option is chosen

The file holds 43 pages (HTML page order equals PDF page order). Pages are grouped into screens, and each phone screen appears in two variants:

| Variant | What it is | Pages |
|---|---|---|
| Plain (no black border) | Peach-to-pink gradient background, soft white translucent cards, black pill nav, no outlines. Not chosen. | 1-4, 11-14, 21-24, 31-34, 41-42 (titles "Today", "Calendar", "Food", "Shopping", "Fitness", "Sleep", "Cycle", "Skin", "Log food", "Photo", "New routine", "Workout", "Progress", "Dream", "Skin step", "Recipes", "Recipe", "DNA") |
| **"Mix" = BLACK BORDER (CHOSEN)** | The same gradient and layout plus a 2px near-black outline (#0B0A0F) on every card, chip, button, nav bar, FAB, input and progress track. | Phone: 5-8, 15-18, 25-28, 35-38, 43. Desktop ("Laptop - ..."): 9, 10, 19, 20, 29, 30, 39, 40 |

How it was identified: the "Mix" stylesheet is the Plain stylesheet plus one extra layer that sets `border:2px solid #0B0A0F` on `.c .d .q .p .n .n .x .f .ph .g .t input textarea` and the progress track `.l`. The desktop pages carry the same layer, so the "Laptop" pages are the black-border desktop example. Earlier colour experiments (violet theme, orange FAB) exist in the cascade but are overridden by the final peach/pink layer. The Plain variant and the unbordered Plain pages 22 "Photo", 32 "Dream" (dark viewer, `#1B1B22`) are not part of the chosen option, but see Open questions about those two.

The desktop set has 8 screens and the phone set has 17 (see sections 4 and 5).

## 2. Tokens

### 2.1 Colours (final cascade values for the black-border option)

| Token | Hex / value | Role |
|---|---|---|
| `bg-gradient` | `linear-gradient(180deg,#FFD9A8 0,#FFC3D6 190px,#FBEFF3 440px,#FBF3F6 100%)` | Page background. Peach at the top fades to pink, then to near-white (phone: the first 440px of the page). On desktop the same gradient runs over the 900px-high canvas |
| `bg-fade-end` | `#FBF3F6` | Bottom of the page |
| `ink` | `#1A1620` | Body and heading text |
| `ink-muted` (`.m`) | `#4E485F` | Secondary text, dates, units, "Habit/Skin" tags |
| `ink-muted-on-hero` | `#4A2A3C` | Muted text on the pink hero card (`.d .m`) |
| `border` | `#0B0A0F` | The black border colour, 2px everywhere |
| `black` (`dark`) | `#151218` | Active tab/chip, primary buttons, bottom nav, sidebar, active progress fill, today's date cell, last sleep bar |
| `nav-text` | `#CFC8D6` | Inactive nav labels on black |
| `on-dark` | `#FFFFFF` | Text on black; active nav item background |
| `surface` (card) | `rgba(255,255,255,.86)` | Cards (`.c`) |
| `surface-solid` | `#FFFFFF` | Form fields, grid-track background, "Bought" button in photo viewer |
| `placeholder` | `#E9E6F2` bg, `#5D5873` text | Photo placeholders, empty progress rings |
| `chip-tint` (`--at`) | Default `#FFF0E6` (peach). Per-screen: Food `#FFE6CF`; Fitness `#FFE0EC`; Sleep `#F3E3F8`; Cycle `#FFDDE8`; Skin `#FBE3F0`. Dream: `#FFE6CF` | Background of un-selected chips and secondary buttons |
| `soft-pink-button` | bg `#FFD3E3` (border `2px #0B0A0F`) | "Add", "Add to list" buttons that carry no inline style (`button.p.a:not([style])`) |
| `hero-gradient` | `linear-gradient(150deg,--h1,--h2)`; default `#FFB4D5 -> #FFC9A8` (pink to peach) | Hero card (`.d`). Fitness: `#FFB4D5 -> #FFA9A0`; Sleep: `#DDB9F5 -> #FFB4D5` (lilac to pink); Skin: `#FFC1DD -> #FFD3B8` |
| `accent` (pink) | `#F0508C` | Calorie ring, fat bar, calendar dots, weight line, FAB gradient end |
| `accent-orange` | `#FF9A4A` (bar), `#FF8A3D` (calendar "v" dot), `#FFA36B` (FAB start) | Carbs bar, secondary calendar dot |
| `fab-gradient` | `linear-gradient(135deg,#FFA36B,#F0508C)` | Floating action button |
| `cycle-menstrual` | `#E8457F` | Cycle ring, period phase |
| `cycle-follicular` | `#FFB87A` | Follicular phase |
| `cycle-ovulation` | `#FFD66B` | Ovulation phase |
| `cycle-luteal` | `#9B7FD6` | Luteal phase |
| `focus-text` | `#1E1A33` | Ring numbers (SVG text) |
| `muted-svg` | `#5D5873` | SVG sub labels |
| `photo-viewer-bg` | `#1B1B22` (page), `#2A2A35` (image box), `#C9C9D6` text | Photo viewer only (Plain page 22, no border layer) |

Success, warning and danger colours do not exist in the design. The only "state" colours are the black active state, the pink/orange data colours and the native blue checkbox (see Open questions).

### 2.2 Typography

- Family: `system-ui, sans-serif` (body is `font:14px system-ui,sans-serif`). No web font is loaded. In the renders it appears as the OS UI font (San Francisco on macOS/iOS, Segoe UI on Windows, Roboto on Android). Google Fonts is not required; if a fixed web font is wanted, Inter is the closest match.
- Desktop logo "elevate": 26px, weight 800, white.

| Role | Size / weight / line-height | Notes |
|---|---|---|
| Screen title `h1` (phone) | 30px / 800 / 1.05, letter-spacing -0.02em, margin `0 0 6px` | Desktop: 34px, margin 0 |
| Small headline `h1` (recipe, skin step) | 22px (recipe) / 30px (skin step) / 800 | Inline overrides |
| Overline/date `.m` | 12px / 400, colour `ink-muted` | Above the title ("Sunday 8 November") |
| Body | 14px / 400 / normal | List rows and labels |
| Card title `b` | 14px / bold (700) | "Your plan", "My shelf" |
| Hero numbers | 24px / bold (phone), 44px (desktop), 38px "Leg day" (desktop) | |
| Hero title | 26-30px / 700 (phone: "Retinol night" 26, "Leg day" 30, "Hip thrust" 28), desktop 34-38 / 800 | |
| Chip/button label `.p` | 13px / 600 | |
| Gene chip | 12px / 600, min-width 76px, centred | |
| DNA note text | 13px / 1.35 (phone), 14px / 1.35 (desktop) | |
| Bottom nav | 12px, active 600 | |
| Calendar cell | 13px | |
| Photo placeholder | 12px, centred | |
| Ring numbers | SVG text 20px/700 (small ring), 36px/700 (cycle), 13px sub label | |
| Big metric | 22px/700 (rest timer), 26px/700 ("[Your weight] kg") | |
| Input | 18px/600 (title and routine name), 15px (dream textarea) | |

### 2.3 Border

- Width 2px, style solid, colour `#0B0A0F`, on all interactive and container elements (cards, chips, buttons, tabs, nav bar, active nav pill, FAB, hero cards, progress tracks, calendar "today" cell, photo placeholders, inputs, textarea, sidebar). Cycle ring has two extra 2px concentric black strokes at r=99 and r=81 around the ring.
- Not "offset brutalist": there is no hard offset shadow. It is an outline-style look with soft shadows.
- Native `<input type="checkbox">` and `range` are not restyled.

### 2.4 Radii

| Element | Radius |
|---|---|
| Cards `.c`, `.d`, `.q` (dream groups) | 22px (`.q` is 18px) |
| Bottom nav | 22px |
| Nav item and chips `.p` | 14px |
| Calendar cell | 12px |
| Photo placeholders `.ph` | 14px (viewer 20px, skin-step photo 22px) |
| Progress track | 3px |
| Inputs | 12px (sets/reps) or 14px (title, textarea) |
| Desktop sidebar | 26px |
| Sleep bar | 8px (phone), 12px (desktop) |

### 2.5 Shadows

- Card `.c`: `0 10px 24px -14px rgba(190,90,110,.35)` (soft pink drop, negative spread, no hard offset).
- Hero `.d`: `0 14px 28px -14px rgba(240,80,140,.5)`.
- Bottom nav `.n`: `0 14px 30px -8px rgba(21,18,24,.5)`.
- FAB: `0 12px 22px -6px rgba(240,80,140,.55)`.
- Buttons and chips: none.

### 2.6 Spacing

Source of truth: `src/styles/tokens.css` (commit 7bba543). Every page, card, grid and bar takes its spacing from these tokens only. `npm run check:spacing` fails the build on any raw px/rem/em margin, padding, gap or inset in `src/` (tokens.css is the only exception).

Base scale (`--space-*`, px): `--space-1` 4, `--space-2` 6, `--space-3` 8, `--space-4` 10, `--space-5` 14, `--space-6` 18, `--space-7` 22, `--space-8` 24. `--space-page-top` 52 (clears the status bar).

Semantic layout tokens (use these, not the raw scale):

| Token | Value | Used for |
|---|---|---|
| `--page-x` | 18px (`--space-6`) | Page side margin on phone and desktop content; tab bar left/right; FAB right; toast inset |
| `--card-pad` | 14px phone, 18px desktop (`--space-5`, desktop override at min-width 900px) | Card inner padding |
| `--card-pad-hero` | 18px | Hero card inner padding |
| `--gap-stack` | 10px (`--space-4`) | Gap between all cards and blocks, phone stack AND desktop grid (identical; desktop grid gap is no longer 14px) |
| `--gap-inner` | 8px (`--space-3`) | Gap between items inside a card |
| `--gap-nav` | 14px (`--space-5`) | Space under the floating tab bar (bar bottom = gap-nav + safe-area) |
| `--page-bottom` | nav height + gap-nav + gap-stack + safe-area | Scroll padding and toast offset: content clears the tab bar by one stack gap |
| `--page-pad-desktop` | 24px (`--space-8`) | Desktop: outer padding of the shell, and gap between sidebar and content |

Rules:
- Phone: page side margin `--page-x`, cards `--card-pad`, blocks separated by `--gap-stack`.
- Desktop (min-width 900px): same `--page-x` side margin on content, `--card-pad` 18px, grid `gap: var(--gap-stack)`, shell padding `--page-pad-desktop`.
- Row (`.r`): flex, space-between, align center, `min-height:44px`.
- Chip padding `10px 12px`; large buttons `14px` (primary full-width, `16px` skin step). Chip row gap `--space-2` (6px), `--gap-inner` in grids.
- Bottom nav: left/right `--page-x`, height `--nav-h`, bottom `--gap-nav`.
- No FAB (removed 2026-11-09). Phone top bar: Check in (`Plus`) and Search, 44px square buttons, right `--page-x`.

## 3. Components (black-border option)

- **Page header** (`h1` plus overline `.m`): overline 12px above, title 30px/800. Optional right-aligned action button in the same row ("+ Add item").
- **Tabs / segmented chips** (`.p`, `.p.a`): flex row, gap 6px. Inactive: `chip-tint` bg, 2px black, 14px radius, `10px 12px`, 13px/600. Active (`.a`): bg `#151218`, white text. Used for sub-tabs (Diary/Recipes/Pantry/List, Fitness/Sleep/Cycle, Skin/Hair/DNA, 1M/3M/1Y, store filters All/Konzum/dm/Spar, meal types Breakfast/Lunch/Dinner/Snack, Overview/Routines/Progress).
- **Chip (filter / multi-select)**: same as `.p`, with `+ ` prefix for add chips ("+ Vitamin D", "+ Tag"). Wrapping flex rows.
- **Primary button** (`button.p.a[style]`, `a.p.a`): bg `#151218`, white, 2px black border, radius 14px. Full width variants use `padding:14px` ("Save routine", "Finish workout", "Done, next step").
- **Soft action button** (`button.p.a:not([style])`): bg `#FFD3E3`, black text, 2px black border. Used for inline "Add", "Add to list".
- **Secondary button** (`.p` without `.a`): chip-tint bg, black text ("Schedule", "Bought", "Previous").
- **Button in hero (.d .p)**: bg `#151218`, white text, no extra fill change ("Start", "Start guided routine", "Same as last time").
- **Card** (`.c`): `rgba(255,255,255,.86)`, 2px black, 22px radius, 14px padding, soft pink shadow, 10px top margin.
- **Hero card** (`.d`): pink-to-peach (or lilac, per screen) 150deg gradient, 22px radius, 18px padding, same black border; holds the main KPI or "next thing" (kcal left / Day 18 / workouts; Leg day; Last 7 nights; Retinol night).
- **List row** (`.r`): 44px min-height, label left, value/tag right (muted 12px) or checkbox. No dividers.
- **Checklist row**: label + native checkbox (blue, unstyled) on the right.
- **Gene chip** (`.p` with `min-width:76px`): peach chip showing "GENE GENOTYPE" (e.g. "FTO AA", 12px/600), followed by a 13px explanation and an optional "Add" button. The CSS also defines a small 6px pink dot before it but it is not visible in the renders.
- **Bottom navigation** (`.n`, phone): black pill, 62px high, five links Today / Plan / Nutrition / Body / Me, active link is a white pill with black text and 600 weight, inactive `#CFC8D6`. Floating above content (absolute).
- **Desktop sidebar** (`.sb`): 230px black rounded panel (26px, 2px border), "elevate" logo, 9 links (Today, Calendar, Nutrition, Fitness, Sleep, Cycle, Skincare, Inventory, DNA), active link white pill with black bold text, "Check in" white button pinned to the bottom (`.fl` spacer).
- **FAB** (`.f`): 52px circle, `#FFA36B -> #F0508C` gradient, 2px black border, white "+" 26px; label "Add to calendar"; bottom-right above the nav.
- **Calendar grid** (`.g`): 7 columns (M..S), cells min-height 42px (70px desktop) with 12px radius, previous/next-month days at opacity .55, event dots (5px, `#F0508C` default, `#FF8A3D` for `.v`), today cell filled `#151218` with white number and white dot.
- **Progress bar** (`.l`): 8px high, white track, 2px black border, fill `#151218` (protein), `#FF9A4A` (carbs), `#F0508C` (fat). Segmented stepper variant (4 equal bars) in the guided skin routine; thin 15% bar in the workout header.
- **Ring chart** (SVG): 110px donut, r=46, stroke 10, track `#E9E6F2`, fill `#F0508C`, round cap, rotated -90deg, centre number 20px/700. Cycle ring: 220px, r=90, stroke 18, four coloured arcs plus two black 2px rings and a white marker dot (r=11, stroke 3 `#1E1A33`).
- **Line chart** (SVG): 4-point polyline, stroke 4, round cap, `#151218` for strength (with 5px dots), `#F0508C` for weight.
- **Bar chart**: 7 rounded bars on the Sleep hero (30px wide, 64px high placeholders at `rgba(255,255,255,.75)`; the last bar `#151218`). Desktop 56px wide.
- **Photo tile** (`.ph`): `#E9E6F2` bg, 2px black border, 14px radius, centred "Photo" label. Heights 120px (shopping grid), 80px (shelf, 4 across), 250px (skin step), 340px (viewer). Shopping cards are 2-column, 10px gap.
- **Inputs**: 44px+ min-height, 12-14px radius, 1-2px border (see Open questions), white fill; textarea 120px high. Range slider and checkbox are native.
- **Icons**: none are used. All navigation and actions are text labels; the only glyphs are "+" (FAB and add labels).

## 4. Phone layout (390x844)

Navigation: floating black bottom tab bar with 5 tabs (Today, Calendar, Nutrition, Body, Me) and a floating pink "+" FAB above it on the right. There is no top header bar: each screen starts with a muted overline and a big title. Secondary navigation is a row of chips under the title. Full-screen flows (Workout, Skin step, Dream, Photo) hide the nav and show "Close / Back" at the top left.

Tab grouping: Food tab = Diary / Recipes / Pantry / List (shopping list); Body tab = Fitness / Sleep / Cycle; Care tab = Skin / Hair / DNA.

Screens (page number in the PDF):

1. **Today** (5): overline date "Sunday 8 November"; hero "1,126 kcal left", "Day 18 Luteal", "2 workouts this week"; "Your plan" card (1 of 4 done) with checkbox rows (Water with lemon 2.8 L, Incline walk 35 min, Retinol night step 2 of 4, Wind-down at 21:00); suggestion card "Suggestion - CYP1A2 AC: Caffeine cutoff at 12:30 [Add]"; quick actions chips Log food, Start workout, Log symptoms.
2. **Calendar** (6): "November 2026", month grid with event dots, today (8) highlighted; selected-day card "Sunday 8 November [Add to day]" listing Water with lemon (Habit), Incline walk (Movement), Retinol night (Skin).
3. **Food - Diary** (7): tabs; ring (525 of 1,650 kcal) with Protein 50/125 g, Carbs 40/160 g, Fat 19/55 g; hunger selector (Quiet/Mild/Loud); meals Breakfast (Dukat Lagano yogurt lactose free 112 kcal, Zrnati cheese lactose free 48 kcal), Lunch (Annapurna smoked tofu 195, Ledo bulgur and edamame mix 170); gene notes FTO AA, LCT GG.
4. **Shopping / Food - List** (8): title "Shopping" with "+ Add item"; tabs (List active); store filter All/Konzum/dm/Spar; "Tap a photo to enlarge"; 2-column product cards with photo, name, store/note, "Bought" (Konzum Rikula low oxalate, Lactose-free milk Dukat, Ledo berries Konzum, Brazil nuts Nutrigold).
5. **Fitness** (15): hero "Next workout - Leg day, 11 Nov 17:30, 4 exercises, 13 sets" with Start; "Your routines" (Leg day, Incline treadmill walk 10-12%; "+ New"); DNA training suggestions (ACTN3 GG, GDF5 AA with Add, OPRM1 GG).
6. **Sleep** (16): hero "Last 7 nights - Goal 8 h", 7 bars, "Fills in by itself once a watch is connected"; Dream diary card (+ Write; "Flying over the sea - 8 Nov, lucid"); DNA notes (CYP1A2 AC, SNAP25 GT).
7. **Cycle** (17): 220px phase ring "Day 18 Luteal phase"; legend Period/Follicular/Ovulation/Luteal; "Next period 19 - 21 Nov"; buttons Log period, Log symptoms; symptom chips Mood, Energy, Cramps, Skin.
8. **Skin** (18): hero "Tonight: Retinol night, 4 steps, about 10 min" + "Start guided routine"; "Next 7 nights - hold and drag to move" with letters R C A G (G glycolic, R retinol, C copper, A azelaic); "My shelf" (4 photo tiles: Cleanser, Lotion, Retinol 0.5%, "+ Scan to add"); DNA notes (BCMO1 AT, BNC2 CC).
9. **Log food** (25): meal chips; three big buttons Scan barcode / Take photo / Search; "Read from your photo - Check and edit" list (Smoked tofu 150 g Protein, Bulgur mix 200 g Carbs, Salad 80 g (not sure) Veg); optional detail chips (+ Calories and macros, + Vitamin D, + B12, + Iron, + Calcium, + Magnesium, + Omega-3); "Add 3 items to lunch"; "Recent: ...".
10. **New routine** (26): name input "Leg day"; "Picked for your DNA" chips (Hip thrust ACTN3, Romanian deadlift GDF5, Leg press GDF5); "Science-backed basics" chips (Squat, Split squat, Glute bridge); "+ Write your own"; exercise card "1. Hip thrust - Last: 10 x 40 kg" with Sets/Reps/kg/Rest s inputs (4 / 10 / 40 / 90); Save routine, Schedule.
11. **Workout** (27, full screen): Close, "24:10 elapsed"; "Leg day", "Exercise 1 of 4 - 2 of 13 sets done", progress bar; hero "Hip thrust - last time 10 x 40 kg" with "Same as last time", "Ready for more? Try 42.5 kg"; set checklist (Set 1-4); gene tips; rest timer 1:12 with Skip; "Up next: Romanian deadlift, 3 sets"; Finish workout.
12. **Progress** (28): tabs Overview/Routines/Progress; Strength card (exercise chips, line chart, 1M/3M/1Y); Body weight card ("[Your weight] kg", "+ Log", weekly average line); "Personal records - See all".
13. **Skin step** (35, full screen): Close, "Retinol night - step 3 of 4", 4-segment stepper, photo (250px), "Press 3-4 drops on face and neck", "Avoid the eyelids. Keep the retinol in the fridge.", "Done, next step", "Skip this step", "Next: moisturiser".
14. **Recipes** (36): Food tabs; filter chips (Under 5 min, High protein, Kidney friendly, Lactose free); recipe cards with title, "3 min - 38 g protein - 385 kcal", gene chips with reasons, "Missing N items" + "Add to list" (3-Min Goddess Bowl, 5-Min Egg Rikula and Olive Oil Scramble, 4-Min Edamame and Smoked Tofu Bowl).
15. **Recipe detail** (37): Back / Recipes; title; "Why it suits you" (BCMO1 AT, CASR GT, PEMT CT); Ingredients list with "Missing" flags (Eggs, Konzum Rikula, Olive oil, Lemon); "Add missing to list", "Log meal".
16. **Your DNA** (38): Care tabs; explanation "What each gene suggests. Tap one for the source and how strong the evidence is."; groups Training (ACTN3 GG, GDF5 AA), Food (FTO AA, LCT GG, CASR GT), Sleep and skin (CYP1A2 AC, BCMO1 AT).
17. **Last night / Dream** (43, full screen): Close, date; title input "Give it a title"; text area "Write, or tap Speak..."; chips "How did it feel?" (Calm, Happy, Strange, Scary, Sad), "What was in it?" (Sea, Flying, Falling, People, + Tag); checkbox "I knew I was dreaming"; "Vividness" slider 1-5; Speak, Save dream.

Also (Plain variant only, no black-border version): Photo viewer (22) with Close, "1 of 4", large photo, name, Previous/Next, Bought, "Pinch to zoom. Retake the photo any time." Use the same structure with the border layer.

## 5. Desktop layout (1440x900)

Pattern: left sidebar (230px black panel) plus main area. Main area = header row (overline, 34px title, one black action button at right) and a CSS grid of cards, `gap: var(--gap-stack)` (10px, same as phone), columns vary per screen. No bottom nav, no FAB. Shell padding `--page-pad-desktop` (24px).

| Screen (page) | Grid | Content |
|---|---|---|
| Today (9) | 3 columns | Hero spans 2 ("Your day": 1,126 kcal left, Day 18 Luteal phase, 2 workouts this week; 44px numbers), "Suggestions" (CYP1A2 AC, SNAP25 GT with Add), "Your plan", "Food" (ring + macros, link "Log food"), "Your DNA today" (FTO AA, ACTN3 GG, BCMO1 AT). Action "+ Add to calendar" |
| Calendar (10) | 2fr 1fr | Large month grid; right column: selected day (3 items) and "Add to this day" chips (Workout, Skin step, Habit, Meal, Sleep wind-down). Action "+ Add to day" |
| Food (19) | 1fr 1.3fr 1fr | "Daily balance" (1,650 kcal goal, ring 525, 1,126 kcal left, macros bars); diary with tabs and meals; right: "Log food" (Scan / Photo / Search + vitamin chips) and "DNA notes". Action "+ Log food". Note: macro bar fills do not render on desktop (see Open questions) |
| Fitness (20) | 1.1fr 1fr 1fr | Hero "Leg day" (Start workout), "Your routines" (Leg day, Full body, Knee-Safe Lower Body), Strength chart, Body weight, "Training and your DNA". Action "+ New routine" |
| Sleep (29) | 1.4fr 1fr | Hero "Last 7 nights" with 7 bars M T W T F S S, "Fills in from your watch"; Dream diary; "Sleep and your DNA" (adds BDNF CT). Action "+ Log sleep"; overline "Goal 8 hours" |
| Cycle (30) | 1.1fr 1fr | Ring with legend; Next period 19 - 21 Nov ("An estimate. Not for contraception."), Log today chips (Mood, Energy, Cramps, Skin, Sleep, Flow), Luteal phase note. Action "Log symptoms"; overline "Day 18 of 28" |
| Skin (39) | 1.2fr 1fr | Hero "Retinol night"; Next 7 nights; My shelf with "+ Add product" (4 tiles); "Tonight steps" (1. Cleanse, let skin dry 5 min; 2. Buffer under the eyes; 3. 3-4 drops of retinol; 4. Moisturiser); "Skin and your DNA". Action "Start guided routine" |
| DNA (40) | 3 equal + full-width hero | Columns Training / Food / Sleep and skin; bottom hero card "Selected: FTO AA - Strong hunger signals; What to do: keep protein high and eat regular meals. Source: [add source]. Evidence strength: [add rating]." Action "Export summary"; overline "Insights, not diagnoses" |

Sidebar links (order): Today, Calendar, Nutrition, Fitness, Sleep, Cycle, Skincare, Inventory, DNA; "Check in" button at bottom. Note the desktop information architecture is flat (each section a sidebar item), while the phone groups them into tabs Nutrition, Body, Me.

## 6. Content and features inferred

- **UI language: English** (placeholder mock content, with Croatian store/product names: Konzum, dm, Spar, Dukat, Ledo, Zrnati, Nutrigold, Annapurna, "rikula"). Dates in English format ("Sunday 8 November", "November 2026"). No Croatian UI text. This matches the `lifestyle/` guides in the repo, which are Croatian, so localisation is a likely future decision.
- Personalisation by genetics ("DNA" notes with gene + genotype chips: FTO AA, LCT GG, CASR GT, CYP1A2 AC, SNAP25 GT, BDNF CT, ACTN3 GG, GDF5 AA, OPRM1 GG, BCMO1 AT, BNC2 CC, PEMT CT, ESR1 TT, CYP1B1 CG). Each is a one-line recommendation that can be added to the plan ("Add").
- Today dashboard: kcal left, cycle day/phase, weekly workouts, daily plan checklist, suggested habits.
- Calendar with habits, movement, skin, meals, workouts; add items to a day.
- Food: diary by meal (Breakfast, Lunch, Dinner, Snack), calorie ring and macros (protein, carbs, fat), hunger rating, log by barcode / photo (auto-read items with confidence "not sure", "Check and edit") / search, optional micronutrients (vitamin D, B12, iron, calcium, magnesium, omega-3), recipes (time, protein, kcal, filters, "missing items" to shopping list), pantry, shopping list (store filter, photos, "Bought").
- Fitness: routines, DNA-picked and science-backed exercises, sets/reps/kg/rest editor, guided workout with last-time prefill, progressive overload hint, rest timer, progress charts (strength by exercise, body weight), personal records.
- Sleep: last 7 nights (watch sync later), goal 8 h, dream diary (title, text or voice, feeling, tags, lucid flag, vividness).
- Cycle: phase ring, day X of 28, next-period estimate with a "not for contraception" disclaimer, log period and symptoms (Mood, Energy, Cramps, Skin, Sleep, Flow).
- Skin: nightly active schedule (R retinol, C copper, A azelaic, G glycolic), guided step-by-step routine with photos, product shelf with barcode scan.
- Hair tab (Care): present in the tab row but no screen is shown.
- Check in (desktop sidebar button): action not shown.
- Medical wording: "Insights, not diagnoses".

## 7. Open questions and ambiguities

1. Hair, Pantry and the Overview/Routines tabs are shown as tabs but have no screen designs.
2. Which of the plain checkboxes and the range slider should be styled: the source leaves them as native browser controls (blue checkbox), which clashes with the black/pink theme. A custom black-bordered checkbox is recommended; confirm.
3. Inputs: stylesheet says `border:2px solid #0B0A0F` but some inline styles override it with `1px solid #E9E6F2` (sets/reps fields) or `0` (dream title/textarea). The rendered result is inconsistent; recommend the 2px black border everywhere.
4. Desktop Food macro bars render empty (the desktop Today/Food ring has no fill width in one of the two variants), while the phone and the second desktop render use 40% / 25% / 35% fills. Use the phone values.
5. The "Plain" photo viewer (22) and dream screen (32) have a dark `#1B1B22` look, but the black-border version of Photo viewer does not exist. Decide whether the viewer is dark or follows the gradient theme.
6. No success/warning/danger colours exist (e.g. for lactose or oxalate alerts, validation). Add them if needed, in the same pink/peach family.
7. Bottom nav on phone has 5 tabs; desktop has 9 sidebar links. The mapping (Food = Diary/Recipes/Pantry/List, Body = Fitness/Sleep/Cycle, Care = Skin/Hair/DNA, Shopping = Food > List) is inferred from tab rows.
8. Language: English only is shown; confirm if the WellBee UI should be Croatian.
9. The brand name inside the design is "elevate" (the PDF is titled "Elevate mobile redesign"); WellBee branding, logo and icons are not defined. The design has no icon set (text only).
10. Dark mode, hover/focus/disabled states and motion are not specified. The sleep, weight and strength charts use placeholder data.
11. Responsive behaviour between 390px and 1440px is not shown (tablet width undefined).
12. Gradient: peach-to-pink background defined only to 440px, then flat `#FBF3F6`; for long pages the background should likely be fixed or extended.
