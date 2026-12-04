import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure } from '../../components/ui';
import { MIN_GROUP } from '../../lib/sleep-insights.ts';
import type { MoodInsight } from '../../lib/mood-insights.ts';
import { useMoodPatterns } from './useMoodPatterns.ts';
import './stressStrings.ts';

/** "Mood patterns": at most 3 lines, each with how strong the link is; hidden when there is not enough data. */
export function MoodPatterns() {
  const { t } = useTranslation();
  const list = useMoodPatterns();
  const [why, setWhy] = useState(false);
  if (list.length === 0) return null; // no empty widgets
  const line = (i: MoodInsight) => {
    const when = t(`moodPatterns.when.${i.factor}`);
    return `${t(`moodPatterns.outcome.${i.outcome}.${i.effect}`)} ${when}`;
  };
  return (
    <Card className="span-all mood-patterns" data-testid="mood-patterns">
      <div className="ui-card__title">{t('moodPatterns.title')}</div>
      <ul className="mood-patterns__list">
        {list.map((i) => (
          <li key={i.factor} className="mood-patterns__item" data-testid="mood-pattern" data-factor={i.factor} data-strength={i.strength}>
            {line(i)}<span className="mood-patterns__strength"> · {t(`moodPatterns.strength.${i.strength}`)}</span>
          </li>
        ))}
      </ul>
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="mood-patterns-why-toggle">{t('moodPatterns.why')}</Disclosure>
      {why && (
        <div className="mood-patterns__why" data-testid="mood-patterns-why">
          <p className="ui-muted">{t('moodPatterns.whyText', { n: MIN_GROUP })}</p>
          <p className="ui-muted">{t('moodPatterns.whyUnknown')}</p>
        </div>
      )}
    </Card>
  );
}
