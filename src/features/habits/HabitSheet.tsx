import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Chip, CloseButton, Disclosure, RemoveButton, Segmented, TimeField } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import type { HabitEntry, HabitKind } from '../../lib/db/habit-entities.ts';
import { AMOUNTS, byDay, defaultDraft, entriesOn, PREGNANCY_SOURCES, showPregnancyNote, SUBS } from '../../lib/habits.ts';
import { useLog } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { useSettings } from '../../store/settings.ts';
import { addHabit, nowTime, removeHabit, setTags, updateHabit } from './actions.ts';
import './strings.ts';
import './habits.css';

/** The tiny sheet behind a chip: adjust today's entry of this kind (time, how, how much), add another, remove it, and see the earlier days. */
export function HabitSheet({ kind, date, onClose }: { kind: HabitKind | null; date: DateKey; onClose: () => void }) {
  return (
    <Sheet open={!!kind} onClose={onClose} labelledBy="habit-sheet-title">
      {kind && (kind === 'tag' ? <TagForm date={date} onClose={onClose} /> : <EntryForm kind={kind} date={date} onClose={onClose} />)}
    </Sheet>
  );
}

function Head({ kind, onClose }: { kind: HabitKind; onClose: () => void }) {
  const { t } = useTranslation();
  return <div className="sheet__head"><h2 id="habit-sheet-title" className="ui-card__title">{t(`habits.kind.${kind}`)}</h2><CloseButton onClick={onClose} /></div>;
}

function EntryForm({ kind, date, onClose }: { kind: Exclude<HabitKind, 'tag'>; date: DateKey; onClose: () => void }) {
  const { t } = useTranslation();
  const uid = useId();
  const { items } = useLog('habitLog');
  const mine = entriesOn(items, date).filter((h) => h.kind === kind);
  const [pick, setPick] = useState<string>(() => mine[mine.length - 1]?.id ?? '');
  const entry = mine.find((h) => h.id === pick) ?? mine[mine.length - 1];
  const [more, setMore] = useState(false);
  const mode = useSettings((s) => s.pregnancy);
  const subs = SUBS[kind];
  const set = (patch: Partial<HabitEntry>) => entry && void updateHabit(entry.id, patch);
  const history = byDay(items.filter((h) => h.kind === kind), 14, date).filter((d) => d.date !== date);
  const days = (n: number) => t('habits.drinksN', { count: n });
  const label = (h: HabitEntry) => [h.sub ? t(`habits.sub.${kind}.${h.sub}`) : '', h.kind === 'cannabis' && h.amount ? t(`habits.amount.${h.amount}`) : '', h.count ? days(h.count) : '', h.dose ?? ''].filter(Boolean).join(' · ');
  return (
    <div className="sheet__body habit-sheet" data-testid="habit-sheet">
      <Head kind={kind} onClose={onClose} />
      {mine.length > 1 && (
        <Segmented label={t('habits.entries')} value={entry?.id ?? ''} onChange={setPick} options={mine.slice(-4).map((h) => ({ value: h.id, label: h.time }))} />
      )}
      {entry && (
        <>
          <div className="field">
            <label htmlFor={`${uid}-t`} className="field__label">{t('habits.time')}</label>
            <TimeField id={`${uid}-t`} value={entry.time} onChange={(v) => set({ time: v })} testId="habit-time" />
          </div>
          {subs.length > 0 && (
            <div className="field">
              <span className="field__label">{kind === 'painkiller' ? t('habits.what') : t('habits.how')}</span>
              <Segmented className={subs.length === 4 ? 'seg--2col' : undefined} label={t('habits.how')} value={(entry.sub ?? subs[0]) as string} onChange={(v) => set({ sub: v })} options={subs.map((s) => ({ value: s, label: t(`habits.sub.${kind}.${s}`), testId: `habit-sub-${s}` }))} />
            </div>
          )}
          {kind === 'cannabis' && (
            <div className="field">
              <span className="field__label">{t('habits.howMuch')}</span>
              <Segmented label={t('habits.howMuch')} value={entry.amount ?? 'usual'} onChange={(v) => set({ amount: v })} options={AMOUNTS.map((a) => ({ value: a, label: t(`habits.amount.${a}`), testId: `habit-amount-${a}` }))} />
            </div>
          )}
          {kind === 'alcohol' && (
            <div className="field">
              <span className="field__label">{t('habits.drinks')}</span>
              <Segmented label={t('habits.drinks')} value={String(Math.min(entry.count ?? 1, 5))} onChange={(v) => set({ count: Number(v) })} options={['1', '2', '3', '4', '5'].map((n) => ({ value: n, label: n === '5' ? '5+' : n, testId: `habit-drinks-${n}` }))} />
            </div>
          )}
          {kind === 'painkiller' && (
            <div className="field">
              <label htmlFor={`${uid}-d`} className="field__label">{t('habits.dose')}</label>
              <input id={`${uid}-d`} className="ui-input field__input" key={entry.id} defaultValue={entry.dose ?? ''} placeholder={t('habits.dosePh')} onBlur={(e) => { if ((e.target.value.trim() || undefined) !== entry.dose) set({ dose: e.target.value.trim() || undefined }); }} data-testid="habit-dose" />
            </div>
          )}
        </>
      )}
      {showPregnancyNote(kind, mode) && (
        <p className="ui-muted habit-sheet__note" data-testid="habit-preg">{t(`habits.preg.${kind as 'alcohol' | 'cannabis'}`)} <a href={PREGNANCY_SOURCES[kind as 'alcohol' | 'cannabis'].url} target="_blank" rel="noreferrer">{t('habits.preg.source')}</a></p>
      )}
      {history.length > 0 && (
        <>
          <Disclosure open={more} onToggle={() => setMore(!more)} testId="habit-earlier">{t('habits.earlier')}</Disclosure>
          {more && <ul className="habit-sheet__history">{history.map((d) => <li key={d.date}><span>{d.date}</span><span className="ui-muted">{d.entries.map((h) => `${h.time} ${label(h)}`.trim()).join(', ')}</span></li>)}</ul>}
        </>
      )}
      <Button type="button" onClick={() => void addHabit(defaultDraft(kind, items), date, nowTime()).then((h) => h && setPick(h.id))} data-testid="habit-another">{t('habits.another')}</Button>
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { onClose(); void removeHabit(entry); }} data-testid="habit-remove" />}
        <Button type="button" variant="primary" className="sheet__save" onClick={onClose} data-testid="habit-done">{t('habits.save')}</Button>
      </div>
    </div>
  );
}

function TagForm({ date, onClose }: { date: DateKey; onClose: () => void }) {
  const { t } = useTranslation();
  const { items } = useLog('habitLog');
  const current = entriesOn(items, date).filter((h) => h.kind === 'tag');
  const [tags, setTags_] = useState<string[]>(() => current.map((h) => h.sub!).filter(Boolean));
  const toggle = (s: string) => setTags_(tags.includes(s) ? tags.filter((x) => x !== s) : [...tags, s]);
  return (
    <div className="sheet__body habit-sheet" data-testid="habit-sheet">
      <Head kind="tag" onClose={onClose} />
      <div className="field">
        <span className="field__label">{t('habits.tags')}</span>
        <div className="ui-chips" role="group" aria-label={t('habits.tags')}>
          {SUBS.tag.map((s) => <Chip key={s} active={tags.includes(s)} onClick={() => toggle(s)} data-testid={`habit-tag-${s}`}>{t(`habits.sub.tag.${s}`)}</Chip>)}
        </div>
      </div>
      <div className="sheet__actions">
        <Button type="button" variant="primary" className="sheet__save" onClick={() => { onClose(); void setTags(date, tags, items); }} data-testid="habit-tags-save">{t('habits.save')}</Button>
      </div>
    </div>
  );
}
