import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { whenOfItem } from './actions.ts';
import '../live/strings.ts';

/** The round Play button of a Today plan row that is a skincare routine (id `skin-am` / `skin-pm`): opens the guided routine. Renders nothing for other rows. */
export function SkinStartIcon({ itemId, title }: { itemId: string; title: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const w = whenOfItem(itemId);
  if (!w) return null;
  return (
    <button type="button" className="live-start" aria-label={t('live.startFor', { title })} onClick={() => navigate(`/skincare/routine/${w}`)} data-testid="skin-start-icon">
      <span className="live-start__disc"><Play aria-hidden="true" /></span>
    </button>
  );
}
