# WellBee evidence engine

Status: design + first content release `evidence-2026.11.0` (2026-11-08). Data files: `docs/evidence/baseline.json` (official values, screening, pregnancy overrides) and `docs/evidence/research.json` (76 graded research items). Companion to `docs/dna-engine.md`: the evidence engine supplies the BASE layer, the DNA engine modifies it. No DNA is read here.

User decision: recommendations are NOT DNA-only. General science is the base; DNA, labs and logs refine it. Every recommendation shows an evidence badge (Strong / Moderate / Emerging) and a "Why?" panel.

## 1. Layers and precedence

```
value flows UP (each layer may modify what is below, within caps)

 5 Logs         fine-tune: pacing, priority, adaptive energy; never change safety limits
 4 Labs         override: replace/suppress DNA and research nudges; trigger doctor flags
 3 DNA          modify: add/min/max on targets (dna-engine.md stage 4), capped
 2 Research     shape: only per grade rules (section 3); soft targets where no guideline exists
 1 Guideline    BASE: EFSA/SCF DRVs + ULs, WHO, then NIH/IOM, AASM/NSF, ACSM/WHO PA, AHA/ESC, dermatology consensus
 S Safety clamp ALWAYS LAST: ULs / safe levels, pregnancy hard stops, contraindications
```

Authority order for the base: EFSA/SCF > WHO > NIH/IOM (only where EFSA is silent, e.g. the 1.8x vegetarian iron factor) > AASM/NSF (sleep) > ACSM/WHO (activity) > AHA/ACC, ESC/EAS/ESH (cardio) > AAD / EU Commission recommendation (sun) > Croatian HZJZ / Ministry of Health (national programmes). Europe first: where EFSA and NIH differ the EFSA number is used (choline 400 mg not 425 mg; vitamin D 15 ug; magnesium 300 mg).

Decision precedence when layers disagree (reverse order): **Safety clamp > Pregnancy/trying hard stops > Labs > DNA > Research > Guideline baseline value**. The guideline is the starting value and a *floor* (see below), not the winner in conflicts. Logs never win a conflict; they fine-tune inside bounds.

## 2. Resolution algorithm per target `T`

Runs inside the existing DNA-engine worker, as stages wrapped around its stages 1-7. Pure and deterministic.

1. **Select baseline variant.** Filter `baseline.json` items by `applicability` (sex, age band, diet, pregnancy state `not_pregnant | trying | pregnant(t1-t3) | lactating`). Pregnancy/trying variants replace the base value *before* anything else (`pregnancyOverrides`, section 6). Emit `Contribution{layer:'guideline', op:'set'}`. Where EFSA gives a sub-band (calcium 1000 mg at 18-24 y, 950 mg at 25+; zinc by phytate level) the item states which one applies.
2. **Vegetarian constraint layer.** Applied as part of the baseline, with authority named: iron factor 1.8x (IOM/Academy: food goal 28.8 mg vs EFSA 16 mg reference), zinc by EFSA phytate table (default 900 mg/day phytate = 11.0 mg), B12 source/test, EPA+DHA via algae oil, iodine. These are `vegetarianAdjustment` / `vegetarianNote` fields, not research.
3. **Research shaping** (`research.json`), only if the item applies and is allowed by its grade (section 3):
   - Strong: may `min/max/set` a *soft target* where no guideline value exists (e.g. steps, strength minutes), and may raise (never lower) the displayed aim above the guideline within the safe ceiling (e.g. protein 1.2-1.6 g/kg when strength-training).
   - Moderate: `prefer`/`flag` lists, ordering, and labelled soft targets only where no guideline exists.
   - Emerging: optional tips only. Never changes a number. `affects` entries are tagged `informational` / `optional`.
4. **DNA** (dna-engine.md stages 1-4): `add` sums, per-target `[min,max]` caps, preliminary markers capped at 50% of the strong delta, LD de-duplication. The DNA engine now receives the research-shaped value as its starting point instead of a bare default.
5. **Context:** cycle-phase modifiers (timing/appetite/recovery only, never safety limits), logged diet context.
6. **Labs override** (dna-engine.md "Priority"): lab present and < 12 months old sets `basis:'lab'`:
   - Normal lab: DNA/research *nudges* for that target are dropped or reduced (trace shows "DNA suggested X; ferritin normal, unchanged"). The guideline floor is NOT removed.
   - Abnormal lab: becomes a doctor-flag ("discuss with doctor"), supplement raised from "consider" to "recommended, discuss dose"; the app never gives a treatment dose above the UL.
   - Lab high (e.g. ferritin): iron `supplements.avoid`, food goal not pushed.
   - Stale lab (> 12 months, or per-lab freshness): demoted to a hint, `confidence` lowered, `labsToWatch` entry added.
7. **Logs fine-tune.** Logs change *adherence status*, *priority ranking*, *pacing* and a few bounded adaptive targets: energy (weight trend, bounded to +/-15% of the baseline AR, floor max(1200 kcal, 1.0 x REE), disabled when pregnant/lactating), sleep need inside 7-9 h, PAL (1.4-1.8 in 0.05 steps), training load. Logs never alter a UL, a pregnancy limit, or a lab flag.
8. **Safety clamp (final).** For every target with an `upperLimit`/`limit`: `final = min(final, ceiling)`. `appliesTo` says whether the ceiling is on **total** intake (calcium 2500, zinc 25, vitamin D 100 ug = 4000 IU, B6 12 mg, selenium 255 ug, iodine 600 ug, iron safe level 40 mg, manganese 8 mg, fluoride 3.3 mg), **supplemental only** (folic acid 1000 ug, magnesium 250 mg, niacin forms, vitamin E 300 mg) or **preformed only** (vitamin A 3000 ug RE, beta-carotene excluded). Supplement suggestions are clamped on their own dose; food goals on food+supplement total. A clamp that fires is itself a trace entry (`kind:'clamp'`).
9. **Floor rule.** The final value of a nutrient target may not fall below the baseline PRI/AI/AR (labs/DNA/logs cannot talk her under it) *except* restrictor targets (`caffeineMgMax`, `sodiumMgMax`, `alcoholDrinksPerWeekMax`, `addedSugarGMax`, `satFatGMaxPct`, `spfMin` is a floor in the other direction), where `min`/strictest-wins applies and DNA/lab may only tighten.

Rounding/units: EFSA gives ug and MJ; engine targets are IU and kcal (`meta.unitNotes`). 1 ug vitamin D = 40 IU; 1 MJ = 238.83 kcal; ug DFE = ug food folate + 1.7 x ug folic acid.

### Conflict resolution table

| Conflict | Rule | Shown in Why? |
|---|---|---|
| Guideline vs DNA | DNA modifies within caps; never below floor; never above UL | both, with delta |
| Guideline vs research | Research may raise the aim only if Strong, newer than the guideline review or covering a gap, and below the safe ceiling; tagged "beyond guideline" | both |
| Research vs DNA, same target, opposite direction | Apply neither numeric change, keep guideline, flag "mixed signals", list both | both, `winner: guideline` |
| DNA/research vs lab | Lab wins; the nudge stays visible but `overridden:true` | all three |
| Lab vs guideline | Lab abnormal -> doctor flag; app never doses beyond UL | lab + guideline |
| Log vs lab | Lab wins; log mismatch becomes a suggestion (e.g. iron intake fine but ferritin low -> check blood loss/absorption with doctor) | both |
| Two safety rules | Strictest wins | both |
| Two research items same target | Higher grade, then newer `lastReviewed`, then more conservative | both |
| Food-benefit vs food-risk (leafy greens vs oxalate; eggs vs cholesterol) | The safety rule wins and the engine suggests a compatible alternative (rocket/kale; soy/legumes for choline); both recorded | both |
| Pregnancy vs anything | Pregnancy hard stops cannot be overridden by DNA, labs, logs or research | clamp entry |
| "Avoid X" claim (book/diet trend) vs nutrient target | Nutrient PRI/AI wins (e.g. dairy/eggs not avoided while calcium/iodine/choline are needed); claim shown with its grade | both |

## 3. Evidence grading

Badge is derived from design and certainty, never from popularity. Each item stores `grade{badge, gradeCertainty, oxford, note}`.

| Badge | Official/GRADE meaning | Oxford (OCEBM 2011) | What it may do |
|---|---|---|---|
| **Strong** | Official reference value (EFSA/WHO/AASM/ESC/etc., recorded as `oxford:"guideline"`), or high / moderate-high certainty: meta-analysis of RCTs, a strong RCT, very consistent large dose-response | 1a, 1b | May set/raise numbers within safe ceilings |
| **Moderate** | GRADE low-moderate: consistent cohorts/meta-analyses of cohorts, small RCTs, professional-body position papers | 2a, 2b, 3a | Prefer/flag lists, ordering; soft targets only where no guideline exists, always labelled |
| **Emerging** | GRADE low / very low: single small trials, mechanistic, cross-sectional, mixed evidence | 3b, 4, 5 | Optional tip only; no numeric effect; hidden when trying/pregnant for supplements/intensity |

Design to grade defaults (reviewers can override with a reason): RCT meta-analysis -> Strong (downgrade for indirectness/inconsistency); single RCT -> Strong if large and replicated, else Moderate/Emerging; cohort meta-analysis -> Moderate; single cohort -> Emerging to Moderate; cross-sectional / animal / mechanistic -> Emerging. Official DRVs are graded Strong as *reference values*; they are consensus-derived (AR/PRI/AI), not trial outcomes, which the `grade.note` says.

`use` field on research items: `shapeAdvice` (may influence per the table), `optionalTip` (separate "Optional tips" list), `contextOnly` (kept for Why/library; e.g. claims the evidence does not support).

## 4. Evidence item schema

Shared by `baseline.json`, `research.json` and the DNA rules (same `affects`).

```ts
interface EvidenceItem {
  id: string;                        // "bl.nutr.iron" | "res.fit.steps" | "po.vitA"
  domain: 'nutrition'|'supplements'|'fitness'|'sleep'|'cycle'|'skin'|'mind'|'hydration'|'checkups'|'labs'|'pregnancy';
  type: 'guideline'|'research'|'safety';
  statement: { en: string; hr?: string };   // hr filled in the translation pass (missing today)
  value?: {                                  // baseline numeric content
    kind: 'PRI'|'AR'|'AI'|'RI'|'limit'|'minimum'|'range'|'safe-and-adequate'|'none';
    amount?: number; min?: number; max?: number; unit: string;
    engineAmount?: number; engineUnit?: string;   // unit the engine target uses
  };
  upperLimit?: { kind:'UL'|'safe-level'|'none'; amount?: number; unit?: string;
                 appliesTo:'total'|'supplemental'|'preformed-only'; engineTarget?: string; engineAmount?: number; source?: string; note?: string };
  variants?: { trying?: Variant; pregnant?: Variant; lactating?: Variant };   // overrides before other layers
  vegetarianAdjustment?: { factor?: number; authority: string; resultMg?: number; caveat?: string };
  applicability: {
    sex: ('female'|'male')[]; ageMin?: number; ageMax?: number;
    pregnancy: ('not_pregnant'|'trying'|'pregnant'|'lactating')[];
    diet: ('any'|'lacto-ovo'|'vegetarian'|'vegan')[];
    cyclePhase: ('any'|'menstrual'|'follicular'|'ovulatory'|'luteal')[];
    hormonalContraception?: boolean; conditions?: string[];
  };
  // research only
  design?: string; population?: string; finding?: string; limitations?: string;
  use?: 'shapeAdvice'|'optionalTip'|'contextOnly';
  tip?: { en: string; hr?: string };
  origin?: 'how-not-to-die';                       // Daily Dozen view
  dailyDozen?: { category: string; gregerServing: string; evidenceBasedServing: string; whereBookOverstates: string };
  shopping?: { inventoryCategories: string[]; examplesEN: string[]; examplesHR: string[]; recommendBuying: boolean };
  grade: { badge: 'Strong'|'Moderate'|'Emerging'; gradeCertainty: string; oxford: string; note?: string };
  affects: Array<{
    target: string;                                // SAME vocabulary as DNA rules (section 7)
    op: 'add'|'set'|'min'|'max'|'prefer'|'avoid'|'flag'|'suggest';
    value: unknown; when?: string;                 // same tiny whitelist grammar as dna-engine `when`
    basis: 'default'|'research';                   // DNA rules use 'dna'
    softTarget?: boolean; optional?: boolean; informational?: boolean; note?: string;
  }>;
  supports?: string[]; relatedItems?: string[];
  sources: Array<{ id?: string; label: string; url: string; pmid?: string; doi?: string; year?: number|string; publisher?: string; section?: string }>;
  lastReviewed: string;   // ISO date of the last human review
  reviewDue: string;
  status: 'active'|'superseded'|'retired'; supersedes?: string;
}
```

Rules enforced by the build linter (section 8): `sources` non-empty with URL; PMIDs/DOIs resolvable; every `affects.target` in the registry; `Emerging` => `use != shapeAdvice`; Emerging/contextOnly numeric ops carry `informational`; pregnancy-unsafe optional items declare `applicability.pregnancy` without `trying/pregnant`.

## 5. The "Why?" trace

Extends `Trace` in dna-engine.md. New kinds: `guideline`, `research`, `clamp`, `pregnancy`. New `Resolved.basis` values: `guideline`, `research`, `clamp`. Every recommendation has at least one trace entry (the guideline counts).

```ts
interface Trace {
  kind: 'guideline'|'research'|'marker'|'lab'|'log'|'phase'|'constraint'|'pregnancy'|'clamp';
  ref: string;                    // evidence item id | rsid | lab id | log window | rule id
  layer: 1|2|3|4|5|'S';
  summary: string;                // human text, i18n key + params
  delta?: string;                 // "+50 mg choline" | "16 -> 28.8 mg (vegetarian factor 1.8)"
  badge?: 'Strong'|'Moderate'|'Emerging';
  evidence?: { grade: string; oxford: string; design?: string };
  sources?: Array<{ label: string; url: string; pmid?: string; doi?: string }>;   // resolved from the evidence DB
  overridden?: boolean; overriddenBy?: string;
  winner?: boolean;
  evidenceRelease: string;        // "evidence-2026.11.0"
  itemReviewed?: string;          // lastReviewed of the item
}
```

Example (hypothetical numbers) "Iron, food goal":

```json
{ "value": 28.8, "unit": "mg/day", "basis": "lab", "badge": "Strong", "confidence": "medium",
  "trace": [
   {"kind":"guideline","layer":1,"ref":"bl.nutr.iron","summary":"EFSA PRI 16 mg/day premenopausal women","badge":"Strong","sources":[{"label":"EFSA NDA Panel 2015","url":"https://doi.org/10.2903/j.efsa.2015.4254"}]},
   {"kind":"constraint","layer":1,"ref":"bl.nutr.iron#vegetarianAdjustment","summary":"Lacto-ovo vegetarian: non-haem iron absorbed ~10% not 15% (IOM 1.8x)","delta":"16 -> 28.8 mg","badge":"Moderate"},
   {"kind":"research","layer":2,"ref":"res.nutr.iron-veg","summary":"Pair iron foods with vitamin C; check ferritin yearly","badge":"Moderate","evidence":{"grade":"moderate","oxford":"3"}},
   {"kind":"lab","layer":4,"ref":"ferritin-2026-10-02","summary":"Ferritin 48 ug/L (ref 15-150): stores adequate, no supplement","overridden":false,"winner":true},
   {"kind":"clamp","layer":"S","ref":"bl.nutr.iron#upperLimit","summary":"EFSA safe level 40 mg/day not exceeded (28.8)"}],
  "evidenceRelease":"evidence-2026.11.0" }
```

UI: card shows the badge of the *winning* contributor (lowest grade among contributors that changed the number; guideline-only shows Strong with "Official guideline"). The Why panel groups entries by layer (Guideline, Research, DNA, Labs, Logs, Safety) and shows sources as links (works offline as text; opens when online). The Connections screen is built from the same trace index; an item with `origin:"how-not-to-die"` is additionally listed under the Daily Dozen view with `evidenceBasedServing` and `whereBookOverstates`.

## 6. Pregnancy / trying switch

Switch off by default; states `not_pregnant | trying | pregnant(t1,t2,t3) | lactating (reserved)`. The switch selects baseline `variants` and `pregnancyOverrides` before layer 2; hard stops go to the safety clamp. Full machine-readable table: `baseline.json -> pregnancyOverrides`.

| Topic | Not pregnant | Trying | Pregnant | Ceiling / note | Source |
|---|---|---|---|---|---|
| Folate / folic acid | PRI 330 ug DFE | 400 ug folic acid supplement from >= 4 weeks before conception | PRI 600 ug DFE; 400 ug folic acid to week 12 | UL 1000 ug (supplemental forms); higher doses = doctor | EFSA 2014/2023; Cochrane |
| Vitamin A | PRI 650 ug RE | no stand-alone retinol supplements | PRI 700 ug RE; prenatal only | UL 3000 ug RE preformed (EFSA 2024) | EFSA |
| Retinoids (skin) | allowed | avoid all (oral contraindicated) | avoid | topical data limited -> precaution | Kaplan 2015; policy |
| Choline | AI 400 mg | aim 480 mg | AI 480 mg | engine rail 550 mg | EFSA 2016 |
| Caffeine | 400 mg | 200 mg | 200 mg | single dose 200 mg | EFSA 2015 |
| Iodine | AI 150 ug | 200 ug; 150 ug supplement unless diet adequate | AI 200 ug | UL 600 ug | EFSA, ETA 2014 |
| DHA/EPA | 250 mg | 250 mg | 350-450 mg (EFSA +100-200 DHA) | algae oil | EFSA, Cochrane |
| Energy | AR table | unchanged | +70 / +260 / +500 kcal (T1/T2/T3); weight-loss goals off | | EFSA 2013 |
| Protein | 0.83 g/kg (bar range 0.83-1.6 g/kg; with no known weight: 15-25 % of kcal / 4, product decision inside the 10-35 % DRI range, NASEM 2005; never shown as "above", no UL) | unchanged | +1 / +9 / +28 g | | EFSA 2012 |
| Water | 2.0 L | unchanged | 2.3 L | | EFSA 2010 |
| Iron | PRI 16 | unchanged | PRI 16; ferritin decides supplements | safe level 40 mg | EFSA 2015/2024 |
| Alcohol | <= 7 drinks/wk soft cap | 0 | 0 | | WHO Europe |
| Food safety (lacto-ovo) | - | - | no unpasteurised dairy/soft mould cheese, raw/runny eggs, raw sprouts | listeria | ECDC |
| Activity | WHO | WHO | >= 150 min/wk moderate, avoid contact sports/hot yoga/sauna | | WHO 2020 |
| Skin ingredients | all | as pregnant | avoid retinoids, hydroquinone, high-dose salicylic acid; OK: azelaic, niacinamide, vitamin C, SPF | policy list | derm practice (Moderate) |
| Optional research tips | on | off for supplements/intensity | off | creatine, sauna, hibiscus, flax doses etc. | absence-of-data policy |

## 7. Target vocabulary

Evidence items reuse the DNA vocabulary (`nutrition.targets.{cholineMg, folateDfeMcg, b12Mcg, vitAMcgRae, vitDIu, vitCMg, fiberG, waterMl, caffeineMgMax, dhaEpaMg, satFatGMaxPct, seleniumMcg, calciumMg, zincMg, magnesiumMg, sodiumMgMax, alcoholDrinksPerWeekMax, addedSugarGMax, vitB6Mg}`, `diet.*`, `supplements.*`, `fitness.{note,emphasis}`, `sleep.{note,windDown,caffeineCutoffHoursBeforeBed}`, `skin.{spfMin,note,routine,avoid}`, `cycle.note`, `labs.watch`, `mind.stressTips`, `lifestyle.prevent`, `screening.note`, `nutrition.lateMealCutoffHoursBeforeBed`). 40 targets are shared. New targets (42 in use today) are now merged into the registry `docs/evidence/targets.json` (built by `scripts/evidence/build_targets.py` from the DNA registry plus every target the evidence files use; `validate.py` fails on a target missing from it). They are (all under the same namespaces):

`nutrition.targets.{energyKcal, proteinGPerKg, fatPctRange, carbPctRange, alaPct, laPct, transFatPctMax, saltGMax, addedSugarGIdeal, fruitVegG, ironMg, iodineMcg, potassiumMg, phosphorusMg, chlorideMg, copperMg, manganeseMg, molybdenumMcg, fluorideMg, vitEMg, vitKMcg, thiaminMg, riboflavinMg, niacinMgNe, pantothenicMg, biotinMcg, legumeServingsWeek, nutsGDay, plantsPerWeek, eggsPerWeekMax, dairyServingsDayMax}`, `fitness.targets.{aerobicModerateMinWeek, aerobicModerateMinWeekUpper, strengthDaysWeek, strengthMinWeek, stepsPerDay, stepsPerDayRange}`, `sleep.targets.{durationMinH, durationMaxH, regularityMaxDriftMin}`. Supplement-dose ceilings referenced from `upperLimit.engineTarget`: `nutrition.targets.{folicAcidSuppMcg, magnesiumSuppMg}`. Note: ironSuppMg was dropped; iron's safe level is on `ironMg` total.

## 8. Updates, offline, release process

- **Curated releases bundled with the app.** Content is JSON in the repo/APK; there is no network fetch, so the app works fully offline. Release id `evidence-YYYY.MM.n`; `meta.releaseId` is stored on every computed `DnaProfile`/trace so old PDFs say which evidence version they used.
- **Review cadence** (`reviewDue`): official baselines yearly or on a new EFSA/WHO opinion (EFSA is updating ULs: vitamin E, and has just revised A, B6, D, folate, Se, Mn, Fe, F); research 12 months; safety/pregnancy items 6 months. The app shows "Evidence library v2026.11.0, last reviewed 2026-11-08" and flags overdue items in a dev report only.
- **Change rule:** a content change = a new `lastReviewed`, a changelog line, and for a changed value either `supersedes` or a bumped release. Superseded items stay in the file with `status:"superseded"` so old traces resolve.
- **Build linter (`npm run evidence:check`, to implement):** JSON-schema validation; unique ids; all targets in registry; Emerging never `shapeAdvice`; Strong requires design in the allowed list; every PMID resolved against NCBI (CI with network, not at runtime) and title/DOI matched; every EFSA value regenerated from the EFSA summary PDFs; URL liveness warning; pregnancy variant required when `upperLimit` has pregnancy-specific value; HR string coverage report.
- **Optional signed bundle (later):** a user-imported `evidence-<release>.json.sig` (Ed25519, public key shipped in the app) for updating without a new APK; still offline, still reviewed by us.
- **Clinical review:** all numeric product decisions (alcohol 7 drinks/wk cap, caffeine 8 h cutoff, 1.8x iron food goal, 60-minute regularity band, protein 1.2 g/kg floor when training, 8000-step soft target, 28 g nuts, 7 eggs/wk, 3 dairy servings/day) are labelled `product decision` and need dietitian/doctor review before release (same status as `ruleBasis:"heuristic"` in the DNA engine).

## 9. How Not to Die ("Daily Dozen") handling

Greger's book is used only as an index of claims. Items tagged `origin:"how-not-to-die"` (24: the 12 Daily Dozen plus hibiscus, very-low-fat CAD reversal, fibre and colorectal cancer, processed meat, eggs, dairy) are graded on the primary studies and cite them, never the book. Each Daily Dozen item shows `gregerServing` next to `evidenceBasedServing` and `whereBookOverstates`: flax (trial doses about 30 g vs 1 tbsp), exercise (book 90 min/day vs WHO 150-300 min/week), turmeric (low bioavailability, weak trials), greens (BP evidence is from beetroot juice), beans (3/day is not a tested threshold). Eggs and dairy are *not* avoided for a lacto-ovo diet: evidence is mixed, and choline, calcium, iodine and B12 depend on them; soft caps (7 eggs/wk, 3 dairy servings/day) are product decisions that labs (LDL) and DNA (APOE, lactose) may tighten. `shopping.inventoryCategories` feeds the Inventory and shopping list (ids: legumes_dry, legumes_canned, soy_tofu_tempeh, hummus, berries_frozen, berries_fresh, fruit_fresh, fruit_frozen, cruciferous, leafy_greens, beetroot, vegetables_fresh, vegetables_frozen, seeds_flax_ground, seeds_other, nuts, nut_butter, spices_turmeric, herbs_fresh, spices_other, grains_whole, bread_whole, oats, water_tea, hibiscus_tea, dairy_fermented, dairy, eggs, olive_oil, meat_substitutes_check_labels) with English and Croatian example foods.

## 10. Gaps and open questions

- Croatian (`statement.hr`, `tip.hr`) strings not written yet.
- Croatian national programmes, verified 2026-11-12 on official HZJZ pages: cervical = all women 25-64 (necurak.hzjz.hr), Pap every 3 years at 25-49 and every 5 years at 50-64 when earlier results were normal, HPV test recommended after 30 (the 2023 reorganised protocol with HPV co-testing is a regional pilot, not confirmed nationwide); breast = women 49-70 invited to mammography every 2 years (hzjz.hr; older sources say 50-69); colorectal = both sexes 50-74, stool test by post, repeated after 2 years (rak-debelog-crijeva.hr). BP, lipid, glucose and skin checks have no national programme (GP routines, `verified:"unverified"` stays). Lung screening was not checked. Check-up defaults for the app are generated into `src/data/checkups.hr.json` (`scripts/evidence/build_checkups.py`).
- Hydration and cycle domains have thin research coverage (cycle: 2 items, both Emerging, which matches the literature). No research item for magnesium/sleep supplements, vitamin D mortality, bone peak-mass training, or hair.
- Energy equation: EFSA's REE equations were not reproduced; the app uses Mifflin-St Jeor cross-checked against the EFSA table (5% agreement in the worked example).
- Effect sizes in `finding` are paraphrased from abstracts and should be re-checked by a clinician; all PMIDs/DOIs were machine-verified against PubMed (99 PMIDs) but the sentence summaries were not.
