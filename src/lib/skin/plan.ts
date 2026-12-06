import type { DateKey, SkinNight, SkinProduct } from '../db/entities.ts';
import { addDays, isoWeekday, parseDate } from '../recurrence.ts';
import { NIGHT_TYPE } from './catalog.ts';
import { EXP_EXFOLIANT_DAYS, EXP_RETINOID_DAYS, type SkinLevel } from './level.ts';

export type Pregnancy = 'off' | 'trying' | 'pregnant';
export type ActiveNight = Exclude<SkinNight, 'C'>;
export type NightReason = 'period' | 'treatment';

export interface PlanInput {
  start: DateKey;
  days: number;
  /** which actives she has on the shelf */
  have: Record<ActiveNight, boolean>;
  pregnancy?: Pregnancy;
  /** tolerance level (absent = standard). Experienced: retinoid Mon Tue Thu Fri Sat, exfoliant Wed, recovery Sun; azelaic is a morning step, never an automatic night */
  level?: SkinLevel;
  /** true on days to go easy (the period): strong actives become recovery nights */
  gentle?: (d: DateKey) => boolean;
  /** days when every active waits (downtime after a peel, microneedling or laser): recovery nights */
  pause?: (d: DateKey) => boolean;
  /** DNA: introduce actives slowly (strong ones once a week) */
  slowStart?: boolean;
  /** actives in their build-up weeks (a new product after its patch test): once a week */
  slowKinds?: Partial<Record<ActiveNight, boolean>>;
  /** nights she moved, by date (the dragged night wins when that active is still available) */
  swaps?: Readonly<Record<DateKey, SkinNight>>;
  /** nights she fixed herself: an active -> the ISO weekdays it happens on (those weekdays replace the automatic spacing for that active) */
  custom?: Partial<Record<ActiveNight, readonly number[]>>;
}
export interface PlannedNight { date: DateKey; night: SkinNight; /** what the plan itself chose */ auto: SkinNight; swapped: boolean; reason?: NightReason }

/** Which actives the shelf offers (a product of the type is enough). */
export function haveFrom(products: readonly Pick<SkinProduct, 'type'>[]): Record<ActiveNight, boolean> {
  const types = new Set(products.map((p) => p.type));
  return { R: types.has(NIGHT_TYPE.R), A: types.has(NIGHT_TYPE.A), G: types.has(NIGHT_TYPE.G) || types.has('scrub') };
}

const isStrongNight = (n: SkinNight) => n === 'R' || n === 'G';

/**
 * The weekly template, by ISO weekday (Mon = 1). Active nights are Tue / Thu / Sat only, so two active nights are never side by side
 * (Sat and Tue are three nights apart), and every active night has a recovery night before and after it. One kind: Tue + Sat; two: the
 * first kind Tue + Sat, the second Thu; three: Tue, Thu, Sat. Retinol and glycolic come before azelaic (they get the first slots).
 */
function template(kinds: ActiveNight[], slow: (k: ActiveNight) => boolean): Record<number, ActiveNight> {
  const out: Record<number, ActiveNight> = {};
  const [a, b, c] = kinds;
  if (kinds.length === 1) { out[2] = a; if (!slow(a)) out[6] = a; }
  else if (kinds.length === 2) { out[2] = a; out[4] = b; if (!slow(a)) out[6] = a; }
  else if (kinds.length === 3) { out[2] = a; out[4] = b; out[6] = c; }
  return out;
}

/**
 * Auto skin cycling, pure. Never two active nights in a row, recovery between them; retinol is left out when trying or pregnant;
 * the period turns retinol and glycolic nights into recovery nights; DNA "start slowly" gives strong actives one night a week.
 * Swapped nights (dragged by her) replace the plan's choice for that date when the active is still on the shelf.
 */
export function planNights(input: PlanInput): PlannedNight[] {
  const preg = (input.pregnancy ?? 'off') !== 'off';
  const exp = input.level === 'experienced';
  const kinds = (['R', 'G', 'A'] as ActiveNight[]).filter((k) => input.have[k] && !(preg && k === 'R') && !(exp && k === 'A'));
  const mine = (k: ActiveNight) => !!input.custom?.[k]?.length;
  let tpl: Record<number, ActiveNight>;
  if (exp) {
    tpl = {};
    if (kinds.includes('G') && !mine('G')) for (const d of EXP_EXFOLIANT_DAYS) tpl[d] = 'G';
    if (kinds.includes('R') && !mine('R')) for (const d of input.slowKinds?.R ? [6] : EXP_RETINOID_DAYS) tpl[d] = 'R'; // a new retinoid in its build-up weeks: once a week
  } else tpl = template(kinds.filter((k) => !mine(k)), (k) => (!!input.slowStart && isStrongNight(k)) || !!input.slowKinds?.[k]);
  const out: PlannedNight[] = [];
  for (let i = 0; i < input.days; i++) {
    const date = addDays(input.start, i);
    const wd = isoWeekday(parseDate(date));
    let auto = (tpl[wd] ?? 'C') as SkinNight;
    for (const k of kinds) if (mine(k) && input.custom![k]!.includes(wd)) { auto = k; break; }
    let reason: NightReason | undefined;
    const paused = !!input.pause?.(date);
    if (auto !== 'C' && paused) { auto = 'C'; reason = 'treatment'; }
    else if (isStrongNight(auto) && input.gentle?.(date)) { auto = 'C'; reason = 'period'; }
    const want = input.swaps?.[date];
    const ok = !paused && want && (want === 'C' || (input.have[want as ActiveNight] && !(preg && want === 'R')));
    const night = ok ? want : auto;
    out.push({ date, night, auto, swapped: !!ok && want !== auto, ...(reason && !ok ? { reason } : {}) });
  }
  return out;
}

/** Swap two dates' nights: the two override records to write. The plan is read back through `planNights`' `swaps`. */
export function swapOverrides(plan: readonly PlannedNight[], a: DateKey, b: DateKey): Record<DateKey, SkinNight> {
  const na = plan.find((p) => p.date === a)?.night;
  const nb = plan.find((p) => p.date === b)?.night;
  if (!na || !nb || a === b) return {};
  return { [a]: nb, [b]: na };
}
