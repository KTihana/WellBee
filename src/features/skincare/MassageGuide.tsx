import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { Play } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { loc, type L } from './guideParts.tsx';
import type { Skin } from './hooks.ts';
import { massageTo } from './MassageCard.tsx';
import './moreStrings.ts';

export interface MassageStep { en: string; hr: string; seconds?: number }
export interface Technique { id: string; title: L; minutes?: number; steps: MassageStep[] }
interface Guide { techniques?: Technique[] }

// written into src/lib/skin/massage-guide.json; nothing is rendered while the file is missing
const files = import.meta.glob('../../lib/skin/massage-guide.json', { eager: true, import: 'default' }) as Record<string, Guide>;
export const MASSAGE_GUIDE = Object.values(files)[0];

/** Different guided massages offered below the quick timer card, each with a Start button that steps through its instructions in order. */
export function MassageGuide({ skin, date }: { skin?: Skin; date?: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { search } = useLocation();
  const techniques = MASSAGE_GUIDE?.techniques ?? [];
  if (!techniques.length) return null;
  const dayParam = skin && date && date !== skin.today ? date : undefined;
  return (
    <Card className="ui-stack" data-testid="skin-massage-guide" data-card="skin-massage-guide">
      <div className="ui-card__title">{t('skin.massage.routines')}</div>
      <ul className="skin-list">
        {techniques.map((x) => (
          <li key={x.id} className="skin-row" data-testid={`skin-massage-tech-${x.id}`}>
            <span className="skin-row__text">
              <span className="skin-row__name">{loc(x.title, i18n.language)}</span>
              <span className="skin-row__sub">{t('skin.massage.stepCount', { count: x.steps.length })}</span>
            </span>
            <Button
              size="sm"
              variant="primary"
              onClick={() => navigate(massageTo(String(x.minutes ?? 3), search, dayParam, x.id))}
              data-testid={`skin-massage-start-${x.id}`}
            >
              <Play className="nav-icon" aria-hidden="true" />
              {t('skin.massage.start')}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
