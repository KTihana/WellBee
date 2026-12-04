import { dayText } from '../features/pdf/header.ts';
import type { DateKey, HomeReading } from './db/entities.ts';
import type { BloatingEntry, HealthEntry, IllnessEntry, StoolEntry, StoolNoneEntry, StoolShape, StoolSize, SymptomDuration, SymptomEntry } from './db/health-entities.ts';
import type { Block } from './pdf/model.ts';
import { addDays } from './recurrence.ts';

/** Symptom diary, sick days and digestion (pure). Language-free: ids and numbers, the screens and the report turn them into words. */
export const SYMPTOMS = ['headache', 'migraine', 'cramps', 'backPain', 'jointPain', 'nausea', 'dizziness', 'fatigue', 'rash', 'acne', 'bloating', 'other'] as const;
export const BODY_AREAS = ['head', 'neck', 'chest', 'belly', 'back', 'arms', 'legs', 'joints', 'skin'] as const;
export const DURATIONS: readonly SymptomDuration[] = ['lt1h', 'hours', 'day', 'ongoing'];
export const TRIGGERS = ['stress', 'food', 'poorSleep', 'period', 'weather', 'exercise', 'screens', 'alcohol'] as const;
export const ILLNESS_TYPES = ['cold', 'flu', 'stomach', 'infection', 'other'] as const;
export const SEVERITIES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
/** Ill is "fever" from 38.0 C (NHS: a high temperature is 38 C or higher). */
export const FEVER_C = 38;

const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]): T[] => l.filter((x) => !x.deletedAt);
export const symptomsOf = (l: readonly HealthEntry[]): SymptomEntry[] => alive(l).filter((e): e is SymptomEntry => e.kind === 'symptom');
export const illnessesOf = (l: readonly HealthEntry[]): IllnessEntry[] => alive(l).filter((e): e is IllnessEntry => e.kind === 'illness');
export const stoolsOf = (l: readonly HealthEntry[]): StoolEntry[] => alive(l).filter((e): e is StoolEntry => e.kind === 'stool');
export const bloatingOf = (l: readonly HealthEntry[]): BloatingEntry[] => alive(l).filter((e): e is BloatingEntry => e.kind === 'bloating');
export const noneDaysOf = (l: readonly HealthEntry[]): Set<DateKey> => new Set(alive(l).filter((e): e is StoolNoneEntry => e.kind === 'stoolNone').map((e) => e.date));
const stamp = (e: { date: string; time: string }) => `${e.date} ${e.time}`;
const newestFirst = <T extends { date: string; time: string }>(l: T[]) => l.sort((a, b) => stamp(b).localeCompare(stamp(a)));

/** A symptom is ongoing while it was logged with "ongoing" and has not been ended. */
export const isOngoing = (e: SymptomEntry): boolean => e.duration === 'ongoing' && !e.endedAt && !e.deletedAt;
export const ongoingSymptoms = (l: readonly HealthEntry[]): SymptomEntry[] => newestFirst(symptomsOf(l).filter(isOngoing));
/** End it now: the entry keeps everything it had and gains `endedAt`. */
export const endPatch = (date: DateKey, time: string): Pick<SymptomEntry, 'endedAt'> => ({ endedAt: { date, time } });
/** How long it lasted, in whole minutes (null while ongoing or when it has no end). */
export function lasted(e: SymptomEntry): number | null {
  if (!e.endedAt) return null;
  const a = Date.parse(`${e.date}T${e.time}:00`), b = Date.parse(`${e.endedAt.date}T${e.endedAt.time}:00`);
  return Number.isFinite(a) && Number.isFinite(b) && b >= a ? Math.round((b - a) / 60000) : null;
}

/** Symptoms grouped by day, newest day first; inside a day newest first. */
export function groupByDay(list: readonly SymptomEntry[]): { date: DateKey; entries: SymptomEntry[] }[] {
  const m = new Map<DateKey, SymptomEntry[]>();
  for (const e of alive(list)) m.set(e.date, [...(m.get(e.date) ?? []), e]);
  return [...m].sort((a, b) => b[0].localeCompare(a[0])).map(([date, entries]) => ({ date, entries: newestFirst(entries) }));
}

export const symptomKey = (e: SymptomEntry) => (e.symptom === 'other' ? `other:${(e.other ?? '').trim().toLowerCase()}` : e.symptom);

export interface Trend { key: string; symptom: string; other?: string; count: number; avgSeverity: number; prevCount: number; prevAvgSeverity: number | null; direction: 'up' | 'down' | 'same' | 'new' }
const avg = (l: number[]) => (l.length ? Math.round((l.reduce((a, b) => a + b, 0) / l.length) * 10) / 10 : 0);
/**
 * Per symptom: how often and how strong in the last `days` days against the `days` before. Direction compares the count first, then the average severity
 * (a difference of 1 point or more). 'new' = nothing in the period before. Most frequent first.
 */
export function trends(list: readonly SymptomEntry[], today: DateKey, days = 30): Trend[] {
  const from = addDays(today, -(days - 1)), prevFrom = addDays(today, -(2 * days - 1));
  const by = new Map<string, { cur: SymptomEntry[]; prev: SymptomEntry[] }>();
  for (const e of alive(list)) {
    const k = symptomKey(e), g = by.get(k) ?? { cur: [], prev: [] };
    if (e.date >= from && e.date <= today) g.cur.push(e); else if (e.date >= prevFrom && e.date < from) g.prev.push(e);
    by.set(k, g);
  }
  const out: Trend[] = [];
  for (const [key, g] of by) {
    if (!g.cur.length) continue;
    const a = avg(g.cur.map((e) => e.severity)), b = g.prev.length ? avg(g.prev.map((e) => e.severity)) : null;
    const direction: Trend['direction'] = b === null ? 'new' : g.cur.length > g.prev.length ? 'up' : g.cur.length < g.prev.length ? 'down' : a - b >= 1 ? 'up' : b - a >= 1 ? 'down' : 'same';
    out.push({ key, symptom: g.cur[0].symptom, ...(g.cur[0].other ? { other: g.cur[0].other } : {}), count: g.cur.length, avgSeverity: a, prevCount: g.prev.length, prevAvgSeverity: b, direction });
  }
  return out.sort((x, y) => y.count - x.count || y.avgSeverity - x.avgSeverity || x.key.localeCompare(y.key));
}

/* ---------- sick days ---------- */
/** The episode she is in now: started, not ended, newest first. */
export const currentIllness = (l: readonly HealthEntry[]): IllnessEntry | undefined => newestFirst(illnessesOf(l).filter((e) => !e.end))[0];
/** Last day of an episode (today while it goes on). */
export const lastDay = (e: IllnessEntry, today: DateKey): DateKey => e.end ?? today;
export const illnessDays = (e: IllnessEntry, today: DateKey): number => Math.max(1, Math.round((Date.parse(`${lastDay(e, today)}T12:00:00`) - Date.parse(`${e.date}T12:00:00`)) / 86400000) + 1);
/** Episodes per calendar year, newest year first. */
export function episodesPerYear(list: readonly IllnessEntry[]): { year: number; count: number }[] {
  const m = new Map<number, number>();
  for (const e of alive(list)) { const y = Number(e.date.slice(0, 4)); m.set(y, (m.get(y) ?? 0) + 1); }
  return [...m].map(([year, count]) => ({ year, count })).sort((a, b) => b.year - a.year);
}
/** The temperature of an episode: the home reading it points at (one store, never copied). */
export const tempOf = (e: IllnessEntry, readings: readonly HomeReading[]): number | undefined => readings.find((r) => r.id === e.readingId && !r.deletedAt)?.value;

/* ---------- report ---------- */
type T = (key: string, opts?: Record<string, unknown>) => string;
const inR = (d: string, r: { from: string; to: string }) => d >= r.from && d <= r.to;
const num = (n: number, lang: string, dp = 1) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: dp });
const symptomName = (e: { symptom: string; other?: string }, t: T) => (e.symptom === 'other' && e.other ? e.other : t(`tracker.symptom.${e.symptom}`));
const dayLabel = (d: string, lang: string) => dayText(d, lang); // the shared PDF date format: 8. 11. 2026. / 8 Nov 2026

/** Doctor report: per symptom frequency and severity in the period, then the entries; sick episodes with temperatures; digestion. Empty when there is nothing. */
export function symptomsForReport(list: readonly HealthEntry[], readings: readonly HomeReading[], range: { from: DateKey; to: DateKey }, t: T, lang: string): Block[] {
  const blocks: Block[] = [];
  const syms = symptomsOf(list).filter((e) => inR(e.date, range));
  if (syms.length) {
    blocks.push({ t: 'table', cols: [{ label: t('tracker.r.date'), w: 1.6 }, { label: t('tracker.r.symptom'), w: 2.2 }, { label: t('tracker.r.sev'), w: 0.9, align: 'r' }, { label: t('tracker.r.details'), w: 3.2 }],
      rows: newestFirst([...syms]).map((e) => {
        const d = [e.areas?.length ? e.areas.map((a) => t(`tracker.area.${a}`)).join(', ') : '', e.duration ? (e.endedAt ? t('tracker.r.lasted', { time: hm(lasted(e) ?? 0) }) : t(`tracker.dur.${e.duration}`)) : '', e.triggers?.length ? `${t('tracker.r.trigger')}: ${e.triggers.map((x) => (TRIGGERS as readonly string[]).includes(x) ? t(`tracker.trigger.${x}`) : x).join(', ')}` : '', e.note ?? ''].filter(Boolean).join('; ');
        return [`${dayLabel(e.date, lang)} ${e.time}`, symptomName(e, t), `${e.severity}/10`, d];
      }), note: t('tracker.r.scale') });
  }
  const ill = illnessesOf(list).filter((e) => e.date <= range.to && lastDay(e, range.to) >= range.from);
  if (ill.length) {
    blocks.push({ t: 'h3', text: t('tracker.r.sick') });
    blocks.push({ t: 'table', cols: [{ label: t('tracker.r.from'), w: 1.6 }, { label: t('tracker.r.type'), w: 1.6 }, { label: t('tracker.r.days'), w: 0.8, align: 'r' }, { label: t('tracker.r.temp'), w: 1.2, align: 'r' }],
      rows: newestFirst([...ill]).map((e) => { const c = tempOf(e, readings); return [dayLabel(e.date, lang), t(`tracker.ill.${e.type}`), String(illnessDays(e, range.to)), c ? { text: `${num(c, lang)} °C`, ...(c >= FEVER_C ? { flag: 'high' as const } : {}) } : '']; }) });
    const per = episodesPerYear(illnessesOf(list));
    if (per.length) blocks.push({ t: 'p', text: `${t('tracker.r.perYear')}: ${per.map((p) => `${p.year}: ${p.count}`).join(', ')}`, muted: true });
  }
  blocks.push(...digestionForReport(list, range, t, lang));
  return blocks;
}
function hm(min: number) { return min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min` : `${min} min`; }

/* ---------- Bristol ---------- */
/**
 * Bristol Stool Form Scale, Lewis SJ, Heaton KW. Stool form scale as a useful guide to intestinal transit time. Scand J Gastroenterol 1997;32:920-924.
 * Short neutral labels follow the published descriptions (1 separate hard lumps ... 7 entirely liquid). Types 1-2 point to slow transit, 6-7 to fast; 3-4 are the usual range. No judgement is shown.
 */
export const BRISTOL = [1, 2, 3, 4, 5, 6, 7] as const;
export const BRISTOL_SOURCE = { label: 'Lewis & Heaton 1997, Scand J Gastroenterol 32:920-924', url: 'https://pubmed.ncbi.nlm.nih.gov/9299672/' };

/* ---------- bowel movements ---------- */
/** Flags a movement can carry, in the order they are shown. */
export const STOOL_FLAGS = ['urgency', 'pain', 'straining', 'blood'] as const;
export type StoolFlag = (typeof STOOL_FLAGS)[number];
/** Blood: a calm "worth mentioning to a doctor" line. NHS (constipation page): "have blood in your poo" is listed under "See a GP if you". */
export const BLOOD_SOURCE = { label: 'NHS: bleeding from the bottom', url: 'https://www.nhs.uk/conditions/bleeding-from-the-bottom-rectal-bleeding/' };

export interface DayCount { date: DateKey; /** movements that day; null = unknown (nothing logged and not marked "None today") */ count: number | null }
/** One entry per day of the window (oldest first). A day with movements is known; a "None today" day is a known zero; any other day is unknown, never zero. */
export function dailyCounts(list: readonly HealthEntry[], today: DateKey, days: number): DayCount[] {
  const by = new Map<DateKey, number>();
  for (const e of stoolsOf(list)) by.set(e.date, (by.get(e.date) ?? 0) + 1);
  const none = noneDaysOf(list);
  return Array.from({ length: days }, (_, i) => { const date = addDays(today, i - days + 1); return { date, count: by.get(date) ?? (none.has(date) ? 0 : null) }; });
}
const mon = (d: DateKey) => { const x = new Date(`${d}T12:00:00`); return addDays(d, -((x.getDay() + 6) % 7)); };
export interface Frequency {
  /** today's count (null = nothing logged yet) */
  today: number | null;
  /** average per day over the days that are known; null without any known day */
  perDay: number | null;
  /** the same times seven */
  perWeek: number | null;
  knownDays: number;
  /** per week (Monday first), oldest first: movements per known day, so a week with few logged days is not mistaken for a quiet one */
  weeks: { start: DateKey; movements: number; knownDays: number; perDay: number | null }[];
}
export function frequency(list: readonly HealthEntry[], today: DateKey, weeks = 8): Frequency {
  const first = addDays(mon(today), -7 * (weeks - 1));
  const span = Math.round((Date.parse(`${today}T12:00:00`) - Date.parse(`${first}T12:00:00`)) / 86400000) + 1;
  const all = dailyCounts(list, today, span);
  const known = all.filter((d) => d.count !== null);
  const sum = known.reduce((a, d) => a + d.count!, 0);
  const round = (n: number) => Math.round(n * 10) / 10;
  const out: Frequency['weeks'] = [];
  for (let w = 0; w < weeks; w++) {
    const start = addDays(first, 7 * w), ds = all.filter((d) => d.date >= start && d.date < addDays(start, 7) && d.count !== null);
    const m = ds.reduce((a, d) => a + d.count!, 0);
    out.push({ start, movements: m, knownDays: ds.length, perDay: ds.length ? round(m / ds.length) : null });
  }
  const t = all.find((d) => d.date === today)?.count ?? null;
  return { today: t, perDay: known.length ? round(sum / known.length) : null, perWeek: known.length ? round((sum / known.length) * 7) : null, knownDays: known.length, weeks: out };
}

/** Doctor report: how often (only over days she logged), Bristol types, flags, bloating. Empty when nothing is logged in the period. */
export function digestionForReport(list: readonly HealthEntry[], range: { from: DateKey; to: DateKey }, t: T, lang: string): Block[] {
  const st = stoolsOf(list).filter((e) => inR(e.date, range));
  const none = [...noneDaysOf(list)].filter((d) => inR(d, range));
  const bl = new Set(bloatingOf(list).filter((e) => inR(e.date, range)).map((e) => e.date)).size;
  if (!st.length && !none.length && !bl) return [];
  const blocks: Block[] = [{ t: 'h3', text: t('tracker.r.digestion') }];
  const known = new Set([...st.map((e) => e.date), ...none]);
  if (known.size) {
    const perDay = Math.round((st.length / known.size) * 10) / 10;
    blocks.push({ t: 'p', text: t('tracker.r.stoolFreq', { total: st.length, days: known.size, perDay: num(perDay, lang), perWeek: num(Math.round(perDay * 7 * 10) / 10, lang) }) });
  }
  const shaped = st.filter((e) => shapeOf(e));
  if (shaped.length) blocks.push({ t: 'p', text: `${t('tracker.r.shapes')}: ${SHAPES.map((g) => [g, shaped.filter((e) => shapeOf(e) === g).length] as const).filter(([, c]) => c).map(([g, c]) => `${t(`tracker.shape.${g}`)} ${c}x`).join(', ')}` });
  const types = st.filter((e) => e.bristol);
  if (types.length) {
    const cnt = [1, 2, 3, 4, 5, 6, 7].map((n) => [n, types.filter((e) => e.bristol === n).length] as const).filter(([, c]) => c);
    blocks.push({ t: 'p', text: `${t('tracker.r.bristol')}: ${cnt.map(([n, c]) => `${t('tracker.bristol.type', { n })} ${c}x`).join(', ')}` });
  }
  const flags = STOOL_FLAGS.map((f) => [f, st.filter((e) => e[f]).length] as const).filter(([, c]) => c);
  const colour = (e: StoolEntry) => (e.bloodColour ? ` (${t(`tracker.dig.bloodColour.${e.bloodColour}`)})` : '');
  if (flags.length) blocks.push({ t: 'p', text: `${t('tracker.r.stoolFlags')}: ${flags.map(([f, c]) => `${t(`tracker.dig.flag.${f}`)} ${c}x`).join(', ')}` });
  const bleed = st.filter((e) => e.blood);
  if (bleed.length) blocks.push({ t: 'p', text: `${t('tracker.dig.flag.blood')}: ${bleed.map((e) => `${dayLabel(e.date, lang)}${colour(e)}`).join('; ')}` });
  if (bl) blocks.push({ t: 'p', text: t('tracker.r.bloated', { count: bl }) });
  return blocks;
}

/** Double-tap guard: the newest bowel movement logged less than `windowMs` (default 3 min) before `nowMs`, by the moment it was created (not the editable time). */
export const DUPLICATE_MS = 3 * 60 * 1000;
export function recentStool(list: readonly HealthEntry[], nowMs: number, windowMs = DUPLICATE_MS): StoolEntry | undefined {
  const newest = [...stoolsOf(list)].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const at = newest ? Date.parse(newest.createdAt) : NaN;
  return newest && Number.isFinite(at) && nowMs - at >= 0 && nowMs - at < windowMs ? newest : undefined;
}
/** The movement the type tiles act on: the newest of the day (by creation). */
export const latestStool = (list: readonly HealthEntry[], date: DateKey): StoolEntry | undefined =>
  [...stoolsOf(list)].filter((e) => e.date === date).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

/* ---------- shape groups ---------- */
/** Hard = Bristol 1-2, Normal = 3-4, Loose = 5-7. */
export const SHAPES: readonly StoolShape[] = ['hard', 'normal', 'loose'];
export const STOOL_SIZES: readonly StoolSize[] = ['small', 'medium', 'large'];
export const groupOf = (bristol: number): StoolShape => (bristol <= 2 ? 'hard' : bristol <= 4 ? 'normal' : 'loose');
/** The group to show for an entry: the one she picked, else derived from an older entry's exact type. */
export const shapeOf = (e: Pick<StoolEntry, 'shape' | 'bristol'>): StoolShape | undefined => e.shape ?? (e.bristol ? groupOf(e.bristol) : undefined);
/** Patch for a tap on a group tile: picks it (and drops an exact type of another group); tapping the picked one clears both. */
export function shapePatch(e: Pick<StoolEntry, 'shape' | 'bristol'>, group: StoolShape): Pick<StoolEntry, 'shape' | 'bristol'> {
  if (shapeOf(e) === group) return { shape: undefined, bristol: undefined };
  return { shape: group, bristol: e.bristol && groupOf(e.bristol) === group ? e.bristol : undefined };
}
/** Patch for choosing an exact type: also selects its group. Choosing the same type again clears the exact type (the group stays). */
export const exactPatch = (e: Pick<StoolEntry, 'bristol'>, n: number): Pick<StoolEntry, 'shape' | 'bristol'> => ({ shape: groupOf(n), bristol: e.bristol === n ? undefined : n });
export const BLOOD_COLOURS = ['red', 'dark'] as const;
/** The calm line for blood: NHS "Bleeding from the bottom" page. Dark red or black poo is listed there under urgent advice; one-off bright red blood is "not usually a serious problem. But a GP can check". */
export const BLOOD_SOURCE_URL = 'https://www.nhs.uk/conditions/bleeding-from-the-bottom-rectal-bleeding/';
