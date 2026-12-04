import { dayText } from '../features/pdf/header.ts';
import type { Block } from './pdf/model.ts';
import type { MindReportData } from './mind/care.ts';

/** Mind phase 2 for the doctor report: report ids `mindCycle` (DRSP-style summary by cycle phase), `mindHard`, `mindGood`. All three are off until she includes them (src/features/report/areas.ts). Pure; counts and her own words only, no scores. */
export const MIND_AREAS = ['mindCycle', 'mindHard', 'mindGood'] as const;
type T = (k: string, o?: Record<string, unknown>) => string;
const FOCUS_KEYS = ['scattered', 'foggy', 'okay', 'good', 'sharp'] as const;
const MOOD_KEYS = ['rough', 'low', 'okay', 'good', 'great'] as const;

export function mindSections(d: MindReportData, t: T, lang: string): { id: string; blocks: Block[] }[] {
  const out: { id: string; blocks: Block[] }[] = [];
  const r = (k: string, o?: Record<string, unknown>) => t(`report.d.mind.${k}`, o);
  if (d.pms.length || d.focusDays > 0) {
    const blocks: Block[] = [{ t: 'p', text: r('note'), muted: true }];
    if (d.focusDays > 0 && d.focusAvg != null) blocks.push({ t: 'kv', rows: [[r('focusLabel'), r('focusLine', { x: t(`care.focus.${FOCUS_KEYS[Math.round(d.focusAvg) - 1]}`).toLowerCase(), count: d.focusDays })]] });
    for (const p of d.pms) {
      const rows: [string, string][] = [...(p.checkDays ? [[r('phaseDays', { count: p.checkDays }), p.symptoms.length ? '' : r('quiet')] as [string, string]] : [])];
      for (const x of p.symptoms) rows.push([t(`care.pms.${x.key}`), t('care.phase.days', { n: x.days, total: p.checkDays })]);
      if (p.focus != null) rows.push([r('focusLabel'), r('focusLine', { x: t(`care.focus.${FOCUS_KEYS[Math.round(p.focus) - 1]}`).toLowerCase(), count: p.focusDays })]);
      if (p.mood != null) rows.push([t('care.phase.moodLabel'), r('moodMostly', { mood: t(`today.mood.level.${MOOD_KEYS[Math.round(p.mood) - 1]}`).toLowerCase(), count: p.moodDays })]);
      blocks.push({ t: 'h3', text: t(`cycle.${p.phase}`) }, { t: 'kv', rows: rows.map(([a, b]): [string, string] => [a, b || '–']) });
    }
    out.push({ id: 'mindCycle', blocks });
  }
  const h = d.hard;
  if (h.n) {
    const rows: [string, string][] = [[t('care.sunday.hard'), r('hardCount', { count: h.n, days: r('daysN', { count: h.days }) })]];
    if (h.strong) rows.push([r('hardStrong'), String(h.strong)]);
    if (h.triggers.length) rows.push([r('hardCommon'), h.triggers.map((x) => t(`care.hard.t.${x.key}`).toLowerCase()).join(', ')]);
    if (h.part) rows.push([r('hardPart'), t(`care.hard.part.${h.part}`)]);
    out.push({ id: 'mindHard', blocks: [{ t: 'kv', rows }] });
  }
  if (d.goodLines.length) out.push({ id: 'mindGood', blocks: [{ t: 'p', text: r('goodNote'), muted: true }, { t: 'list', items: d.goodLines.slice(0, 30).map((g) => `${dayText(g.date, lang)} – ${g.lines.join(' · ')}`) }] });
  return out;
}
