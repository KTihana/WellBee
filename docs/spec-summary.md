# WellBee spec summary

Source: `/Volumes/KINGSTON/Projects/Tihana/WellBee/project WellBee/CLAUDE_PROMPT_INSTRUCTIONS.md` (22,674 bytes, 374 lines, "Well Bee — Master System Specification, Current Codebase & Future Roadmap") and `README.md` (2,695 bytes) in the same folder.

Note: the spec was written for a React Native / Expo app plus a vanilla PWA. The project's CLAUDE.md now says WellBee is an Express 5 + `server.js` + `public/` web app. That is the first contradiction to resolve (see Open conflicts).

## 1. Duplicates (md5, top-level files only)

| Group | Identical files |
|---|---|
| `CLAUDE_PROMPT_INSTRUCTIONS` | `.md`, `(1).md`, `(2).md` (all 22674 bytes, md5 130ff9d7...) |
| `Elevate mobile redesign 2` | `.html` and `(1).html` (md5 6b33b2d6...); `.pdf`, `(1).pdf` and `(2).pdf` (md5 2a26287f...) |
| `Finalchoices` / `FinalChoices` | `.html` and `(1).html` (md5 8742d945...); `.pdf` and `(1).pdf` (md5 031e1f19...) |

Not duplicates: `README.md` (unique). The `Elevate` and `Finalchoices` HTML files are not identical to their PDFs. Each family is a different format of one design. Only `Finalchoices.html` and `FinalChoices.pdf` differ by case in the filename.

Subfolders (not read): `dna/`, `lifestyle/`.

## 2. Purpose of the app

- "Well Bee" (also "Well-Bee", "Elevate 2.0"). A unified personal wellbeing ecosystem: "Zero Silos: Every tracker communicates with the others."
- Brand: a golden honey bee whose wings are sage and eucalyptus leaves ("Botanical Leaf-Wings Bee").
- Palette: Eucalyptus `#28564F`; Sage `#8EB19D` / `#4E7764`; Honey Gold `#F5B942` / `#E5A93C`; Ivory/Mist `#F9FBF9` / `#EFF5F1`; Charcoal `#30364E` / `#222831`.
- Mood colours: Difficult `#d6706e`, Low `#c7926b`, Neutral `#c8b767`, Good `#7ea88b`, Great `#7e9db8`.

## 3. Target users

- A single personal user: the spec is built around one person's raw DNA file (MyHeritage, 609,346 SNPs), her menstrual cycle, and her Croatian shopping. Assumed to be a Croatian-speaking user (Croatian dictation is a requirement).
- Mentions a physician and a coach as recipients of exports.
- README mentions a second guide for "Vjerka" (`lifestyle/Vodic_Za_Vjerku`). Her profile is not described.

## 4. Features

### 4.1 Claimed as already built (spec section 2, "verified", not checked by me)
- Mobile (`wellbee-mobile/`, React Native + Expo): storage key `wellbee.v1`; date utilities; calendar recurrence engine with per-occurrence moves; workout sessions, volume and PR tracking; cycle prediction with 4 phases; nutrition diary with macro scaling; sleep calculation across midnight and naps; 5 moods; backup/JSON validation; dictation (`expo-speech-recognition`, `hr-HR` and `en-US`); dream voice recorder; brand SVG; screens for Calendar, Fitness, Nutrition, Sleep & Dreams, Cycle, Settings; 33 unit tests.
- Web (`wellbee-app/dist/`, vanilla PWA): offline service worker `sw.js`; `app.js`, `model.js`, `style.css`; 7 unit tests.
- Not present at top level: `WellBee-App/`, `wellbee-mobile/`, `wellbee-app/`, `design/`. The README's directory tree and quick-start commands refer to them, so they are missing here.

### 4.2 Future roadmap (section 6). The spec gives no explicit priorities.
- **A. Smart food freshness and pantry**
  1. Buy-to-pantry checkoff: checking an item on the Croatian shopping list adds it to the home pantry/fridge.
  2. Freshness countdown with shelf-life estimates (opened tofu 4 days, washed arugula 5, eggs 21, frozen edamame 180). Badges: `Fresh` (green), `Use Soon` (amber), `Expiring` (red).
  3. Hybrid meal planner. Mode 1 "Zero-Waste Pantry" (only what is in the fridge/freezer). Mode 2 "Smart Store Extension" (pantry plus 1–2 quick buys).
- **B. Rest-timer automation.** Ticking a set starts the rest timer automatically. Audio chime and watch haptic when the rest (e.g. 90 s) ends.
- **C. Menstrual-phase relief protocols.** Phase-specific herbal, magnesium and mobility advice (Menstrual Days 1–5; Luteal Days 17–28+).
- **D. Circadian home dashboard.** A 24-hour timeline (morning, midday, evening) replacing static cards. "Flexible Freeze-Day Habit Streaks": a missed busy day freezes the streak instead of resetting it.
- **E. Medical lab parser.** Ingest photos or PDFs of lab results. Parse Ferritin, Serum Iron, TSH, Free T3, Free T4, Vitamin D3, Fasting Glucose, eGFR, Creatinine, Calcium. Low ferritin raises an alert about coffee/tea timing. Kidney markers tighten the oxalate rules and raise water targets.
- **F. Downloadable weekly/monthly review export (section 8).** Covered in 4.3.

### 4.3 Weekly and monthly review export (section 8; also named in the prompt)
- One tap. Timeframe: Past 7 Days, Past 30 Days, or Custom range.
- Output: Markdown/text, file `wellbee-review-YYYY-MM-DD.md`, to paste into Claude/ChatGPT or share with a doctor or coach.
- Contents: (1) prompt header asking for what went well, correlations and adjustments; (2) DNA baseline; (3) workouts, tonnage, set-by-set loads, PRs, body-weight trend; (4) calories and macros, meal log, protocol compliance, most-used shop items; (5) sleep, HRV, sleep debt, full dream entries; (6) cycle days and phases; (7) habit completion and mood distribution; (8) latest lab biomarkers.
- Explicitly "Instead of embedding a complex, costly, or network-dependent AI model inside the application".

### 4.4 Other requirements from the prompt (section 9)
- Unify all sections through a central reactive state manager: Cycle, Fitness, Nutrition, Smart Pantry, Smartwatch Biometrics, Dream Voice Diary, Medical Labs, Mood Calendar.
- DNA rules and Croatian store integration active across meal suggestions, pantry checkoffs and workout autoregulation.
- Dream diary: manual typing and speech dictation (Croatian/English).
- Provide TypeScript state models, the reactive engine, and a "production-ready Chronological Daily Timeline UI component".

## 5. Screens and navigation
- Named screens: Calendar, Fitness, Nutrition, Sleep & Dreams, Cycle, Settings (section 2A); plus the 24-hour home timeline (6D) and the Editor (`src/Editor.tsx`).
- Home is the circadian timeline: Morning (dream prompt, basal temp/HRV, readiness score), Midday (workout, pantry lunch, hydration), Evening (skin cycling, supplements, wind-down).
- Dashboard cards: "Daily Readiness Score" and "Energy & Demands" from the central reducer (section 5 diagram).
- Three hubs: Fitness Hub, Nutrition & Pantry, Dreams & Mood.
- No navigation map beyond these is specified.

## 6. Data and storage
- Privacy: "100% Client-Side Privacy: All genetic data, blood lab tests, dream journals, and personal notes remain local on-device (`localStorage` / `AsyncStorage`)."
- Offline: "Zero-Lag Native Performance: 60fps transitions, instant screen loads, and offline-first availability."
- Storage key `wellbee.v1`; `WellBeeMasterState.version` is `'2.0.0'`.
- Data shapes (section 7, TypeScript): `UserDNAProfile` (PEMT, CASR, CLDN14, NOS3, BCMO1, FTO, CHRM2, CYP19A1), `SmartwatchBiometrics` (resting HR, nocturnal HRV, wrist skin temp delta, sleep stages, readiness 1–100), `DreamEntry` (text, voice URI, input mode, `hr-HR`/`en-US`, lucidity 1–5, nightmare flag, tags, biological correlation), `PantryItem`, `LabBiomarker` (status low/normal/high/borderline), `WorkoutSession` (exercises, sets, autoregulation), plus calendar, moods and a `today` block.
- The backup engine "rejects malformed IDs/injection".
- Dream audio is stored as `voiceAudioUri`.

## 7. Tech stack
- Mobile: React Native and Expo 58+ (`wellbee-mobile/`), iOS and Android, Expo Go. `expo-speech-recognition`. `AsyncStorage`.
- Web: standalone vanilla JS / HTML5 PWA, service worker, offline-ready.
- Code: TypeScript for models; prompt allows "TypeScript/React Native (or modern Web PWA)".
- Vector SVG logo component.
- Tests: `tests/*.test.mjs`.

## 8. Design and style
- Brand: "Botanical Leaf-Wings Bee" (see section 2).
- Palette: as listed above.
- Animations: "60fps transitions"; "live pulse animations" in the recorder.
- Dream-recorder: interactive, with language switcher.
- Mood states, colour-coded freshness badges.
- No typography or layout specs.

## 9. Language and localization
- Dictation: Croatian `hr-HR` and English `en-US`.
- Dream entries stored with `language: 'hr-HR' | 'en-US'`.
- Store names and product names are Croatian (Konzum, Spar, Lidl, Kaufland). Croatian labels such as "S-Feritin" appear in data.
- No UI-language or i18n requirement stated.

## 10. Mobile, Android, APK
- Mobile is React Native + Expo for iOS and Android. Tested with an Android emulator (README: "Press `a` for Android Emulator").
- No mention of APK, store release, or signing.
- Web/PWA is offline-capable and installable (service worker).

## 11. Hard rules and constraints (quoted)
- "Zero Silos: Every tracker communicates with the others."
- "100% Client-Side Privacy: All genetic data, blood lab tests, dream journals, and personal notes remain local on-device (`localStorage` / `AsyncStorage`)."
- "Zero-Lag Native Performance: 60fps transitions, instant screen loads, and offline-first availability."
- "Instead of embedding a complex, costly, or network-dependent AI model inside the application".
- DNA rules (section 3, "Mandatory App Rule"):
  - PEMT (CT): "**Mandatory high choline intake**: 2 whole free-range egg yolks daily or edamame."
  - CASR (GT) and CLDN14 (CT): "**Strict Oxalate-Avoidance Protocol**: Never recommend baby spinach. Always substitute washed fresh arugula."
  - BCMO1 (AT/GT): "Requires preformed Vitamin A ... rather than relying solely on carrots/greens."
  - FTO (AA): "High-fiber minimum targets (30g+ daily)."
  - BNC2 (CC) and OVOL1 (AA): "Mandatory under-eye buffering before applying any AHA/BHA or retinoid acids."
- Lab rule: "Sensitive eGFR / Kidney Markers: Tightens the `CASR/CLDN14` oxalate restrictions and ups daily water targets."
- Prompt: "ensuring: 1. All sections ... are unified through the centralized reactive state manager."
- Prompt: "Implement the **Downloadable Weekly & Monthly Review Engine** ... formatted with a prompt header."
- The spec's section 8 prompt header is written for the export text itself; no rule for when it is shown.
- The spec's "Mandatory" rules are medical-style claims. They are not verified here.

## 12. Items that look like a different project or are out of scope for WellBee
- Genomic (raw DNA) analysis and the 609,346-SNP file in `dna/`. Highly sensitive personal data; the spec says it stays on-device, but the file is in the project folder.
- Skincare and peptide content (BNC2/OVOL1 skin rules, retinoid/AHA guidance, peptides & longevity, microneedling in the lifestyle guide). Not a wellbeing tracker feature list.
- "Vjerka's" guide and "AURA scientific guide" in README and lifestyle folder. Likely a separate person or product.
- Croatian supermarket aisle mapping and product names. Specific to one user.
- The lifestyle guide (HTML/PDF) and the `dna/` tools are separate deliverables, not part of the app.
- README's directory tree lists `WellBee-App/`, `wellbee-mobile/`, `wellbee-app/`, `design/`, `Vodic_Za_Tihanu.*`, `Vodic_Za_Vjerku.*`, `generate_all.py`, `analyze_dna_offline.py`. None is present at top level (only `dna/`, `lifestyle/` and loose files). The lifestyle subfolder has `Vodic_Za_Tihanu.pdf` and `Vodic_Za_Vjerku.pdf`, plus `build_html_and_pdf.py`, not `generate_all.py`.
- Top-level files `Elevate mobile redesign 2.*` and `FinalChoices.*` look like design exports. Not read.

## 13. Open conflicts with the current project
- Spec: React Native / Expo or vanilla PWA. CLAUDE.md: Express 5 `server.js` + `public/` on port 3000. Needs a decision.
- Spec: "100% Client-Side Privacy", no server. CLAUDE.md: a Node server exists. Clarify whether the server stores anything.
- Spec: "Zero-Lag Native Performance" vs. web PWA. Not reconciled.
- Name: "Well Bee" in the spec vs "WellBee" in CLAUDE.md.
- Spec wants a Croatian-language dictation feature; no mention of UI language.
- Priorities: none given. Section 6 is "Future Expansion Roadmap" with no order.
- The spec states test counts (33 mobile, 7 web). Not verified.
