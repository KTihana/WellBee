import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { Phone } from 'lucide-react';
import { Card } from '../../components/ui';
import './strings.ts';

/**
 * Croatian support contacts (Hrabri telefon is for children and parents, so it is left out of this adult view), checked on each service's own site on 2026-11-13 (docs/mind-sources.md). Hours are exactly as published; nothing here claims 24/7.
 * 112 is the national emergency number. Every number is a tap-to-call link.
 */
export function SupportCard({ id, className = '', top }: { id?: string; className?: string; /** a compact action above the contacts (Mind > Today: "Having a hard moment") */ top?: ReactNode }) {
  const { t } = useTranslation();
  const rows = [
    { key: 'emergency', name: t('mind.help.emergency'), tel: '112', shown: '112', hint: t('mind.help.emergencyHint') },
    { key: 'plavi', name: t('mind.help.plavi'), tel: '+38514833888', shown: '01 4833 888', hint: t('mind.help.plaviHours') },
    { key: 'tesa', name: t('mind.help.tesa'), tel: '+38514828888', shown: '01 48 28 888', hint: t('mind.help.tesaHours') },
  ];
  return (
    <Card className={`mind-help ${className}`.trim()} data-testid="mind-help" id={id}>
      <h2 className="ui-card__title">{t('mind.help.title')}</h2>
      {top}
      <ul className="mind-help__list">
        {rows.map((r) => (
          <li key={r.key}>
            <a className="mind-help__row" href={`tel:${r.tel}`} aria-label={t('mind.help.call', { name: `${r.name} ${r.shown}` })} data-testid={`help-${r.key}`}>
              <span className="mind-help__text"><b>{r.name}</b><span className="ui-muted">{r.hint}</span></span>
              <span className="mind-help__num">{r.shown}<Phone className="nav-icon" aria-hidden="true" /></span>
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}
