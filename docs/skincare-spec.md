# WellBee Skincare: build spec

Source: the user's decisions of 2026-11-10. Where a mock differs, these decisions win. Mock screens are numbered as in docs/design-spec.md: phone Skin (18), phone Skin step (35), desktop Skin (39).

## Rules for every Skincare screen

- All UI follows docs/ui-consistency.md (tokens, shared components in src/components/ui, one action = one icon, control and wording).
- Simplicity rule (CLAUDE.md): smart defaults, 1-2 tap daily actions, everything optional, one primary action per screen, advanced options behind More / Why?.
- English and Croatian (EN + HR) for all copy.
- Evidence and DNA come through the existing evidence engine (docs/evidence-engine.md). No medical claims without a source.
- Pregnancy mode is respected (see Clash warnings).
- Data is encrypted and synced like the rest of the app (docs/sync.md).
- Respect the "Sections on/off" toggle (Me > Customize).
- Phone 390x844 is the primary target; check light and Mono themes.

## Main page (Skincare tab)

Elevate-style, based on mock Skin (18) and desktop Skin (39).

- Hero: "Tonight: <night type> · N steps · about X min", with a Start button (starts the guided routine).
- "Next 7 nights" strip of letters: **R** retinol, **A** azelaic, **G** glycolic, **C** recovery. (The mock says "C copper"; the user's decision is recovery.)
- "My shelf" with a + Add button.
- "Skin and your DNA" notes. Examples: BNC2 / OVOL1 suggest under-eye buffering before acids or retinoids; BCMO1 is noted as well.

## Auto skin cycling

The app builds the weekly night schedule from the products on the shelf. The user does not set it up by hand.

- Never two strong actives on the same night (retinol, glycolic and other strong acids count as strong).
- Gentler around the period (cycle-aware: uses the Cycle phase).
- DNA-aware (uses the DNA skin notes, e.g. buffering for BNC2 / OVOL1).
- The user can drag a night to swap it.

## Guided routine

- Full screen, one step at a time.
- Each step shows the product, the amount, a tip, and a wait timer where the step needs one.
- Buttons: "Done, next step" (primary) and "Skip".
- Reachable in one tap from Today.

### Lazy version

- A 2-step version of each routine for tired nights.
- Named "Lazy version" (HR: "Lijena verzija"). Not "Short version".
- One tap from the hero. Finishing it counts as done.

## Routine tracker

- Each routine (Morning, Evening) shows this week's days with a tick per day. Tap a day to tick it.
- Month grid: done days filled, skipped days plain.
- Count line: "X of Y evenings".
- No streaks and no guilt.

## Calendar

- Opt-in per routine: an "Add to calendar" switch plus a time (for example Evening 21:30).
- When on: the routine appears in the Calendar and in Today's "Your plan".
- Ticking it in any place ticks it everywhere.
- When off: the routine lives only in Skincare.

## Shelf

- Manual add (+ Add) is always available.
- Barcode scan fills the product.
- Expiry: a period after opening (the user's decision; length per product).
- Refills go to the shopping list (Inventory).

## Clash warnings

- Retinol + glycolic on the same night: warned.
- Vitamin C + retinol: warned.
- Pregnancy mode makes retinoids unsafe.

## Skin check-in

- Four choices: Clear / Dry / Breakout / Irritated. One tap.
- Feeds the skin forecast and past check-ins.

## SPF line on Today

- A daily "SPF today" line on Today.

## Progress photos

- Private and encrypted.
- Compare slider (before / after).

## Ingredient checker

- Paste or scan an INCI list.
- Flags: fragrance, irritants, pregnancy-unsafe ingredients, and clashes with the shelf.

## Products

- **Patch test helper:** a 3-day patch test, then a gradual build-up.
- **Layering order:** automatic, with wait times between steps.
- **Empties and repurchase:** "Buy again?" adds the item to the shopping list with the cheapest store. Builds a holy-grail list.

## Beyond the face

- **Treatments log:** facials, peels, microneedling. Actives pause during downtime. The next treatment is suggested on the Calendar.
- **Body, lips and hands:** add-ons to the routine.
- **Face massage / gua sha:** guided session of 2-5 min with a timer.
- **Food and skin patterns:** honest, shown only with enough data, in the patterns card.

## Automatic

- **Weather-aware:** UV index and humidity. Only the city is sent, behind a switch.
- **Skin forecast:** weekly, from the cycle and past check-ins.
- **Season switch:** summer or winter routine.

## Insights

- Monthly skin summary.
- Dermatologist PDF export.
- Goal-based routines: acne, pigmentation, anti-ageing, sensitivity. Each follows the evidence.
- Ingredient learning cards, each with an evidence strength.

## Not chosen (do not build)

- Cost per use.
- "Did it work?" 8-week check.
- "Bad night = recovery night".
- Gentle streaks.

## Build phases

1. **Core:** main page, shelf (manual add, scan, expiry), auto cycling, guided routine + Lazy version, tracker, calendar opt-in, clash warnings, SPF line, skin check-in.
2. **Products:** patch test, layering order, empties and repurchase, ingredient checker, learning cards.
3. **Beyond:** treatments log, body / lips / hands, massage, progress photos.
4. **Smart and insights:** weather, forecast, season switch, food and skin patterns, monthly summary, derm export, goal-based routines.

## Facial scrub (added 2026-11-13)

A "Facial scrub" product type (HR: Piling za lice). A name with "scrub", "piling" or "peeling" pre-selects it (an acid peel is still named by its acid: glycolic, salicylic, AHA, BHA, so "Glycolic peeling" stays AHA/BHA); the type is editable.

Scheduling (no new guidance text): a scrub is an evening product and takes the exfoliating (G) night of the existing skin cycling, only while no AHA/BHA is in the routine, so it falls on 1 or 2 evenings a week (Tue and Sat), never on the same evening as a retinoid or azelaic night and never on the evening right next to one, like every active night. With an AHA/BHA in the routine the scrub stays on the shelf and is never scheduled by itself (one exfoliant per evening). This spacing is the app's own conservative default, not a sourced frequency.

Source read 13 Nov 2026: AAD, "How to safely exfoliate at home" (last updated 6 Feb 2026), https://www.aad.org/public/everyday-care/skin-care-secrets/routine/safely-exfoliate-at-home. What it says and what the app uses:
- Apply a scrub gently with small, circular motions. Used in the guided step tip.
- Mechanical exfoliation may be too irritating for dry, sensitive or acne-prone skin; avoid strong chemical or mechanical exfoliation with a darker skin tone; never exfoliate with open cuts or wounds or sunburned skin. Not shown in the app (no hint copy), listed here for a later "Why?".
- "The more aggressive the exfoliation, the less often it needs to be done" and over-exfoliating can cause red, irritated skin. The page gives no number of times per week.

Not confirmed by that page, so not stated in the app: how often per week; time of day; whether a scrub may be combined with retinoids or AHA/BHA on the same day (the page only warns that exfoliating while using prescription retinoids, retinol or benzoyl peroxide may worsen dryness or cause breakouts).

## One evening is one routine (2026-11-13)

User: "all of those can be done in one day for skincare? evening is a lot!" A shelf with every product used to give a Plan evening card that listed all of them (all actives, both serums, scrub, masks) as if tonight needed them all.

Rules (pure code in `src/lib/skin/suggest.ts` and `routine.ts`, tests in `night.test.ts`):
- **One evening = cleanse, at most ONE active, at most two supporting serums, moisturiser, plus an optional eye cream and oil.** The active is the night's own (retinoid, exfoliating acid or facial scrub, azelaic acid, or none on a recovery night), chosen by the existing auto skin cycling (see "Auto skin cycling"; one active per night, recovery between them). Source for the order of the steps: AAD, "How to apply skin care products in the right order" (listed in `RULE_SOURCES.order`). Source for not combining actives: AAD safe at-home exfoliation and retinoid pages (`clashRetinoidAcid`).
- **At most two supporting serums per routine** (toner, hydrating serum, niacinamide, vitamin C, other serums). This number is the app's own conservative default: no source found asks for a particular count, and none is cited. Which two: the ones she marked for that time of day first, then the evening order hydrating serum, niacinamide, toner, other; the morning order vitamin C, niacinamide, hydrating serum, toner, other.
- **One product per role.** A role is the product type; the plain "other" type is split into hydrating serum (hyaluronic acid), eye cream (by name) and the rest. A second moisturiser or a second hydrating serum is a spare on the shelf (the newest product of a role wins, a marked time of day wins over it); a spare swaps in with one tap ("Also on your shelf", `src/lib/routine/spares.ts`). Her own edited routine is never trimmed, but new shelf products are only slotted in while she has fewer than two serums.
- **Morning:** cleanser or rinse, then vitamin C / niacinamide / hydrating serum (at most two), moisturiser, SPF last. Retinoids, exfoliating acids, scrubs and oil are evening products by default.

Screens: Plan shows the Evening card as ONE night's steps with a Mon-Sun row (weekday over the night's glyph, the same triangle / ring / diamond as the month calendar; a caption names the chosen night). Tapping a day shows that night's steps; empty rows are reserved so the card never changes height. Skin Today already lists only tonight's steps (the same `buildRoutine`).
