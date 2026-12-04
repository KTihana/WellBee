import type { TFunction } from 'i18next';
import type { DateKey } from './db/entities.ts';
import type { Block } from './pdf/model.ts';
import { dayText } from '../features/pdf/header.ts';
import { BLEED_GROUPS, GUM_CHIPS, monthsOf, type TeethReport } from './teeth.ts';
import type { TeethStep } from './db/teeth-entities.ts';
import { adherenceText, twiceADayText } from './adherence.ts';

type T = TFunction;
const alive = (n: number) => n > 0;

/** The "Teeth and gums" section of the doctor report: how the routine went, bleeding per kind of cleaning with its trend, the gum chips and the last and next dentist visit. Language-free input, words from `teeth.r.*`. */
export function teethSections(rep: TeethReport, t: T, lang: string, full = true): Block[] {
  const a = rep.adherence, blocks: Block[] = [];
  const any = rep.brush.count > 0 || a.brush + a.interdental + a.tongue + a.mouthwash + a.salt > 0 || rep.bleeding.answered > 0 || !!rep.lastVisit;
  if (!any) return blocks;
  const line = (n: number, step: TeethStep) => adherenceText(n, rep.since[step], rep.to, t, lang, a.skipped?.[step] ?? 0);
  const rows: [string, string][] = [];
  const brush = line(a.brush, 'brush');
  if (brush) rows.push([t('teeth.r.brush'), [brush, twiceADayText(a.brushedTwice, rep.since.brush, rep.to, t)].filter(Boolean).join('; ')]);
  for (const [step, label] of [['interdental', 'between'], ['tongue', 'tongue'], ['mouthwash', 'mouthwash'], ['salt', 'salt']] as const) {
    const l = line(a[step], step);
    if (l) rows.push([t(`teeth.r.${label}`), l]);
  }
  if (rows.length) blocks.push({ t: 'kv', rows });
  const groups = BLEED_GROUPS.map((g) => ({ g, r: rep.bleeding.byGroup[g] })).filter(({ r }) => alive(r.answered));
  if (groups.length) {
    blocks.push({ t: 'h3', text: t('teeth.r.bleeding') });
    blocks.push({ t: 'table', cols: [{ label: t('teeth.r.colKind'), w: 3 }, { label: t('teeth.r.colAnswers'), w: 1.4, align: 'r' }, { label: t('teeth.r.colBleeding'), w: 1.6, align: 'r' }, { label: t('teeth.r.colLot'), w: 1.2, align: 'r' }, { label: t('teeth.r.colTrend'), w: 2 }],
      rows: groups.map(({ g, r }) => [{ text: t(`teeth.gums.g.${g}`), bold: true }, String(r.answered), String(r.bleeding), String(r.lot), r.trend ? t(`teeth.gums.w.${r.trend}`) : '–']),
      note: t('teeth.r.bleedNote') });
  }
  const chips = GUM_CHIPS.filter((c) => rep.chips[c] > 0);
  if (chips.length) blocks.push({ t: 'p', text: `${t('teeth.r.chips')}: ${chips.map((c) => `${t(`teeth.gum.${c}`).toLowerCase()} (${t('teeth.r.daysN', { count: rep.chips[c] })})`).join(', ')}` });
  const dentist: [string, string][] = [];
  if (rep.lastVisit) dentist.push([t('teeth.r.lastVisit'), dayText(rep.lastVisit.date as DateKey, lang)]);
  if (rep.nextDue) dentist.push([t('teeth.r.nextVisit'), dayText(rep.nextDue as DateKey, lang)]);
  if (full && rep.brush.last) {
    const every = rep.brush.avgDays === null ? '' : t('teeth.r.every', { n: monthsOf(rep.brush.avgDays).toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB') });
    dentist.push([t('teeth.r.brushChange'), [t('teeth.r.last', { date: dayText(rep.brush.last, lang) }), every].filter(Boolean).join(', ')]);
  }
  if (dentist.length) blocks.push({ t: 'kv', rows: dentist });
  return blocks;
}

/** One line for page 1, only when bleeding keeps showing up although she cleans between the teeth regularly. */
export function teethSummary(rep: TeethReport, include: { teeth?: boolean }, t: T): [string, string][] {
  return include.teeth !== false && rep.bleeding.persistent ? [[t('teeth.r.summaryLabel'), t('teeth.r.summaryText')]] : [];
}
