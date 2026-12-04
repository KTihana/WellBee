import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Pencil, Plus } from 'lucide-react';
import { Button, Card, SwipeRow } from '../../components/ui';
import type { DateKey, SleepEntry } from '../../lib/db/entities.ts';
import { logCreate, logRemove, logUpdate } from '../../lib/log';
import { entryMinutes, napsOf, nightOn, type Usual } from '../../lib/sleep.ts';
import { lenText } from './format.ts';
import { NapSheet, NightSheet, QualityRow } from './Sheets.tsx';
import './strings.ts';

interface Props { day: DateKey; today: DateKey; entries: SleepEntry[]; usual: Usual }

/** The selected night: length, bed to wake, face row (one tap = log or change), details line, naps. Tap the top to edit. */
export function NightCard({ day, today, entries, usual }: Props) {
  const { t } = useTranslation();
  const night = nightOn(entries, day);
  const naps = napsOf(entries).filter((e) => e.date === day).sort((a, b) => (a.bedTime ?? '').localeCompare(b.bedTime ?? ''));
  const [editing, setEditing] = useState<{ times: boolean } | null>(null);
  const [napOpen, setNapOpen] = useState(false);
  const [napEdit, setNapEdit] = useState<SleepEntry | undefined>();
  const [revealed, setRevealed] = useState<string | null>(null);
  const mins = night ? entryMinutes(night) : undefined;
  const pick = (q: NonNullable<SleepEntry['quality']>) => {
    const lvl = t(`today.sleep.level.${['awful', 'poor', 'okay', 'good', 'great'][q - 1]}`);
    if (night) { if (night.quality !== q) void logUpdate('sleepLog', night.id, { quality: q }, t('today.sleep.updateMsg', { level: lvl })); return; }
    void logCreate('sleepLog', { date: day, quality: q }, t('today.sleep.saveMsg', { level: lvl }));
  };
  const bits = night ? [
    night.awakenings ? t('sleep.wakeUps', { count: night.awakenings }) : '',
    night.rested === true ? t('sleep.rested') : night.rested === false ? t('sleep.notRested') : '',
    ...(night.disturbances ?? []).map((k) => t(`sleep.dist.${k}`)),
  ].filter(Boolean) : [];
  return (
    <Card className="sleep-night" data-testid="sleep-night">
      <div className="ui-card__title">{day === today ? t('sleep.lastNight') : t('sleep.thatNight')}</div>
      {night ? (
        <button type="button" className="sleep-night__main" onClick={() => setEditing({ times: false })} aria-label={t('sleep.edit')} data-testid="night-edit">
          <span className="sleep-night__text">
            <span className="sleep-night__big" data-testid="night-len">{mins != null ? lenText(t, mins) : t('sleep.addTimes')}</span>
            <span className="ui-muted" data-testid="night-times">{night.bedTime && night.wakeTime ? t('sleep.times', { bed: night.bedTime, wake: night.wakeTime }) : t('sleep.usually', { bed: usual.bed, wake: usual.wake })}</span>
          </span>
          <ChevronRight className="nav-icon sleep-night__chev" aria-hidden="true" />
        </button>
      ) : (
        <div className="sleep-night__text">
          <span className="sleep-night__big">{t('sleep.nothing')}</span>
        </div>
      )}
      <QualityRow value={night?.quality} onPick={pick} label={t('sleep.howSlept')} />
      {bits.length > 0 && <div className="ui-muted" data-testid="night-bits">{bits.join(' · ')}</div>}
      {naps.length > 0 && (
        <ul className="water__list sleep-naps" data-testid="nap-list">
          {naps.map((n) => (
            <li key={n.id}>
              <SwipeRow id={n.id} revealed={revealed === n.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void logRemove('sleepLog', n.id, t('sleep.nap.removed')); }} label={`${t('sleep.nap.list')} ${n.bedTime ?? ''}`} testId="nap-row">
                <button type="button" className="water__row" onClick={() => { setNapEdit(n); setNapOpen(true); }} aria-label={t('sleep.nap.open', { time: n.bedTime ?? '' })} data-testid="nap-open">
                  <span className="water__ml">{t('sleep.nap.list')} · {t('sleep.nap.len', { min: n.durationMin ?? 0 })}</span>
                  <span className="water__time">{n.bedTime}</span>
                </button>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
      <div className="sleep-night__actions">
        <Button size="sm" onClick={() => { setNapEdit(undefined); setNapOpen(true); }} data-testid="nap-add"><Plus className="nav-icon" aria-hidden="true" />{t('sleep.nap.add')}</Button>
        {night
          ? <Button size="sm" onClick={() => setEditing({ times: true })} data-testid="night-edit-btn"><Pencil className="nav-icon" aria-hidden="true" />{t('sleep.editNight')}</Button>
          : <Button size="sm" onClick={() => setEditing({ times: true })} data-testid="night-log">{t('sleep.newTitle')}</Button>}
      </div>
      <NightSheet open={!!editing} onClose={() => setEditing(null)} date={day} entry={night} usual={usual} />
      <NapSheet open={napOpen} onClose={() => setNapOpen(false)} date={day} entry={napEdit} />
    </Card>
  );
}
