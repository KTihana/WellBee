import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Segmented } from '../../components/ui';
import './strings.ts';
import { periodRange, type Span } from './period.ts';
import { PeriodView } from './PeriodView.tsx';
import { rangeTitle } from './reviewText.ts';
import { SundayCard } from '../mind/CareCards.tsx';
import { ReportCard } from '../report/ReportCard.tsx';
import { VisitPrepCard } from '../health/VisitPrepCard.tsx';
import { usePeriodReview } from './usePeriodReview.ts';
import { useReview } from './useReview.ts';

/** Health > Review: a week or a month, this one or any earlier one (‹ ›). Areas without data are simply not there. */
export default function ReviewPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const span: Span = params.get('span') === 'month' ? 'month' : 'week';
  const offset = Math.min(0, Math.round(Number(params.get('p')) || 0));
  const go = (s: Span, p: number) => setParams({ ...(s === 'month' ? { span: 'month' } : {}), ...(p ? { p: String(p) } : {}) }, { replace: true });
  const { review, input, earliest, patterns } = usePeriodReview(span, offset);
  const { review: rolling, dna } = useReview(span);
  const range = periodRange(span, input.today, offset);
  const canBack = !!earliest && range.from > earliest;
  return (
    <div className="review ui-stack" data-testid="review">
      <Segmented<Span> className="review__seg" label={t('review.label')} value={span} onChange={(v) => go(v, 0)}
        options={[{ value: 'week', label: t('review.week'), testId: 'review-week' }, { value: 'month', label: t('review.month'), testId: 'review-month' }]} />
      <div className="day-switcher">
        <button type="button" className="day-switcher__btn" aria-label={t('review.p.prev')} disabled={!canBack} onClick={() => go(span, offset - 1)} data-testid="review-prev"><ChevronLeft className="nav-icon" aria-hidden="true" /></button>
        <div className="day-switcher__label review__range" aria-live="polite" data-testid="review-range">{rangeTitle(range, i18n.language)}</div>
        <button type="button" className="day-switcher__btn" aria-label={t('review.p.next')} disabled={offset >= 0} onClick={() => go(span, offset + 1)} data-testid="review-next"><ChevronRight className="nav-icon" aria-hidden="true" /></button>
      </div>
      <PeriodView review={review} patterns={patterns} focus={offset === 0 ? rolling.focus : undefined} dna={offset === 0 ? dna : []} week={span === 'week' ? <SundayCard bare today={input.today} week={range} /> : undefined}
        extra={[{ id: 'visitprep', node: <VisitPrepCard /> }, { id: 'report', node: <ReportCard /> }]} />
    </div>
  );
}
