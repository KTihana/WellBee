import type { LabReport } from '../db/entities.ts';

/**
 * Common blood tests, one list for the Labs page. Units are the ones Croatian labs print (SI). Ranges are typical adult female
 * ranges from the named public source and are shown as "usual range", never as a diagnosis; the lab's own printed range wins.
 */
export interface LabTest {
  id: string;
  en: string;
  hr: string;
  /** shorter names for the picker grid (optional) */
  short?: { en: string; hr: string };
  unit: string;
  /** usual range (either end may be open) */
  low?: number;
  high?: number;
  /** decimals to show / step */
  dp: number;
  source: string;
  sourceUrl: string;
  /** DNA `labs.watch` values that point at this test (Why? shows the markers behind them) */
  watch: string[];
}

const ML = 'MedlinePlus';
export const LAB_TESTS: LabTest[] = [
  { id: 'ferritin', en: 'Ferritin', hr: 'Feritin', unit: 'µg/L', low: 12, high: 150, dp: 0, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/ferritin-blood-test/', watch: ['ferritin', 'ferritin_transferrin_saturation'] },
  { id: 'vitamin_d', en: 'Vitamin D', hr: 'Vitamin D', unit: 'nmol/L', low: 50, high: 125, dp: 0, source: 'NIH Office of Dietary Supplements', sourceUrl: 'https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/', watch: ['vitamin_d_25oh'] },
  { id: 'b12', en: 'Vitamin B12', hr: 'Vitamin B12', unit: 'pmol/L', low: 148, high: 664, dp: 0, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/vitamin-b12-level/', watch: ['b12_serum_or_holotc', 'b12_functional_marker_mma_optional'] },
  { id: 'tsh', en: 'TSH', hr: 'TSH', unit: 'mIU/L', low: 0.4, high: 4, dp: 2, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/tsh-thyroid-stimulating-hormone-test/', watch: ['tsh', 'tsh_and_thyroid_antibodies_if_symptoms'] },
  { id: 'hba1c', en: 'HbA1c', hr: 'HbA1c', unit: '%', high: 5.6, dp: 1, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/hemoglobin-a1c-hba1c-test/', watch: ['hba1c_fasting_glucose', 'fasting_glucose_hba1c'] },
  { id: 'glucose', en: 'Fasting glucose', hr: 'Glukoza natašte', short: { en: 'Glucose', hr: 'Glukoza' }, unit: 'mmol/L', low: 3.9, high: 5.5, dp: 1, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/blood-glucose-test/', watch: ['fasting_glucose', 'hba1c_fasting_glucose', 'fasting_glucose_hba1c'] },
  { id: 'iron', en: 'Iron', hr: 'Željezo', unit: 'µmol/L', low: 11, high: 30, dp: 1, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/iron-tests/', watch: ['ferritin_transferrin_saturation'] },
  { id: 'hemoglobin', en: 'Haemoglobin', hr: 'Hemoglobin', unit: 'g/L', low: 120, high: 155, dp: 0, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/hemoglobin-test/', watch: [] },
  { id: 'crp', en: 'CRP', hr: 'CRP', unit: 'mg/L', high: 10, dp: 1, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/c-reactive-protein-crp-test/', watch: ['hs_crp', 'hscrp'] },
  { id: 'cholesterol', en: 'Total cholesterol', hr: 'Ukupni kolesterol', short: { en: 'Cholesterol', hr: 'Kolesterol' }, unit: 'mmol/L', high: 5.2, dp: 1, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/cholesterol-levels/', watch: ['ldl_apob_lipids', 'ldl_lipid_panel', 'ldl_cholesterol'] },
  { id: 'ldl', en: 'LDL cholesterol', hr: 'LDL kolesterol', short: { en: 'LDL', hr: 'LDL' }, unit: 'mmol/L', high: 3.4, dp: 1, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/cholesterol-levels/', watch: ['ldl_apob_lipids', 'ldl_lipid_panel', 'ldl_cholesterol'] },
  { id: 'hdl', en: 'HDL cholesterol', hr: 'HDL kolesterol', short: { en: 'HDL', hr: 'HDL' }, unit: 'mmol/L', low: 1, dp: 1, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/cholesterol-levels/', watch: [] },
  { id: 'triglycerides', en: 'Triglycerides', hr: 'Trigliceridi', unit: 'mmol/L', high: 1.7, dp: 1, source: ML, sourceUrl: 'https://medlineplus.gov/lab-tests/triglycerides-test/', watch: ['triglycerides', 'triglycerides_lipids', 'triglycerides_lipid_panel'] },
];

export const labTest = (id: string): LabTest | undefined => LAB_TESTS.find((t) => t.id === id);
export const labShort = (t: LabTest, lang: string): string => (t.short ? t.short[lang === 'hr' ? 'hr' : 'en'] : labName(t, lang));
export const labName = (t: LabTest, lang: string): string => (lang === 'hr' ? t.hr : t.en);

export type LabFlag = 'low' | 'high' | 'normal';
/** Where a value sits against the usual range. */
export function flagOf(t: Pick<LabTest, 'low' | 'high'>, value: number): LabFlag {
  if (t.low !== undefined && value < t.low) return 'low';
  if (t.high !== undefined && value > t.high) return 'high';
  return 'normal';
}

/** "12–150 µg/L", "under 5.6 %", "at least 1 mmol/L" (words come from the caller so EN/HR stay in strings). */
export function rangeParts(t: Pick<LabTest, 'low' | 'high' | 'dp'>): { kind: 'between' | 'under' | 'atLeast'; low?: string; high?: string } {
  const f = (n: number) => n.toFixed(t.dp);
  if (t.low !== undefined && t.high !== undefined) return { kind: 'between', low: f(t.low), high: f(t.high) };
  if (t.high !== undefined) return { kind: 'under', high: f(t.high) };
  return { kind: 'atLeast', low: f(t.low ?? 0) };
}

export interface LabPoint { reportId: string; date: string; value: number; unit: string }
/** One test's results, oldest first (several in one day keep their order of entry). */
export function seriesFor(reports: Pick<LabReport, 'id' | 'date' | 'results' | 'createdAt'>[], analyte: string): LabPoint[] {
  return reports
    .flatMap((r) => r.results.filter((x) => x.analyte === analyte).map((x) => ({ reportId: r.id, date: r.date, value: x.value, unit: x.unit, at: r.createdAt })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at))
    .map(({ at: _at, ...p }) => p);
}

/** Parse what was typed ("5,4" or "5.4"); null when it is not a usable number. */
export function parseValue(s: string): number | null {
  const n = Number(s.trim().replace(',', '.'));
  return s.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
}

/** Change from the previous result: 'up' | 'down' | 'same' (rounded to the test's decimals). */
export function trendOf(points: Pick<LabPoint, 'value'>[], dp: number): 'up' | 'down' | 'same' | null {
  if (points.length < 2) return null;
  const k = 10 ** dp;
  const a = Math.round(points[points.length - 2].value * k), b = Math.round(points[points.length - 1].value * k);
  return b > a ? 'up' : b < a ? 'down' : 'same';
}
