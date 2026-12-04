import { dayText } from '../features/pdf/header.ts';
import type { DateKey, HomeReading } from './db/entities.ts';
import type { HealthEntry, HistoryRecord, VisitItem } from './db/health-entities.ts';
import { historyForReport, whenText } from './medicalHistory.ts';
import type { Block } from './pdf/model.ts';
import { ILLNESS_TYPES, illnessesOf, symptomKey, symptomsOf, symptomsForReport, stoolsOf, noneDaysOf } from './symptoms.ts';
import { pulseOf, waistHipRatio } from './readings.ts';
import { questionsForReport, visitNotesForReport } from './visitPrep.ts';

/**
 * HOOK for the doctor report: report-ready sections of the doctor trackers. Import `trackerSections` and `questionsForReport` and pass them as
 * `ReportInput.extra` and `ReportInput.questions`. Each section id can get an Include switch (`report.area.<id>` strings are registered by src/features/health/strings.ts).
 * Pure: pass the stores' rows, the period and the report's `t` / language.
 */
export interface TrackerData { health: readonly HealthEntry[]; history: readonly HistoryRecord[]; visits: readonly VisitItem[]; readings: readonly HomeReading[] }
export const TRACKER_AREAS = ['symptoms', 'history', 'visits'] as const;

export function trackerSections(d: TrackerData, range: { from: DateKey; to: DateKey }, t: (k: string, o?: Record<string, unknown>) => string, lang: string): { id: string; blocks: Block[] }[] {
  const visits: Block[] = visitNotesForReport(d.visits, range).flatMap((v): Block[] => [{ t: 'p', text: `${whenText(v.date, lang)}${v.doctor ? ` · ${v.doctor}` : ''}` }, { t: 'p', text: v.notes, muted: true }]);
  return [
    { id: 'symptoms', blocks: symptomsForReport(d.health, d.readings, range, t, lang) },
    { id: 'history', blocks: historyForReport(d.history, t, lang) },
    { id: 'visits', blocks: visits },
  ].filter((s) => s.blocks.length);
}
/** Page-1 summary rows ([label, text]) of the doctor trackers: main symptoms, sick episodes, bowel frequency, resting pulse. Only for the areas that are included; nothing when there is no data. */
export function trackerSummary(d: TrackerData, range: { from: DateKey; to: DateKey }, include: { symptoms?: boolean }, t: (k: string, o?: Record<string, unknown>) => string, lang: string, bodyRows: BodyLike[] = []): [string, string][] {
  const rows: [string, string][] = [];
  const num = (n: number, dp = 1) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: dp });
  if (include.symptoms !== false) {
    const syms = symptomsOf(d.health).filter((e) => e.date >= range.from && e.date <= range.to);
    if (syms.length) {
      const by = new Map<string, { n: number; name: string }>();
      for (const e of syms) { const k = symptomKey(e); by.set(k, { n: (by.get(k)?.n ?? 0) + 1, name: e.symptom === 'other' && e.other ? e.other : t(`tracker.symptom.${e.symptom}`) }); }
      rows.push([t('tracker.r.sumSymptoms'), [...by.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((x) => `${x.name} (${x.n})`).join(', ')]);
    }
    const ill = illnessesOf(d.health).filter((e) => e.date >= range.from && e.date <= range.to);
    if (ill.length) rows.push([t('tracker.r.sick'), `${t('tracker.r.sumSick', { count: ill.length })} (${[...new Set(ill.map((e) => e.type))].filter((x) => (ILLNESS_TYPES as readonly string[]).includes(x)).map((x) => t(`tracker.ill.${x}`).toLowerCase()).join(', ')})`]);
    const st = stoolsOf(d.health).filter((e) => e.date >= range.from && e.date <= range.to);
    const known = new Set([...st.map((e) => e.date), ...[...noneDaysOf(d.health)].filter((x) => x >= range.from && x <= range.to)]);
    if (known.size) rows.push([t('tracker.r.digestion'), t('tracker.r.sumStool', { perDay: num(Math.round((st.length / known.size) * 10) / 10), days: known.size })]);
  }
  const rest = pulseOf(d.readings.filter((r) => r.date >= range.from && r.date <= range.to) as HomeReading[], true).filter((r) => r.value);
  if (rest.length) rows.push([t('tracker.resting.card'), `${num(rest.reduce((a, r) => a + r.value!, 0) / rest.length, 0)}${lang === 'hr' ? '/min' : ' bpm'} (${rest.length})`]);
  const last = [...bodyRows].filter((b) => b.date <= range.to && b.waistCm && b.hipsCm).sort((a, b) => b.date.localeCompare(a.date))[0];
  const whr = last ? waistHipRatio(last.waistCm, last.hipsCm) : null;
  if (whr !== null) rows.push([t('tracker.body.ratio'), `${num(whr, 2)} (${dayText(last!.date, lang)})`]);
  return rows;
}
interface BodyLike { date: DateKey; waistCm?: number; hipsCm?: number }
export { questionsForReport, symptomsForReport, historyForReport, visitNotesForReport };
