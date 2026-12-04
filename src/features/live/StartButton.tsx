import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import type { DateKey } from '../../lib/db/entities.ts';
import { Button } from '../../components/ui';
import { useCanStart } from './hooks.ts';
import { useHasDraft } from './session.ts';
import './strings.ts';

export const liveHref = (itemId: string, date: DateKey) => `/live/${itemId}/${date}`;

/** Small round play button for list rows (Today's plan, Calendar). Renders nothing when the routine has no steps. */
export function StartIcon({ routineId, itemId, date, title }: { routineId?: string; itemId: string; date: DateKey; title: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const can = useCanStart(routineId);
  const draft = useHasDraft(itemId, date);
  if (!can) return null;
  return (
    <button type="button" className="live-start" aria-label={t(draft ? 'live.continue' : 'live.startFor', { title })} onClick={() => navigate(liveHref(itemId, date))} data-testid="live-start-icon">
      <span className="live-start__disc"><Play aria-hidden="true" /></span>
    </button>
  );
}

/** Big Start button for the detail sheet. */
export function StartButton({ routineId, itemId, date, onGo }: { routineId?: string; itemId: string; date: DateKey; onGo?: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const can = useCanStart(routineId);
  const draft = useHasDraft(itemId, date);
  if (!can) return null;
  return (
    <Button variant="primary" block onClick={() => { onGo?.(); navigate(liveHref(itemId, date)); }} data-testid="detail-start">
      <Play className="nav-icon" aria-hidden="true" />{t(draft ? 'live.continue' : 'live.start')}
    </Button>
  );
}
