/**
 * DNA tab configuration: one place that maps marker categories/tiers to screen sections, contribution targets to app modules,
 * and units for numeric targets. Pure data + tiny helpers (no React).
 */
export type SectionId = 'nutrition' | 'health' | 'fitness' | 'sleepMind' | 'hormones' | 'skinHair' | 'looks' | 'carrier' | 'traits';

/** Display order of the sections. `traits` has its own card layout. */
export const SECTION_ORDER: readonly SectionId[] = ['nutrition', 'health', 'fitness', 'sleepMind', 'hormones', 'skinHair', 'looks', 'carrier', 'traits'];

/** Fun / everyday traits, shown in the Traits section instead of their topical section. */
export const TRAIT_CATEGORIES: ReadonlySet<string> = new Set(['nutrition.caffeine', 'sleep.caffeine', 'nutrition.lactose', 'nutrition.taste', 'nutrition.alcohol']);

/** Top-level category prefix -> section. */
const PREFIX_SECTION: Record<string, SectionId> = {
  nutrition: 'nutrition', body: 'looks', appearance: 'looks',
  health: 'health', bp: 'health', bone: 'health', aging: 'health', inflammation: 'health', detox: 'health',
  fitness: 'fitness',
  sleep: 'sleepMind', mind: 'sleepMind', pain: 'sleepMind',
  hormones: 'hormones',
  skin: 'skinHair', hair: 'skinHair',
  carrier: 'carrier',
};

/** The screen section of a marker, or null for a category this app version no longer knows (e.g. removed medicine categories): such rows are dropped, never shown under "Health". */
export function sectionOf(category: string, tier: string): SectionId | null {
  if (tier === 'pharmaco' || tier === 'pgx') return null;
  if (tier === 'carrier') return 'carrier';
  if (TRAIT_CATEGORIES.has(category)) return 'traits';
  return PREFIX_SECTION[category.split('.')[0]] ?? null;
}

/** Evidence ranks for ordering. */
export const EVIDENCE_RANK: Record<string, number> = { strong: 3, moderate: 2, preliminary: 1, emerging: 1 };

/* ---------------------------------------------------------------- app modules touched by DNA */
export type ModuleId = 'nutrition' | 'foods' | 'supplements' | 'fitness' | 'sleep' | 'cycle' | 'skin' | 'labs' | 'health';
export const MODULE_ORDER: readonly ModuleId[] = ['nutrition', 'foods', 'supplements', 'fitness', 'sleep', 'cycle', 'skin', 'labs', 'health'];
/** Where each module lives in the app (the link target of "what it changes"). null = stays on this screen. */
export const MODULE_ROUTE: Record<ModuleId, string | null> = {
  nutrition: '/nutrition/diary', foods: '/nutrition/diary', supplements: '/nutrition/supplements', fitness: '/fitness', sleep: '/sleep',
  cycle: '/cycle', skin: '/skincare', labs: '/health/labs', health: '/calendar',
};

export function moduleOf(target: string): ModuleId {
  const head = target.split('.')[0];
  switch (head) {
    case 'nutrition': return 'nutrition';
    case 'diet': return 'foods';
    case 'supplements': return 'supplements';
    case 'fitness': case 'training': return 'fitness';
    case 'sleep': case 'mind': return 'sleep';
    case 'cycle': return 'cycle';
    case 'skin': case 'hair': return 'skin';
    case 'labs': return 'labs';
    default: return 'health';
  }
}

/** Units of numeric targets (src/data/dna/targets.json). Keyed by the last path segment. */
export const TARGET_UNIT: Record<string, string> = {
  folateDfeMcg: 'mcg DFE', b12Mcg: 'mcg', cholineMg: 'mg', dhaEpaMg: 'mg', vitAMcgRae: 'mcg RAE', caffeineMgMax: 'mg', vitDIu: 'IU',
  satFatGMaxPct: '% energy', fiberG: 'g', waterMl: 'ml', vitCMg: 'mg', zincMg: 'mg', magnesiumMg: 'mg', seleniumMcg: 'mcg', vitB6Mg: 'mg',
  addedSugarGMax: 'g', sodiumMgMax: 'mg', alcoholDrinksPerWeekMax: 'drinks/week', calciumMg: 'mg',
  caffeineCutoffHoursBeforeBed: 'h before bed', lateMealCutoffHoursBeforeBed: 'h before bed', chronotypeShiftMin: 'min', spfMin: 'SPF', recoveryDays: 'days', repRange: '',
};

/* ---------------------------------------------------------------- "never guess" rules for what may be shown */
/** Genes whose phenotype cannot be called reliably from an array (copy number, structural variants): never shown as a result. */
export const NOT_CALLABLE_GENES: ReadonlySet<string> = new Set<string>();

/** A composite that the marker DB marks as not callable on the chip is suppressed; its "not tested" entry id is mapped here. */
export const COMPOSITE_NOT_TESTED: Record<string, string> = {
  APOE_haplotype: 'apoe', HFE_genotype: 'hfe_c282y', APOL1_genotype: 'apol1',
};
/** Always listed in "Not tested on your chip" (no reliable array call exists). */
export const ALWAYS_NOT_TESTED: readonly string[] = [];

/** Rule targets that mean "pay attention" (a sensitivity) when a genotype triggers them. */
export const CONCERN_TARGETS: ReadonlySet<string> = new Set([
  'diet.watch', 'diet.avoid', 'alerts.health', 'alerts.doctor', 'supplements.avoid', 'supplements.suggest', 'labs.watch', 'screening.note',
  'lifestyle.prevent', 'carrier.note', 'cycle.symptomWatch', 'skin.avoid', 'fitness.injuryPrevention',
]);
/** Rule targets that mean "favourable" when triggered. */
export const FAVOURABLE_TARGETS: ReadonlySet<string> = new Set(['diet.ok']);
