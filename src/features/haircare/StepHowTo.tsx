import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import type { HairProduct } from '../../lib/db/hair-entities.ts';
import { directionsOf, hairRulesFor, howOf, rangeText, RULE_SOURCES, SOURCE_OF, SOURCES } from '../../lib/hair/howTo.ts';
import type { RoutineStep, StepKey } from '../../lib/hair/routine.ts';
import './howStrings.ts';
import './strings.ts';

type P = Pick<HairProduct, 'type' | 'name' | 'info'>;

/**
 * The full how-to of one step, the same in the step sheet and on the guided screen: hair state, where, amount, how long, rinse and one tip,
 * with the AAD pages it follows. A product's own directions replace the generic time and rinse lines; when the label may be more specific it says to check it.
 */
export function StepHowTo({ stepKey, product, prefix }: { stepKey: StepKey; product?: P | null; prefix: string }) {
  const { t } = useTranslation();
  const h = howOf(stepKey, product);
  const own = directionsOf(product);
  const time = h.time ? t(`hair.how.${h.time.kind}`, { n: rangeText(h.time.min, h.time.max) }) : t('hair.how.noWait');
  const rows: [string, string, string?][] = [
    ...(own ? [['own', own] as [string, string]] : []),
    ['state', t(`hair.how.stateLong.${h.state}`)],
    ['where', t(`hair.how.whereLong.${h.where}`)],
    ['amount', t(`hair.step.${stepKey}.amount`)],
    ...(own ? [] : [['time', time, h.label && product ? t('hair.how.checkLabel') : undefined] as [string, string, string?], ['rinse', t(h.rinse ? 'hair.how.rinseYes' : 'hair.how.rinseNo')] as [string, string]]),
    ['tip', t(`hair.step.${stepKey}.tip`)],
  ];
  return (
    <div className="hair-how" data-testid={`${prefix}-howto`}>
      <dl className="hair-how__list">
        {rows.map(([k, v, note]) => (
          <div key={k} className="hair-how__row" data-testid={`${prefix}-how-${k}`}>
            <dt className="hair-how__label">{t(`hair.how.label.${k}`)}</dt>
            <dd className="hair-how__value">{v}{note && <span className="hair-how__note">{note}</span>}</dd>
          </div>
        ))}
      </dl>
      {!own && (
        <p className="ui-muted hair-how__src" data-testid={`${prefix}-how-src`}>
          {t('hair.how.method')}: {SOURCE_OF[stepKey].map((id, i) => <span key={id}>{i > 0 && ', '}<a className="ui-link" href={SOURCES[id].url} target="_blank" rel="noreferrer">{SOURCES[id].label}</a></span>)}
        </p>
      )}
    </div>
  );
}

/** One quiet "Why this order?" under the wash routine: the rules that apply to these steps, each with its source (same pattern as Skin care). */
export function HairWhy({ steps }: { steps: readonly Pick<RoutineStep, 'key' | 'product'>[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rules = hairRulesFor(steps);
  return (
    <div data-testid="hair-layer-why">
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId="hair-layer-why-toggle">{t('hair.how.why')}</Disclosure>
      {open && (
        <ul className="ui-stack" data-testid="hair-layer-why-text">
          {rules.map((id) => (
            <li key={id} className="ui-muted">
              <p>{t(`hair.how.rule.${id}`)}</p>
              <p><a className="ui-link" href={SOURCES[RULE_SOURCES[id]].url} target="_blank" rel="noreferrer">{SOURCES[RULE_SOURCES[id]].label}</a></p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
