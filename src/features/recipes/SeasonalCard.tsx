import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { inSeason, SEASONAL_SOURCES } from '../../lib/seasonal.ts';
import './strings.ts';

/** "In season now": what is in season in Croatia this month (src/data/seasonal.hr.json), one quiet line, sources behind the link. */
export function SeasonalCard({ month }: { month: number }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const items = inSeason(month).slice(0, 12);
  if (!items.length) return null;
  return (
    <Card className="ui-stack" data-slot="3" data-testid="seasonal">
      <div className="ui-card__title">{t('rec.seasonal')}</div>
      <p className="ui-muted">{items.map((s) => s.name[lang]).join(', ')}</p>
      <p className="rec__sub">{t('rec.seasonalSource')}: {SEASONAL_SOURCES.map((s, i) => <span key={s.id}>{i > 0 && ', '}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.label.split(/[:(,]/)[0].trim()}</a></span>)}</p>
    </Card>
  );
}
