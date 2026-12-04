import { useCallback, useRef, useState } from 'react';
import { dietOf } from '../../lib/diet.ts';
import { useProfile } from '../setup/profileStore.ts';
import { useTranslation } from 'react-i18next';
import { Check, Plus, Search } from 'lucide-react';
import { Button } from '../../components/ui';
import { classifyPhoto, usePhotoModel } from '../../lib/vision/engine.ts';
import { fallbackQuery, suggest, type Suggestion } from './photoSuggest.ts';
import type { Lang } from './foodEntry.ts';
import './photoStrings.ts';

export type PhotoNote = 'missing' | 'failed';
interface PhotoState { busy: boolean; picks: Suggestion[]; done: boolean[]; note?: PhotoNote }

/** Photo food suggestions: pick or take a photo, get the top 3 database foods. The photo is decoded in memory and dropped, never stored. */
export function usePhotoPicks(lang: Lang, last: () => Map<string, number>) {
  const [s, setS] = useState<PhotoState | null>(null);
  const run = useRef(0);
  const diet = dietOf(useProfile((s) => s.profile));
  const start = useCallback(async (file: Blob) => {
    const id = ++run.current;
    setS({ busy: true, picks: [], done: [] });
    try {
      const guesses = await classifyPhoto(file);
      const { picks, meat } = await suggest(guesses, lang, last(), undefined, diet);
      if (id !== run.current) return;
      // confidently meat or fish: no rows, the plain search stays (never a meat suggestion for a vegetarian)
      setS(meat ? null : { busy: false, picks, done: picks.map(() => false) });
    } catch (e) {
      if (id === run.current) setS({ busy: false, picks: [], done: [], note: (e as { reason?: PhotoNote }).reason === 'missing' ? 'missing' : 'failed' });
    }
  }, [lang, last, diet]);
  const markDone = (i: number) => setS((c) => (c ? { ...c, done: c.done.map((d, k) => d || k === i) } : c));
  const clear = () => { run.current++; setS(null); };
  return { state: s, start, markDone, clear };
}

/** Status line while the model downloads (first time only) and while it looks; or one friendly line when it cannot work. */
export function PhotoStatus({ busy, note }: { busy: boolean; note?: PhotoNote }) {
  const { t } = useTranslation();
  const m = usePhotoModel();
  if (!busy && !note) return null;
  return (
    <p className="ui-muted" role="status" aria-live="polite" data-testid="food-photo-status">
      {note ? t(`food.photo.${note}`) : m.status === 'loading' ? t('food.photo.preparing', { pct: m.progress }) : t('food.photo.looking')}
    </p>
  );
}

/** The top 3: same rows as the voice "Heard" list. A tap logs the whole dish (all its ingredients as one meal, one Undo); nothing is logged by itself. */
export function PhotoPicks({ picks, done, onPick, onNone }: { picks: Suggestion[]; done: boolean[]; onPick: (i: number) => void; onNone: () => void }) {
  const { t } = useTranslation();
  if (!picks.length) return null;
  return (
    <div className="addfood__list heard" data-testid="photo-picks">
      <div className="search__head addfood__head">{t('food.photo.looks')}</div>
      {picks.map((p, i) => (
        <button key={p.label} type="button" className="food-row" disabled={done[i]} data-done={done[i] || undefined} data-testid="photo-pick" data-label={p.label} onClick={() => onPick(i)}>
          <span className="food-row__text">
            <span className="food-row__name">{p.parts.length === 1 ? `${p.name} · ${p.parts[0].pieces ? p.parts[0].pieces : `${Math.round(p.parts[0].grams)} g`}` : p.name}</span>
            <span className="ui-muted">{p.kcal} {t('food.kcal')}</span>
          </span>
          {done[i] ? <Check className="nav-icon" aria-hidden="true" /> : <Plus className="nav-icon" aria-hidden="true" />}
        </button>
      ))}
      <Button block onClick={onNone} data-testid="photo-none"><Search className="nav-icon" aria-hidden="true" />{t('food.photo.none')}</Button>
    </div>
  );
}

export { fallbackQuery };
