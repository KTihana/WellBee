import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { Card, Disclosure, SortableStack, type SortItem } from '../../components/ui';
import type { DnaRec } from '../../lib/dna/recommend.ts';
import type { Pattern } from '../../lib/habitPatterns.ts';
import type { PeriodReview } from './period.ts';
import type { Focus } from './review.ts';
import { reviewTexts } from './reviewText.ts';
import { patternText, useHours } from './ReviewView.tsx';
import '../habits/strings.ts';
import '../dna/dnaStrings.ts';
import '../nutrition/strings.ts';
import './strings.ts';

type T = (k: string, o?: Record<string, unknown>) => string;
const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/** The rows of one period (only areas with data), then the habit patterns, then (this period only) one gentle next step. */
export function PeriodView({ review, patterns, focus, dna, week, extra = [] }: { review: PeriodReview; patterns: Pattern[]; focus?: Focus; dna: DnaRec[]; /** the gentle week in words (Mind), merged into the same summary card */ week?: ReactNode; /** more cards of the page, movable with the rest */ extra?: SortItem[] }) {
  const { t: tr, i18n } = useTranslation();
  const t = tr as unknown as T;
  const hours = useHours();
  const [why, setWhy] = useState(false);
  const long = (r: { value: string; delta?: string }) => r.value.length > 22 && !!r.delta; // a long value leaves no room beside its change: the change goes under it, level with the sub-line
  const rows = reviewTexts(review, tr, i18n.language, true);
  const focusLine = focus ? (focus.k === 'gap' ? t('review.focus.gap', { n: t(`food.nutrient.${focus.nutrient}`), l: lowerFirst(t(`food.nutrient.${focus.nutrient}`)) }) : t('review.focus.sleep', { h: hours(focus.minutes) })) : null;
  return (
    <SortableStack pageId="review" className="ui-stack" testId="review-cards" items={[
      { id: 'rows', node: (
      <Card className="ui-stack" data-testid="review-rows">
        {rows.length === 0
          ? <p className="ui-muted" data-testid="review-empty">{t('review.p.noData')}</p>
          : <ul className="review__list">{rows.map((r) => (
            <li key={r.key} className={`prow${r.value.length > 30 ? ' prow--wide' : long(r) ? ' prow--long' : ''}`} data-row={r.key}>
              <span className="prow__label">{r.label}</span>
              <span className="prow__value">{r.value}{r.delta && !long(r) && <span className="prow__delta" data-testid={`delta-${r.key}`}>{r.delta}</span>}</span>
              {r.sub && <span className="prow__sub ui-muted">{r.sub}</span>}
              {r.delta && long(r) && <span className="prow__delta prow__delta--sub" data-testid={`delta-${r.key}`}>{r.delta}</span>}
            </li>))}</ul>}
        {week && <div className="review__week" data-testid="review-week-words">{week}</div>}
      </Card>) },
      ...(patterns.length > 0 ? [{ id: 'patterns', node: (
        <Card className="ui-stack" data-testid="review-patterns">
          <div className="ui-card__title">{t('patterns.title')}</div>
          <ul className="review__list">{patterns.map((p) => <li key={p.habit} data-habit={p.habit} data-outcome={p.outcome}>{patternText(p, t, hours)}</li>)}</ul>
          <p className="ui-muted">{t('patterns.note')}</p>
        </Card>) }] : []),
      ...(focusLine ? [{ id: 'focus', node: (
        <Card className="ui-stack" data-testid="review-focus">
          <div className="ui-card__title">{t('review.focusTitle')}</div>
          <p>{focusLine}</p>
          {dna.length > 0 && <Disclosure open={why} onToggle={() => setWhy(!why)} testId="review-why">{t('review.why')}</Disclosure>}
          {why && dna.map((r) => <p key={r.id} className="ui-muted">{t('review.focus.dna', { line: t(`dna.val.${r.value}`), genes: [...new Set(r.why.map((w) => w.gene))].join(', '), evidence: t(`dna.evidence.${r.evidence}`).toLowerCase() })}</p>)}
        </Card>) }] : []),
      ...extra,
    ]} />
  );
}
