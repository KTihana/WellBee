import { useTranslation } from 'react-i18next';
import type { Dream } from '../../lib/db/entities.ts';
import { dreamLinks } from '../../lib/dream-links.ts';
import { buildRows, type Inputs } from '../../lib/sleep-insights.ts';
import { recallWeek, recurringTag } from './dreamNotes.ts';
import { useSleepGoal } from './useSleepGoal.ts';
import './dreamStrings.ts';

/** Sticky notes beside the book (desktop), only from real data: recall this week, a tag that keeps coming back, and the strongest link between her dreams and her evenings or nights (lib/dream-links.ts). Nothing empty is shown. */
export function DreamNotes({ dreams, inputs, today }: { dreams: Dream[]; inputs: Inputs; today: string }) {
  const { t } = useTranslation();
  const goal = useSleepGoal();
  if (!dreams.some((d) => !d.deletedAt)) return null;
  const recall = recallWeek(dreams, today);
  const recur = recurringTag(dreams, today);
  const pat = dreamLinks(buildRows(inputs), new Set(dreams.filter((d) => !d.deletedAt).map((d) => d.date)), goal)[0];
  return (
    <aside className="dnotes" data-testid="dream-notes">
      {pat && <p className="dnote dnote--yellow" data-testid="dream-note-pattern"><b>{t('sleep.diary.notes.patTitle')}</b>{t(`sleep.dreamLinks.note.${pat.effect}`, { when: t(`sleep.dreamLinks.note.${pat.factor}`), a: pat.yesDreams, b: pat.nYes, c: pat.noDreams, d: pat.nNo })}</p>}
      {recur && <p className="dnote dnote--lilac" data-testid="dream-note-recurring"><b>{t('sleep.diary.notes.recurTitle')}</b>{t('sleep.diary.notes.recur', { tag: recur.tag, count: recur.count })}</p>}
      <div className="dnote dnote--card" data-testid="dream-note-recall">
        <b>{t('sleep.diary.notes.recallTitle')}</b>
        <span className="dnote__big">{t('sleep.diary.notes.recallN', { n: recall })}</span>
        <span className="dnote__bar" role="progressbar" aria-valuemin={0} aria-valuemax={7} aria-valuenow={recall}><i style={{ width: `${(recall / 7) * 100}%` }} /></span>
      </div>
    </aside>
  );
}
