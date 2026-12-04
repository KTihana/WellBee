# WellBee UI consistency audit (phase 1, read-only)

User rule: "if we have trash icon in meal tracker, it should be trash icon in water too. consistency is important."
Decided: "plus and minus icons in circles are a little too big ... smaller like in the meal tracker. smaller everywhere."

Scope: grep of `src/` (tsx + css + i18n resources dumped from the running app, 1351 EN / 1362 HR keys) plus headless screenshots (phone 390x844 light + black & white, desktop 1280x800) in `screenshots/` (today-*, diary-*, cal-*, routines-phone, settings-*, dna-*, sheet-addfood-*, sheet-calitem-*, sheet-detail-phone, sheet-routine-more-phone, water-list-phone). Line numbers are from the working tree at audit time; other workers were editing calendar sheets, live mode, water and Eaten today at the same moment, so a few items (marked "in flux") may already be fixed.

Good news first: every icon is lucide-react (one stroke width 2 via `.nav-icon`, 20px). No emoji, no text glyphs used as icons. The only non-lucide glyph is the hand-drawn FAB plus (`Fab.tsx:5`) and the custom mood faces (`FaceIcons.tsx`, intentional).

## Phase 2 status (2026-11-09)

Decisions from the user: circles are outline only (36px visual / 44px tap / 16px glyph, one `.icon-btn`), "Remove" everywhere (never "Delete"), noun-first toasts, FAB smaller, DNA HR in the informal "ti" register.

| Fix | Status | Where |
|---|---|---|
| Shared components `CloseButton`, `Disclosure`, `Segmented`, `SwitchRow` | done | `src/components/ui/` |
| Close = X + "Close", one key `common.close` (6 old keys removed) | done | Item, Routine, Entry, Detail, AddFood, Calm, Live, MarkerDetail, LogEditor |
| Disclosure (one chevron class `.sheet__chev`; `bk-chevron` removed; TopActions "Why?" gets a chevron; weight prompt chevron now points down) | done | |
| Segmented replaces `cal-seg`, `unit-seg`, `meal-seg`, eat-out size chips, AddFood meal chips, reminder pills, Setup place/pregnancy | done. `.opt` tiles (icon + sub label), weekday letters (multi-select) and filter chips (DNA) stay by design; Settings chips done too | |
| Stepper: one `.stepper` (calendar interval merged) | done | `nutrition.css` |
| Switch rows replace native checkboxes (lock, calm vibrate, backup, lucid dream) | done | |
| Circle buttons: meal "+", live rest, favourite star, out-size badge (36), live start disc (36), hover trash glyph 16 | done (reuse the shared `.icon-btn` in `log.css`) | |
| Step remove uses Trash2, live exercise remove uses Trash2 + "Remove" | done | |
| No floating round button on phone (removed 2026-11-09, user: "dont like it"). Check in = 44px square `.search-btn` with lucide `Plus` in the phone top bar, left of Search (desktop: sidebar "Check in" button); `--page-bottom` = nav height + gap-nav + gap-stack + safe area | done | `AppShell.tsx`, `log.css`, `tokens.css` |
| Delete -> Remove (EN + HR), LogEditor confirm dropped (Undo toast is the rule) | done | strings, `LogEditor.tsx` |
| Toast wording: "Item added/updated/removed", "Routine saved/updated", "Food removed", HR without colons | done | |
| HR DNA/error/placeholder texts informal (130+ strings), tests green | done | `values.hr.json`, `hr.json` |
| Reminder pills "At time / 10 min before / 30 min before" (HR "U vrijeme / 10 min prije / 30 min prije"), fits at 390px | done | `reminders/strings.ts`, `ScheduleFields.tsx` |
| Live night contrast on the pink card (dark borders on ticks, inputs, circles; done sets stay at full opacity) | done | `live.css` |
| `--icon-sm` token (16px) replaces raw 16px icon sizes in CSS | done (14px tick check, 24px hero marks, FAB stay by design) | |
| Consistency rule in CLAUDE.md | done | |
| Water: total and "Why?" use `Disclosure` (`water__chev` removed); Disclosure and `SeeLink` as the last element of a card no longer add more than the card padding below (`.ui-card > .sheet__more:last-child`) | done | `log.css`, `components.css` |
| Water toasts noun-first ("250 ml added" / "250 ml removed", HR "250 ml dodano/uklonjeno"); glasses plurals via i18next `_one/_few/_other` (HR 1 čaša, 2-4 čaše, 5+ čaša; "od 3 čaše"), the app's existing plural mechanism | done | `water/strings.ts`, `log/strings.ts` |
| Settings: theme, text size, pregnancy are `Segmented` (four themes, two rows, now in Me > Customize); weather, barcode are switch rows | done | `Customize.tsx`, `Settings.tsx` |
| One link style `SeeLink` (muted + chevron): mood "See in calendar", Eaten today "See all", plan "+N more", DNA "Open ...", marker modules | done (`eaten__see`, `dna-link` removed) | `components/ui/SeeLink.tsx` |
| One `ClearButton` (44px tap, 16px X) for both search boxes; search palette Close is `CloseButton` | done | `ClearButton.tsx` |
| DNA fold chevron shares `.sheet__chev`; the native select's decorative chevron stays (it is not a disclosure) | done / by design | |
| HR "kom/komad/komadi" (counted noun forms), `common.add`/`common.addNew` duplicate | open, low value | |

## A. Canonical choices

| Pattern | Canonical | Why |
|---|---|---|
| Circular icon button (+, −, similar) | **36px visual circle, 44px tap target, 16px glyph (`--icon-sm`), 2px border, outline only (no fill)**; one shared `.icon-btn` | Diary meal "+" geometry, outline decided by the user. Disabled: opacity .35 |
| FAB | Removed (no floating circle anywhere). Quick Check in lives in the phone top bar (square `Plus`) and the desktop sidebar | One primary action per screen is the page's own Add button |
| Remove / delete (logged row) | `SwipeRow`: swipe on touch, hover/focus trash icon (`Trash2`) on desktop, Delete key, Undo toast | Already the one shared pattern, used by food and water |
| Remove (inside a sheet) | `RemoveButton` (round `Trash2` icon, aria-label "Remove"), flush left in `.sheet__actions`; no confirm, Undo toast instead | Full rule in "Delete: one pattern" |
| Remove a sub-item (step, favourite, exercise) | Same `Trash2` icon in `.icon-btn`, Undo toast; X is only for close/clear | Trash = removes, X = dismisses |
| Wording | EN "Remove" (HR "Ukloni") for every removal, never "Delete" or "Deleted". Toast "{{name}} removed" (HR "{{name}} uklonjeno"). Full rule in "Delete: one pattern" | One word for one action |
| Edit | `Pencil` + "Edit" `Button` (Detail sheet). Row tap also edits. No other edit icons | Only one place uses it |
| Add (page-level) | `Button variant=primary` + lucide `Plus` + "Add ..." (Calendar Add, New routine, Add food) | Most used |
| Add (inside a card) | `Button` secondary + `Plus` (Log food, Add exercise); per-section circle `.icon-btn` when it sits in a header | |
| Increment/decrement | Pill stepper `.stepper` (−  value  +) for numbers in sheets; `.icon-btn` circles for water and rest timers | One shared stepper CSS (now two copies) |
| Close (sheet) | `Button size=sm` text "Close" **with** `X` icon in the header's right, one key `common.close` | AddFood, Calm, Live already have X + Close |
| Back | `ChevronLeft` icon-only `Button size=sm` in the sheet header (AddFood), or `ChevronLeft` + text link above the title for pages (Routines) | |
| Disclosure | `.sheet__more` text + `ChevronDown` that rotates; label pairs "More"/"Less" (`common.more/less`), and "Why?" stays "Why?" | |
| Navigation link | muted `ChevronRight` link style `.mood-card__link` ("See in calendar") | |
| Toggle on/off | `role=switch` `.switch-row` | Only one switch exists; 3 native checkboxes should follow |
| Phone main navigation (bottom bar) | Black pill `.tabbar`; every section is its own item (Today, Calendar, Nutrition, Fitness, Sleep, Skin care, Hair care, Cycle, Me), no "More". The row scrolls sideways (native touch, momentum, hidden scrollbar, `overscroll-behavior-x: contain`, no snap); 4.5 items fit so the next one peeks, with a soft edge fade (`--nav-fade`) on the side that has more. **Selection never moves it**: tapping an item only changes its colour (no scroll, no resize, no reorder), scroll position is kept in sessionStorage and across routes (bar is never remounted). Only exception: when the current route's item is completely out of view (deep link, app start) it is revealed once, instantly. Guarded by `npm run check:nav` | Desktop sidebar lists the same nine, no overflow |
| Protein / carbs / fat split | `StackedMacroBar` (+ `MacroLegend`) in `components/ui`: segments in the order protein, carbs, fat from the `--macro-*` tokens (mono: black / grey / light grey); a goal marker; past the goal the bar is hatched and ended by a solid cap, so the overshoot reads without colour. Used for today's split, the Diary history and every meal header; never a second bar style | One look for "where did my calories come from" |
| Switch between views of one page (sub-nav) | Pill buttons: `.subtabs` row of `NavLink.ui-chip` in `GroupLayout` (solid 2px border, selected = black fill, scrolls on phone) | Same pills for every group (Nutrition, Me, Plan, ...) |
| Choose one setting | `Segmented` (`.seg` black fill when selected) | |
| Filter / multi-select | `Chip` (hairline border, filled ink when selected) | Sub-nav pills are the exception: they keep the solid border |
| Toggle chip ("Also today" Heat/Mask, Scalp, Done today) | `Chip` text only, off = normal chip, on = black fill; no tick circle inside a button, same size on/off | Round ticks belong to list rows, never inside a pill button |
| Tick | calendar round tick `.cal-occ__box` 26px, check 14px stroke 3 | Reused already by Today plan and Live |
| Toast wording | "{Thing} added", "{Thing} removed", "Saved", "Moved to X", "Undone" (see section D) | |
| Empty state | one line, friendly, ends with next step; optional soft CTA button | |

## B. Deviations (pattern, where, how it differs)

### B1. Circular icon buttons (new decision)

Target: 36px circle / 44px tap / 16px glyph / soft-pink fill / 2px border.

| Where | file:line | Now | Action |
|---|---|---|---|
| Diary meal "+" (reference) | `MealList.tsx:62`, `nutrition.css:50-52` | 36 / 44 / 16, border only, **no fill**, nested span | Add fill; move to shared `.icon-btn` |
| Water − / + on Today | `WaterToday.tsx:46-50`, `log.css:47-51,71` | now 36/44/16 pink (in flux, already shrunk; earlier 44px circle) | Verify; shares `.icon-btn` |
| Eaten today header "+" | `EatenToday.tsx:32` | `.icon-btn` (new) | OK |
| Live rest − / + | `RestBar.tsx:23-24`, `WorkoutView.tsx:147-148`, `live.css:55-59` | `.live-circle`: duplicate of the same geometry, nested span, pink fill (in flux) | Replace by `.icon-btn` |
| Pieces stepper − / + | `EntrySheet.tsx:100,102`, `AddFoodSheet.tsx:219,221`, `nutrition.css:95` | not circular: buttons inside a rounded pill, 44px wide | Keep as pill stepper (not a circle); share CSS with calendar |
| Interval stepper − / + | `ScheduleFields.tsx:107,109`, `calendar.css:88` | same pill, **duplicate CSS** of `.stepper__btn` | Merge into one `.stepper` |
| Favourite star | `AddFoodSheet.tsx:198`, `nutrition.css:84-87` | **44px circle**, chip-tint fill, 2px border | Shrink to 36/44, 16px glyph |
| Hover remove (swipe row) | `SwipeRow.tsx:90`, `nutrition.css:167` | 44px, no border/fill, 20px trash, only on hover | Keep borderless but 16px glyph; hit area 44 |
| Step remove X | `RoutineSheet.tsx:89`, `sheetfields.css:46-48` | 44px, borderless, **16px X** (X instead of trash) | Use trash; same hit size |
| Search clear X | `SearchPalette.tsx:99`, `log.css:90`; `DnaPage.tsx:81`, `dna.css:71` | 44px borderless, 20px X (two copies) | One `.clear-btn` |
| Out-size letter badge | `nutrition.css:106` (`.out__letter`) | **44px black disc** (decorative, not a button) | Shrink to 36 for rhythm |
| Live tick (set done) | `WorkoutView.tsx:121`, `calendar.css:68` | 26px circle, check 14px | Keep (tick, not an icon button) |
| Live collapsed mark | `live.css:22-24` | 26px, 18px glyph | OK (decorative) |
| Live start disc | `calendar.css:131-132` | 32px black disc, 14px filled Play | Make 36px to match |
| Routine row icon | `calendar.css:112` | 36px circle (already 36) | OK |
| Summary check | `live.css:93-94` | 44px black disc, 24px check | Decorative hero mark, keep |
| **FAB** | `Fab.tsx`, `components.css:72-73` | 52px gradient, 24px hand-drawn plus, stroke 2.6 | **Recommend: intentional exception**, 52px stays; swap glyph to lucide `Plus` |
| Keypad dots | `lock.css:16` | 16px decorative | n/a |

### B2. Remove / delete / trash

| Where | Icon | Text | Style |
|---|---|---|---|
| `SwipeRow.tsx:84,90` | Trash2 | "Remove" (swipe), tooltip "Remove {name}" | swipe + hover |
| `EntrySheet.tsx:127` | Trash2 | `food.remove` "Remove" | `sheet__delete` in actions row |
| `DetailSheet.tsx:86` | Trash2 | `calendar.detail.delete` "Remove" / "Remove repeat" | `sheet__delete`, full width **below** Edit, not in actions row (deviation) |
| `RoutineSheet.tsx:115` | Trash2 | `routines.delete` "Remove" | `sheet__delete` in actions row |
| `LogEditor.tsx:137` | Trash2 | `log.delete` "Remove"; confirm dropped (Undo toast) | `sheet__delete` in actions row |
| `LivePage.tsx` | none | "Discard workout" | `sheet__delete` in `live-swap__btns` (leave flow, not a removal) |
| `WorkoutView.tsx:219` | Trash2 | `food.remove` "Remove" | `sheet__delete` |
| `RoutineSheet.tsx:88` step | **X** | "Remove step" | `steps__x`, should be Trash2 in `.icon-btn` (deviation) |
| `AddFoodSheet.tsx` favourite | star toggle | "Remove favourite" | n/a |
| `lock/` keypad | n/a | `lock.delete` "Remove" (backspace) | different meaning, fine |

Exceptions with an explicit confirm (no Undo possible), decided 2026-11-12: DNA data delete (`DnaSettingsCard.tsx`) and unpairing a sync device (`DevicesCard.tsx`). Both use the same Trash2 "Remove" button and the same confirm sheet. `ui-btn--danger` (`log.css:36`) is that confirm sheet's red button only.

### B3. Close / Back

| Where | Close control | Key |
|---|---|---|
| `ItemSheet.tsx:111`, `RoutineSheet.tsx:66`, `EntrySheet.tsx` , `LogEditor.tsx` (header) | text "Close", no icon | `common.close` |
| `DetailSheet.tsx:62` | text "Close", no icon | `calendar.detail.close` (separate key) |
| `AddFoodSheet.tsx:98` | **X + "Close"** | `food.sheet.close` |
| `CalmSheet.tsx:51` | **X + "Close"** | `calm.close` |
| `MarkerDetail.tsx:46` | raw `<button class="ui-btn ui-btn--sm">` text only | `dna.detail.close` |
| `LivePage.tsx:61` | **X + "Close"**, own `.live-close` class | `live.close` |
| `SearchPalette.tsx` | none, Esc hint | `search.close` |
| `LivePage.tsx` confirm sheet | none | |
Back: `AddFoodSheet.tsx:95` icon-only chevron Button; `RoutinesPage.tsx:37` text "‹ Calendar" link in eyebrow (`.cal-back`); Live `live.back` text button; Setup `setup.back`; Calm `calm.back`. Six Close keys all say "Close"; consolidate to `common.close`.

### B4. Disclosure chevrons and links

| Where | Label | Class / chevron |
|---|---|---|
| `ItemSheet.tsx:118`, `RoutineSheet.tsx:74`, `EntrySheet.tsx:127`, `LogEditor.tsx:123` | More / Less | `.sheet__more` + `.sheet__chev` (rotates) |
| `MoreToday.tsx:20` | "More today" (no Less) | `.sheet__more` |
| `CheckIns.tsx:51` | "Dreams" / "Hide dreams" | `.sheet__more` |
| `SummaryCard.tsx:41,44` | "Why these targets?" (no toggle label), "Nutrients" / "Hide nutrients" | `.sheet__more` |
| `SummaryCard.tsx:92` | "Add your weight ..." with **ChevronRight** that expands inline | right chevron for a disclosure |
| `CalmSheet.tsx:77-78`, `Exercises.tsx:98`, `AddFoodSheet.tsx:159`, `WaterToday.tsx:64`, `TopActions.tsx:25` | "More", "Why?", "Add a note" ; TopActions "Why?" **has no chevron** | `.sheet__more` |
| `BackupSettings.tsx:63` | More / Less | `.bk-chevron` (own class, same size) |
| `WaterToday.tsx:33` | "2 of 7 glasses" + chevron | `.water__chev` (own class) |
| `dna/parts.tsx:52`, `DnaPage.tsx:93` | folds, select | `.dna-fold__chev`, `.dna-select__chev` |
| `dna.meds.more/less` | "Show {n} more" / "Show fewer" | different wording |
Five chevron classes for one idea (`sheet__chev`, `bk-chevron`, `water__chev`, `dna-fold__chev`, `dna-icon`). Links: `MoodCard.tsx:28` "See in calendar" (muted, `ChevronRight` 20px), `MarkerDetail.tsx:88`, `Changes.tsx:22` "Open {module}" (`.dna-link`, underlined, ink colour, 16px chevron), `RoutinesPage.tsx:37` back link, `food.seeAll` "See all" string with no screen using it (dead key). Pick the mood-card link style for all "go there" links.

### B5. Sheets

- Header: title (`ui-card__title`) + Close at right in all `.sheet`s. Deviations: `dna-sheet__head` (own head with subtitle), `calm__head`, `.live-top`.
- Primary button: `.sheet__actions` with Save right, Remove left (Entry, Routine, LogEditor, Item). Detail sheet has Done/Skip/Edit/Remove stacked, no Save. Live leave sheet has three stacked buttons in `.live-swap__btns`. MovePanel uses `.sheet__actions`.
- Close wording and icon: see B3.
- Field labels: `.field__label` everywhere in sheets; DNA and Settings use their own heading styles.
- Confirm sheet: only for DNA data delete and sync device unpair (see "Delete: one pattern" rule 6).

### B6. Toggles and selected states

- Switch: one (`RoutineSheet.tsx:108`, `.switch-row`, "Remind me" with Bell). Native checkboxes: `CheckIns.tsx:57` (lucid), `LockSettings.tsx:26`, `CalmSheet.tsx:82` (vibrate); `Checkbox` UI component unused for these. Calendar `Mood` toggle (`CalendarPage.tsx:127`, pill button `aria-pressed`) and `routine-toggle` (`RoutinesPage.tsx:56`, pill with Check/CalendarPlus) are two more "on/off" styles.
- Segmented: `.cal-seg__btn` (`calendar.css:24`), `.unit-seg__btn` (`nutrition.css:90`), `.meal-seg__btn` (`nutrition.css:183`), `.opt` (`sheetfields.css:11`), `.cal-day-chip` (`calendar.css:94`), `LanguageToggle`, and `Chip` (Settings, Setup, DNA filters, Calm patterns). Seven near-copies, all black-fill selected; exceptions: `.calm-option` (accent outline), `.portion__fav--on` (accent star). `.emoji-btn` (every FaceRow: mood, sleep quality, stress) IS the one exception. Rating faces: selected = mood colour fill, with the mood ink for face and label (mono: greys; dark ink on every face, no white ink; Rough is a lighter coral #e65f5f so black ink passes AA), plus the ink outline colour. The card height never changes on tap. AA is checked by `npm run check:contrast`.
- Chips vs segmented for the same job: meal choice is `Chip` in `AddFoodSheet.tsx:102` but `.meal-seg__btn` in `EntrySheet.tsx:117`; unit choice `.unit-seg__btn` in both (ok); eat-out size is `Chip` (`EntrySheet.tsx:84`).

### B7. Toasts and wording (EN)

| Key | Text | Issue |
|---|---|---|
| `food.added` | "{{name}} added" | name first |
| `water.added` | "Added {{ml}} ml" | verb first |
| `calendar.sheet.saved` | "Added" (key says saved) | bare |
| `log.saved` | "Saved" | |
| `routines.saved` | "Routine saved" | |
| `routines.removed` | "{{name}} removed" | name first |
| `food.removed` | "Removed from your diary" | verb first |
| `water.removedMl` | "Removed {{ml}} ml" | verb first |
| `calendar.sheet.removed` / `log.removed` | "Removed" | bare |
| `calendar.undone` | "Back to to-do" | not "Undone"; `log.undone` = "Undone" |
| `calendar.moved` / `food.moved` | "Moved to {{date}}" / "Moved to {{meal}}" | consistent in EN |
| `today.mood.saveMsg` | "Mood saved: {{mood}}" | colon form |
| `today.sleep.saveMsg` / `.saved` / `.savedTitle` | "Sleep saved: ..." / "Sleep saved" / "Thanks. Sleep saved" | three variants |
| `calm.saved`, `live.savedToast` | "Calm moment saved", "Workout saved" | fine |
Recommendation: "{Thing} added/saved/removed" (noun first, short), Undo toast for all removals, `log.undone` for every undo.

HR: `food.added` "Dodano: {{name}}" vs `routines.removed` "{{name}} uklonjeno"; `food.moved` "Premješteno u: {{meal}}"; `food.removeItem` "Ukloni: {{name}}" (colon style); `food.pieces` "kom" vs `food.howMany` "Koliko komada?" vs `food.edit.pieces` "Komadi" vs `food.unit.piece` "komad" (EN "pieces" everywhere); `log.dismiss` "Zatvori" fine. **Register mismatch**: `dna.*` uses formal "Vaš/Razgovarajte/Otključajte" while the rest of the app uses informal "tvoj/Dodirni/Odaberi". `common.add` and `common.addNew` are both "Add".
Remove everywhere: HR "Ukloni" (decided 2026-11-12; "Obriši" is not used for removals).

### B8. Ticks, empty states, rows, cards

- Ticks: calendar `.cal-occ__box` is reused by YourPlan (`YourPlan.tsx:37`) and Live (`WorkoutView.tsx:121`): good. The square `Checkbox` is gone.
- Empty states: Calendar day "Nothing planned. Enjoy the space, or add something small." (text only, no CTA); Today plan "Nothing planned today. A free day is fine too." + CTA button; Eaten today "Nothing logged yet today." + full-width "Log food"; Water "No water yet today. Tap + for a glass."; Food `food.empty` "Nothing logged yet. Tap an idea above or Add food."; Routines "No routines yet. Make one, then ..."; DNA / search: neutral text ("No markers match your search."). Tone is mostly friendly; structure varies (CTA vs none). Make: one friendly line + optional soft button, same muted style (`.ui-muted`).
- List rows: Water rows (`.water__row`, ml bold left, time right) vs meal rows vs calendar `.cal-occ` (tick, dot, title, meta) vs `ListRow` (label + value): ok, all 44px min. Meal sections use dividers; Water list does not.
- Card headers: `Card` title + action: Water (title left, circle buttons right), Eaten today (title + circle), mood ("How are you feeling?" + link), Your plan (title, no action). Eaten today empty state shows both the header "+" and a block "Log food" in the old version (now fixed in flux).

### B9. Icon sizes and stroke

- `.nav-icon` 20px stroke 2 is the base. Smaller one-offs: 16px (`steps__xicon`, `routine-toggle__check`, `dna-link svg`, `meal__add`), 14px (`cal-occ__check`, start disc), `quick__plus` 16px, 18px (`live-collapsed__mark svg`), 24px (`live-sum__mark`, FAB). Check marks use stroke 3, FAB 2.6, everything else 2. Raw pixel sizes break the spec rule that sizes come from tokens (`--icon`): add `--icon-sm: 16px`.
- Non-lucide glyphs: FAB path (`Fab.tsx:5`), mood faces (intentional), `dna/parts.tsx:84` text "+3/−2" (content), `×` in lift summaries (content), `⌘K` hint.

## C. Prioritised fix list

P1 (visible, user-asked)
1. One `IconButton` / `.icon-btn` (36 / 44 / 16 / pink fill): migrate meal "+" (add fill), water, Eaten today, live (`.live-circle`), favourite star (shrink from 44), step remove, search clears, hover trash (glyph 16).
2. Remove wording: "Remove" everywhere (decided, see "Delete: one pattern"). Place the sheet Remove button in `.sheet__actions` on all sheets (Detail sheet included).
3. Close: single key `common.close`, X + "Close" in every sheet header (shared `SheetHeader` component); fix MarkerDetail raw button.
4. Toast wording: noun-first (section B7), `calendar.sheet.saved` -> "Added"/ rename key, `calendar.undone` -> use `log.undone` style, sleep/mood saved variants.

P2
5. Disclosure: one chevron class (`.chev`), merge `bk-chevron`, `water__chev`, `dna-fold__chev`; add chevron to TopActions "Why?"; ChevronDown (not Right) for inline expand (`SummaryCard.tsx:92`); "More today"/"Dreams" get a Less/Hide partner or keep a rule.
6. Segmented: one `.seg` component (replace `cal-seg`, `unit-seg`, `meal-seg`, `opt`, `cal-day-chip`); Chip only for multi-select; `AddFoodSheet` meal Chips -> segmented (match EntrySheet).
7. Toggle: use `.switch-row` for Lucid, Lock "on hidden", Calm vibrate; retire `routine-toggle` style or document it as a button.
8. Merge `.stepper__btn` and `.cal-stepper__btn` into one `.stepper`.
9. HR: unify register (dna.* to informal), pieces ("kom"/"komad"), colon style in toasts, `common.add`/`addNew` duplicate.

P3
10. Links: unify "See in calendar", `dna-link`, back link; delete dead `food.seeAll`.
11. FAB: lucide `Plus`, stroke 2, document as intentional exception.
12. Icon sizes: add `--icon-sm`, remove raw 14/16/18/24px values; checks stroke 3 documented as the tick spec.
13. Empty states: one line + optional soft button pattern.
14. LogEditor delete confirm: drop (Undo toast is the rule) or add everywhere; recommend drop.

Open questions for the user: (a) circle fill, pink on all (recommended, meal "+" gets filled) or outline-only everywhere; (b) decided: "Remove" everywhere; (c) is the FAB allowed to stay larger than 36px; (d) formal vs informal HR in DNA text.

## Delete: one pattern (decided 2026-11-12; this is the only Remove/Delete rule)

Canonical rule for removing anything the user logged or created:

1. **List rows**: `SwipeRow` (`src/components/ui/SwipeRow.tsx`). Touch: swipe left reveals the Remove button (`food.remove`, EN "Remove", HR "Ukloni"); a long swipe removes at once. Desktop: the trash icon (`Trash2`, `.entry__x`) appears on hover and focus; Delete/Backspace key also removes.
2. **Detail / edit sheet** (the item's own sheet; user 2026-11-12: one delete look app-wide): `RemoveButton` from `src/components/ui` (`src/components/ui/RemoveButton.tsx`), the small round `Trash2` `.icon-btn.sheet__trash` with `aria-label` "Remove" (HR "Ukloni"), flush left in `.sheet__actions`. Never a red word button, never "Delete"; never hand-roll it.
3. **Everything else uses Undo, with no confirm and no two-tap "sure" step.** This includes photos (fitness, skin care), which must move from two-tap to Undo.
4. **Toast**: always the shared `ToastHost` with Undo (`useLog` / `logRemove`, or `useToast.show(..., r.undo)` for custom removes). Wording: "{{name}} removed" (HR "{{name}} uklonjeno"). Generic fallback "Item removed" (HR "Stavka uklonjena", `log.removed`) only when no name is known.
5. **Sub-items** inside a form or sheet (a step, an exercise, an ingredient, a set): the same `Trash2` icon in `.icon-btn` with `aria-label` "Remove {{name}}" and an Undo toast. X is only for close and clear.
6. **Exceptions with an explicit confirm** (no Undo possible): deleting DNA data and unpairing a sync device. Both use the same Trash2 "Remove" button and the same confirm sheet, `ConfirmSheet` in `src/components/ui` (red `ui-btn--danger` confirm button; the DNA PIN is asked after confirming). Done 2026-11-12. No other confirm exists.

Known deviations to fix in one pass:
- Two-tap "sure" steps for photos: `features/fitness/PhotosTab.tsx:39` and `features/skincare/PhotosCard.tsx:82` ("Delete photo" → "Delete for good"). Change to Undo, no confirm.
- Word "Delete" in the UI: photo buttons (`fitness/strings.ts:8,41`, `skincare/moreStrings.ts:40,78`), calendar repeat-series label `calendar.detail.deleteSeries` in `calendar/strings.ts:25,59`.
- Toast wording varies: "Item removed" (calendar, `log.removed`), "Session removed", "Night removed", "Photo deleted" (fitness, skincare photos). Use "{{name}} removed".
- Sub-item removes that use an X glyph or show no Undo toast: `calendar/RoutineSheet.tsx:88` (X, `steps__x`), `routine/RoutineEditor.tsx:134` (X, `rt-edit__x`), `fitness/Builder.tsx:176` (`icon-btn fit-ex__x`), `recipes/RecipeForm.tsx:146,174`. Change to Trash2 in `.icon-btn` with Undo (RoutineEditor not yet checked for the toast).
- Sheet button placement: `calendar/DetailSheet.tsx:86` sits below Edit, not in `.sheet__actions`.
- Sheet button placement: `calendar/DetailSheet.tsx:86` sits below Edit, not in `.sheet__actions`.

## Thickness (user, 2026-11-09: all buttons the same outline thickness; write sizes down and stick to them)

One fixed scale in `src/styles/tokens.css`. Never write a raw width; colour may vary, width never.

| Token | Value | Used for |
|---|---|---|
| `--border-w` (`--border` = `var(--border-w) solid var(--color-border)`) | 2px | Control outline: buttons, chips (incl. quick-log chips), pill sub-nav, icon buttons, Segmented, inputs, Filter button, day tabs, snack actions, switch track and knob, steppers. Also card borders, sheets, chart edges (ring edge, Last 7 nights bars, dot and ghost stub, all in the same ink as controls), dashed goal/guide lines, and the selected/active emphasis (`.calm-option[aria-checked]` ring, Last 7 nights selected-day underline) |
| `--hairline-w` | 1px | List dividers between rows, and the 6px calendar dot. Never on a control or a chart bar |
| `--stroke-icon` | 2 | Every icon and glyph stroke (nav icons, lucide via `:where(svg.lucide)`, faces, glass, keypad, heart, plus) |
| `--stroke-strong` | 3 | Tick, check and x marks, face dots, calm ring: marks that must read at a glance |
| `--focus-w` | 3px | Keyboard focus ring (`outline`) on every focusable element. Black (`--color-black`), never pink/accent. Shown ONLY after a Tab/arrow key (`html.kbd`, set in `main.tsx`); never on click or tap (global `html:not(.kbd) :focus-visible { outline: none !important }` in `index.css`, plus `-webkit-tap-highlight-color: transparent`). Inputs show no ring on click (border stays the standard black border) |

Chips are NOT a hairline. Ring band thickness (`ProgressRing stroke`) is a size, not a line thickness.
**Enforced:** `npm run check:spacing` fails on raw border widths (`border: 1px`, `border-width`, `thin/medium/thick`), raw `outline` widths, raw CSS `stroke-width`, `strokeWidth="N"` / `strokeWidth: N` literals and Tailwind `border`/`border-2`/`border-[..]` utilities, outside `tokens.css`. In TSX use `style={{ strokeWidth: 'var(--stroke-icon)' }}`.

## Selection never changes size or position (user, 2026-11-10)

Selection never changes size or position: active states change colour only. No font-weight, padding, border-width or letter-spacing change on active/selected/on, no scrollIntoView or scrollLeft re-centring on a tab row, and every tab-like row (sub-nav pills, Segmented, Calendar toggles) fits its container without scrolling at 390px in EN and HR. Same weight for all states (tab bar, sidebar and Last 7 nights labels now fixed). **Enforced:** `npm run check:tabs` (headless Chromium + WebKit, EN + HR, phone) compares the row and pill boxes across every Nutrition/Me sub-page and the Calendar toggles before and after selection.

## Times are typed as numbers (TimeField) (user, 2026-11-10)

Every time of day is entered with `src/components/ui/TimeField.tsx`. Never `<input type="time">`, wheels, clock pickers or sliders.
- Plain text box, `inputmode="numeric"` (number keypad), 24-hour `HH:MM`, same look as `.ui-input` (2px `--border-w` outline).
- Type digits only; the colon appears by itself: `2330` -> 23:30, `730` -> 07:30, `7` then leave -> 07:00. A typed `23:30` or `23.30` works too.
- Pre-filled with the smart default; focusing selects all so typing replaces it.
- Invalid input (`25:00`) shows a calm inline note (no alert) and the last valid value is kept on leaving the field.
- `onNext` (Enter / Next key) moves to the next field; without it Enter submits the form.
- Parsing and formatting live in `timeText.ts` (unit tested). Used in: Sleep night and nap sheets, Setup bed/wake, Calendar custom time, Nutrition entry sheet, LogEditor `time` fields (water).

## One face set for all rating scales (FaceIcon) (user, 2026-11-10)

One face set for all rating scales (`FaceIcon`, `src/components/ui/FaceIcons.tsx`); same word = same face. Row: `FaceRow` (`src/components/ui/FaceRow.tsx`), used by the mood check-in, Today sleep card, Sleep log, stress and cycle flow.
- Faces: Great, Good, Okay, Low, Rough (the "How are you feeling?" style: 24px grid, `--stroke-icon` round strokes, `--stroke-strong` eye dots, currentColor).
- Sleep quality uses the same drawings by meaning: Great = Great, Good = Good, Okay = Okay, Poor = Low, Awful = Rough. Colours per level come from the same `--mood-*` tokens.
- Stress keeps its own four expressions but is drawn in the same style and strokes.
- Never add emoji characters or a second face set for a new scale; add a mapping to `FaceIcon`.

## Themes (2026-11-10)
Four themes, picked in Me > Customize (`Segmented`, with text size; sections on/off live there too): **Sunset** (HR Zalazak; internal id `light`, the default peach-pink), **Lavender** (HR Lavanda; id `lavender`, lilac to periwinkle to sky page, violet to blue accent) and **Black & white** (HR Crno-bijelo; id `mono`). Dark/night and Sky were removed; a saved `dark`, `sky`, `auto`, `cycle` or unknown theme becomes `light` on load (`normalizeTheme`, settings v3, and the pre-paint script in `index.html`). OS dark mode is ignored. Only colour tokens differ per theme (`src/styles/themes.css`); spacing and thickness are shared. There is no app-wide cycle-phase tint any more (removed 2026-11-10); phase colours only show the cycle itself. In Black & white the cycle states read without colour: period solid black, predicted dashed outline, fertile hatched, ovulation day ringed, follicular dotted, luteal light grey (`cycle.css`). Screenshot flags: `--lavender`, `--mono` (`--night` is an alias of `--mono`).

**Selected/pressed = black in every theme.** Segmented controls, pill sub-nav, selected chips, Mood/Period/Routines toggles, switches (on) and the `:active` pressed state of buttons and keypad keys are `--color-black` with `--color-on-dark` text and icons: never a tinted dark (purple, green). Exceptions that stay as designed: the bottom-nav / sidebar active item (light pill on the black bar) and nothing else. Exception: rating faces (every FaceRow) fill with their mood colour and mood ink when selected (mono: greys). Lavender and Meadow hero cards and fills are flat single colours, no gradients.

## Desktop width rule (user, 2026-11-10: "period starts box on laptop is soooo wide spread")
- The content area is at most `--content-max` (1200px) wide (`.shell`, components.css); on a laptop that is two columns, on a big monitor it never grows further.
- A card is never wider than one column of that two-column grid (hard limit `--card-max` 800px; a lone card on a page, such as an empty state, is `--card-single` 560px). Pages use their two-column grid (Today, Cycle, Past cycles, Settings, Sleep) instead of `grid-column: 1 / -1` cards; never stretch a card or button across the page.
- A label and its value stay in the same card column: no row with more than 460px between its items, no button wider than 640px.
- Phone (below 900px) is unchanged; every rule lives inside `@media (min-width: 900px)`.
- Enforced by `npm run check:wide` (headless WebKit + Chromium, 1280x800 and 1920x1080, every page incl. all Nutrition and Me tabs, Cycle with data and Past cycles). Fitness is not covered yet.

## Customize and hidden sections (user, 2026-11-10)

Me opens on Customize (first sub-tab): theme, text size, and a switch per section (Calendar, Nutrition, Fitness, Sleep, Skin care, Hair care, Cycle; Today and Me are always on). Off = gone from the phone bar, sidebar, quick add, search, reminders and Today (use `useSectionOn(key)` from `src/lib/sections.ts` inside a section's own Today card); its routes still open and say "This section is hidden. Show it". Data is never deleted. Stored as `hiddenSections`, synced as `pref:sections`. **Enforced:** `npm run check:nav` (hidden-section block) and `check:tabs`.

## Ticks: always the round Tick component (user, 2026-11-11)

Every done/taken/bought tick is a circle (26px in a 44px tap area, black fill + 14px white check at `--stroke-strong` when done, outline `--border`). Never a square box. Use `src/components/ui/Tick.tsx`:
- `<Tick label checked onChange />` for a native checkbox (pills, supplements, shopping list).
- `<TickMark />` for the circle inside a row/button that already carries the state (`aria-pressed`/`aria-checked`/`.cal-occ--done`): Calendar, Today plan, routine steps, Live sets.
Skin care and Hair care steps use the same `TickMark`. On/off settings stay switches (`SwitchRow`). `npm run check:ticks` fails on a native checkbox outside Tick.tsx, a `Checkbox` import, or a non-round tick box in CSS.

## Data colours stay coloured (user, 2026-11-13)
The flow colour swatches (Cycle › flow question, `ColourRow`, plus the dots on Past cycles) are DATA, not decoration: Pink, Bright red, Dark red, Brown, Grey are the same real colours in every theme, mono included, and each swatch carries its name as text. This is the one allowed exception to the mono theme. Selected = black ring (`--ring-w`) around the swatch, no resize. The row is always present and dims (disabled, same size) until there is flow, so answering never moves the card.

## Rows keep their slots in every state (user, 2026-11-13: "the time is not aligned when some things are ticked and others aren't")
- A list row has the same columns whether it is ticked, unticked, skipped or done: tick, title, time, trailing control. A control that only exists in one state (the round Play button of an unticked routine, the grip) never changes the x of its neighbours.
- The trailing control sits in a `.row-slot` (44px, `--tap`), which is always rendered; the control inside it is conditional. Used by Today "Your plan" and the Calendar agenda.
- Times sit in a fixed-width, right-aligned column with tabular numbers (`.plan__time`: `min-width: 5ch`), so 07:30 and 18:00 line up.
- A sub-row that belongs to a step (Teeth "Bleeding?") is always rendered; before the step is ticked it is muted and disabled, never hidden, so there is no hole and no resize.
- `scripts/e2e-row-align.mjs` measures x of time, title and slot in mixed states (Today plan, Calendar day, Teeth evening) in WebKit and Chromium.


## Global look rules (user aesthetics audit, 2026-11-13)
- **Wide buttons**: every `.ui-btn--block` has `min-height: var(--btn-block-h)` (52px), `padding-block: 0`, content centred, with or without an icon.
- **Chips**: one size only, 44px high and 13px type (`.ui-chip`). There is no small or gene variant; segmented ranges (1M/3M/1Y, language) use the same 44px row. A filter that cannot fit scrolls or wraps; it never shrinks.
- **"Add" has four looks**: black primary button = the one main action of a card (Plan a workout, Add a goal); cream secondary button = an extra add inside a card; "+ Add step" text row = only inside lists; round "+" `.icon-btn` = card-header quick-add only.
- **Link vs button**: a link navigates (chevron), a cream button does an action (Guide me, Lazy version, Breathe). Small labels that only state a fact (needle depth Home / Careful / Clinic) are badges: hairline, no fill, not tappable.
- **Fills**: switch rows, calendar toggles and goal rows use the button fill (`--color-btn-fill`, cream in light, light grey in mono), never white. One in-card icon button: `.icon-btn`, 44x44, round; stepper -/+ buttons are the same round ring. Disabled buttons: `.ui-btn:disabled` (opacity .35) only.
- **Numbers**: `font-variant-numeric: tabular-nums` is set on `body`; times, kcal, doses and durations line up everywhere. Sleep hours always show one decimal (7.0, 7.1).
- **Sub-tabs**: `.subtabs` (component `SubTabs`) is always one swipeable row with a soft edge fade on the side that has more, selected pill scrolled into view, labels never wrap.
- **Page title**: `SectionHeader` always reserves the eyebrow line, so the h1 sits at the same y on every page.
- **Date switcher**: one component look (`.day-switcher`), compact at `--switcher-w` (242px, fits "9. stu - 15. stu"), left-aligned on the page margin / card padding, identical on Diary, Sleep, Mind, Review, Fitness Plan and Calendar. Never full width, never centred.
- **Empty state**: `.ui-empty` (muted 12px text, no extra margin or padding) inside a titled card; the card padding and stack gap are the only space.
- **Card title**: one size, `.ui-card__title` = 14px / 700 (the Routine and Teeth today titles use it too). Big numbers (`--text-stat`) are values, not titles. Sleep "Last night" and "Last 7 nights" use the same title, value (24px/700) and muted line.
- **Wrapping**: dates and sub-tab labels never wrap; `.ui-muted` uses `text-wrap: balance`; long notes clamp to 2 lines instead of an ellipsis.
