import { useTranslation } from 'react-i18next';
import { Moon, Utensils } from 'lucide-react';
import { leftParts } from '../../lib/eating-status.ts';
import { useEatingStatus } from './useEatingStatus.ts';
import { useSectionOn } from '../../lib/sections.ts';
import './windowStrings.ts';

/** Today, above the kcal hero: "Eating hours · until 20:00" or "Not eating hours · until 08:30". Only when she uses the eating window. No notification. */
export function EatingStatus() {
  const { t } = useTranslation();
  const st = useEatingStatus();
  const on = useSectionOn('nutrition');
  if (!st || !on) return null;
  const { h, min } = leftParts(st.leftMin);
  const left = t(h && min ? 'mealWin.dur.hm' : h ? 'mealWin.dur.h' : 'mealWin.dur.min', { h, min });
  const Icon = st.state === 'eating' ? Utensils : Moon;
  return (
    <div className="estatus" data-testid="eating-status" data-state={st.state} role="status">
      <Icon className="nav-icon" aria-hidden="true" />
      <span>{t(st.state === 'eating' ? 'mealWin.statusEating' : 'mealWin.statusNot', { left })}</span>
    </div>
  );
}
