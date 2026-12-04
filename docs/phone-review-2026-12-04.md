# Phone review #1 — change list (2026-12-04)

First real-phone session (Android APK, ~390 px wide). Each item: **what's wrong → root cause (file) → how to fix → done when**.
Global rules that apply to every item below: tokens only (`docs/ui-consistency.md`), reuse `src/components/ui/*`, phone 390×844 Light + Mono + desktop 1280×800 headless screenshots before "done".

---

## 0. Branding — logo + loading screen
Source: `~/Desktop/WellBee – logo and loading screen.html` (bee SVG mark `viewBox 0 0 120 120`, wordmark "Well**Bee**" Nunito 900 with "Bee" in `#7C3AED`, tagline "Live long. Live well.", blush gradient `#FFE3D6 → #FFC9DC → #D9B8FF`, bar fill `#7C3AED`, bee yellow `#FFC93C`, ink `#1A1A1A`).

1. **Extract the mark** into `src/components/brand/BeeMark.tsx` (props: `animated?: boolean`; wings flutter + bob only when animated and `prefers-reduced-motion` is off; unique `clipPath` id via `useId`). Also save a static `public/brand/bee.svg`.
2. **App icon**: render the "App icon" tile (gradient rounded square, 4px ink border, bee 84/110 scale) to 1024 px PNG with a headless script (`scripts/brand/render-icons.mjs`), then regenerate `public/icon-180/192/512.png`, `public/favicon.svg`, `manifest.webmanifest` (`theme_color`/`background_color` = `#FFC9DC`), and Android `mipmap-*` + adaptive icon (`mipmap-anydpi-v26`, foreground = bee on transparent, background = gradient) via `@capacitor/assets` (`npx capacitor-assets generate --android`).
3. **Native splash** (`drawable*/splash.png`): static gradient + bee + wordmark (no bar — native splash can't animate). Keep it on screen only until the web view's first paint (`SplashScreen.hide()` once React mounts).
4. **In-app loading screen** `src/features/boot/LoadingScreen.tsx` shown while `useLock().status === 'loading'` (and during `SetupGate` load): full-screen gradient, animated bee, wordmark, tagline, progress pill bar. Status lines must be **real/neutral**, not fake ("Reading your DNA insights" on a blank app is wrong) → use "Waking up your day" → "Almost ready". Minimum display 600 ms, maximum = until ready; fade out 200 ms. Respect safe areas. Mono theme: grey gradient, bee keeps black outlines.
5. Use the horizontal wordmark (bee + "WellBee") in Setup welcome step and Settings › About.
- **Done when**: icon visible on Android launcher, splash → loading screen → app with no white flash; Light/Mono screenshots of loading screen.

---

## 1. Blank slate for new users (screenshots 1, 6, 9, 15)
**Root causes found:**
- `src/features/lock/lockStore.ts` → `ensureAddedSupplements()` (L61–110) hard-codes **Omega-3 Leinöl + K2D3** supplements and inventory for every install.
- same file → `ensureHairProducts()` (L112–146) hard-codes **L'Oréal Elseve Growth Booster Serum** onto the hair shelf.
- same file → `autoRestoreFromBundle()` (L148–173) fetches `/wellbee-backup-latest.wbk` and merges it with password `12345678` on first unlock.
- `src/features/warm/WarmRunner.tsx:33` → `seedFitnessNow()` and `src/features/fitness/FitnessPage.tsx:40` → `seedFitness()` create **starter routines** automatically.
- Skincare morning shows **The Ordinary Glucoside Foaming Cleanser** pre-filled — find the writer (`grep -rn "skinShelf.put\|products.json" src/features/skincare src/lib/skin`), likely the restore bundle or a catalog auto-fill of the Cleanse step. Steps without a product must show "Missing · + Add", never a catalog product.

**Fix:**
1. Delete `ensureAddedSupplements`, `ensureHairProducts`, `autoRestoreFromBundle` and their calls. Personal data comes back only through Settings › Backup › Restore.
2. Remove auto-seeding of fitness routines (`seedFitnessNow` from WarmRunner, the `useEffect` in FitnessPage). Keep the starter templates as **suggestions** in the empty Routines tab ("Start from a template" → user taps → then it's created).
3. Skin / hair / teeth routines: a new user sees the default step *names* (Cleanse, Moisturise, SPF / Shampoo, Conditioner) as empty "Missing" slots — that's fine — but **no products and no ticks**.
4. Security note (same file, L206–231): the app silently tries PINs `246810/12345678/123456/000000` and auto-creates PIN `000000`. For a public APK, first run must go to the normal Setup PIN flow (or "no PIN" device-key only). Decide with user; at minimum remove the personal PIN candidates.
5. Add a unit test: fresh DB → after unlock + warm-up, `supplements`, `inventory`, `skinShelf`, `hairShelf`, `teethShelf`, `routines`, `calendarItems` counts are all 0.
6. Today's "Your last backup is more than a week old" banner (screenshot 15) must not show when the user has never had data/backups for 7 days (gate on `firstUseAt + 7d`).
- **Done when**: fresh install (cleared app data) shows every tab empty with friendly empty states.

---

## 2. Round tick circles everywhere (screenshots 1, 9, 6, 15)
**Problem**: tick circles render as vertical ovals (taller than wide) in Hair care, Skincare routine rows, Supplements, Wash-day circle.
**Root cause**: `src/styles/calendar.css:69` `.cal-occ__box { width: 26px; height: 26px; … }` has no `flex: none`/`aspect-ratio`, so inside flex rows it shrinks horizontally. Only some call sites patched it (`routine.css:29`, `supplements.css:23`, …).
**Fix:**
1. In the base rule add: `flex: none; flex-shrink: 0; aspect-ratio: 1; min-width: 26px; min-height: 26px; box-sizing: border-box;`. Same for `.ui-check` (44px tap area: `flex: none; width: 44px; height: 44px; display: grid; place-items: center`).
2. Same treatment for every other circle in the app: Wash-day big circle (Hair Today), `.hair-week__cell`/`.skin-habit__cell` boxes, history dot on Hair › Progress, mood dots, ProgressRing, avatar/icon circles (Coach header), Stepper ± buttons.
3. Remove the now-redundant per-file `flex: none` patches.
4. Add a guard script `npm run check:round` (Playwright, 390 px): every `.cal-occ__box, .ui-check__box, [data-round]` on key routes must have `|width − height| ≤ 0.5px`. Add to the batch checks.
- **Done when**: guard passes on Today, Skincare, Hair care, Teeth, Supplements, Calendar, Fitness.

---

## 3. Today — mood + stress (screenshot 2)
**Problems**: 8 mood dots in one row overflow (Angry clipped); dots/labels not evenly spaced; Stress `Segmented` overflows the card's right padding and is not centred.
**Fix** (`src/features/today/MoodPicker.tsx`, `StressRow.tsx`, `components/ui/Segmented.tsx`):
1. Mood picker layout: CSS grid `grid-template-columns: repeat(4, 1fr)` on phone (< 480 px) → **2 rows × 4**, `repeat(8, 1fr)` on wider. Each cell = dot centred above label, `justify-items: center`, label `text-align: center`, single line, `font-size: var(--text-sm)`. Equal row gap = `--space-3`.
2. Use the same `MoodPicker` component on Calendar › Day (screenshot 4 has the identical overflow).
3. `Segmented` must be `width: 100%; box-sizing: border-box; max-width: 100%` and its options `flex: 1 1 0; text-align: center; justify-content: center`. Audit every Segmented (Stress, Dreams Yes/No, Morning/Evening, Meditation minutes).
4. Section title "Stress" spacing: same title→control gap as "How are you feeling?" (one token).
- **Done when**: no horizontal overflow at 360 px and 390 px; all pills visually centred.

---

## 4. Calendar — tidy legend and less clutter (screenshots 3, 4)
**Problems**: status legend (Planned/Done/Skipped) and mood legend wrap raggedly; Day view shows the mood list **twice** (picker card + legend card); Month view legend crammed under the grid.
**Fix** (`src/features/calendar/CalendarPage.tsx` `.cal-legend`, `src/features/today/MoodLegend.tsx`, `styles/calendar.css`):
1. Mood legend = grid with **aligned columns** so dots sit exactly one under the other: `grid-template-columns: repeat(2, 1fr)` on phone (4 rows), `repeat(4, 1fr)` on desktop; each item `dot + label` left-aligned, fixed dot column.
   (Open question: user said "one under the other" — 2 aligned columns vs. a single vertical list of 8. Default to 2 aligned columns; confirm.)
2. Status legend on its own row above, same grid/alignment, separated by a hairline or `--space-3`.
3. Move the legend out of the month card into a collapsed `Disclosure` "Legend" below it (progressive disclosure), or show only the legend relevant to the active overlay (Mood on → mood colours; Period on → period colours).
4. Day view: delete the separate legend card (picker already labels every colour).
5. Header row: Month/Week/Day segmented + Add button and the date switcher + Routines button should share one width grid (both rows same left/right edges, same heights).
- **Done when**: Month/Week/Day phone screenshots look evenly gridded; no duplicated mood list.

---

## 5. Nutrition › Inventory (screenshot 5)
**Problem**: too busy.
**Fix** (`src/features/inventory/*`, strings in `inventory/strings.ts`):
1. Remove all quick-add chips (`+ Eggs`, `+ Tofu`, `+ Oats`, `+ Bananas`, `+ Chickpeas`).
2. Remove "Suggested for you (11)" from the Shopping list card (or move behind the card's "More" Disclosure — default: remove).
3. Scan + Scan photo (AI): one row, two equal half-width buttons ("Scan barcode" / "Photo (AI)") instead of two full-width stacked buttons.
4. Drop the standalone "Nothing here yet." card — empty text goes inside the add card as one muted line.
5. Add buttons next to inputs: disabled-grey "+ Add" looks broken → use the same icon-button style everywhere (see §12 Bucket list).
- Confirm with user: "All +something should be removed" = the quick chips (assumed). Plus icons on primary buttons stay.

---

## 6. Supplements (screenshot 6)
1. Seeded supplements removed by §1.
2. Tick column: circles are indented differently from the "With food" header — align circle left edge to card text edge (same rule as `pills__row`).
3. "All taken" button: make it a small secondary text button on the group header, same height as header text.

---

## 7. Setup — decimals for weight and height
**Root cause**: `src/features/setup/steps.tsx` stores the parsed number on every keystroke (`num()` L20). Typing `72.` or `72,` → `Number('72.') = 72` → the input re-renders as `72` and the separator disappears.
**Fix:**
1. Keep the raw string in local state per field (`const [w, setW] = useState(String(draft.weightKg ?? ''))`), allow `/^\d{0,3}([.,]\d{0,1})?$/`, commit the parsed number on change but never rewrite the visible text.
2. Display/locale: HR uses comma, EN dot; accept both.
3. Apply the same component (`DecimalInput` in `components/ui/`) to every weight/height/body measurement field: Setup, `EditProfile.tsx`, Fitness › Body (`BodyTab.tsx`, `NumBox.tsx`), Health.
4. Unit test: typing `6`,`8`,`,`,`4` → value `68.4`, display `68,4`.

---

## 8. Remove big "This week" goal boxes (screenshots 7, 10) and oversized text everywhere
1. Fitness › Plan: delete the "This week · 0 done · no weekly goal" card with ± stepper (`src/features/fitness/WeekCard.tsx` / `weekGoal.ts`, `weekStrings.ts`). Remove from `SortableStack` and saved card order.
2. Mind › Meditate: delete the "This week 0 times / No goal ± / Add session" card (`src/features/mind/PracticeTab.tsx`). "Add session" (log a past session) moves into the Meditation card's "More" Disclosure.
3. **App-wide audit of oversized text**: anything using display/hero font sizes inside cards (`text-3xl`/`--text-display`/`Hero.tsx` numbers) on phone. Rule: inside a card, max `--text-lg` for numbers, `--text-base` for titles; page title is the only big text. Grep `font-size: var(--text-(2xl|3xl|4xl))` and `className=".*hero` and review each on 390 px. Known: Today kcal ring "kcal left" (screenshot 15) — reduce to `--text-lg`, ring number fits inside ring with padding.
4. Fitness Plan AI chips ("Move strength to Thu…", "Log 3,000 steps", …): hide when there is nothing planned (blank user), and lay out as a tidy wrap with equal heights; max 3 chips.
- **Done when**: no card text wraps into 3+ lines of big type at 390 px.

---

## 9. Fitness — New routine flow (screenshot 8)
1. Add a **Back** (chevron-left + "Back") button at the top-left of `Builder.tsx` header. If the user typed anything → `ConfirmSheet` "Discard this routine?"; otherwise go straight back.
2. Android hardware back = same behaviour.
3. After **Save** → navigate to **Fitness › Routines** (not Plan), scroll to and briefly highlight the new routine row (1 s outline pulse) + toast "Routine saved".
4. The builder's bottom (Save bar) is hidden behind the bottom nav (black strip visible under the nav in the screenshot) → Builder must use `padding-bottom: var(--page-bottom)`; Save bar sits above the nav, or hide the nav while building.
5. "Quick starts" and "Suggested" chips: max 1 row each with "More" — the stacked uneven chip wall is clutter.

---

## 10. Skincare › Today (screenshot 9)
1. Oval ticks → §2. Pre-filled Glucoside cleanser → §1.
2. "Skin type" chips inside the Routine card don't belong there → move to Skincare › Products (or Setup); show it in the routine card only as a one-time prompt when skin type is unknown, then hide.

---

## 11. Vision board (screenshot 11) — needs a mobile rework
`src/features/mind/VisionTab.tsx` (1723 lines) uses single-pointer `onPointerDown` drags + small handles.
1. **Touch gestures**: one finger = move, two fingers = **pinch to resize + twist to rotate** for photos, stickies, labels, quotes (all item kinds). Track active pointers in a `Map<pointerId, point>`; with 2 pointers compute scale = dist/dist0, rotation = angle − angle0, translate = midpoint delta. Board canvas gets `touch-action: none` (page scroll only outside the board). Use `setPointerCapture`. Keep handles for desktop only (`@media (pointer: coarse)` hides edge handles, keeps a bigger corner handle ≥ 32 px).
2. Stickies/labels/quotes currently can't be dragged by finger — their text area eats the pointer. Drag starts on the item body; editing text = **double-tap** (or "Edit" in the toolbar).
3. **Toolbars hidden under the bottom nav**: the selection toolbar (Forward · Backward · Copy · Delete) is cut off at the left and the Frame / Shape & filter panel renders under the nav. Fix: one bottom **sheet** for the selected item, positioned `bottom: var(--page-bottom)` (above the nav), horizontally scrollable if needed, never wider than the viewport; or hide the bottom nav while an item is selected. Floating mini-toolbar must clamp to the board bounds.
4. Top controls: "My 2027 vision / + New board" and "Add / Undo / Select / Board" → one compact row: board picker (dropdown) + icon buttons (Add, Undo, Board settings), all 44 px, equal size.
5. Board height on phone: fit viewport (`calc(100dvh − header − page-bottom)`), aspect locked so exported image matches.
6. Tests: unit-test the gesture math (`visionModel.ts`); Playwright touch emulation for move/pinch.

---

## 12. Bucket list (screenshot 12)
`src/features/mind/BucketListTab.tsx`, `bucket.css`, placeholder in `mind/strings.ts`.
1. Placeholder truncated ("Add something you w…") because camera + Add pill sit inside the input. Shorten placeholder: EN "Add a dream…", HR "Dodaj želju…".
2. Layout: full-width text input; below or right of it a 44 px round camera icon button and a 44 px "Add" button (same height as input, not a grey pill inside it). Add is enabled-looking (black) once text exists.
3. Keyboard open: bottom nav floats above the keyboard and covers content → see §13.3 (global fix).

---

## 13. AI Coach (screenshot 13)
`src/features/coach/CoachPage.tsx`, `coach.css`.
1. **Settings gear clips** into the card's top-right border: the coach page has no page header, so the global gear overlaps. Give the page the standard header (subtitle "Mind" + title "AI Coach" + gear) and drop the in-card title row, or place the gear inside the header row with normal padding.
2. **Three buttons different sizes** ("AI photo", "What AI sees" wrapped to 3 lines, "New chat"): one 3-column grid, equal width/height, icon left + short single-line label: "Photo", "Context" (HR "Kontekst"), "New chat". Or icon-only buttons with labels as `aria-label` + tooltip.
3. **Message bubble**: text not centred/padded — bubble padding `--space-3 --space-4`, `line-height: 1.4`, max-width 85 %, text-align start; system/error bubble = full-width centred notice with `text-align: center`, neutral border (not hot pink); include a button "Add API key" that opens the right settings.
4. **Keyboard covers composer**: global fix — when the soft keyboard is open, hide the bottom nav and keep the composer pinned above the keyboard. Use `@capacitor/keyboard` (`resize: 'native'` in `capacitor.config`, listen `keyboardWillShow/Hide` → `document.body.dataset.kb = 'open'`), web fallback `visualViewport` resize; CSS `[data-kb='open'] .bottom-nav { display: none }`. Applies to every screen (Bucket list, Builder, notes).
5. Empty state: replace blank space with 3 starter prompt chips ("Plan my week", "What should I eat today?", "Explain my sleep").
- Overall: same card/border/spacing tokens as the rest of the app so it doesn't look "low budget".

---

## 14. Hair care › Progress (screenshot 14)
1. Shedding faces: "More than usual" wraps to 2 lines so its emoji sits higher than the rest. Fix: tiles use `display: grid; grid-template-rows: 32px auto; align-items: start` (face always at the same top position), labels single line with shorter copy: None / A little / Usual / More / A lot (HR equivalents). Equal tile widths (`repeat(5, 1fr)`).
2. **Rule for all face/emoji rows** (`FaceRow.tsx`): icons on one baseline regardless of label length → add to `check:round`-style guard (all `.face-row svg` share the same `top`).
3. History row "Fri 4 · Wash day · 1 step · o": the tiny "o" is a broken tick → use `TickMark` (round, §2), columns aligned (date | text | tick).

---

## 15. "Your plan" consistency (screenshot 15)
**Problem**: ticking some care items silently creates plan items (Hair wash, Teeth evening appear in "Your plan"), others (Skincare) don't. The same things then show twice (Your plan + Skin, hair and teeth card).
**Root cause**: `src/features/haircare/actions.ts:80` creates a `calendarItems` "once/done" item on every logged wash; teeth logging does the same (`teeth/strings.ts cal.am/pm` titles — find writer with `grep -rn "logCreate('calendarItems'" src/features`); skincare doesn't.
**Rule**: "Your plan" = only things the user explicitly put in the Calendar/plan (Calendar › Add, or turning on "Show in calendar" for a routine). Logging/ticking a care routine **never** creates a calendar item; it is recorded in that domain's own log and shown in "Skin, hair and teeth".
**Fix:**
1. Remove calendar-item creation from hair/teeth tick/log paths; read care history from their own stores (`careHistory.ts`).
2. Calendar month dots for care days come from care logs (read-only overlay), not calendarItems.
3. Migration: delete auto-created `hairwash:*` / teeth one-off done items that the user didn't create (flag them when created, or match id prefixes).
4. Unit test: tick skincare, hair, teeth → `useTodayPlan().items` length unchanged.

---

## 16. Global layout issues seen across screenshots
1. **Status bar overlap**: page subtitle ("Hair care", "Nutrition") and gear button collide with the Android status bar (screenshots 1, 5); sticky sub-tabs scroll under it (screenshots 10, 11). Fix: `padding-top: env(safe-area-inset-top)` on the app shell + Capacitor `StatusBar.setOverlaysWebView(false)` or a solid status-bar background strip; sticky elements `top: var(--sat)`.
2. **Bottom clearance**: every page/sheet must end with `padding-bottom: var(--page-bottom)`; add a guard that the last interactive element on each route is fully above the nav.
3. **DaySwitcher** ("< Today >") is a fixed width that doesn't match anything — make it align to the grid (either full width or exactly the width of the sub-tab row's first two tabs). Same for the fitness week switcher (screenshot 7).
4. Sub-tab rows that overflow (Skincare "Massa…", Mind tabs) — keep horizontal scroll but add edge fade and auto-scroll the active tab into view.

---

## Suggested order
1. §1 Blank slate + §15 plan logic (data correctness)
2. §2 Round ticks + §16 safe areas + §13.4 keyboard (global CSS/shell)
3. §3, §4, §5, §6, §7, §8, §10, §14 (screen polish)
4. §9 Routine flow, §12 Bucket list, §13 Coach
5. §11 Vision board rework (biggest)
6. §0 Branding (independent — can run in parallel any time)


---
# Batch 2 (2026-12-04)

## 17. Camera and microphone never ask for permission (screenshot B1)
**Problem**: Scan barcode shows "The camera is off for WellBee. Type the number instead." No Android permission pop-up ever appears. Voice input doesn't work either. This breaks barcode scan, AI photo, meal photo, product scanner, vision board photos, progress photos and voice logging.
**Root cause**: `android/app/src/main/AndroidManifest.xml` declares only `INTERNET`. Capacitor's WebChromeClient only asks for runtime permissions that are declared in the manifest. So `getUserMedia` (`src/lib/barcode/decoder.ts:42`) gets `NotAllowedError` straight away, with no dialog. Voice (`src/lib/speech/engine.ts`, `QuickLogCard.tsx`) uses the Web Speech API (`webkitSpeechRecognition`), which **doesn't exist in Android WebView** at all.
**Fix:**
1. Manifest: add `<uses-permission android:name="android.permission.CAMERA" />`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, plus `<uses-feature android:name="android.hardware.camera" android:required="false" />` and the microphone `uses-feature` with `required="false"`. For picking photos from the gallery on Android 13+, `READ_MEDIA_IMAGES` is only needed if we read the gallery directly; the system photo picker needs no permission.
2. Ask at the moment of use (never at app start). Before calling `getUserMedia`, check `navigator.permissions` or the Capacitor plugin state. If it's `prompt`, show a short in-app explainer ("WellBee needs the camera to scan barcodes. Photos stay on your phone.") with **Allow**, and the Android dialog follows. If it was denied permanently, show "Camera is off for WellBee" with an **Open settings** button (`@capacitor/app` → `App.openUrl` / a native intent to app settings, or the `capacitor-native-settings` plugin), plus the "Type the number" fallback.
3. Photos: switch photo capture to `@capacitor/camera` (`Camera.getPhoto({ source: CameraSource.Prompt })`). It handles permissions and returns a file. Keep `<input type="file" capture>` only as the web fallback.
4. Voice: add `@capacitor-community/speech-recognition` (native Android SpeechRecognizer, works offline with the Croatian and English packs). In `src/lib/speech/engine.ts`, pick the native plugin when `Capacitor.isNativePlatform()`, otherwise Web Speech. Request permission through the plugin (`requestPermissions()`). Language comes from the app language (`hr-HR` / `en-US`).
5. Centralise this in `src/lib/native/permissions.ts`: `ensurePermission('camera' | 'microphone'): Promise<'granted' | 'denied' | 'blocked'>`, used by every feature that needs it.
6. Verify on a real phone, because headless can't test this: fresh install → Scan → explainer → Android dialog → camera works. Deny → "Open settings" path works. Voice: dialog → dictation fills the field in HR and EN.
- **Done when**: every camera and mic entry point shows the system dialog the first time and works after Allow.

## 18. "Ran out" sheet: replace "No thanks" (screenshot B2)
**Problem**: the "Eggs ran out" sheet has three exits: **Close**, **No thanks** and **Add to shopping list**. "No thanks" sounds negative, and the primary label wraps onto 2 lines.
**Fix** (`src/features/products/RanOutUi.tsx`, `products/strings.ts` `ranOut.noThanks`, plus HR; the sheet in `src/features/inventory/InventoryPage.tsx:171`):
1. Rename `noThanks` → `ok`: EN "Okay", HR "U redu". It keeps the same behaviour (dismiss, and don't re-suggest for 30 days, `lib/supplements/recommend.ts:106`).
2. Remove the separate **Close** button from this sheet. "Okay" *is* the close, so there's one fewer choice.
3. Layout: two equal-width buttons in one row, `Okay` (secondary) on the left and `Add to shopping list` (primary) on the right. If the primary label doesn't fit on one line at 360 px, shorten it to "Add to list" ("Dodaj na popis").
4. Same component is used for supplements, skin, hair and teeth products, so all of them get it automatically. Update `ranOut.store.test.ts` and any test that clicks "No thanks".
5. Bonus from the screenshot: the toast "Eggs added to fridge / Undo" sits on top of the sheet's card. Toasts must sit above the sheet edge (or wait until the sheet closes).

## 19. Remove the Experiments tab completely (screenshot B3)
**Remove:**
- the Health sub-tab: `src/components/layout/nav.ts:16` (`'experiments'` in the `sections` list) and `:40` (the deep-link list);
- the route: `src/routes.tsx:66-67`;
- the Today card: `src/pages/Today.tsx:19, 103` (`ExperimentToday`); also clean up the saved card order (`lib/cardOrder.ts`) so no gap is left;
- the prefetch: `src/features/warm/WarmRunner.tsx:23`;
- Settings › Sections toggle and the strings: `src/pages/Settings.tsx`, `features/customize/strings.ts`, `src/i18n/en.json` / `hr.json` keys;
- Review and restart references: `features/review/*` (period review text that mentions experiments), `features/restart/restart.ts`;
- the sample seed (`lib/sample/seed.ts`) and the Kit page (`pages/Kit.tsx`);
- the feature folder `src/features/experiments/` and `src/lib/experiments.ts` (+ tests).

**Keep (data safety)**: leave the `experiments` store in `lib/db/schema.ts` / `database.ts` / `repos.ts` so old backups still import and existing data isn't lost. Just stop reading and writing it, and mark it `@deprecated`. Make sure backup export/import still passes.
- **Done when**: `npm run typecheck`, `check:nav`, `check:tabs`, `check:movable` and `check:i18n` pass. Health tabs go My history · Labs · Review with no gap. `grep -ri experiment src/features src/pages` returns nothing.

## 20. Typed text must always be visible: app-wide keyboard rule (screenshot B4, also 12 and 13)
**Problem**: in AI Coach, after a reply, the keyboard opens and the bottom nav floats up over the composer. You can't see what you're typing. The same thing happens in Bucket list. **Rule: in the whole app, the field you are typing in is always fully visible above the keyboard.**
**Root cause**: the manifest `<activity>` has no `android:windowSoftInputMode`, and there's no keyboard handling. The fixed bottom nav (`components.css:128`, `bottom: calc(var(--gap-nav) + var(--sab))`) rides up on top of the keyboard, while the page content doesn't resize.
**Fix:**
1. `AndroidManifest.xml` activity: `android:windowSoftInputMode="adjustResize"`.
2. Add `@capacitor/keyboard`. In `capacitor.config.ts`, set `plugins: { Keyboard: { resize: 'native', resizeOnFullScreen: true } }`. On `keyboardWillShow`/`keyboardWillHide`, set `document.documentElement.dataset.kb = 'open' | ''` and `--kb-h`. Web fallback: a `visualViewport` resize listener (keyboard is open when `innerHeight − visualViewport.height > 120`).
3. CSS: `[data-kb='open'] .bottom-nav, [data-kb='open'] .fab { display: none; }`. Toasts move to `bottom: var(--kb-h)`.
4. On focus of any `input`, `textarea` or `[contenteditable]`: `el.scrollIntoView({ block: 'center' })` after the resize, in one global `focusin` handler in the app shell.
5. Chat-style composers (Coach, dream follow-up Q&A, journal): the composer is the last flex child of a `100dvh` column (`height: 100dvh; display: flex; flex-direction: column`; messages `flex: 1; overflow: auto`). When the keyboard opens, the column shrinks and the composer sits right on top of the keyboard. Auto-scroll messages to the bottom on send and on keyboard open. Composer textarea auto-grows to 5 lines, then scrolls.
6. Sheets with inputs (`ConfirmSheet`, ItemSheet, SuppSheet, Builder): max-height `calc(100dvh − var(--kb-h))`, inner scroll, focused field scrolled into view.
7. Guard: a Playwright mobile emulation test that focuses the inputs on Coach, Bucket list, Inventory, Builder and Notes with a simulated `visualViewport` height of 450 px. It asserts the input's bounding box is inside the visible viewport and not overlapped by `.bottom-nav`. Real-phone check on the APK as well.
- This replaces and extends §13.4 and §12.3.

---
## Updated order
1. §1 blank slate, §15 plan logic, §19 remove Experiments
2. §17 camera and mic permissions, §20 keyboard rule, §2 round ticks, §16 safe areas (shell-level)
3. Screen polish: §3–§8, §10, §14, §18
4. §9 routine flow, §12 bucket list, §13 coach
5. §11 vision board rework
6. §0 branding (in parallel)
