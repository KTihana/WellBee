import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { Play } from 'lucide-react';
import { Button, Card, Segmented } from '../../components/ui';
import type { Skin } from './hooks.ts';
import './moreStrings.ts';

export const MASSAGE_MINUTES = ['2', '3', '5'] as const;
export const massageTo = (min: string, search: string, date?: string, tech?: string): string => {
  const q = new URLSearchParams(search); q.set('min', min);
  if (date) q.set('day', date);
  if (tech) q.set('tech', tech);
  return `/skincare/massage/session?${q.toString()}`;
};

/** Face massage / gua sha, one compact card: the title with the 2 / 3 / 5 minute pill on the same row, one Start button (3 minutes unless she picks another). */
export function MassageCard({ skin, date }: { skin: Skin; date?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [min, setMin] = useState<(typeof MASSAGE_MINUTES)[number]>('3');
  return (
    <Card className="skin-massage ui-stack" data-testid="skin-massage" data-card="skin-massage">
      <div className="rt-head">
        <div className="ui-card__title" id="skin-massage-t">{t('skin.massage.title')}</div>
        <Segmented className="skin-massage__seg" labelledBy="skin-massage-t" value={min} onChange={setMin} options={MASSAGE_MINUTES.map((m) => ({ value: m, label: t('skin.massage.min', { n: m }), testId: `skin-massage-${m}` }))} />
      </div>
      {skin.settling && <p className="ui-muted" data-testid="skin-massage-settling">{t('skin.massage.settling')}</p>}
      <Button variant="primary" block onClick={() => navigate(massageTo(min, search, date && date !== skin.today ? date : undefined))} data-testid="skin-massage-start"><Play className="nav-icon" aria-hidden="true" />{t('skin.massage.start')}</Button>
    </Card>
  );
}
