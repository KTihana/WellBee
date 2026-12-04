import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { Chip } from '../../components/ui';
import type { Workout } from '../../lib/db/entities.ts';
import { dnaFitness } from '../../lib/fitness/dna.ts';
import { available, exerciseById, exerciseByName, exerciseName, searchExercises, type Exercise } from '../../lib/fitness/library.ts';
import { SUPINE } from '../../lib/fitness/plan.ts';
import { lastSets } from '../../lib/live.ts';
import { useSettings } from '../../store/settings';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { useHave } from '../live/ExercisePicker.tsx';
import { dnaPicks } from './dnaTips.ts';
import { makeRow, type Row } from './exerciseRows.ts';
import { POPULAR, POPULAR_GROUPS, STARTERS, STARTER_IDS, type Starter } from './popular.ts';
import './strings.ts';

interface Props {
  rows: Row[];
  workouts: Workout[];
  onAdd: (add: Row[], starter?: Starter) => void;
  /** new routine: ready-made starters while empty, and a few suggested exercises. Saved routines only get the search. */
  suggest?: boolean;
}

/** THE way to add exercises: one search field (type to find, or add your own), and, when asked, quick starts and a few suggestions. One tap adds. */
export function ExerciseAdd({ rows, workouts, onAdd, suggest }: Props) {
  const { t, i18n } = useTranslation();
  const have = useHave();
  const dnaProfile = useDnaTargetProfile();
  const dna = useMemo(() => dnaFitness(dnaProfile), [dnaProfile]);
  const pregnant = useSettings((s) => s.pregnancy) === 'pregnant';
  const [q, setQ] = useState('');
  const ok = (e: Exercise) => !(pregnant && (SUPINE.has(e.id) || /bench-press/.test(e.id)));
  const cardioMode = rows.length > 0 && rows.every((r) => r.unit === 'min');
  const strengthMode = rows.some((r) => r.unit !== 'min');
  const lib = (e: Exercise) => exerciseName(e, i18n.language);
  const mk = (e: Exercise | undefined, custom?: string) => makeRow({ e, custom, lang: i18n.language, dna, last: e || custom ? lastSets(workouts, e ? exerciseName(e, i18n.language) : (custom ?? '').trim()) : undefined });
  const add = (e: Exercise | undefined, custom?: string) => { const row = mk(e, custom); if (!row) return; onAdd([row]); setQ(''); };
  const addStarter = (k: Starter) => {
    const fresh = STARTER_IDS[k].map(exerciseById).filter((e): e is Exercise => !!e && ok(e) && !rows.some((r) => r.exerciseRef === e.id)).map((e) => mk(e)).filter((r): r is Row => !!r);
    if (fresh.length) onAdd(fresh, k);
  };
  const startersLeft = STARTERS.filter((k) => STARTER_IDS[k].some((id) => { const e = exerciseById(id); return !!e && ok(e) && !rows.some((r) => r.exerciseRef === id); }));
  const picks = dnaPicks(dna).map((p) => ({ e: exerciseById(p.exerciseId), marker: p.marker })).filter((p): p is { e: Exercise; marker: typeof p.marker } => !!p.e && (!have || available(p.e, have)) && !rows.some((r) => r.exerciseRef === p.e!.id));
  /** A few of the DNA picks, then the first two popular exercises of each group, none that are already in. */
  const suggested = useMemo(() => {
    if (!suggest) return [];
    const seen = new Set<string>(); const out: { e: Exercise; gene?: string }[] = [];
    const push = (e: Exercise | undefined, gene?: string) => { if (e && ok(e) && !seen.has(e.id) && !rows.some((r) => r.exerciseRef === e.id)) { seen.add(e.id); out.push({ e, gene }); } };
    picks.slice(0, 2).forEach((p) => push(p.e, p.marker.gene));
    POPULAR_GROUPS.forEach((g) => POPULAR[g].slice(0, 2).forEach((id) => push(exerciseById(id))));
    return out.slice(0, 6);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggest, rows, pregnant, dna, have]);
  const results = useMemo(() => searchExercises(q).filter((e) => (!have || available(e, have)) && (cardioMode ? e.kind === 'cardio' : strengthMode ? e.kind !== 'cardio' : true) && !rows.some((r) => r.exerciseRef === e.id)).slice(0, 6), [q, have, cardioMode, strengthMode, rows]);
  const typed = q.trim();
  const exact = !!typed && results.some((e) => lib(e).toLowerCase() === typed.toLowerCase());

  return (
    <div className="fit-add" data-testid="fit-adds">
      <div className="fit-search">
        <Search className="fit-search__icon" aria-hidden="true" />
        <input className="ui-input fit-search__input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('fit.builder.searchPh')} aria-label={t('fit.builder.searchPh')} autoComplete="off" enterKeyHint="done"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (typed) add(results[0] ?? exerciseByName(typed), typed); } }} data-testid="fit-own-input" />
      </div>
      {typed ? (
        <ul className="fitp-pick" aria-label={t('fitplan.picker.title')}>
          {results.map((e) => (
            <li key={e.id}><button type="button" className="fitp-pick__row" onClick={() => add(e)} data-testid="fit-own-item"><span className="fitp-pick__name">{lib(e)}</span><span className="ui-muted fitp-pick__meta">{e.muscles.slice(0, 2).map((m) => t(`fitplan.muscle.${m}`)).join(', ')}</span></button></li>
          ))}
          {!exact && <li><button type="button" className="fitp-pick__row" onClick={() => add(undefined, typed)} data-testid="fit-own-ok"><span className="fitp-pick__name">{t('fit.builder.addNamed', { name: typed })}</span></button></li>}
        </ul>
      ) : suggest && (
        <>
          {rows.length === 0 && startersLeft.length > 0 && (
            <section className="fit-adds__group" aria-label={t('fit.builder.starters')}>
              <div className="fit-label">{t('fit.builder.starters')}</div>
              <div className="ui-chips">{startersLeft.map((k) => <Chip key={k} onClick={() => addStarter(k)} data-testid="fit-add-starter">{t(`fit.builder.starter.${k}`)}</Chip>)}</div>
            </section>
          )}
          {suggested.length > 0 && (
            <section className="fit-adds__group" aria-label={t('fit.builder.suggested')}>
              <div className="fit-label">{t('fit.builder.suggested')}</div>
              <div className="ui-chips">{suggested.map((s) => <Chip key={s.e.id} onClick={() => add(s.e)} data-testid={s.gene ? 'fit-add-dna' : 'fit-add-basic'}>{lib(s.e)}{s.gene ? ` (${s.gene})` : ''}</Chip>)}</div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
