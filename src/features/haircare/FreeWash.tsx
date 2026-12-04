import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Chip } from '../../components/ui';
import { addDays } from '../../lib/recurrence.ts';
import { dowText } from '../routine/dates.ts';
import { toggleWash } from './actions.ts';
import type { Hair } from './hooks.ts';
import './strings.ts';

/** "Last wash: ..." for the routine card's heading in "When I wash". */
export function lastWashText(hair: Hair, t: TFunction, lang: string): string {
  const last = hair.washes[0];
  const label = (d: string) => `${dowText(d, lang)} ${Number(d.slice(8))}`;
  return last ? t('hair.free.last', { when: last === hair.today ? t('hair.free.todayWord') : label(last) }) : t('hair.free.none');
}

/** "Other day": the last seven days to log or remove a past wash (a done wash in the Calendar each). */
export function OtherDays({ hair }: { hair: Hair }) {
  const { t, i18n } = useTranslation();
  const days = Array.from({ length: 7 }, (_, i) => addDays(hair.today, -(i + 1)));
  const label = (d: string) => `${dowText(d, i18n.language)} ${Number(d.slice(8))}`;
  return (
    <div className="hair-free__chips" role="group" aria-label={t('hair.free.pickDay')} data-testid="hair-other-days">
      {days.map((d) => <Chip key={d} active={hair.washes.includes(d)} onClick={() => void toggleWash(d)} data-testid="hair-other-day-chip" data-date={d}>{label(d)}</Chip>)}
    </div>
  );
}
