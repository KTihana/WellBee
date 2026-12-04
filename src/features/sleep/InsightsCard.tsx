import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure } from '../../components/ui';
import { MIN_GROUP, type Insight } from '../../lib/sleep-insights.ts';
import { lenText } from './format.ts';
import { useDreamLinks, useInsights } from './hooks.ts';
import './dreamStrings.ts';

const pts = (n: number, lang: string) => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(Math.round(Math.abs(n) * 10) / 10);

/** "What seems to help or hurt": only patterns with enough nights, strength and counts shown honestly. Hidden when there is nothing to say. */
export function InsightsCard() {
  const { t, i18n } = useTranslation();
  const list = useInsights();
  const links = useDreamLinks();
  const [why, setWhy] = useState(false);
  if (list.length === 0 && links.length === 0) return null; // no empty widgets
  const sentence = (i: Insight) => i.metric === 'duration'
    ? t(i.diff > 0 ? 'sleep.insights.longer' : 'sleep.insights.shorter', { len: lenText(t, Math.abs(i.diff)) })
    : t(i.diff > 0 ? 'sleep.insights.better' : 'sleep.insights.worse', { pts: pts(i.diff, i18n.language) });
  const group = (effect: Insight['effect']) => {
    const rows = list.filter((i) => i.effect === effect);
    if (!rows.length) return null;
    return (
      <div className="sleep-ins__group" data-testid={`ins-${effect}`}>
        <div className="ui-muted">{t(`sleep.insights.${effect}`)}</div>
        <ul className="sleep-ins__list">
          {rows.map((i) => (
            <li key={i.factor} className="sleep-ins__item" data-testid="ins-item" data-factor={i.factor} data-strength={i.strength}>
              <span className="sleep-ins__top"><span className="sleep-ins__name">{t(`sleep.insights.factor.${i.factor}`)}</span><span className="sleep-ins__strength" data-strength={i.strength}>{t(`sleep.insights.strength.${i.strength}`)}</span></span>
              <span className="ui-muted">{sentence(i)}. {t('sleep.insights.counts', { nYes: i.nYes, nNo: i.nNo })}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  };
  return (
    <Card className="sleep-ins" data-testid="sleep-insights">
      <div><div className="ui-card__title">{t('sleep.insights.title')}</div><div className="ui-muted">{t('sleep.insights.sub')}</div></div>
      {group('helps')}
      {group('hurts')}
      {links.length > 0 && (
        <div className="sleep-ins__group" data-testid="ins-dreams">
          <div className="ui-muted">{t('sleep.dreamLinks.title')}</div>
          <ul className="sleep-ins__list">
            {links.map((l) => (
              <li key={l.factor} className="sleep-ins__item" data-testid="ins-dream-item" data-factor={l.factor} data-strength={l.strength}>
                <span className="sleep-ins__top"><span className="sleep-ins__name">{t(`sleep.dreamLinks.factor.${l.factor}`)}</span><span className="sleep-ins__strength" data-strength={l.strength}>{t(`sleep.insights.strength.${l.strength}`)}</span></span>
                <span className="ui-muted">{t(`sleep.dreamLinks.${l.effect}`)}: {t('sleep.dreamLinks.counts', { a: l.yesDreams, b: l.nYes, c: l.noDreams, d: l.nNo })}.</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="ins-why-toggle">{t('sleep.insights.why')}</Disclosure>
      {why && (
        <div className="sleep-why" data-testid="ins-why">
          <p className="ui-muted">{t('sleep.insights.whyText', { n: MIN_GROUP })}</p>
          <p className="ui-muted">{t('sleep.insights.whyUnknown')}</p>
        </div>
      )}
    </Card>
  );
}
