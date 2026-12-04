import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure } from '../../components/ui';
import { sleepByPhase, symptomPatterns } from '../../lib/cycle-insights.ts';
import { buildRows } from '../../lib/sleep-insights.ts';
import { lenText } from '../sleep/format.ts';
import { useSleepInputs } from '../sleep/hooks.ts';
import '../sleep/dreamStrings.ts';
import { useCycle } from './store.ts';
import './strings.ts';
import './phaseStrings.ts';

const pts = (n: number, lang: string) => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(Math.round(Math.abs(n) * 10) / 10);

/** "Patterns in your cycle": up to 3 recurring symptoms (by cycle day) and how sleep differs by phase. One quiet card, hidden when there is nothing to say. */
export function PatternsCard() {
  const { t, i18n } = useTranslation();
  const { model, days, paused } = useCycle();
  const inputs = useSleepInputs();
  const [why, setWhy] = useState(false);
  const symptoms = useMemo(() => symptomPatterns(model, days), [model, days]);
  const sleep = useMemo(() => sleepByPhase(model, buildRows(inputs)), [model, inputs]);
  if (paused || (symptoms.length === 0 && !sleep)) return null;
  const sleepLine = sleep && (sleep.metric === 'duration'
    ? t(sleep.diff > 0 ? 'cycle.patterns.longer' : 'cycle.patterns.shorter', { len: lenText(t, Math.abs(sleep.diff)) })
    : t(sleep.diff > 0 ? 'cycle.patterns.better' : 'cycle.patterns.worse', { pts: pts(sleep.diff, i18n.language) }));
  return (
    <Card className="cycle-patterns" data-testid="cycle-patterns">
      <div><div className="ui-card__title">{t('cycle.patterns.title')}</div><div className="ui-muted">{t('cycle.patterns.sub')}</div></div>
      <ul className="cycle-patterns__list">
        {symptoms.map((p) => (
          <li key={p.symptom} className="cycle-patterns__item" data-testid="pattern-item" data-symptom={p.symptom} data-strength={p.strength}>
            <span className="cycle-patterns__top">
              <span className="cycle-patterns__name">{t('cycle.patterns.around', {
                symptom: t(`cycle.symptom.${p.symptom}`, { defaultValue: p.symptom }),
                days: p.from === p.to ? t('cycle.patterns.single', { n: p.from }) : t('cycle.patterns.range', { from: p.from, to: p.to }),
              })}</span>
              <span className="cycle-patterns__strength" data-strength={p.strength}>{t(`sleep.insights.strength.${p.strength}`)}</span>
            </span>
            <span className="ui-muted">{t('cycle.patterns.counts', { hits: p.hits, cycles: p.cycles })}</span>
          </li>
        ))}
        {sleep && (
          <li className="cycle-patterns__item" data-testid="pattern-sleep" data-phase={sleep.phase} data-strength={sleep.strength}>
            <span className="cycle-patterns__top">
              <span className="cycle-patterns__name">{t('cycle.patterns.sleepName', { phase: t(`cycle.${sleep.phase}`) })}: {sleepLine}</span>
              <span className="cycle-patterns__strength" data-strength={sleep.strength}>{t(`sleep.insights.strength.${sleep.strength}`)}</span>
            </span>
            <span className="ui-muted">{t('cycle.patterns.sleepCounts', { nIn: sleep.nIn, nOut: sleep.nOut })}</span>
          </li>
        )}
      </ul>
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="patterns-why-toggle">{t('cycle.patterns.why')}</Disclosure>
      {why && <div className="cycle-patterns__why" data-testid="patterns-why"><p className="ui-muted">{t('cycle.patterns.whyText')}</p></div>}
    </Card>
  );
}
