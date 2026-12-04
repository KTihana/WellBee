import type { TFunction } from 'i18next';
import type { PdfDoc } from '../../lib/pdf/model.ts';
import type { Pattern } from '../../lib/habitPatterns.ts';
import { dayText, whoLine } from '../pdf/header.ts';
import '../pdf/strings.ts';
import type { Profile } from '../../lib/db/entities.ts';
import type { PeriodReview } from './period.ts';
import { rangeTitle, reviewTexts } from './reviewText.ts';
import './strings.ts';

/** The review as a PDF document: the period, then one table with a row for every area that has data. File name: wellbee-review-YYYY-MM.pdf (a week uses its first day: YYYY-MM-DD). */
export function reviewPdf(r: PeriodReview, patterns: string[], t: TFunction, lang: string, today: string, profile?: Partial<Profile> | null): PdfDoc {
  const rows = reviewTexts(r, t, lang);
  const title = t(r.range.span === 'week' ? 'review.p.pdfWeek' : 'review.p.pdfMonth') as string;
  const period = `${rangeTitle(r.range, lang)} (${dayText(r.range.from, lang)} – ${dayText(r.range.upTo, lang)})`;
  const who = whoLine(profile, today, t);
  return {
    title, lang, lines: [period, ...(who ? [who] : [])], runningTitle: `${title}, ${rangeTitle(r.range, lang)}`,
    footer: t('pdf.generated', { date: dayText(today, lang) }) as string, pageLabel: (n, total) => t('pdf.page', { n, total }) as string,
    blocks: [
      { t: 'table', cols: [{ label: t('review.p.colArea') as string, w: 2.2 }, { label: t('review.p.colResult') as string, w: 3.4 }, { label: t('review.p.colChange') as string, w: 1.6 }, { label: t('review.p.colNote') as string, w: 3.2 }], rows: rows.map((x) => [{ text: x.label, bold: true }, x.value, x.delta ?? '', x.sub ?? '']) },
      ...(patterns.length ? [{ t: 'h2' as const, text: t('patterns.title') as string }, { t: 'list' as const, items: patterns }, { t: 'p' as const, text: t('patterns.note') as string, muted: true }] : []),
    ],
  };
}
export const reviewFileName = (r: PeriodReview): string => `wellbee-review-${r.range.span === 'month' ? r.range.from.slice(0, 7) : r.range.from}.pdf`;
export type { Pattern };
