import { adjustOf } from '../../lib/dna/resolve.ts';
import type { DnaProfile } from '../../lib/dna/types.ts';
import type { ChangeLine } from './view.ts';
import type { ModuleId } from './config.ts';
import { FIXED_TARGETS } from '../nutrition/targets.ts';
import { DNA_NUTRIENT_TARGETS, SATFAT_BASE_PCT, SATFAT_KEY } from '../nutrition/dnaTargets.ts';
import { dnaWaterGoal, WATER_TARGET } from '../water/dnaGoal.ts';
import { DEFAULT_GOAL_GLASSES } from '../water/glasses.ts';

/** Default -> DNA value of a target, from the very same baselines and resolver the nutrition and water badges use. */
export interface Move { from: number; to: number }

const round1 = (n: number) => Math.round(n * 10) / 10;

/** engine target -> default amount in the app's unit (and the engine->app scale), straight from the nutrition baselines */
function baselines(): Record<string, { base: number; scale: number }> {
  const out: Record<string, { base: number; scale: number }> = { [SATFAT_KEY]: { base: SATFAT_BASE_PCT, scale: 1 } };
  for (const [nutrient, m] of Object.entries(DNA_NUTRIENT_TARGETS)) {
    const b = FIXED_TARGETS[nutrient as keyof typeof FIXED_TARGETS];
    if (b) out[m!.key] = { base: b.amount, scale: m!.scale };
  }
  return out;
}
const BASE = baselines();

/** null when the app has no default for this target, or DNA leaves it unchanged. Water is in glasses, vitamin D in mcg. */
export function moveOf(profile: DnaProfile, target: string): Move | null {
  if (target === WATER_TARGET) {
    const g = dnaWaterGoal(profile);
    return g && g.glasses !== DEFAULT_GOAL_GLASSES ? { from: DEFAULT_GOAL_GLASSES, to: g.glasses } : null;
  }
  const b = BASE[target];
  const a = b ? adjustOf(profile, target, b.base, b.scale) : null;
  return a ? { from: b.base, to: round1(a.amount) } : null;
}

/** One card per number: a target the engine combined from several parts (fibre: add and min) shows once. */
export function dedupeLines(lines: ChangeLine[], profile: DnaProfile): ChangeLine[] {
  const seen = new Set<string>();
  return lines.filter((l) => {
    if (typeof l.value !== 'number' || !moveOf(profile, l.target)) return true;
    if (seen.has(l.target)) return false;
    seen.add(l.target);
    return true;
  });
}

/** What changed, one group per area (module), each with its short rows; an area with nothing left is dropped. */
export function groupChanges(changes: readonly { module: ModuleId; lines: ChangeLine[] }[], profile: DnaProfile): { module: ModuleId; lines: ChangeLine[] }[] {
  return changes.map((g) => ({ module: g.module, lines: dedupeLines(g.lines, profile) })).filter((g) => g.lines.length > 0);
}

/** "Added sugar: 10 g less a day" -> "Added sugar · 10 g less a day" (the short row text) */
export const rowText = (title: string): string => title.replace(': ', ' \u00b7 ');
