/** Words for the period review rows (the screen and the PDF both use this). `t` is i18next's t, `lang` 'en' | 'hr'. */
import type { TFunction } from 'i18next';
import { goalName, milestoneText } from '../goals/format.ts';
import { labShort, labTest } from '../../lib/labs/tests.ts';
import type { Delta, PeriodReview, Range, Row, RowKey } from './period.ts';
import '../goals/strings.ts';
import '../cycle/strings.ts';
import '../experiments/strings.ts';
import '../today/strings.ts';
import './strings.ts';

export interface RowText { key: RowKey; label: string; value: string; delta?: string; sub?: string }

export const hm = (min: number): string => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`; };
const num = (n: number, lang: string, dp = 0) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-US', { maximumFractionDigits: dp });

export function deltaText(d: Delta, lang: string): string {
  const a = d.dir === 'up' ? '↑' : '↓';
  switch (d.unit) {
    case 'min': return `${a} ${hm(d.amount)}`;
    case 'kcal': return `${a} ${num(d.amount, lang)} kcal`;
    case 'ml': return `${a} ${num(d.amount, lang)} ml`;
    case 'steps': return `${a} ${num(d.amount, lang)}`;
    case 'kg': return `${a} ${num(d.amount, lang, 1)} kg`;
    case 'pct': return `${a} ${num(d.amount, lang)}%`;
    default: return `${a} ${num(d.amount, lang)}`;
  }
}

/** The average rested feeling (1 to 5) as a gentle word, never a score. */
const restedWord = (q: number) => (q >= 4.5 ? 'restedHigh' : q >= 3.5 ? 'restedMid' : q >= 2.5 ? 'restedLow' : 'restedNone');

export function rowText(row: Row, t: TFunction, lang: string, screen = false): RowText {
  const v = row.vals as Record<string, number | string | string[] | undefined>;
  const n = (k: string, dp = 0) => num(Number(v[k] ?? 0), lang, dp);
  const p = (k: string, o: Record<string, unknown> = {}) => t(`review.p.${k}`, o) as string;
  let value = '', sub: string | undefined;
  switch (row.key) {
    case 'food': value = p(screen ? 'foodShort' : 'food', { kcal: n('kcal'), protein: n('protein') }); sub = p('aDayOn', { days: v.days }); break;
    case 'water': value = `${n('ml')} ml`; sub = p('aDayOn', { days: v.days }); break;
    case 'sleep': value = hm(Number(v.min)); sub = v.quality != null ? p('nightsQ', { count: Number(v.nights), word: p(restedWord(Number(v.quality))) }) : p('nights', { count: Number(v.nights) }); break;
    case 'mood': value = p('moodMostly', { level: (t(`today.mood.level.${v.level}`) as string).toLowerCase() }); sub = p('checkins', { count: Number(v.n) }); break;
    case 'stress': value = p(`stress${v.level}`); sub = p('checkins', { count: Number(v.n) }); break;
    case 'workouts': value = p('workouts', { count: Number(v.n), min: v.min }); break;
    case 'workoutsPlanned': value = p('workoutsPlanned', { done: v.done, planned: v.planned }); sub = Number(v.min) ? p('minutes', { min: v.min }) : undefined; break;
    case 'sets': value = Number(v.sets) === Number(v.of) ? p('sets', { count: Number(v.sets) }) : p('setsOf', { sets: v.sets, of: v.of }); sub = p('exercises', { count: Number(v.exercises) }); break;
    case 'steps': value = p('stepsDay', { n: n('avg') }); sub = p('days', { count: Number(v.days) }); break;
    case 'supplements': value = `${n('pct')}%`; sub = p('takenOf', { taken: v.taken, expected: v.expected }); break;
    case 'skin': value = p('skin', { am: v.am, pm: v.pm }); sub = p('ofDays', { count: Number(v.days) }); break;
    case 'meditation': case 'cold': value = p('practiceV', { count: Number(v.n), min: n('min') }); sub = p('days', { count: Number(v.days) }); break;
    case 'hair': value = p('times', { count: Number(v.n) }); break;
    case 'cycle': {
      const parts: string[] = [];
      if (Number(v.started)) parts.push(p('periodStarted'));
      if (Number(v.flowDays)) parts.push(p('flowDays', { count: Number(v.flowDays), level: (t(`cycle.flow.${v.flow}`) as string).toLowerCase() }));
      if (v.cramps != null && Number(v.cramps) > 0) parts.push(p('cramps', { level: (t(`cycle.cramps.${['none', 'mild', 'moderate', 'strong', 'severe'][Number(v.cramps)]}`) as string).toLowerCase() }));
      if (v.colour) parts.push(p('colour', { colour: (t(`cycle.colour.${v.colour}`) as string).toLowerCase().replace(/­/g, '') }));
      value = parts.join(', '); value = value.charAt(0).toUpperCase() + value.slice(1);
      const sym = (v.symptoms as string[] | undefined) ?? [];
      if (sym.length) sub = sym.map((s) => t(`cycle.symptom.${s}`, { defaultValue: s }) as string).join(', ');
      break;
    }
    case 'bp': value = `${v.sys}/${v.dia} mmHg`; sub = [p('readings', { count: Number(v.n) }), v.pulse != null ? `${p('pulseShort')} ${v.pulse} bpm` : ''].filter(Boolean).join(', '); break;
    case 'glucose': value = `${n('mmol', 1)} mmol/L`; sub = p('readings', { count: Number(v.n) }); break;
    case 'pulse': value = `${v.bpm} bpm`; sub = p('readings', { count: Number(v.n) }); break;
    case 'temp': value = `${n('c', 1)} °C`; sub = p('readings', { count: Number(v.n) }); break;
    case 'labs': {
      value = p('labReports', { count: Number(v.reports) });
      const out = ((v.out as string[] | undefined) ?? []).map((s) => { const [id, flag] = s.split(':'); const test = labTest(id); return `${test ? labShort(test, lang) : id} (${t(`review.p.${flag}`)})`; });
      sub = out.length ? p('outside', { list: out.slice(0, 4).join(', ') }) : p('allInRange');
      break;
    }
    case 'weight': value = `${n('kg', 1)} kg`; sub = Number(v.n) > 1 ? p('weightReadings', { count: Number(v.n), min: n('min', 1), max: n('max', 1) }) : undefined; break;
    case 'goals': {
      value = p('stepsReached', { count: Number(v.n) });
      sub = ((v.items as string[] | undefined) ?? []).map((s) => {
        const [kind, val, label, title] = s.split('|');
        const g = { kind: kind as never, title: title || undefined, target: undefined };
        const m = milestoneText(t, kind as never, { id: 'x', value: val === '' ? undefined : Number(val), label: label || undefined });
        return `${goalName(t, g)}: ${m}`;
      }).join(', ');
      break;
    }
    case 'experiments': {
      value = ((v.names as string[] | undefined) ?? []).map((s) => { const [k, title] = s.split('|'); return k === 'custom' ? title || (t('exp.preset.custom') as string) : (t(`exp.preset.${k}`) as string); }).join(', ');
      sub = Number(v.ticks) ? p('ticked', { count: Number(v.ticks) }) : undefined;
      break;
    }
  }
  return { key: row.key, label: t(`review.p.label.${row.key === 'workoutsPlanned' ? 'workouts' : row.key}`) as string, value, ...(sub ? { sub } : {}), ...(row.delta ? { delta: deltaText(row.delta, lang) } : {}) };
}

/** `screen`: the wording for the app (one-line food), the PDF keeps its own. */
export const reviewTexts = (r: PeriodReview, t: TFunction, lang: string, screen = false): RowText[] => r.rows.map((row) => rowText(row, t, lang, screen));

/** "9 – 15 Nov 2026" / "November 2026" */
export function rangeTitle(r: Range, lang: string): string {
  const loc = lang === 'hr' ? 'hr-HR' : 'en-GB';
  const d = (k: string) => new Date(`${k}T12:00:00`);
  if (r.span === 'month') { const s = d(r.from).toLocaleDateString(loc, { month: 'long', year: 'numeric' }); return s.charAt(0).toUpperCase() + s.slice(1); }
  const a = d(r.from), b = d(r.to);
  const same = a.getMonth() === b.getMonth();
  const left = a.toLocaleDateString(loc, same ? { day: 'numeric' } : { day: 'numeric', month: 'short' });
  return `${left} – ${b.toLocaleDateString(loc, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}
