import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { GUIDE } from './guide.ts';
import './strings.ts';
import './teeth.css';

/** Guide: short, friendly cards. Every card names its sources (links) and the day they were checked. */
export function GuideCard({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const g = GUIDE.find((x) => x.id === id)!;
  return (
    <Card className="teeth-guide" data-testid="teeth-guide-card" data-card={`teeth-guide-${id}`}>
      <h2 className="ui-card__title">{t(`teeth.guide.${id}.title`)}</h2>
      <p className="teeth-guide__body">{t(`teeth.guide.${id}.body`)}</p>
      <p className="teeth-guide__src">
        {g.sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{i18n.language === 'hr' ? s.hr : s.label}</a>)}
        <span className="ui-muted">{t('teeth.guide.checked')}</span>
      </p>
    </Card>
  );
}
