import type { DateKey, LabReport, SupplementStackItem } from '../db/entities.ts';
import type { Diet } from '../diet.ts';
import { seriesFor } from '../labs/tests.ts';
import { isOwned } from './stack.ts';

/**
 * "Suggested for you", the supplement part: what her own data supports, nothing else. Pure (no storage, no DOM); the screen reads the data and passes it in.
 * Doses are general ranges from NHS / EFSA (links in `sources`); never a prescription. Nothing is suggested by default: no zinc, magnesium or multivitamin.
 */
export type Need = 'health' | 'routine' | 'nice';
export const NEED_RANK: Record<Need, number> = { health: 0, routine: 1, nice: 2 };

export interface Source { label: string; url: string }
/** One reason line: an i18n key under `forYou.why` and its values. Reasons that come from DNA mention it (key starts with `dna`). */
export interface Reason { key: string; v?: Record<string, string | number> }

export type SuppRecId = 'vitD' | 'b12' | 'omega3' | 'iron' | 'ironTest' | 'folate' | 'iodine' | 'protein' | 'creatine' | `preg:${string}`;
export interface SuppRec {
  id: SuppRecId;
  need: Need;
  /** 'buy' goes on the shopping list; 'note' is advice only (a test to ask for, a flag) */
  kind: 'buy' | 'note';
  reasons: Reason[];
  sources: Source[];
  /** the supplement to put on the list (kind 'buy'): the name in both languages and its slot */
  supp?: { en: string; hr: string; slot: 'morning' | 'food' | 'evening'; priceId?: string };
  /** a note's own text values (a flagged supplement's name) */
  v?: Record<string, string>;
}

const NHS_D = { label: 'NHS: vitamin D', url: 'https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/' };
const EFSA_D = { label: 'EFSA: vitamin D intake', url: 'https://www.efsa.europa.eu/en/efsajournal/pub/4547' };
const NHS_B = { label: 'NHS: vitamin B12', url: 'https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-b/' };
const NHS_FISH = { label: 'NHS: omega-3', url: 'https://www.nhs.uk/live-well/eat-well/food-types/fish-and-shellfish-nutrition/' };
const EFSA_O3 = { label: 'EFSA: EPA and DHA', url: 'https://www.efsa.europa.eu/en/efsajournal/pub/2815' };
const NHS_IRON = { label: 'NHS: iron', url: 'https://www.nhs.uk/conditions/vitamins-and-minerals/iron/' };
const NHS_FOLIC = { label: 'NHS: folic acid', url: 'https://www.nhs.uk/pregnancy/keeping-well/vitamins-supplements-and-nutrition/' };
const NHS_IODINE = { label: 'NHS: iodine', url: 'https://www.nhs.uk/conditions/vitamins-and-minerals/others/' };
const ISSN_CREATINE = { label: 'ISSN position stand: creatine (2017)', url: 'https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0173-z' };
const EFSA_CREATINE = { label: 'EFSA: creatine and physical performance', url: 'https://www.efsa.europa.eu/en/efsajournal/pub/2303' };
const NHS_PROTEIN = { label: 'NHS: protein', url: 'https://www.nhs.uk/live-well/eat-well/food-types/meat-in-your-diet/' };

/** Latest value of a lab test in the unit the app's ranges use (25(OH)D nmol/L, B12 pmol/L, ferritin µg/L); other units are converted. */
export function latestLab(reports: readonly Pick<LabReport, 'id' | 'date' | 'results' | 'createdAt'>[], analyte: 'vitamin_d' | 'b12' | 'ferritin'): number | undefined {
  const last = seriesFor([...reports], analyte).at(-1);
  if (!last) return undefined;
  const u = last.unit.toLowerCase();
  if (analyte === 'vitamin_d' && /ng\s*\/\s*ml/.test(u)) return last.value * 2.496;
  if (analyte === 'b12' && /pg\s*\/\s*ml/.test(u)) return last.value * 0.738;
  if (analyte === 'ferritin' && /pmol/.test(u)) return last.value * 0.4;
  return last.value;
}

/** Autumn to spring where the sun is too weak for vitamin D: Oct–Apr in the north, Apr–Oct in the south; within 35° of the equator never. Default: Croatia. */
export const DEFAULT_LATITUDE = 45.8;
export function lowSunSeason(today: DateKey, latitude: number = DEFAULT_LATITUDE): boolean {
  if (Math.abs(latitude) < 35) return false;
  const m = Number(today.slice(5, 7));
  const north = m >= 10 || m <= 4;
  return latitude >= 0 ? north : m >= 4 && m <= 10;
}

const PLANT_DIETS: readonly Diet[] = ['vegetarian', 'lacto-ovo', 'lacto', 'ovo', 'vegan'];
/** No fish at all (pescatarian and omnivore eat it). */
export const noFish = (d: Diet): boolean => PLANT_DIETS.includes(d);

const NAMES: Record<string, RegExp> = {
  vitD: /vitamin\s*d|\bd3\b|\bd-3\b|kolekalcif|cholecalcif/i,
  b12: /b[\s-]*12|cobalamin|kobalamin/i,
  omega3: /omega|\bepa\b|\bdha\b|alg(ae|a|in)|riblje ulje|fish oil/i,
  iron: /\biron\b|željez|zeljez|ferro|ferrous/i,
  folate: /fol(ic|ate)|folat|folna|prenatal/i,
  iodine: /iodi|\bjod/i,
  creatine: /creatin|kreatin/i,
};
/** Does a name (a stack item or a list entry) mean this supplement? */
export const isSupp = (id: keyof typeof NAMES, name: string): boolean => NAMES[id]!.test(name);

export interface SuppInput {
  today: DateKey;
  /** rounded latitude when her location is known; Croatia otherwise */
  latitude?: number;
  diet: Diet;
  /** has periods (a last period start or a cycle length is known) */
  menstruates: boolean;
  pregnancy: 'off' | 'trying' | 'pregnant';
  /** her profile goals ("strength" makes creatine a nice-to-have) */
  goals?: readonly string[];
  /** her profile says the salt at home is not iodised */
  saltNotIodised?: boolean;
  labs: readonly Pick<LabReport, 'id' | 'date' | 'results' | 'createdAt'>[];
  /** DNA list values (strong or moderate evidence): supplements.suggest, supplements.avoid, labs.watch */
  dna?: { suggest: readonly string[]; avoid: readonly string[]; watch: readonly string[] };
  /** the whole stack, including what ran out */
  stack: readonly Pick<SupplementStackItem, 'id' | 'name' | 'ownedOn' | 'inventoryItemId' | 'ranOutAt' | 'stoppedOn' | 'pregnancySafe'>[];
  /** names open on the shopping list */
  listed: readonly string[];
  /** a peptide (retatrutide) is active */
  peptides: boolean;
  /** "Not for me" ids */
  dismissed?: ReadonlySet<string>;
}

const RAN_OUT_QUIET_DAYS = 30;
const dayDiff = (a: DateKey, b: DateKey) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86400000);
/** Something she ran out of and said "No thanks" to (or listed) is left alone for 30 days. */
export const ranOutRecently = (ranOutAt: DateKey | undefined, today: DateKey): boolean => !!ranOutAt && dayDiff(today, ranOutAt) < RAN_OUT_QUIET_DAYS;

const PREG_UNSAFE = /hericium|lion'?s\s*mane|lavlja\s*griva/i;

export function supplementRecs(i: SuppInput): SuppRec[] {
  const out: SuppRec[] = [];
  const dna = i.dna ?? { suggest: [], avoid: [], watch: [] };
  const has = (id: keyof typeof NAMES) => i.stack.some((s) => !s.stoppedOn && isOwned(s) && isSupp(id, s.name)) || i.listed.some((n) => isSupp(id, n));
  const recent = (id: keyof typeof NAMES) => i.stack.some((s) => s.ranOutAt && isSupp(id, s.name) && ranOutRecently(s.ranOutAt, i.today));
  const skip = (id: SuppRecId, nameId: keyof typeof NAMES) => i.dismissed?.has(id) || has(nameId) || recent(nameId);
  const vitD = latestLab(i.labs, 'vitamin_d'), b12 = latestLab(i.labs, 'b12'), ferritin = latestLab(i.labs, 'ferritin');

  // Vitamin D3: a low lab (any season), or no lab and the low-sun months
  if (!skip('vitD', 'vitD')) {
    const reasons: Reason[] = [];
    let go = false;
    if (vitD !== undefined) { if (vitD < 50) { go = true; reasons.push({ key: 'dLow', v: { n: Math.round(vitD) } }); } }
    else if (lowSunSeason(i.today, i.latitude)) { go = true; reasons.push({ key: 'dWinter' }); }
    if (go) {
      if (dna.watch.some((w) => /vitamin_d/.test(w))) reasons.push({ key: 'dnaD' });
      if (vitD !== undefined) reasons.push({ key: 'dDoctor' });
      out.push({ id: 'vitD', need: 'health', kind: 'buy', reasons, sources: [NHS_D, EFSA_D], supp: { en: 'Vitamin D3', hr: 'Vitamin D3', slot: 'food' } });
    }
  }

  // B12: plant-based diets; a normal lab (not vegan) means no need
  if (!skip('b12', 'b12') && PLANT_DIETS.includes(i.diet)) {
    const low = b12 !== undefined && b12 < 148;
    if (!(b12 !== undefined && !low && i.diet !== 'vegan')) {
      const reasons: Reason[] = [{ key: i.diet === 'vegan' ? 'b12Vegan' : 'b12Veg' }];
      if (low) reasons.push({ key: 'b12Low', v: { n: Math.round(b12!) } }, { key: 'dDoctor' });
      if (dna.watch.some((w) => /b12/.test(w))) reasons.push({ key: 'dnaB12' });
      out.push({ id: 'b12', need: 'health', kind: 'buy', reasons, sources: [NHS_B], supp: { en: 'Vitamin B12', hr: 'Vitamin B12', slot: 'morning' } });
    }
  }

  // Algae omega-3: no fish in the diet
  if (!skip('omega3', 'omega3') && noFish(i.diet)) {
    const reasons: Reason[] = [{ key: 'o3NoFish' }];
    if (dna.suggest.some((s) => /^algal_oil/.test(s))) reasons.push({ key: 'dnaO3' });
    out.push({ id: 'omega3', need: 'routine', kind: 'buy', reasons, sources: [NHS_FISH, EFSA_O3], supp: { en: 'Algae omega-3', hr: 'Algino omega-3', slot: 'food', priceId: 'algae_omega3' } });
  }

  // Iron: only when ferritin is low. Without a ferritin result: ask for the test (menstruating and plant-based), never the supplement.
  if (ferritin !== undefined) {
    if (ferritin < 12 && !skip('iron', 'iron')) {
      const reasons: Reason[] = [{ key: 'ironLow', v: { n: Math.round(ferritin) } }, { key: 'dDoctor' }];
      if (dna.avoid.some((a) => /^iron/.test(a))) reasons.push({ key: 'dnaIron' });
      out.push({ id: 'iron', need: 'health', kind: 'buy', reasons, sources: [NHS_IRON], supp: { en: 'Iron', hr: 'Željezo', slot: 'morning' } });
    }
  } else if (i.menstruates && PLANT_DIETS.includes(i.diet) && i.pregnancy === 'off' && !i.dismissed?.has('ironTest') && !has('iron')) {
    const reasons: Reason[] = [{ key: 'ironTest' }];
    if (dna.avoid.some((a) => /^iron/.test(a))) reasons.push({ key: 'dnaIron' });
    out.push({ id: 'ironTest', need: 'health', kind: 'note', reasons, sources: [NHS_IRON] });
  }

  // Folic acid 400 µg: trying or pregnant
  if (i.pregnancy !== 'off' && !skip('folate', 'folate')) {
    out.push({ id: 'folate', need: 'health', kind: 'buy', reasons: [{ key: i.pregnancy === 'trying' ? 'folateTrying' : 'folatePregnant' }], sources: [NHS_FOLIC], supp: { en: 'Folic acid', hr: 'Folna kiselina', slot: 'morning' } });
  }
  // and any owned supplement that is not for pregnancy
  if (i.pregnancy !== 'off') {
    for (const s of i.stack) {
      if (s.stoppedOn || !isOwned(s) || !(s.pregnancySafe === false || PREG_UNSAFE.test(s.name)) || i.dismissed?.has(`preg:${s.id}`)) continue;
      out.push({ id: `preg:${s.id}`, need: 'health', kind: 'note', reasons: [{ key: 'pregFlag' }], sources: [NHS_FOLIC], v: { name: s.name } });
    }
  }

  // Iodine: only when her salt is not iodised
  if (i.saltNotIodised && !skip('iodine', 'iodine')) {
    out.push({ id: 'iodine', need: 'routine', kind: 'buy', reasons: [{ key: 'iodineSalt' }], sources: [NHS_IODINE], supp: { en: 'Iodine', hr: 'Jod', slot: 'morning' } });
  }

  // Creatine: only a nice-to-have, only when her goals include strength, never in pregnancy (the evidence there is limited)
  if (i.goals?.includes('strength') && i.pregnancy === 'off' && !skip('creatine', 'creatine')) {
    out.push({ id: 'creatine', need: 'nice', kind: 'buy', reasons: [{ key: 'creatineStrength' }], sources: [ISSN_CREATINE, EFSA_CREATINE], supp: { en: 'Creatine monohydrate', hr: 'Kreatin monohidrat', slot: 'food' } });
  }

  // A peptide is active: one gentle protein line, no supplement
  if (i.peptides && !i.dismissed?.has('protein')) {
    out.push({ id: 'protein', need: 'routine', kind: 'note', reasons: [{ key: 'protein' }], sources: [NHS_PROTEIN] });
  }
  return out;
}
