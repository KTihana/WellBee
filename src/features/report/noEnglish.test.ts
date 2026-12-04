/**
 * Language guard for the doctor report: the sample report is built in Croatian (and English) from the seeded sample data, before PDF rendering,
 * and fails when English words appear in the Croatian text (or Croatian words / letters in the English text).
 * English = common English words plus every English UI word that the Croatian UI does not use. Genuine international terms and names are allowed.
 */
import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { Block } from '../../lib/pdf/model.ts';

void webcrypto;
vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }); // i18n touches `document` at import
const { importAesKey } = await import('../../lib/crypto/aead.ts');
const { randomBytes } = await import('../../lib/crypto/bytes.ts');
const { deleteDatabase } = await import('../../lib/db/database.ts');
const { repos } = await import('../../lib/db/repos.ts');
const { session } = await import('../../lib/db/session.ts');
const { seedSample, reseedSample } = await import('../../lib/sample/seed.ts');
const { default: i18n } = await import('../../i18n');
const { buildReportDoc } = await import('./reportDoc.ts');
const { defaultInclude, AREAS } = await import('./areas.ts');
const { cycleHistory } = await import('../../lib/cycle-history.ts');
const { buildModel } = await import('../../lib/cycle.ts');
const { trackerSections, trackerSummary } = await import('../../lib/trackersReport.ts');
await import('../health/strings.ts');
await import('../teeth/strings.ts');
const { teethForReport } = await import('../../lib/teeth.ts');
const { teethRecords } = await import('../../lib/teethData.ts');
const { teethSections, teethSummary } = await import('../../lib/teethReport.ts');

const TODAY = '2026-11-13';
/** International terms, units, abbreviations and names that are the same in both languages. */
const ALLOW = new Set(['spf', 'ldl', 'hdl', 'tsh', 'crp', 'hba1c', 'phq', 'gad', 'acc', 'aha', 'ada', 'dna', 'lh', 'bpm', 'mmhg', 'mmol', 'kcal', 'cm', 'mm', 'kg', 'min', 'ml', 'mg', 'mcg', 'iu', 'pap', 'wellbee', 'horvat', 'retatrutide', 'ibuprofen', 'paracetamol', 'amoxicillin', 'amoksicilin', 'niacinamide', 'niacinamid', 'aha', 'bha', 'vitamin', 'poliklinika', 'sample', 'uzorak', 'b12', 'd3', 'kcal', 'id', 'ok', 'tv', 'gp', 'hr', 'en', 'medicine', 'ij']);
const STOP = ['the', 'and', 'with', 'for', 'from', 'you', 'your', 'was', 'are', 'not', 'this', 'that', 'have', 'has', 'had', 'been', 'when', 'what', 'which', 'only', 'all', 'any', 'one', 'two', 'per', 'day', 'days', 'week', 'weeks', 'month', 'months', 'year', 'years', 'time', 'times', 'about', 'after', 'before', 'over', 'under', 'than', 'into', 'out', 'off', 'up', 'down', 'no', 'yes', 'is', 'it', 'its', 'of', 'to', 'in', 'on', 'at', 'by', 'or', 'as', 'my', 'me', 'we', 'he', 'she', 'they', 'them', 'doctor', 'report', 'blood', 'pressure', 'sleep', 'weight', 'summary', 'medicines', 'supplements', 'cycle', 'period', 'pain', 'headache', 'cramps', 'diet', 'allergies', 'last', 'next', 'first', 'good', 'range', 'should', 'keep', 'taking', 'iron', 'ferritin', 'summer', 'normal', 'findings', 'small', 'filling', 'lower', 'left', 'mild', 'hormonal', 'acne', 'advised', 'throat', 'infection', 'daily', 'thin', 'layer', 'evening', 'morning', 'long', 'felt', 'slept', 'badly', 'proud', 'routine', 'walk', 'talk', 'mum', 'work', 'writing', 'down', 'helps', 'lighter', 'feeling', 'peanuts', 'penicillin', 'mushrooms', 'gentle', 'cleanser', 'moisturiser', 'shampoo', 'mask', 'repair', 'serum', 'strength', 'oatmeal', 'yoghurt', 'eggs', 'toast', 'lentil', 'soup', 'chickpea', 'salad', 'pasta', 'tomato', 'cheese', 'tofu', 'rice', 'apple', 'almonds', 'bean', 'stew', 'omelette', 'vegetable', 'berries', 'honey', 'milk', 'greek', 'scrambled', 'cottage', 'cucumber', 'spinach', 'wisdom', 'tooth', 'removal', 'family', 'father', 'mother', 'hypothyroidism', 'high', 'dentist', 'gynaecologist', 'dermatologist', 'tetanus', 'mixed', 'water', 'fridge'];

const words = (s: string): string[] => (s.toLowerCase().match(/[a-zčćšđž0-9]+/g) ?? []).filter((w) => w.length >= 2 && !/^\d/.test(w));
const flat = (o: unknown, out: Record<string, string> = {}, p = ''): Record<string, string> => { if (typeof o === 'string') out[p] = o; else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flat(v, out, p ? `${p}.${k}` : k); return out; };
const textOf = (blocks: Block[], extra: string[] = []): string => [...extra, ...blocks.flatMap((b): string[] => {
  switch (b.t) {
    case 'h2': case 'h3': case 'p': return [b.text];
    case 'list': return b.items;
    case 'kv': return b.rows.flat();
    case 'table': return [...b.cols.map((c) => c.label), ...b.rows.flat().map((c) => (typeof c === 'string' ? c : c.text)), ...(b.note ? [b.note] : [])];
    case 'chart': return [b.chart.title, b.chart.unit, b.chart.xFirst, b.chart.xLast, ...b.chart.series.map((s) => s.label), b.chart.band?.label ?? ''];
    default: return [];
  }
})].join('\n');

async function reportText(lang: 'en' | 'hr'): Promise<string> {
  await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32)));
  // seeded in English first, then the language is switched: the sample database is wiped and seeded again in the new language
  await seedSample(TODAY, undefined, lang === 'hr' ? 'en' : 'hr');
  await reseedSample(TODAY, lang);
  const R = repos, all = async <T,>(r: { all(): Promise<T[]> }) => r.all();
  const periods = await all(R.periods), cycleDays = await all(R.cycleDays), profile = await R.profile.getMain();
  const model = buildModel(periods.map((p) => ({ start: p.start, end: p.end })), TODAY, {});
  const readings = await all(R.homeReadings), health = await all(R.healthLog), history = await all(R.medicalHistory), visits = await all(R.visitPrep), body = await all(R.bodyLog);
  const range = { from: '2000-01-01', to: TODAY };
  const trackers = { health, history, visits, readings };
  const t = i18n.getFixedT(lang) as never;
  const teeth = teethForReport(range, teethRecords(await all(R.teethLog), await all(R.checkups)));
  const include = Object.fromEntries(AREAS.map((a) => [a.id, true])) as ReturnType<typeof defaultInclude>;
  const doc = buildReportDoc({
    today: TODAY, range, profile, treatments: await all(R.treatments), supplements: await all(R.supplements), labs: await all(R.labs), readings, cycles: cycleHistory(model, cycleDays), cycleDays,
    checkups: await all(R.checkups), sleep: await all(R.sleepLog), mood: await all(R.moodLog), screenings: await all(R.screenings), body, changes: await all(R.changes), food: await all(R.foodLog),
    water: await all(R.waterLog), activity: await all(R.activityLog), workouts: await all(R.workouts), habits: await all(R.habitLog), vent: await all(R.ventLog),
    skinShelf: await all(R.skinShelf), skinLog: await all(R.skinLog), hairShelf: await all(R.hairShelf), hairLog: await all(R.hairLog),
    questions: visits.filter((v) => v.kind === 'question').map((v) => (v as { text: string }).text),
    extra: [...trackerSections(trackers as never, range, t, lang), { id: 'teeth', blocks: teethSections(teeth, t, lang) }], extraSummary: [...trackerSummary(trackers as never, range, include, t, lang, body as never), ...teethSummary({ ...teeth, bleeding: { ...teeth.bleeding, persistent: true } }, include, t)],
  } as never, include, t, lang);
  return textOf(doc.blocks, [doc.title, ...doc.lines, doc.footer, doc.runningTitle]);
}

describe('the sample doctor report has no English in Croatian (and no Croatian in English)', () => {
  const en = flat(i18n.getResourceBundle('en', 'translation')), hr = flat(i18n.getResourceBundle('hr', 'translation'));
  const hrWords = new Set(Object.values(hr).flatMap(words)), enWords = new Set(Object.values(en).flatMap(words));
  // English UI words that Croatian never uses, plus common English words
  const englishOnly = new Set([...enWords].filter((w) => !hrWords.has(w) && !ALLOW.has(w)));
  for (const w of STOP) if (!ALLOW.has(w)) englishOnly.add(w);
  for (const w of hrWords) if (ALLOW.has(w)) englishOnly.delete(w);
  const croatianOnly = new Set([...hrWords].filter((w) => !enWords.has(w) && !ALLOW.has(w)));

  it('Croatian report', async () => {
    const txt = await reportText('hr');
    expect(txt).toContain('Vegetarijanska'); // the sample's default diet
    const found = [...new Set(words(txt))].filter((w) => englishOnly.has(w) && !hrWords.has(w));
    for (const w of found) console.log('EN-IN-HR', w, '|', txt.split('\n').filter((l) => words(l).includes(w)).slice(0, 2).join(' // '));
    expect(found, `English words in the Croatian report: ${found.join(', ')}`).toEqual([]);
  }, 120_000);

  it('English report', async () => {
    const txt = await reportText('en');
    expect(txt).toContain('Vegetarian');
    expect(txt.match(/[čćšđž]/gi) ?? [], 'Croatian letters in the English report').toEqual([]);
    const found = [...new Set(words(txt))].filter((w) => croatianOnly.has(w) && !enWords.has(w));
    expect(found, `Croatian words in the English report: ${found.join(', ')}`).toEqual([]);
  }, 120_000);
});
