import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { ITEM_ID } from './actions.ts';
import '../live/strings.ts';

/** The round Play button of a Today plan row that is the hair routine (id `hair-care`): opens the guided routine. Renders nothing for other rows. */
export function HairStartIcon({ itemId, title }: { itemId: string; title: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  if (itemId !== ITEM_ID) return null;
  return (
    <button type="button" className="live-start" aria-label={t('live.startFor', { title })} onClick={() => navigate('/haircare/routine')} data-testid="hair-start-icon">
      <span className="live-start__disc"><Play aria-hidden="true" /></span>
    </button>
  );
}
