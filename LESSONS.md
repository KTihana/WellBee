# WellBee Lessons & Mistake Ledger (`LESSONS.md`)

_Distilled rules from user feedback, UI audits, and past bugs. Read before planning work and quote relevant bullets in worker briefs so mistakes are never repeated._

---

## 1. User Preferences & Product Rules
- **Sleep & Dream Diary = Hands Off**: The user loves the Sleep page and dream diary as restored in `4612729` / `fbf5571`. Never modify `src/features/sleep/` or `src/lib/sleep*` unless the user explicitly asks.
- **No Unrequested Removals**: Never remove an existing control (e.g., the change-days pencil next to "Add to calendar") without asking first.
- **Ran-Out Products Never Appear in Today's Routine**: When a product is marked `Ran out` / moved to the shopping list (`ranOutAt`), `fillRanOut` may swap in an active spare of the same role, but must NEVER keep the ran-out product in Skincare, Hair care, Teeth, or Today routines (you cannot use what you don't have). Buying it again clears `ranOutAt` and restores it.
- **Ideas Go to `IDEAS.md` / `todo.md` Immediately**: When a new idea or audit observation comes up that isn't part of the current approved task, log it immediately in `IDEAS.md` (if unapproved) or `todo.md` (if approved) instead of scope-creeping the current turn.
- **Present Choices as Multi-Select Checklists**: When proposing ideas or design options to the user, use multi-select questions (`ask_question` with `is_multi_select: true`) or concise tick lists.
- **No Thin 1px Outlines**: Every interactive control uses `var(--border)` (`2px solid var(--color-border)`), never `1px` hairlines. Even list dividers (`--hairline-w`) are `1.5px` so nothing looks spindly or inconsistent with WellBee's crisp black ink aesthetic.
- **No Artifacts**: Never emit Antigravity Artifacts. Keep all plans, diffs, and reports inline in the chat response.

---

## 2. UI, Layout & Component Gotchas
- **Date Switcher Width & Placement**: `DaySwitcher` is always **compact, one fixed width, left-aligned under the page title** — never full-width. Carry `?day=YYYY-MM-DD` across Today and Guided routes (`skincare`, `haircare`, etc.).
- **All Cards Must Be Movable (`SortableStack`)**: Every sub-tab's cards must be wrapped in `SortableStack` so `npm run check:movable` passes. Caution: `pairFirst` in `SortableStack.tsx` caused a WebKit desktop column height mismatch (`check:snug` 230 vs 1111 on `/skincare/products` with empty data) — always verify `check:snug` on both empty and sample data when touching `SortableStack`.
- **One 3-Step Control App-Wide (`Segmented`)**: Any 3-step choice across the app (e.g., Hair scalp row, Teeth bleeding, Cold shower / Meditate) must use the shared `Segmented` component (`src/components/ui/Segmented.tsx`, which supports `disabled`), never one-off chip rows.
- **Macro Bars & Outlines**: Protein, Carbs, and Fat bars in Nutrition all share the same black outline (no special pink fill on Fat). Unknown macros render `"–"` (never `0`), and macro split hides when only one macro is known.
- **Face Masks Live in Skincare › Products**: Masks are a `"Face masks"` card inside Skincare › Products (to the right of `"My shelf"` on desktop, below on phone). `#/skincare/masks` redirects. Single-use masks show `"×N"` and `"Used"` counts down to 0 (then leaves shelf with `Add to list / Undo` toast); tube/jar masks (`singleUse: false`) only log.
- **Late Photo Uploads**: Photo upload date pickers (`skin-photo-date`, `skin-needle-photo-date`, `hair-photo-date`) stay collapsed inside `Disclosure` + `.field` so the primary upload flow remains 1-tap.

---

## 3. Croatian (`hr.json`) & Copy Gotchas
- **Natural Croatian Only**: Consult `docs/hr-glossary.md`. Use `"Mikroigličanje"` (never `"Mikroneedling"`), `"Sažetak"` vs `"Pregledi"` if disambiguating Health tabs.
- **No-Break Spaces & Wrapping**: In Croatian strings with units or ranges (e.g., `"nepoznato / 210–280 g"`, lone `"g"` unit, `"Done today"` + `"Add to calendar"` buttons), use non-breaking spaces (`\u00A0`) or concise phrasing so buttons and pills don't wrap onto 2 rows on a `390px` phone screen.
- **No Jargon on Main Screens**: Clinical terms, evidence citations, and calculation rules (like EFSA vs 1.2–1.6 g/kg protein or experienced retinoid schedules) belong inside `Why?` / `More` disclosures.

---

## 4. Testing, Browser & Engine Quirks
- **Use `http://127.0.0.1:3000` (Not `localhost:3000`)**: Another process (`Photo port` Next.js, PID 45994) binds IPv6 `[::]:3000` on this machine, while WellBee binds IPv4 `0.0.0.0:3000`. Always pass `http://127.0.0.1:3000` to Playwright check scripts (`node scripts/check-*.mjs http://127.0.0.1:3000`).
- **Headless Only**: Never launch headed Chromium/WebKit or touch the user's desktop browser.
- **WebKit `ResizeObserver` Error**: WebKit headless runs occasionally emit a benign `ResizeObserver loop completed with undelivered notifications` page error. `check-snug.mjs` ignores it; ensure any new Playwright check script ignores that specific benign warning too.
- **`document is not defined` in Node/Vitest**: Pure library modules in `src/lib/` (e.g., `lockStore`, `dna/protect`) must not eagerly import browser-only DOM/i18n globals at module load time if they run in Node unit tests.
- **`DbReplacedError` in Parallel Runs**: When running full sample seeding or rapid page switches in e2e scripts (`health/labs`), await DB transactions cleanly before triggering connection replacement.
