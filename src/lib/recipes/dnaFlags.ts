import type { DnaProfile } from '../dna/types.ts';

/** The DNA food rules a recipe or stock item can break. dairy = LCT lactase non-persistence; oxalate = CASR / CLDN14; fava = G6PD. */
export type DnaFlag = 'dairy' | 'oxalate' | 'fava';

const FLAG_OF_VALUE: Record<string, DnaFlag> = { lactose_dairy: 'dairy', high_oxalate_foods: 'oxalate', fava_broad_beans: 'fava' };

/** The flags the profile's diet.watch / diet.avoid lists switch on. Empty without a profile: nothing is warned. */
export function activeFlags(profile: DnaProfile | null | undefined): Set<DnaFlag> {
  const out = new Set<DnaFlag>();
  if (!profile) return out;
  for (const list of ['diet.watch', 'diet.avoid']) for (const e of profile.lists[list] ?? []) { const f = FLAG_OF_VALUE[e.value]; if (f) out.add(f); }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
const PLANT = /(peanut|almond|nut|cashew|cocoa|cacao|shea|coconut) (butter|cream)|kikiriki maslac|maslac od |(soy|soja|soj|oat|zob|almond|badem|rice|riz|coconut|kokos)\w*\s*(milk|drink|mlijek|jogurt|yogurt|yoghurt)|(milk|drink|mlijek)\w*\s*(soy|oat|almond|rice|coconut)/;
const DAIRY = /\b(milk|cheese|yogurt|yoghurt|kefir|butter|cream|skyr|quark|feta|mozzarella|ricotta|parmesan|whey|mlijek\w*|sir|sira|sirev\w*|jogurt\w*|maslac\w*|vrhnje|vrhnja)/;
const OXALATE = /(spinach|spinat|chard|mangold|swiss chard|beet greens|rhubarb|rabarbar|almond|badem|tahini|tahin|sesame|sezam|sweet potato|batat|okra)/;
const FAVA = /(fava|broad bean|bob\b)/;

/** Which flags an ingredient or item name (and, if known, its food-database category) trips. */
export function flagsOfName(name: string, category?: string | null): Set<DnaFlag> {
  const n = norm(name);
  const out = new Set<DnaFlag>();
  const dairy = category === 'dairy' || DAIRY.test(n);
  if (dairy && !PLANT.test(n)) out.add('dairy');
  if (OXALATE.test(n)) out.add('oxalate');
  if (FAVA.test(n)) out.add('fava');
  return out;
}

/** The active flags that any of these names trip (empty = nothing to say). */
export function flagsHit(names: { name: string; category?: string | null }[], active: Set<DnaFlag>): DnaFlag[] {
  if (!active.size) return [];
  const hit = new Set<DnaFlag>();
  for (const n of names) for (const f of flagsOfName(n.name, n.category)) if (active.has(f)) hit.add(f);
  return [...hit];
}
