import { Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './favStrings.ts';

/**
 * The one favourite control of the app: an icon-only star toggle (outline off, filled black on), same size and place everywhere.
 * aria-label names the action ("Favourite" when off, "Remove from favourites" when on); the star never changes size on tap.
 */
export function FavoriteStar({ on, onToggle, testId }: { on: boolean; onToggle: () => void; testId?: string }) {
  const { t } = useTranslation();
  return (
    <button type="button" className={`ui-fav${on ? ' ui-fav--on' : ''}`} aria-pressed={on} aria-label={on ? t('fav.off') : t('fav.on')} onClick={onToggle} data-testid={testId}>
      <Star className="nav-icon" aria-hidden="true" />
    </button>
  );
}
