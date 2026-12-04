/**
 * Retatrutide guide: the folds, their statements and the sources behind each one. Every statement in guideStrings.ts (`pept.guide.<fold>.<key>`) cites the
 * numbers in `src`. Sources were opened on CHECKED. Anything that could not be verified from a primary or official page is left out (see docs/peptides-sources.md).
 */
export const CHECKED = '2026-11-13';
export interface GuideSource { n: number; label: string; url: string }
export const SOURCES: GuideSource[] = [
  { n: 1, label: 'Eli Lilly press release, 23 Jul 2026: retatrutide in two more phase 3 trials (TRIUMPH-2, TRIUMPH-3)', url: 'https://www.biospace.com/press-releases/lillys-triple-agonist-retatrutide-successful-in-two-additional-phase-3-obesity-trials-delivering-significant-improvements-in-weight-and-a1c' },
  { n: 2, label: 'Eli Lilly press release, 21 May 2026: TRIUMPH-1 phase 3 results', url: 'https://www.biospace.com/press-releases/lillys-triple-agonist-retatrutide-delivered-powerful-weight-loss-in-pivotal-phase-3-obesity-trial' },
  { n: 3, label: 'ClinicalTrials.gov NCT04881760: phase 2 obesity trial (arms and eligibility)', url: 'https://clinicaltrials.gov/api/v2/studies/NCT04881760' },
  { n: 4, label: 'Jastreboff et al., NEJM 2023;389:514-526, DOI 10.1056/NEJMoa2301972 (abstract via Europe PMC)', url: 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=EXT_ID:37366315&resultType=core&format=json' },
  { n: 5, label: 'ClinicalTrials.gov NCT05929066: TRIUMPH-1 (eligibility)', url: 'https://clinicaltrials.gov/api/v2/studies/NCT05929066' },
  { n: 6, label: 'ZEPBOUND (tirzepatide) US prescribing information and medication guide, DailyMed, v40 (28 Aug 2026)', url: 'https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/487cd7e7-434c-4925-99fa-aa80b1cc776b.xml' },
  { n: 7, label: 'WEGOVY (semaglutide) US prescribing information and medication guide, DailyMed', url: 'https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/ee06186f-2aa3-4990-a760-757579d8f77b.xml' },
  { n: 8, label: 'MHRA, 24 Oct 2025: illicit weight-loss medicine production facility seized', url: 'https://www.gov.uk/government/news/mhra-smashes-majorillicitweight-loss-medicine-production-facility-in-record-seizure' },
  { n: 9, label: 'FDA warning letter to Gram Peptides, 31 Mar 2026', url: 'https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/gram-peptides-721806-03312026' },
  { n: 10, label: 'FDA warning letter to TXP Innovations (Tex Peptides), 24 Aug 2026', url: 'https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/txp-innovations-llc-dba-tex-peptides-735067-08242026' },
  { n: 11, label: 'Lilly Medical: dysesthesia in the retatrutide TRIUMPH trials', url: 'https://medical.lilly.com/us/products/answers/was-dysesthesia-reported-as-an-adverse-event-in-the-retatrutide-triumph-trials-in-patients-with-overweight-or-obesity-387925' },
  { n: 12, label: 'ClinicalTrials.gov NCT07629401: retatrutide expanded access', url: 'https://clinicaltrials.gov/api/v2/studies/NCT07629401' },
  { n: 13, label: 'Eli Lilly press release, 19 Mar 2026: TRANSCEND-T2D-1 phase 3 results', url: 'https://www.biospace.com/press-releases/lillys-triple-agonist-retatrutide-demonstrated-significant-reductions-in-a1c-and-weight-in-first-phase-3-trial-for-treatment-of-type-2-diabetes' },
  { n: 14, label: 'Schnitzer et al., NEJM, online 8 Nov 2026: retatrutide in knee osteoarthritis pain (TRIUMPH-4), DOI 10.1056/NEJMoa2610676', url: 'https://doi.org/10.1056/NEJMoa2610676' },
  { n: 15, label: 'Retatrutide for treatment of obesity (TRIUMPH-1), NEJM, online 29 Sep 2026, DOI 10.1056/NEJMoa2604169 (abstract)', url: 'https://doi.org/10.1056/NEJMoa2604169' },
  { n: 16, label: 'Jastreboff et al., NEJM 2023: supplementary appendix (heart rate, discontinuation tables)', url: 'https://doi.org/10.1056/NEJMoa2301972' },
  { n: 17, label: 'OZEMPIC (semaglutide) US prescribing information, DailyMed', url: 'https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=adec4fd2-6858-4c99-91d4-531f5f2a2d79' },
  { n: 18, label: 'FDA alert: dosing errors with compounded injectable semaglutide (26 Jul 2024)', url: 'https://www.fda.gov/drugs/human-drug-compounding/fda-alerts-health-care-providers-compounders-and-patients-dosing-errors-associated-compounded' },
  { n: 19, label: 'FDA: concerns with unapproved GLP-1 drugs used for weight loss (content current 1 Oct 2026)', url: 'https://www.fda.gov/drugs/drug-alerts-and-statements/fdas-concerns-unapproved-glp-1-drugs-used-weight-loss' },
  { n: 20, label: 'MHRA press release, 15 Oct 2026: counterfeit weight-loss pens seized', url: 'https://www.gov.uk/government/news/counterfeit-weight-loss-pens-worth-2-million-seized-by-mhra-and-west-mids-police' },
  { n: 21, label: 'EMA: applications for new human medicines under evaluation, November 2026', url: 'https://www.ema.europa.eu/en/documents/report/applications-new-human-medicines-under-evaluation-november-2026_en.xlsx' },
  { n: 22, label: 'FDA warning letter to Peak Performance Peptides, 24 Aug 2026', url: 'https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/peak-performance-peptides-735127-08242026' },
  { n: 23, label: 'EMA: paediatric investigation plan for retatrutide, EMEA-003258-PIP02-23 (decision P/0336/2024)', url: 'https://www.ema.europa.eu/en/medicines/human/paediatric-investigation-plans/emea-003258-pip02-23' },
  { n: 24, label: 'EU Clinical Trials Information System: TRIUMPH-1, 2023-503657-35-00', url: 'https://ctis.eu/trial/2023-503657-35-00' },
  { n: 25, label: 'EU Clinical Trials Information System: SYNERGY-Outcomes, 2025-522674-36-00', url: 'https://www.ctis.eu/trial/2025-522674-36-00' },
  { n: 26, label: 'EMA: buying medicines online', url: 'https://www.ema.europa.eu/en/human-regulatory-overview/public-health-threats/falsified-medicines-overview/buying-medicines-online' },
  { n: 27, label: 'GOV.UK, 24 Jul 2026: no summer shortcut for safe weight loss (MHRA)', url: 'https://www.gov.uk/government/news/no-summer-shortcut-for-safe-weight-loss' },
];
export interface GuideTable { id: string; /** caption key under pept.guide.tbl (optional) */ cap?: string; capMg?: number; head: string[]; rows: string[][]; src: number[]; /** text columns (left aligned) instead of numbers */ left?: boolean }
/** Table cells: plain text, or `t:key` for a translated word (pept.guide.tbl.<key>). Decimal points become commas in Croatian. */
export const TABLES: Record<string, GuideTable[]> = {
  trials: [4, 9, 12].map((target) => ({
    id: `t${target}`, cap: 'target', capMg: target, head: ['t:week', 't:dose'], src: [2, 1, 13],
    rows: target === 4 ? [['1–4', '2 mg'], ['5+', '4 mg']] : target === 9 ? [['1–4', '2 mg'], ['5–8', '4 mg'], ['9–12', '6 mg'], ['13+', '9 mg']] : [['1–4', '2 mg'], ['5–8', '4 mg'], ['9–12', '6 mg'], ['13–16', '9 mg'], ['17+', '12 mg']],
  })),
  phase2: [{
    id: 'p2', head: ['t:arm', 't:start', 't:steps', 't:from'], src: [3, 4],
    rows: [['1 mg', '1 mg', '–', '1'], ['4 mg', '2 mg', '4', '5'], ['4 mg', '4 mg', '–', '1'], ['8 mg', '2 mg', '4, 8', '9'], ['8 mg', '4 mg', '8', '5'], ['12 mg', '2 mg', '4, 8, 12', '13']],
  }],
  results: [{
    id: 'tr1', cap: 'triumph1', head: ['', '4 mg', '9 mg', '12 mg', 't:placebo'], src: [2, 15],
    rows: [['t:weight', '−17.6%', '−23.7%', '−25.0%', '−3.9%'], ['t:nausea', '28.6%', '38.4%', '42.4%', '14.8%'], ['t:vomiting', '10.6%', '22.8%', '25.3%', '4.8%'], ['t:diarrhoea', '25.2%', '34.1%', '32.0%', '13.5%'], ['t:constipation', '23.8%', '25.9%', '26.1%', '10.9%'], ['t:skin', '5.1%', '12.3%', '12.5%', '0.9%'], ['t:stopped', '4.1%', '6.9%', '11.3%', '4.9%']],
  }],
  compare: [{
    id: 'cmp', head: ['t:product', 't:startSteps', 't:maintMax'], src: [6, 7, 17, 2], left: true,
    rows: [['Zepbound (tirzepatide)', '2.5 mg\n+2.5 mg ≥4 {wk}', '5, 10, 15 mg\n{max} 15 mg'], ['Wegovy (semaglutide)', '0.25 mg\n0.5, 1, 1.7 mg / 4 {wk}', '1.7 or 2.4 mg\n{max} 7.2 mg'], ['Ozempic (semaglutide)', '0.25 mg\n0.5, 1, 2 mg ≥4 {wk}', '0.5, 1, 2 mg\n{max} 2 mg'], ['t:retaTrials', '2 mg\n4, 6, 9 mg / 4 {wk}', '4, 9, 12 mg\n{max} 12 mg']],
  }],
};
/** Folds in order; each statement key with the sources it cites. `flag` = the "get medical help now" fold. */
export const FOLDS: { id: string; flag?: boolean; items: { k: string; src: number[] }[] }[] = [
  { id: 'status', items: [{ k: 's1', src: [1, 2] }, { k: 's2', src: [21, 1] }, { k: 's3', src: [27] }, { k: 's4', src: [23] }, { k: 's5', src: [24, 25] }, { k: 's6', src: [26] }, { k: 's7', src: [12] }, { k: 's8', src: [1, 2, 15] }] },
  { id: 'what', items: [{ k: 'w1', src: [2, 4] }] },
  { id: 'trials', items: [{ k: 't1', src: [2, 1, 13, 14] }, { k: 't2', src: [] }] },
  { id: 'phase2', items: [{ k: 'a1', src: [3, 4] }] },
  { id: 'results', items: [{ k: 'r1', src: [2, 15] }, { k: 'r2', src: [16, 4] }, { k: 'r3', src: [4, 16] }, { k: 'r4', src: [14, 16] }, { k: 'r5', src: [2, 11] }] },
  { id: 'effects', items: [{ k: 'e1', src: [4, 2] }, { k: 'e5', src: [4, 6, 7] }] },
  { id: 'rules', items: [{ k: 'c0', src: [] }, { k: 'c1', src: [6] }, { k: 'c2', src: [7] }, { k: 'c3', src: [6, 7] }, { k: 'c4', src: [6, 7] }, { k: 'c5', src: [7, 6] }, { k: 'c6', src: [6, 7] }, { k: 'c7', src: [6, 7] }, { k: 'c8', src: [6] }] },
  { id: 'compare', items: [{ k: 'm1', src: [6, 7, 17, 2] }] },
  { id: 'flags', flag: true, items: [{ k: 'r1', src: [6] }, { k: 'r2', src: [6, 7] }, { k: 'r3', src: [6] }, { k: 'r4', src: [6] }, { k: 'r5', src: [6] }] },
  { id: 'who', items: [{ k: 'n1', src: [6, 7] }, { k: 'n2', src: [5, 3] }, { k: 'n3', src: [6] }, { k: 'n4', src: [6] }] },
  { id: 'pregnancy', items: [{ k: 'p1', src: [3] }, { k: 'p2', src: [6, 7] }, { k: 'p3', src: [6] }, { k: 'p4', src: [6] }] },
  { id: 'labs', items: [{ k: 'l1', src: [6, 7] }, { k: 'l2', src: [6] }, { k: 'l3', src: [6, 3] }, { k: 'l4', src: [6] }] },
  { id: 'research', items: [{ k: 'u1', src: [10, 22] }, { k: 'u2', src: [9, 19] }, { k: 'u3', src: [20, 8] }, { k: 'u4', src: [18] }, { k: 'u5', src: [] }, { k: 'u6', src: [2, 12] }] },
];
