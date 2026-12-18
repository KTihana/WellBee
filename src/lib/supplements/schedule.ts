import type { SupplementStackItem } from '../db/entities.ts';
import {
  RX_CALCIUM,
  RX_FAT_SOLUBLE,
  RX_IRON,
  RX_MAGNESIUM,
  RX_STIMULATING,
  RX_THYROID,
  RX_ZINC,
} from '../ripples/rules.ts';
import { slotOf } from './stack.ts';

const RX_VIT_C = /\b(vit(amin)?\.?\s*c|ascorb|askorbin)\b/i;
const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export interface HourGroup<T> {
  hour: number;
  timeLabel: string;
  titleKey: string;
  hintKey?: string;
  rows: T[];
}

export interface SuppPlanResult<T> {
  groups: HourGroup<T>[];
  /** True when at least one spacing or absorption rule adjusted or annotated the schedule. */
  hasSpacing: boolean;
}

const TITLE_FOR_HOUR: Record<number, string> = {
  7: 'supp.plan.emptyStomach',
  8: 'supp.morning',
  11: 'supp.plan.midMorning',
  13: 'supp.food',
  14: 'supp.plan.afternoonMeal',
  17: 'supp.plan.afternoon',
  21: 'supp.evening',
};

const pad2 = (n: number) => `${String(n).padStart(2, '0')}:00`;

/**
 * Builds the best hourly supplement plan from what the user owns, separating competing
 * minerals/meds (thyroid, iron, zinc, calcium, magnesium) by 2–4 hours and pairing
 * synergies (vitamin C with iron, fat-soluble vitamins with the main meal).
 */
export function buildHourlySupplementPlan<T extends { s: Pick<SupplementStackItem, 'name' | 'timesOfDay' | 'withFood'> }>(
  rows: readonly T[],
): SuppPlanResult<T> {
  if (!rows.length) return { groups: [], hasSpacing: false };

  const names = rows.map((r) => flat(r.s.name));
  const hasThyroid = names.some((n) => RX_THYROID.test(n));
  const hasIron = names.some((n) => RX_IRON.test(n));
  const hasZinc = names.some((n) => RX_ZINC.test(n));
  const hasVitC = names.some((n) => RX_VIT_C.test(n));
  const hasMagnesium = names.some((n) => RX_MAGNESIUM.test(n));

  const ironHour = hasThyroid ? 11 : 8;
  const zincHour = hasIron && ironHour === 11 ? 14 : 13;

  const byHour = new Map<number, T[]>();
  const hintForHour = new Map<number, string>();
  let hasSpacing = false;

  const add = (hour: number, row: T, hintKey?: string) => {
    const list = byHour.get(hour) ?? [];
    list.push(row);
    byHour.set(hour, list);
    if (hintKey && !hintForHour.has(hour)) hintForHour.set(hour, hintKey);
  };

  for (const r of rows) {
    const f = flat(r.s.name);
    const baseSlot = slotOf(r.s);

    if (RX_THYROID.test(f)) {
      hasSpacing = true;
      add(7, r, 'supp.plan.hintThyroid');
      continue;
    }

    if (RX_IRON.test(f)) {
      hasSpacing = true;
      const hint = hasVitC
        ? 'supp.plan.hintIronVitC'
        : hasThyroid
          ? 'supp.plan.hintIronThyroid'
          : 'supp.plan.hintIron';
      add(ironHour, r, hint);
      continue;
    }

    if (RX_VIT_C.test(f) && hasIron && baseSlot !== 'evening') {
      hasSpacing = true;
      add(ironHour, r, 'supp.plan.hintIronVitC');
      continue;
    }

    if (RX_ZINC.test(f)) {
      if (hasIron || hasThyroid || baseSlot === 'food') {
        hasSpacing = true;
        add(zincHour, r, hasIron ? 'supp.plan.hintZincIron' : 'supp.plan.hintWithFood');
      } else {
        add(baseSlot === 'evening' ? 21 : 8, r);
      }
      continue;
    }

    if (RX_CALCIUM.test(f)) {
      if (hasIron || hasZinc || hasMagnesium || hasThyroid) {
        hasSpacing = true;
        add(17, r, 'supp.plan.hintCalcium');
      } else {
        const h = baseSlot === 'evening' ? 21 : baseSlot === 'food' ? 13 : 8;
        add(h, r);
      }
      continue;
    }

    if (RX_MAGNESIUM.test(f)) {
      if (baseSlot === 'evening' || hasIron || hasZinc || hasThyroid) {
        if (baseSlot !== 'evening') hasSpacing = true;
        add(21, r, 'supp.plan.hintMagnesium');
      } else {
        add(baseSlot === 'food' ? 13 : 8, r);
      }
      continue;
    }

    if (RX_STIMULATING.test(f) && baseSlot === 'evening') {
      hasSpacing = true;
      add(8, r, 'supp.plan.hintMorningEnergy');
      continue;
    }

    if (RX_FAT_SOLUBLE.test(f)) {
      const h = baseSlot === 'morning' && !hasThyroid ? 8 : 13;
      if (h === 13) add(13, r, 'supp.plan.hintFatSoluble');
      else add(h, r);
      continue;
    }

    const defaultHour = baseSlot === 'evening' ? 21 : baseSlot === 'food' ? 13 : 8;
    add(defaultHour, r);
  }

  const groups: HourGroup<T>[] = [...byHour.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([hour, groupRows]) => ({
      hour,
      timeLabel: pad2(hour),
      titleKey: TITLE_FOR_HOUR[hour] ?? 'supp.food',
      hintKey: hintForHour.get(hour),
      rows: groupRows,
    }));

  return { groups, hasSpacing };
}
