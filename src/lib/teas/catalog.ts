import type { TeaCaffeine, TeaForm, TeaMeta, TeaType } from '../db/entities.ts';

export const TEA_TYPES: readonly TeaType[] = [
  'green', 'black', 'oolong', 'white', 'puerh', 'matcha', 'herbal', 'rooibos',
] as const;

export const TEA_FORMS: readonly TeaForm[] = ['loose', 'bags', 'powder', 'cake'] as const;

export const TEA_CAFFEINE_LEVELS: readonly TeaCaffeine[] = ['none', 'low', 'medium', 'high'] as const;

export interface TeaTypeDefaults {
  caffeine: TeaCaffeine;
  caffeineMg: number;
  tempC: number;
  steepSec: number;
  infusions: number;
  form: TeaForm;
  tannins: 'high' | 'moderate' | 'low' | 'none';
  perCupG: number;
}

export const TEA_DEFAULTS: Record<TeaType, TeaTypeDefaults> = {
  green:   { caffeine: 'medium', caffeineMg: 35, tempC: 80,  steepSec: 120, infusions: 3, form: 'loose',  tannins: 'high',     perCupG: 2.5 },
  black:   { caffeine: 'high',   caffeineMg: 50, tempC: 95,  steepSec: 210, infusions: 2, form: 'loose',  tannins: 'high',     perCupG: 2.5 },
  oolong:  { caffeine: 'medium', caffeineMg: 38, tempC: 88,  steepSec: 180, infusions: 4, form: 'loose',  tannins: 'moderate', perCupG: 3 },
  white:   { caffeine: 'low',    caffeineMg: 20, tempC: 80,  steepSec: 180, infusions: 3, form: 'loose',  tannins: 'moderate', perCupG: 2.5 },
  puerh:   { caffeine: 'medium', caffeineMg: 45, tempC: 95,  steepSec: 180, infusions: 5, form: 'cake',   tannins: 'high',     perCupG: 4 },
  matcha:  { caffeine: 'high',   caffeineMg: 65, tempC: 75,  steepSec: 60,  infusions: 1, form: 'powder', tannins: 'high',     perCupG: 2 },
  herbal:  { caffeine: 'none',   caffeineMg: 0,  tempC: 100, steepSec: 300, infusions: 1, form: 'bags',   tannins: 'low',      perCupG: 2.5 },
  rooibos: { caffeine: 'none',   caffeineMg: 0,  tempC: 100, steepSec: 300, infusions: 1, form: 'loose',  tannins: 'none',     perCupG: 2.5 },
};

const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const TYPE_PATTERNS: [TeaType, RegExp][] = [
  ['matcha', /\b(matcha|maca čaj|maca caj)\b/i],
  ['rooibos', /\b(rooibos|red bush|honeybush)\b/i],
  ['puerh', /\b(pu-?erh|puer|shu|sheng)\b/i],
  ['oolong', /\b(oolong|wulong|tieguanyin|da hong pao|milk oolong)\b/i],
  ['white', /\b(white tea|bijeli caj|silver needle|bai mudan|pai mu tan|shou mei)\b/i],
  ['green', /\b(green|zeleni|sencha|gyokuro|genmaicha|hojicha|bancha|longjing|dragonwell|gunpowder|jasmine|jasmin)\b/i],
  ['black', /\b(black|crni|earl grey|darjeeling|assam|ceylon|english breakfast|irish breakfast|chai|lapsang|keemun|yunnan|lady grey)\b/i],
  ['herbal', /\b(herbal|biljni|chamomile|kamilica|peppermint|spearmint|mint|menta|metvica|ginger|dumbir|hibiscus|hibiskus|rosehip|sipak|sipk\w*|nettle|kopriva|lavender|lavanda|lemon balm|maticnjak|linden|lipa|fennel|komorac|verbena|tulsi|elderflower|bazga|sage|kadulja|thyme|majcina dusica|echinacea|turmeric|kurkuma|cinnamon|cimet|fruit|vocni)\b/i],
];

/** Infer smart tea defaults from a tea name (EN or HR). */
export function inferTeaMeta(name: string, explicitType?: TeaType): TeaMeta {
  const n = flat(name);
  let teaType: TeaType = explicitType ?? 'herbal';
  if (!explicitType) {
    for (const [type, rx] of TYPE_PATTERNS) {
      if (rx.test(n)) { teaType = type; break; }
    }
  }
  const d = TEA_DEFAULTS[teaType];
  const isDecaf = /\b(decaf|decaffeinated|bez kofeina|kofein free|caffeine[- ]?free)\b/i.test(n);
  const isBags = /\b(bag|bags|vrecic|sachet|pyramid)\b/i.test(n);
  const isLoose = /\b(loose|rinfuz|listic|leaf|leaves)\b/i.test(n);
  const form: TeaForm = isBags ? 'bags' : isLoose ? 'loose' : d.form;
  return {
    teaType,
    form,
    caffeine: isDecaf ? 'none' : d.caffeine,
    caffeineMg: isDecaf ? 0 : d.caffeineMg,
    tempC: d.tempC,
    steepSec: d.steepSec,
    infusions: d.infusions,
    cupMl: 250,
    perCupG: d.perCupG,
  };
}

/** Format steep duration cleanly: 90 -> "1m 30s", 180 -> "3 min", 45 -> "45 s". */
export function formatSteep(sec: number | undefined): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}\u00A0s`;
  if (s === 0) return `${m}\u00A0min`;
  return `${m}m\u00A0${s}s`;
}

/** Check whether a tea stock item is running low. */
export function isTeaLow(quantity: number, unit: string): boolean {
  if (quantity <= 0) return true;
  if (unit === 'g') return quantity <= 12;
  if (unit === 'bags' || unit === 'pcs') return quantity <= 3;
  return quantity <= 1;
}

/** Default starting quantity and unit when quick-adding a tea. */
export function defaultTeaStock(form: TeaForm): { quantity: number; unit: string } {
  if (form === 'bags') return { quantity: 20, unit: 'bags' };
  if (form === 'powder') return { quantity: 30, unit: 'g' };
  if (form === 'cake') return { quantity: 100, unit: 'g' };
  return { quantity: 50, unit: 'g' };
}

/** Estimated cups remaining for a tea stock item. */
export function cupsRemaining(quantity: number, unit: string, perCupG = 2.5): number | null {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  if (unit === 'bags' || unit === 'pcs') return Math.round(quantity);
  if (unit === 'g') return Math.max(1, Math.floor(quantity / Math.max(0.5, perCupG)));
  return null;
}
