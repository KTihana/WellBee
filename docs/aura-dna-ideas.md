# AURA prototype: DNA ideas to reuse in WellBee

> Note: the AURA source (`lifestyle/`) was deleted on 2026-11-08. This doc is the only remaining record of it.

Source: `project WellBee/lifestyle/` (Vite + React + Tailwind v3 app "AURA | Longevity, Skincare & Body Blueprint"). The readable `src/` folder is present next to `dist/`, so this was extracted from source (`src/App.jsx`, `src/components/*Tab.jsx`, `src/data/dnaReportData.js`, `src/data/wellnessData.js`) and `analyze_dna_offline.py`. The PDF guides were skipped as instructed.

Privacy: AURA hard-codes one person's genotypes and body data. None of that is copied here. Markers are described generically (marker, what it means, what it drives). In WellBee the genotypes must live only in the offline DNA profile, never in docs or source.

## 1. What AURA was

A single-user, dark/light, EN/HR bilingual React single-page app. One person's raw DNA file (MyHeritage, Illumina GSA, ~609k SNPs, build 37) was parsed offline by `analyze_dna_offline.py`, which reads the zip locally, looks up a panel of ~330 target rsIDs, and also computes autosomal and X heterozygosity as a sex/diversity sanity check. The results were then hand-written into data files and shown through a sticky top nav with 10 numbered tabs:

1. General DNA Facts (home). Five sub-tabs: Master facts by category (nutrition, fitness, hair, skin); 8 superpowers vs 7 weaknesses plus a traffic-light overview; Physical looks (eyes, hair, face, body shape); Ancestry (regional %, ancient-origin shares, runs of homozygosity); Telomeres, period-cycle decoder and organ systems. Also a directory of the specialist guides and a Q&A section ("Why do I have X? What is my risk of Y?") with a gene table.
2. Nutrition: DNA diet rules, superfoods, 5-minute meals each tagged with the gene it serves, store cheat sheet.
3. Fitness: DNA fitness rules, macro calculator (weight, activity, deficit), 4-day split, Zone 2 and steps, cycle-syncing.
4. Hair care: biology, a DNA-justified blood panel, scalp microneedling, topicals comparison.
5. Skincare and microneedling: gene-based skin profile, routine audit with severity warnings, 4-night skin cycling, microneedling depth map, laser, red light.
6. Mind and focus: neurochemistry facts, nootropic stack, ADHD-style hacks, sleep protocol.
7. Supplements (25): each with dose, timing, gene rationale and importance badge, plus a 4-window timing schedule and "avoid" list.
8. Peptides and longevity: telomere deep dive, peptide encyclopedia, a dosing calculator, safety checklist.
9. Daily tracker and calendar: habit checklist tied to genes, 30-day calendar, water and protein counters, "energy mode" (cozy / sweet spot / full), skin-cycle night, personal product inventory. Saved in `localStorage`.
10. Croatia shopping guide (products with checkable list).

Other: global product image hover/lightbox, language toggle that translates the DOM via a Croatian dictionary (a heavy approach), footer with "100% local offline processing" and "not clinical diagnosis" disclaimers.

## 2. DNA markers and what each one drove

Grouped by the domain they drove. "Rule" is the practical output AURA attached to it.

### Diet and nutrition (vegetarian-specific)
| Gene (marker) | What it says | Output in AURA |
|---|---|---|
| LCT/MCM6 (rs4988235, rs182549) | Lactase persistence or not | Lactose-free dairy, plant/isolate protein; also linked to bloating and jawline skin |
| FTO (rs9939609, rs8050136) | Appetite/satiety tendency | 30-35 g protein per meal, evening cravings advice; used to argue for GLP-1 therapy |
| TCF7L2 (rs7903146), IRS1, SLC30A8, GCKR | Insulin and glucose handling | "Healthy insulin" strength badge; carb guidance |
| PPARG, APOA2, FABP2, APOA5, LIPC | Fat handling | Panel only, little UI |
| BCMO1 (rs12934922, rs6564851, rs7501331) | Beta-carotene to vitamin A conversion | Needs egg yolk or preformed retinol; justified topical retinol |
| PEMT (rs7946) | Own choline synthesis | Eggs, lecithin or alpha-GPC; linked to brain and liver |
| TMPRSS6 (rs855791, rs4820268), HFE, TF | Hepcidin and iron absorption | Alternate-day iron bisglycinate, ferritin target, hair, under-eye and cycle advice |
| MTHFR (rs1801133, rs1801131), MTR, MTRR, CBS | Folate/B12 methylation | "Normal" result shown as reassurance; MTRR drove sublingual B12 |
| TCN2 (rs1801198), FUT2 (rs601338) | B12 transport and absorption | Sublingual methyl/adenosyl B12 |
| FADS1/FADS2 (rs174537, rs174547...) | Omega-3/-6 conversion speed | Avoid omega-6 seed oils, use olive oil and algae DHA/EPA |
| GC, CYP2R1, VDR (rs2282679, rs731236, rs2228570...) | Vitamin D transport, activation, receptor | D3 dose, 25-OH target, always paired with K2 |
| CASR (rs1801725), CLDN14, SLC34A1, AGXT, UMOD, SLC2A9, ABCG2 | Kidney calcium, oxalate, urate handling | Low-oxalate rule (swap raw spinach), lemon citrate, hydrate, D3+K2, no calcium pills |
| SHROOM3, GATM, PRKAG2, CUBN, APOL1 | Kidney filtration baseline | Avoid NSAIDs, use cystatin C instead of creatinine eGFR when taking creatine |
| AGT, ACE, AGTR1 | Salt sensitivity (RAAS) | Panel; limited output |
| AOC1/DAO (rs1049793), HNMT | Histamine clearance | Wine/fermented food flushing note, vitamin C and B6 |
| HLA-DQ2.5/DQ8 tag SNPs | Celiac/gluten | "Clear" result: sourdough and gluten allowed |
| CYP1A2 (rs762551, rs2472297), ADORA2A | Caffeine metabolism, anxiety | Caffeine cutoff time (e.g. 12:30) |
| TAS2R38, OR6A2, ABCC11 | Bitter taste, cilantro, sweat odor | Fun trait cards |
| ALDH2, ADH1B | Alcohol flush | Panel only |
| SLC23A1 | Vitamin C transport | Panel only |

### Supplements
Derived from the above, not independent markers: creatine (vegetarian + brain markers), B12 sublingual (TCN2/MTRR), iron alternate-day (TMPRSS6), D3+K2 (VDR/CASR), algae omega-3 (FADS1, telomeres), magnesium L-threonate/citrate (sleep, kidney), choline (PEMT), Lion's Mane + Brazil nut (BDNF, GPX1 selenium), vitamin C/B6 (DAO), myo-inositol (cycle). Each card had dose, timing, importance badge ("DNA #1 ESSENTIAL", "CRITICAL PAIR") and a "in simple words" mechanism.

### Skin
| Gene | Effect | Output |
|---|---|---|
| COL1A1, COL5A1, ELN, MMP1/3/9 | Collagen build and breakdown | Retinol, SPF, collagen-aware routine; microneedling |
| BNC2 (rs2153271, rs10756819) | Thin under-eye skin, periorbital pigment | Gentle under-eye care, max needle depth 0.25 mm there |
| OVOL1, TGFB2, CYP1B1 (rs479844, rs1159268, rs1056836) | Pore congestion tied to hormones/estrogen clearance | Azelaic acid, luteal-phase jawline care, lactose-free |
| SOD2, GPX1, CAT, NQO1, GSTP1 | Antioxidant defense | Brazil nut selenium, antioxidants |
| ERCC2, XPC | UV DNA repair | Strict SPF |
| FLG | Skin barrier | Panel |
| AGER | Glycation resistance | Sugar-sag note |
| MC1R, ASIP, SLC45A2, SLC24A5, HERC2, IRF4 | Pigmentation, tanning, post-acne marks | SPF 50+, azelaic acid, post-procedure protection |
| SCN9A (rs6746030) | Pain sensitivity | "Ready for microneedling/laser" badge |

### Hair
IRF4 (early graying), TPCN2/ASIP/KITLG (color, sun highlights), TCHH/WNT10A/PRSS53 (texture, thickness), SRD5A2, CYP19A1 and AR loci (DHT sensitivity), FGF5 (growth-phase length), VEGFA (scalp circulation), CAT (hair oxidative stress), plus TMPRSS6 (iron). Output: ferritin 70-100 target, pumpkin seed oil, scalp needling schedule, lysine/iron synergy.

### Fitness and body
ACTN3 (fast-twitch power, so heavy 8-10 rep glute work), GDF5 and COL5A1 (joint flexibility/ligament laxity, so low-impact cardio, no concrete running), PPARGC1A (mitochondrial response to Zone 2), WHR loci LYPLAL1, RSPO3, VEGFA, GRB14 (fat distribution), OPRM1 (endorphin response to exercise, also pain-drug note), NOS3 (circulation, cold hands), FTO and GLP1R (appetite and drug response). Cycle-syncing advice came from ESR1, CYP19A1, FSHR and CYP1B1.

### Sleep and circadian
CLOCK (evening chronotype, so morning light before 9), PER2/PER3/CRY1 (panel), MTNR1B (melatonin receptor, late-night glucose), ADA and ADORA2A (sleep pressure, caffeine anxiety, needs 7.5-8.5 h), CLU/PICALM (brain clearance in deep sleep). Output: magnesium timing, "10-3-2-1-0" style sleep protocol, caffeine cutoff.

### Mind, mood and stress
COMT (rs4680) and the dopamine/norepinephrine cluster (DRD2/ANKK1, DRD4, SLC6A3, DBH, ADRA2A, SNAP25, ADGRL3), BDNF (rs6265), serotonin (HTR1A, HTR2A, TPH2), GABA (GABRA2, GAD1), FKBP5, NR3C1, NPY (stress resilience), OXTR, OPRM1, MAOA, FAAH, CHRM2/GRIN2B (cognition), KIBRA (memory), CACNA1C. Output: interest-driven focus framing, short assembly meals, creatine/Lion's Mane/theanine, cold finish to shower, exercise as BDNF lever.

### Hormones and cycle
ESR1, ESR2, CYP19A1 (aromatase), CYP1B1 (estrogen clearance), COMT, FSHR, FSHB, MCM8 (ovarian reserve), LHCGR, DENND1A, THADA, INSR, LEPR (PCOS/ovulation tendencies), SHBG. AURA had a "Period Cycle Decoder" explaining short bleeds and skipped cycles with a reassurance banner first, then four fixes (iron, fats, protein/inositol, no crash dieting).

### Longevity, cardio, thyroid, immune, pharmacogenomics
APOE (via rs429358/rs7412 and proxies), CLU, BIN1, PICALM, ABCA7, CD33, TREM2, SORL1, TOMM40, KLOTHO (dementia/brain longevity); FOXO3, SIRT1, IL6, TNF; 9p21, LPA, F5, F2, CETP, PCSK9; TERT/TERC/OBFC1/NAF1/ACYP2 (telomeres); DIO1/DIO2/FOXE1/PDE8B (thyroid conversion); PTPN22, CTLA4, STAT4, IL23R, NOD2 (autoimmune/gut); CYP2C19, CYP2C9, SLCO1B1, NAT2, OPRM1 (drug response: PPIs, SSRIs, statins, opioids).

### Ancestry and traits
SLC24A5, SLC45A2, EDAR, ACKR1 for admixture, HERC2/OCA2 (eye), TYR, TYRP1, MC1R (see skin), craniofacial markers PAX3, GLI3, TP63, COL17A1; heterozygosity and runs of homozygosity (parental relatedness). Regional percentages and ancient-origin shares were presented as storytelling. These are the least rigorous parts.

## 3. UI patterns for presenting DNA

- **Tab hub per domain** with a "domain card" listing the key genes and a button "Open specialized guide" that deep-links to the matching tab. Objective facts first, protocols second.
- **Gene fact row**: gene symbol, rsID in mono font, one-line plain fact. Also shown as a table (gene, rsID, status, impact) inside Q&A answers.
- **"In simple words" + "Fix" pairs**: every finding has a plain-language explanation and an immediate action (rule, supplement, product, routine).
- **Q&A cards** ("Why do I get X?"): question, verdict banner, risk level, "what this feels like" bullets, key genotype table, action plan.
- **Traffic-light overview** (green protected, amber actionable) with genes, plain explanation and fix; strengths vs sensitivities in two columns.
- **Badges**: short pill labels such as "VEGETARIAN SKIN & EYE ALERT", "DNA #1 ESSENTIAL", "Microneedling Ready", plus a severity field (high / medium) and colors per domain.
- **Gene tags on everything actionable**: meals, supplements, skincare nights and daily checklist items carry a chip like "Lactose-Free (LCT)" or "Fixes BCMO1", so the gene-to-action link is visible everywhere.
- **Reassurance-first** copy for scary topics (kidney, dementia, periods): "good news first", then the specific trait.
- **Warning cards** with severity (critical / warning / danger) in routine audits (e.g. never layer two actives, pause actives before a procedure).
- **DNA-adjusted lab targets**: standard range vs "optimal for you" with a "DNA alert" reason.
- **Interactive tools**: macro calculator, peptide dose calculator, skin-cycle night selector, energy mode that filters the day's tasks, water/protein counters, 30-day completion calendar.
- **Privacy/trust strip**: "100% local offline processing" and a "not a diagnosis" footer.
- Visual style: dark slate glass panels, rounded-3xl cards, rose/emerald/amber/indigo accents, Nunito rounded type, lucide icons, light/dark toggle.

Weaknesses to avoid: giant walls of text, genotypes hard-coded in UI strings, the same marker repeated in five files, internally inconsistent values (a few genes quoted with different genotypes in different tabs), no evidence level, heavy claims ("rare 3x endorphin", face shape, "4 years younger telomeres") that go beyond the evidence, and a runtime DOM-translation hack for Croatian.

## 4. Ideas to adopt in WellBee

| # | Idea | WellBee module | Recommendation |
|---|---|---|---|
| 1 | Offline DNA parser (local file, fixed rsID panel, sanity stats like X heterozygosity) | DNA profile / import | Adopt. Keep it offline; output a typed profile JSON stored outside the repo. Use a curated panel instead of 330 rsIDs. |
| 2 | One central marker registry (gene, rsID, allele meaning, effect, domain tags, evidence level) with each module reading from it | DNA core, all modules | Adopt. This is the "everything is connected" backbone and fixes AURA's duplicate/inconsistent data. |
| 3 | Gene chips on every recommendation (meal, supplement, workout, skin step) that open a "why" panel | All modules, shared UI kit | Adopt. Core pattern. |
| 4 | "Why" panel: plain explanation, genotype table, action, source/evidence | UI kit, DNA module | Adopt, add an evidence badge (strong, moderate, preliminary) and hide genotypes behind a toggle. |
| 5 | Traffic-light overview (green/amber) and strengths vs sensitivities | DNA home / dashboard | Adopt. Add a neutral state for unknown or not-genotyped markers. |
| 6 | Domain hub cards with deep links to modules | DNA home / navigation | Adopt. |
| 7 | Q&A answer cards ("Why do I have X?") with verdict, bullets, table, action plan | DNA module | Adapt. Keep a few cards only for topics she actually asks about. Disease-risk verdicts follow idea 23 (shown openly with caveats and evidence level). |
| 8 | Lactose, FTO satiety/protein, BCMO1, PEMT choline, TMPRSS6 iron, B12 (TCN2/MTRR/FUT2), FADS omega-3, VDR/vitamin D, oxalate/CASR kidney rule, histamine/DAO | Nutrition and Supplements | Adopt. These are exactly the vegetarian-relevant rules. Treat kidney and histamine as "be careful" hints. |
| 9 | Meal cards tagged with the genes they satisfy and quick-assembly constraint | Nutrition | Adopt. Make the filter (lactose-free, low oxalate, high choline) automatic from the profile. |
| 10 | Supplement card: dose, timing, interaction, gene rationale, importance badge, 4-window timing schedule | Supplements | Adopt. Add conflict checking (iron vs coffee/calcium) and a "check with doctor" note. |
| 11 | DNA-adjusted lab targets (ferritin, vitamin D, B12, cystatin C) | Supplements / Health log | Adapt. Show "what to ask your doctor", never auto-dose. |
| 12 | Caffeine cutoff from CYP1A2/ADORA2A, chronotype from CLOCK/PER, MTNR1B late-night eating, evening wind-down | Sleep | Adopt. Drives cutoff time and a bedtime window. |
| 13 | Skin cycling (4-night loop), routine audit warnings, under-eye care, pre/post-procedure pause rules | Skin | Adopt, with the loop tied to cycle phase (azelaic in luteal week). |
| 14 | Hormone-linked pore/jawline advice from CYP1B1, OVOL1, TGFB2 | Skin and Cycle | Adapt. Keep as phase-based hints, not diagnoses. |
| 15 | Fitness rules from ACTN3 (power vs endurance bias), GDF5/COL5A1 (joint-friendly cardio), PPARGC1A, WHR loci | Fitness | Adapt. ACTN3/GDF5 as soft preferences; skip body-shape prediction. |
| 16 | Cycle syncing: strength in follicular, deload/Pilates in luteal, extra iron/sulforaphane foods | Cycle and Fitness | Adopt. Wire to the cycle tracker so all modules read the same phase. |
| 17 | Period Cycle Decoder with reassurance-first banner and four fixes (iron, fats, protein/inositol, no crash dieting) | Cycle | Adapt. Present as general education; any irregularity prompt points to a doctor. |
| 18 | Habit checklist where each item carries its gene reason and time-of-day | Daily plan / Tracker | Adopt. Plus "energy mode" (low/normal/high) that filters tasks. |
| 19 | Macro calculator with DNA protein factor | Nutrition / Fitness | Adopt (simple Mifflin-based), protein target from FTO, with healthy guardrails. |
| 20 | Dopamine/focus, BDNF, stress-resilience markers and nootropic stack | Mind / Mood | Adapt. Keep exercise, sleep and caffeine tips; skip personality typing and ADHD-style labels. |
| 21 | Pharmacogenomics (CYP2C19, CYP2C9, SLCO1B1, NAT2, OPRM1) as a "tell your doctor" card | DNA / Health | Adapt. Informational only, with a printable summary. |
| 22 | Telomere/longevity and peptides (GLP-1, retatrutide, GHK-Cu, BPC-157) | Longevity | Skip peptides (unapproved/unsafe drugs, dosing calculators are risky). Telomere/antioxidant: adapt as a small card (selenium, omega-3). |
| 23 | Dementia/APOE, clotting, autoimmune, kidney-disease verdicts | DNA / Health | Adopt. Shown openly on the DNA screen with no opt-in gate. Each marker gets clear caveats ("not a diagnosis, confirm with a doctor"), an evidence level (strong / moderate / preliminary) and sources. |
| 24 | Ancestry percentages, ancient-origin stories, face/eye/hair/body "looks" prediction | DNA fun facts | Skip (low rigor). A single optional "fun traits" card (taste, cilantro, eye color) is fine. |
| 25 | Evidence badge and "not a diagnosis" footer, offline-only trust strip | UI kit, all modules | Adopt. Mandatory. |
| 26 | Bilingual EN/HR | App shell | Adapt. Use a proper i18n key file, not DOM translation. Croatian (HR) is in scope (decided 2026-11-08): the app is EN and HR, switchable, using i18next resource files. |
| 27 | Product shopping list (Croatian stores), product image lightbox, personal inventory | Shopping / Inventory | Adapt later. Useful for supplements and groceries; a data upkeep burden, so low priority. |
| 28 | Interactive peptide dose calculator | none | Skip. |

### Modeling notes for the registry (idea 2)
Each marker entry should hold: `gene`, `rsid`, `effectAllele`, a map from genotype to a status (normal / variant / unknown), `domains` (nutrition, supplements, skin, fitness, sleep, cycle, mind), `effect` text, `actions` (rule ids the modules consume), `evidence` (strong / moderate / preliminary), and `source`. The user's actual genotypes are stored separately in the offline profile, so docs and code stay genotype-free. Multi-SNP calls (APOE, MTHFR combined, TAS2R38 haplotype) need a small resolver. Missing markers must degrade to "not tested", since the chip does not cover every rsID.
