# WellBee Idea Parking Lot & Triage Inbox (`IDEAS.md`)

_Unapproved ideas, UX polish suggestions, and audit observations live here so they never clutter `STATE.md` or derail in-flight work in `todo.md`. When the user wants to review ideas, present a batch using `ask_question` (`is_multi_select: true`) and move approved items to `todo.md`._

---

## 1. Ready for User Triage (UI & UX Polish Batch)
- [ ] **Phone bottom nav overflow cue**: Add a subtle edge fade or visual cue indicating more sections exist beyond the 5 visible icons.
- [ ] **Lock screen polish**: Vertically centre the PIN card; add optional Face ID / passkey unlock after first PIN entry.
- [ ] **Desktop header alignment**: Align page title top with sidebar top; show group name on sub-pages (e.g., `"Mind › Today"` instead of just `"Today"`).
- [ ] **Sample mode clarity**: Show Backup/Devices disabled with `"Off in sample data"` instead of hiding those rows completely.
- [ ] **Health HR sub-tab disambiguation**: `"Pregledi"` (Check-ups) and `"Pregled"` (Review) look nearly identical in Croatian — rename Review to `"Sažetak"` and ensure pills fit on one row.
- [ ] **Mood face selection color**: Mood faces currently highlight in orange/teal rather than monochrome black — confirm whether to keep or unify with black/mono tokens.
- [ ] **Today "More today" audit**: Verify zero daily-frequency actions are accidentally tucked behind Today's `"More today"` disclosure.

---

## 2. Care & Domain Audit Observations (Pending Triage)
- [ ] **Sample hair calendar seed**: Sample hair calendar displays `"Every day"` while `Wash every = 3 days` — align sample seed data.
- [ ] **Calendar "Skip today" action**: Decide whether Calendar routines should have a 1-tap `"Skip today"` button alongside tick.
- [ ] **Pantry defaults**: Confirm whether Brazil nut + chia belong in default pantry staples.
- [ ] **Vegetarian supplement flag**: Flag gelatine capsule warning on `Zink + C` and `B-kompleks` in vegetarian mode.

---

## 3. How Agents Use This File
1. **Spot an improvement mid-task?** Do **not** build it unasked and do **not** bloat `STATE.md`. Append a 1-line bullet under the appropriate section above with `(found YYYY-MM-DD, <area>)`.
2. **User asks "what else could we improve?"** Read this file (cost: `< 500 tokens`) and present 4–6 items as a multi-select checklist.
3. **Once approved by user:** Move the ticked bullets into `todo.md` under `Now` or `Queued` and delete them from `IDEAS.md`.
