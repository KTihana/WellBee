# DNA integration: how every section uses the user's DNA

Brief for Phase 2 workers. One API, no separate DNA card, no "no DNA yet" copy anywhere.

## The API (done, tested)
- `src/lib/dna/recommend.ts` (pure) and `src/features/dna/useDnaRecs.ts` (hooks).
- `useDnaRecs(section)` -> `{ defaults, early }`. Sections: nutrition, supplements, sleep, fitness, skincare, haircare, cycle. No DNA (or locked) -> both empty, so the section keeps its own defaults silently.
- Each `DnaRec`: `target`, `op`, `value` (list slug, e.g. `daily_broad_spectrum_spf`; or the combined number for numeric targets, `num` holds add/min/max/set), `evidence`, `why[]` (gene, rsIDs, genotype, evidence, summary, up to 2 source links).
- Evidence rule: only strong or moderate evidence goes into `defaults` and may change a default. Preliminary goes into `early` and may only appear inside "Why?" as "Early evidence". Labs override DNA; DNA is never a diagnosis.
- One topic once: markers saying the same thing are merged into one rec with several `why` lines ("Based on N markers" in the details).
- Numbers: `numberFor(recs, target, baseline, scale?)` -> `{ baseline, amount, rec } | null` (null = DNA does not change it). `nutritionExtras(profile, { kcal, pregnant })` gives caffeine cap (baseline 400 mg, 200 in pregnancy; DNA can only lower it), free-sugar cap (WHO 10 % of energy in g, minus the DNA modifier) and EPA+DHA aim (250 mg + modifier).
- Deliberately excluded: HERC2 (eye colour, lives in DNA page "Looks & body"), COL1A1 Sp1 (bone evidence, no skin link), HLA-C psoriasis locus (disease risk stays on the DNA page).
- Sleep already routes through it (`sleepTargets`, src/features/sleep/hooks.ts), behaviour unchanged.

## Where it shows (UI rule)
Inline in the existing recommendation, plus a "Why?" disclosure with lines "Your DNA: CYP1A2 (AA): ...". Use `DnaBadge` / `EvidenceBadge` from src/features/dna. Early evidence: label "Early evidence", inside Why? only. No new cards on Skin or Hair care.

## Per section
| Section | What changes | Targets read | Consumer |
|---|---|---|---|
| Nutrition | caffeine cap (CYP1A2 moderate; ADORA2A is early only), EPA+DHA aim (FADS1/2), free-sugar cap (FGF21), existing nutrient targets stay in `applyDnaTargets`; lactose, folate form, vitamin D via `diet.*` and `supplements.suggest` | `nutrition.targets.caffeineMgMax`, `.dhaEpaMg`, `.addedSugarGMax`, `diet.prefer/avoid` | src/features/nutrition (SummaryCard targets, Supplements): call `nutritionExtras` next to `applyDnaTargets`; caffeine has a food-DB key, DHA and sugar need a target row |
| Supplements | algal-oil DHA/EPA (FADS), methylfolate only if labs support (MTHFR), avoid iron unless labs low (HFE, HBB) | `supplements.suggest/avoid` | src/features/supplements: suggestion line + Why? |
| Sleep | caffeine cut-off hours, chronotype shift (max 30 min, weak evidence), last-meal cut-off (MTNR1B) | `sleep.*`, `nutrition.lateMealCutoffHoursBeforeBed` | done in src/features/sleep (WindowCard) |
| Fitness | rep range and emphasis from ACTN3 (strong), longer recovery (`fitness.recoveryDays`), bone-loading hints (LRP5), spaced hard days (TNF) | `fitness.repRange`, `.emphasis`, `.recoveryDays`, `.injuryPrevention`, `.intensity` | src/features/fitness (plan generator + "Why this plan" line) |
| Skin care | SPF floor (`skin.spfMin`, MC1R/SLC45A2/ASIP/TYR/IRF4), vitamin C serum (NQO1), barrier routine and "add actives slowly" (FLG, OVOL1, IL13) | `skin.spfMin`, `skin.routine`, `skin.note`, `skin.avoid` | src/features/skincare routine suggestions: show the DNA line inside the suggested step's Why? |
| Hair care | nothing changes today. Hair-loss, FGF5, SRD5A2 markers are unverified and hidden; EDAR is rare in Europeans. | none | none |
| Cycle | phase notes: luteal fibre, acne in late luteal (5q11.2), pain/flow watch (endometriosis loci, "see a doctor" wording), FLG dryness in menstrual phase | `cycle.*` | src/features/cycle phase tips |

## Skin and hair
There is no "Your skin DNA" / "Your hair DNA" card on Skin care or Hair care (DNA cards live only in the DNA section, under Skin & hair, where the skin- and hair-tagged markers are listed). Skin and Hair care show only short inline "Why?" reasons. Eyes, height and other looks are on the DNA page under "Looks & body".

## Rules for consumers
1. Never show a DNA line without evidence strength and source. 2. Never say "diagnosis". 3. No DNA: show nothing DNA-related. 4. Spacing tokens, `src/components/ui`, phone 390x844 light + mono and desktop shots.

## Gene explainers and mechanisms (done)
- `src/lib/dna/explain.ts`: `geneExplainer(gene, lang)`, `mechanismFor(marker, lang)`, `geneSourceUrl(gene)`. Data: `src/data/dna/genes.json` (one entry per gene key, EN+HR, from NCBI Gene) and `mechanisms.json` (45 markers where the mechanism is established). Other GWAS-found markers get "Large studies link this variant to the result, but scientists don't yet know exactly why."; clinical/carrier markers get no mechanism line.
- UI: `GeneNote` in `src/features/dna/parts.tsx` renders both lines (gene + NCBI Gene link, then mechanism). Use it in EVERY "Why?" that names a gene: `<GeneNote gene={w.gene} marker={{ id: w.markerId, sources: w.sources }} />` for a `DnaWhyLine`, and for trait readout markers. Already in: DNA page rows and detail, Story findings, Cycle lines.

## Scope decisions (2026-11-11/12)
- Medicines and drug response are removed from DNA entirely (section, markers, texts). Build-time rule in `scripts/dna/build-markers.mjs` (`removeMedicines`); source files keep the research. Never add them back to any section.
- DNA page sections: Nutrition, Health risks, Fitness, Sleep & mind, Hormones & cycle, Skin & hair, Looks & body (eyes, build), Carrier status, Traits. Each topic appears once, notable first, "Nothing unusual (N)" folded.
- Unverified markers: 76 stay hidden (51 have no GWAS Catalog association at all, 25 have records that do not support the claimed effect); 2 were verified and shown. Hidden markers never feed recommendations.
- Cycle wiring is done (`src/features/cycle/dnaCycle.ts`, `DnaLines.tsx`): lines inside the existing Why? of the phase tips and flag cards.
