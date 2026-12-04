import type { DateKey } from '../db/entities.ts';
import type { Entry } from './engine.ts';
import { fold } from './fold.ts';
import { sectionOff } from '../sections.ts';

/**
 * The "Try" chips on the empty search field. Pure: the caller reads the warmed log caches and passes plain rows in.
 * Order: daily things not logged yet today (fixed order), then the most used items of the last 30 days (count, ties to the most recent).
 * Each chip is the same Entry the matching search result would be (same id, same run / route), so it does the same thing.
 * Sections she has switched off give no chips. At most `limit` chips, no duplicates.
 */

export type SkinPeriod = 'am' | 'pm';
/** Plain rows from the caches. Only the fields the ranking reads. */
export interface TryData {
  today: DateKey;
  /** sections switched off in Customize (section keys, e.g. 'fitness') */
  hidden: readonly string[];
  /** AM or PM, the skincare routine that is next (decided by the caller from the clock) */
  skinPeriod: SkinPeriod;
  water: { date: DateKey }[];
  mood: { date: DateKey }[];
  sleep: { date: DateKey; kind?: 'night' | 'nap' }[];
  steps: { date: DateKey; steps?: number }[];
  weight: { date: DateKey; weightKg?: number }[];
  /** skinLog 'steps' records: when = am | pm, stepsDone = what was ticked */
  skin: { date?: DateKey; when?: string; stepsDone?: string[] }[];
  /** supplements she takes (stack rows, not stopped, owned) */
  suppOwned: string[];
  /** stack ids with a 'done' completion today */
  suppDone: string[];
  food: { date: DateKey; time?: string; name: string; foodRef?: { kind: string; id?: string } }[];
  workouts: { date: DateKey; time?: string; title: string; routineId?: string }[];
  /** calendarCompletions rows */
  completions: { date: DateKey; itemId: string; status: string }[];
  /** calendarItems by id */
  items: Record<string, { title: string; type: string }>;
  calm: { date: DateKey; time?: string; kind: string }[];
}

export const TRY_LIMIT = 8;
const WINDOW_DAYS = 30;
const MIN_USES = 2;
const MIN_WEIGHT_DAYS = 3;

/** Calendar item type -> the page it lives on, and the section that must be on for it. */
const DONE_ROUTE: Record<string, { to: string; section: string | null }> = {
  workout: { to: '/fitness/today', section: 'fitness' },
  skincare: { to: '/skincare/today', section: 'skincare' },
  haircare: { to: '/haircare', section: 'haircare' },
  supplement: { to: '/nutrition/supplements', section: 'nutrition' },
  checkup: { to: '/health/checkups', section: 'health' },
  custom: { to: '/calendar', section: null },
};
/** Calm moments with a quick action in search (same ids and runs as the "Breathe" / "Grounding" / "Look around" actions). */
const CALM: Record<string, { id: string; run: string; key: string }> = {
  breathing: { id: 'action:breathe', run: 'calm:breathing', key: 'search.try.breathe' },
  grounding: { id: 'action:grounding', run: 'calm:grounding', key: 'search.try.grounding' },
  lookAround: { id: 'action:lookAround', run: 'calm:lookAround', key: 'search.try.lookAround' },
};

const dayBefore = (day: DateKey, n: number): DateKey => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10);
};

interface Tally { count: number; last: string; entry: Entry }

/** `label` turns an i18n key into the text in the current language. */
export function suggestTry(d: TryData, label: (key: string) => string, limit = TRY_LIMIT): Entry[] {
  const out: Entry[] = [];
  const seen = new Set<string>();
  const add = (e: Entry) => { if (out.length < limit && !seen.has(e.id)) { seen.add(e.id); out.push(e); } };
  const on = (section: string | null) => !section || !sectionOff(d.hidden, section);
  const today = d.today;
  const since = dayBefore(today, WINDOW_DAYS - 1);
  const inWindow = (date: string) => date >= since && date <= today;
  const page = (id: string, key: string, to: string): Entry => ({ id, group: 'action', title: label(key), to });

  // 1. Not logged today, in a fixed order.
  if (!d.water.some((r) => r.date === today)) add({ id: 'action:water', group: 'action', title: label('search.try.water'), run: 'water' });
  if (!d.mood.some((r) => r.date === today)) add(page('try:mood', 'search.try.mood', '/'));
  if (on('sleep') && !d.sleep.some((r) => r.date === today && r.kind !== 'nap')) add(page('try:sleep', 'search.try.sleep', '/sleep'));
  if (on('fitness') && !d.steps.some((r) => r.date === today && (r.steps ?? 0) > 0)) add(page('try:steps', 'search.try.steps', '/fitness/today'));
  if (on('nutrition') && d.suppOwned.length > 0 && !d.suppOwned.some((id) => d.suppDone.includes(id))) add(page('try:supplements', 'search.try.supplements', '/nutrition/supplements'));
  if (on('skincare') && !d.skin.some((r) => r.date === today && r.when === d.skinPeriod && (r.stepsDone?.length ?? 0) > 0)) {
    add(page(`try:skincare:${d.skinPeriod}`, d.skinPeriod === 'am' ? 'search.try.skinAm' : 'search.try.skinPm', '/skincare/today'));
  }
  if (on('fitness')) {
    const weighDays = new Set(d.weight.filter((r) => r.weightKg && inWindow(r.date)).map((r) => r.date)).size;
    if (weighDays >= MIN_WEIGHT_DAYS && !d.weight.some((r) => r.date === today && r.weightKg)) add(page('try:weight', 'search.try.weight', '/fitness/body'));
  }

  // 2. Most used in the last 30 days (at least MIN_USES times).
  const tally = new Map<string, Tally>();
  const hit = (key: string, at: string, entry: Entry) => {
    const cur = tally.get(key);
    if (!cur) { tally.set(key, { count: 1, last: at, entry }); return; }
    cur.count += 1;
    if (at > cur.last) { cur.last = at; cur.entry = entry; }
  };
  if (on('nutrition')) {
    for (const f of d.food) {
      if (!inWindow(f.date) || !f.name.trim()) continue;
      const at = `${f.date} ${f.time ?? ''}`;
      const ref = f.foodRef;
      if (ref?.kind === 'food' && ref.id) hit(`food:${ref.id}`, at, { id: `food:${ref.id}`, group: 'action', title: f.name, to: '/nutrition/inventory' });
      else if (ref?.kind === 'recipe' && ref.id) hit(`recipe:${ref.id}`, at, { id: `recipe:${ref.id}`, group: 'action', title: f.name, to: `/nutrition/recipes?open=${encodeURIComponent(ref.id)}` });
      else hit(`food:${fold(f.name)}`, at, { id: `try:food:${fold(f.name)}`, group: 'action', title: f.name, to: '/nutrition/diary' });
    }
  }
  if (on('fitness')) {
    for (const w of d.workouts) {
      if (!inWindow(w.date) || !w.title.trim()) continue;
      const key = w.routineId ? `routine:${w.routineId}` : `workout:${fold(w.title)}`;
      hit(key, `${w.date} ${w.time ?? ''}`, { id: `try:${key}`, group: 'action', title: w.title, to: '/fitness/today' });
    }
  }
  for (const c of d.completions) {
    if (c.status !== 'done' || !inWindow(c.date)) continue;
    const item = d.items[c.itemId], route = item ? DONE_ROUTE[item.type] : undefined;
    if (!item || !route || !on(route.section)) continue;
    hit(`done:${c.itemId}`, c.date, { id: `try:done:${c.itemId}`, group: 'action', title: item.title, to: route.to });
  }
  for (const c of d.calm) {
    const a = CALM[c.kind];
    if (a && inWindow(c.date)) hit(`calm:${c.kind}`, `${c.date} ${c.time ?? ''}`, { id: a.id, group: 'action', title: label(a.key), run: a.run });
  }
  const ranked = [...tally.values()]
    .filter((t) => t.count >= MIN_USES)
    .sort((a, b) => b.count - a.count || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0) || a.entry.title.localeCompare(b.entry.title));
  for (const t of ranked) add(t.entry);
  return out;
}
