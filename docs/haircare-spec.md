# WellBee Hair care: build spec

Mirrors docs/skincare-spec.md (same structure, same components, same rules). Decisions of 2026-11-10 (night, user asleep; decided by the builder, listed so they can be changed).

## Page (#/haircare, `pref:order:haircare`, SortableStack, gated by `useSectionOn('haircare')`)

One page, no sub-tabs. Cards, each shown once, in this order (phone = one stack, desktop = two columns of the same gap):

1. **Today's hair** (`hair-hero`, Elevate-style hero): today's routine as one line of products, **Start** (guided), **Lazy version**, **Edit** (pencil). Wash day shows the wash routine (mask / pre-wash oil variants); a non-wash day shows the light routine, or "Nothing needed today" with one optional extra when the shelf has no light-care product.
2. **Week checker** (`hair-week`): Mon to Sun, one circle per day. Black check = done, empty outline = not done, faint dot = future, today outlined. Tap toggles. Tap the day name opens the day sheet. No streaks.
3. **Schedule** (`hair-sched`): Week | Month. Week = one row per day with the planned care (Wash, Mask, Oil, Light, Rest). Month = grid, wash days marked with a drop, done days filled, "X of Y days". Tap a day = day sheet.
4. **Shelf** (`hair-shelf`): her products once. Add product = name only, type guessed from the name and editable as one-tap chips (shampoo, conditioner, mask, leave-in, oil, scalp serum, heat protectant, styling, dry shampoo). Optional (behind More): opened date, months after opening. Barcode scan with the existing ScanSheet. Expiry badge and "Buy again" like Skin care.
5. **How's your hair?** (`hair-check`): optional check-in with the shared mood FaceRow (great / good / okay / low / rough; the one face set, same words). One tap, same tap again clears it.

Nothing repeats: the hero holds today only; the checker holds ticks only; the schedule holds the plan only; the shelf holds products only; the check-in holds the feeling only. The day sheet and Edit sheet are sheets, not cards.

## Wash schedule (automatic, pure functions in src/lib/hair/)

- Wash every N days, anchored on a wash day: default N = 3. Adjusted later with -/+ in Edit (More). Optional hair type (straight / wavy / curly / coily) in the same place sets the default N (2 / 3 / 4 / 7) unless she set N herself. Never asked up front.
- Mask: about once a week = every `round(7/N)`-th wash (min 1); on a mask day the mask replaces the conditioner. Pre-wash oil: also about weekly, on a different wash than the mask when washes are less than weekly (offset by one wash).
- Non-wash days: light routine (leave-in, scalp serum, dry shampoo, scalp massage, protective style) or "Nothing needed".
- A calendar item `hair-care` (type `haircare`) is the one place a tick lives (like `skin-am`). It is created quietly on the first tick and archived (hidden from the Calendar) until "Add to calendar" is on; when on it repeats every N days at the chosen time (default 19:00). Ticking anywhere ticks everywhere.

## Routines

- Auto-suggested from the shelf in layering order: pre-wash oil, shampoo, conditioner (mask in its place on mask days), scalp serum, leave-in, heat protectant (only when she uses heat), heat styling step (plain), styling. Light routine: leave-in, scalp serum, dry shampoo, scalp massage (plain), protective style (plain, only with a shelf light product).
- Edit sheet: two lists (Wash day, Light day). Long-press to reorder (same 250 ms hold as Skin care), X removes, "Add from your shelf" chips, skip today (day sheet: tap a product), "Back to suggested" under More with Undo. A removed product is never re-added automatically; new shelf products slot in by rank.
- Lazy version: wash day = shampoo + conditioner (or mask); light day = the first two light steps.
- Heat: if she turns on "I use heat tools" (Edit > More; defaults on when a heat protectant is on the shelf) and no heat protectant is on the shelf, a quiet inline line appears in the hero and the day sheet.

## Data (synced, encrypted, schema v7)

- `hairShelf` (HairProduct: name, type, barcode?, openedOn?, paoMonths?). `hairLog` (one record per fact: `routine:wash`, `routine:light` = edited lists, `skip:<date>`, `check:<date>`, `settings` = wash interval, anchor, hair type, heat toggle).
- No seeds (everything is computed). If a seed is ever added it uses `putSeed`.
- Restart: `hairLog` is a log store (like `skinLog`): skips and check-ins are CLEARED; her edited routines (`routine:*`) and wash settings (`settings`) are KEPT via `KEEP_IN_LOG`; `hairShelf` is KEPT (owned things). Ticks are calendar completions, cleared with the rest. Backup picks both stores up through STORE_NAMES.
- Wash days are counted from an anchor day stored in `settings` (set to the first day the page opens; "Wash on this day" in the day sheet moves it).

## Not built

Streaks, cost per use, hair DNA claims, progress photos, product-clash engine.
