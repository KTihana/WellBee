import { useTranslation } from 'react-i18next';
import { Card, SeeLink } from '../../components/ui';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow.ts';
import './strings.ts';
import { hasContent, nudgeSpan } from './review.ts';
import { winText } from './ReviewView.tsx';
import { useReview } from './useReview.ts';

/** Today, Sundays (the week) and the 1st (the month) only: one or two wins and a link to the full review. Nothing without data. */
export function ReviewNudge() {
  const today = dayKeyOf(useNow());
  const span = nudgeSpan(today);
  if (!span) return null;
  return <Inner span={span} />;
}

function Inner({ span }: { span: 'week' | 'month' }) {
  const { t: tr } = useTranslation();
  const t = tr as unknown as (k: string, o?: Record<string, unknown>) => string;
  const { review } = useReview(span);
  if (!hasContent(review)) return null;
  return (
    <Card className="ui-stack" data-testid="review-nudge">
      <div className="ui-card__title">{t(span === 'week' ? 'review.inShort' : 'review.inShortMonth')}</div>
      {review.wins.slice(0, 2).map((w) => <p key={w.k}>{winText(w, t)}</p>)}
      <SeeLink to={span === 'week' ? '/health/review' : '/health/review?span=month'} data-testid="review-nudge-link">{t('review.see')}</SeeLink>
    </Card>
  );
}
