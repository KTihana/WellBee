import type { InventoryItem, SupplementStackItem, TeaMeta } from '../db/entities.ts';
import { TEA_DEFAULTS } from './catalog.ts';

export type InteractionSeverity = 'space' | 'good' | 'info';

export interface TeaVitaminNote {
  id: string;
  severity: InteractionSeverity;
  /** i18n key under `tea.int.*` */
  key: string;
  /** Optional supplement name(s) for interpolation */
  supplements: string[];
}

const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const RX_IRON = /\b(iron|zeljezo|ferro|ferrous|ferric|bisglycinate|hema|floradix)\b/i;
const RX_MINERALS = /\b(zinc|cink|calcium|kalcij)\b/i;
const RX_MAGNESIUM = /\b(magnesium|magnezij)\b/i;
const RX_FOLATE = /\b(folate|folic|folna|methylfolate|metilfolat|b[- ]?complex|b[- ]?kompleks|multivitamin|prenatal)\b/i;
const RX_THYROID = /\b(levothyroxine|euthyrox|thyroid|tiroksin|letrox)\b/i;

const RX_VITC_HERB = /\b(rosehip|sipak|sipk\w*|hibiscus|hibiskus|acerola|sea buckthorn|pasji trn|lemon|limun|citrus)\b/i;
const RX_TANNIN_HERB = /\b(peppermint|mint|menta|metvica|chamomile|kamilica|lemon balm|maticnjak|verbena)\b/i;
const RX_CALM_HERB = /\b(chamomile|kamilica|lavender|lavanda|lemon balm|maticnjak|linden|lipa|valerian|valerijana|passionflower|pasiflora|rooibos|tulsi)\b/i;

export function isHighTanninTea(name: string, meta?: TeaMeta): boolean {
  const t = meta?.teaType ?? 'herbal';
  const d = TEA_DEFAULTS[t];
  if (d?.tannins === 'high' || d?.tannins === 'moderate') return true;
  if (t === 'herbal' && RX_TANNIN_HERB.test(flat(name))) return true;
  return false;
}

export function isVitCHerbalTea(name: string, meta?: TeaMeta): boolean {
  const t = meta?.teaType ?? 'herbal';
  return (t === 'herbal' || t === 'rooibos') && RX_VITC_HERB.test(flat(name));
}

export function isCalmEveningTea(name: string, meta?: TeaMeta): boolean {
  const t = meta?.teaType ?? 'herbal';
  if ((meta?.caffeine ?? TEA_DEFAULTS[t]?.caffeine ?? 'none') !== 'none') return false;
  return t === 'rooibos' || RX_CALM_HERB.test(flat(name));
}

/**
 * Compute live interactions between ONE tea and the user's active daily supplements.
 * Returns at most 3 concise notes, ordered by importance (space > good > info).
 */
export function teaVitaminNotes(
  tea: Pick<InventoryItem, 'name' | 'tea'>,
  supplements: readonly Pick<SupplementStackItem, 'name'>[],
): TeaVitaminNote[] {
  if (!supplements.length) return [];
  const meta = tea.tea;
  const teaType = meta?.teaType ?? 'herbal';
  const highTannin = isHighTanninTea(tea.name, meta);
  const vitCHerb = isVitCHerbalTea(tea.name, meta);
  const calmEvening = isCalmEveningTea(tea.name, meta);

  const ironSupps = supplements.filter((s) => RX_IRON.test(flat(s.name))).map((s) => s.name);
  const mineralSupps = supplements.filter((s) => RX_MINERALS.test(flat(s.name))).map((s) => s.name);
  const magSupps = supplements.filter((s) => RX_MAGNESIUM.test(flat(s.name))).map((s) => s.name);
  const folateSupps = supplements.filter((s) => RX_FOLATE.test(flat(s.name))).map((s) => s.name);
  const thyroidSupps = supplements.filter((s) => RX_THYROID.test(flat(s.name))).map((s) => s.name);

  const notes: TeaVitaminNote[] = [];

  if (thyroidSupps.length) {
    notes.push({ id: 'thyroid', severity: 'space', key: 'tea.int.thyroid', supplements: thyroidSupps });
  }

  if (ironSupps.length) {
    if (highTannin) {
      notes.push({ id: 'iron-space', severity: 'space', key: 'tea.int.ironSpace', supplements: ironSupps });
    } else if (vitCHerb) {
      notes.push({ id: 'iron-boost', severity: 'good', key: 'tea.int.ironBoost', supplements: ironSupps });
    } else if (teaType === 'rooibos') {
      notes.push({ id: 'iron-safe', severity: 'good', key: 'tea.int.ironSafe', supplements: ironSupps });
    }
  }

  if (mineralSupps.length && (teaType === 'black' || teaType === 'green' || teaType === 'puerh' || teaType === 'matcha')) {
    notes.push({ id: 'minerals-space', severity: 'space', key: 'tea.int.mineralsSpace', supplements: mineralSupps });
  }

  if (folateSupps.length && (teaType === 'green' || teaType === 'matcha')) {
    notes.push({ id: 'folate-egcg', severity: 'info', key: 'tea.int.folateEgcg', supplements: folateSupps });
  }

  if (magSupps.length && calmEvening) {
    notes.push({ id: 'mag-calm', severity: 'good', key: 'tea.int.magCalm', supplements: magSupps });
  }

  return notes.slice(0, 3);
}

/**
 * Summary of interactions across the user's whole active supplement stack + tea shelf,
 * used for the calm "Daily vitamins & tea" card on Nutrition › Teas.
 */
export function stackTeaSummary(
  teas: readonly Pick<InventoryItem, 'name' | 'tea'>[],
  supplements: readonly Pick<SupplementStackItem, 'name'>[],
): TeaVitaminNote[] {
  if (!supplements.length) return [];
  const ironSupps = supplements.filter((s) => RX_IRON.test(flat(s.name))).map((s) => s.name);
  const mineralSupps = supplements.filter((s) => RX_MINERALS.test(flat(s.name))).map((s) => s.name);
  const magSupps = supplements.filter((s) => RX_MAGNESIUM.test(flat(s.name))).map((s) => s.name);
  const folateSupps = supplements.filter((s) => RX_FOLATE.test(flat(s.name))).map((s) => s.name);
  const thyroidSupps = supplements.filter((s) => RX_THYROID.test(flat(s.name))).map((s) => s.name);

  const hasTannin = teas.length === 0 || teas.some((x) => isHighTanninTea(x.name, x.tea));
  const hasGreenOrMatcha = teas.some((x) => x.tea?.teaType === 'green' || x.tea?.teaType === 'matcha');
  const hasCalm = teas.some((x) => isCalmEveningTea(x.name, x.tea));
  const hasIronFriendly = teas.some((x) => x.tea?.teaType === 'rooibos' || isVitCHerbalTea(x.name, x.tea));

  const out: TeaVitaminNote[] = [];
  if (thyroidSupps.length) {
    out.push({ id: 'thyroid', severity: 'space', key: 'tea.int.thyroid', supplements: thyroidSupps });
  }
  if (ironSupps.length) {
    if (hasTannin) out.push({ id: 'iron-space', severity: 'space', key: 'tea.int.ironSpace', supplements: ironSupps });
    if (hasIronFriendly) out.push({ id: 'iron-safe', severity: 'good', key: 'tea.int.ironShelfGood', supplements: ironSupps });
  }
  if (mineralSupps.length && hasTannin) {
    out.push({ id: 'minerals-space', severity: 'space', key: 'tea.int.mineralsSpace', supplements: mineralSupps });
  }
  if (folateSupps.length && hasGreenOrMatcha) {
    out.push({ id: 'folate-egcg', severity: 'info', key: 'tea.int.folateEgcg', supplements: folateSupps });
  }
  if (magSupps.length && (hasCalm || teas.length === 0)) {
    out.push({ id: 'mag-calm', severity: 'good', key: 'tea.int.magCalm', supplements: magSupps });
  }
  return out;
}

/** Check if a tea entry logged in foodLog is a tea entry (for today's cups list & supplements timing). */
export function isTeaFoodEntry(e: { name: string; portionLabel?: string }): boolean {
  if (e.portionLabel && /^tea:/i.test(e.portionLabel)) return true;
  return /\b(tea|matcha|oolong|pu-?erh|rooibos|sencha|earl grey|chamomile|kamilica|caj)\b/i.test(flat(e.name));
}
