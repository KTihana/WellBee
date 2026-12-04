import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';
import type { Equipment } from '../../lib/db/entities.ts';
import { available, exerciseByName, exerciseName, GYM_EQUIPMENT, searchExercises, swapSuggestions, type Exercise } from '../../lib/fitness/library.ts';
import { useProfile } from '../setup/profileStore.ts';
import '../fitness/planStrings.ts';
import '../fitness/fitplan.css';

/** What she can do: the gym means everything; at home her equipment; unknown = everything is offered. */
export function useHave(): Equipment[] | null {
  const p = useProfile((s) => s.profile);
  if (p?.trainingPlace === 'gym') return GYM_EQUIPMENT;
  return p?.equipment?.length ? p.equipment : null;
}

/** Library suggestions under a name input: swaps for the current exercise when the box is empty, matches while typing. One tap picks. */
export function LibraryList({ query, current, onPick, limit = 6 }: { query: string; current?: string; onPick: (name: string) => void; limit?: number }) {
  const { t, i18n } = useTranslation();
  const have = useHave();
  const list = useMemo(() => {
    const ok = (e: Exercise) => !have || available(e, have);
    const q = query.trim();
    const cur = current ? exerciseByName(current) : undefined;
    const base = q ? searchExercises(q) : swapSuggestions(cur, have ?? GYM_EQUIPMENT, limit);
    return base.filter((e) => e.id !== cur?.id && ok(e)).slice(0, limit);
  }, [query, current, have, limit]);
  if (!list.length) return null;
  return (
    <ul className="fitp-pick" aria-label={t('fitplan.picker.title')} data-testid="live-library">
      {list.map((e) => (
        <li key={e.id}>
          <button type="button" className="fitp-pick__row" onClick={() => onPick(exerciseName(e, i18n.language))} data-testid="live-library-item">
            <span className="fitp-pick__name">{exerciseName(e, i18n.language)}</span>
            <span className="ui-muted fitp-pick__meta">{e.muscles.slice(0, 2).map((m) => t(`fitplan.muscle.${m}`)).join(', ')}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Two or three plain form cues for the exercise, when it is in the library. Hidden behind "How". */
export function Cues({ name }: { name: string }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const e = exerciseByName(name);
  if (!e) return null;
  return (
    <div className="fitp-cues">
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId="live-cues">{t('fitplan.picker.cues')}</Disclosure>
      {open && <ul className="fitp-cues__list">{e.cues[i18n.language === 'hr' ? 'hr' : 'en'].map((c) => <li key={c}>{c}</li>)}</ul>}
    </div>
  );
}
