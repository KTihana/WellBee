import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { logService, useLog, useToast } from '../../lib/log';
import type { DateKey, MoodEntry } from '../../lib/db/entities.ts';
import { latestMoodByDay, latestMoodEntry, moodStamp } from '../calendar/moodDay.ts';
import { dayKey, timeKey } from '../water/water.ts';
import { StressRow } from './StressRow.tsx';
import { MOOD_CHOICES, moodColour } from './scales.ts';
import './strings.ts';

/**
 * Single-row 8-mood colour dot picker (with crisp 2px black borders; grayscale in Mono) for ONE day,
 * shared by Today, Mind > Today, and Calendar. One tap logs (Undo toast); tapping the chosen mood again clears it.
 */
export function MoodPicker({ date, now = new Date(), label, onPick, onStress, compact, noStress }: { date: DateKey; now?: Date; label?: string; onPick?: (mood: string | null) => void; onStress?: (level: number) => void; compact?: boolean; noStress?: boolean }) {
  const { t } = useTranslation();
  const mood = useLog('moodLog', { date });
  const today = dayKey(now);
  if (date > today) return null;
  const selected = latestMoodByDay(mood.items).get(date)?.mood;
  const entry = latestMoodEntry(mood.items, date);
  const name = (k: string) => t(`today.mood.level.${k}`);
  const clearDay = async () => {
    const live = mood.items.filter((e) => !e.deletedAt && e.date === date);
    if (!live.length) return;
    if (live.length === 1) {
      await mood.remove(live[0].id, t('today.mood.clearMsg'));
      onPick?.(null);
      return;
    }
    try {
      const results = await Promise.all(live.map((e) => logService('moodLog').remove(e.id)));
      const expiresAt = Math.min(...results.map((r) => r.undo.expiresAt));
      useToast.getState().show(t('today.mood.clearMsg'), {
        expiresAt,
        undo: async () => (await Promise.all(results.map((r) => r.undo.undo()))).some(Boolean),
      });
      onPick?.(null);
    } catch {
      useToast.getState().show(t('log.error'));
    }
  };
  const pick = (key: string) => {
    if (key === selected) { void clearDay(); return; }
    const stamp = moodStamp(date, today, timeKey(now), mood.items);
    if (!stamp) return;
    void mood.create({ ...stamp, mood: key, colour: moodColour(key), stress: entry?.stress, stressLevel: entry?.stressLevel, tags: entry?.tags ?? [] }, t(selected ? 'today.mood.updateMsg' : 'today.mood.saveMsg', { mood: name(key) })).then((r) => { if (r) onPick?.(key); });
  };
  const setStress = (patch: Partial<MoodEntry>, message: string) => { if (entry) void mood.update(entry.id, patch, message).then((ok) => { if (ok && patch.stressLevel) onStress?.(patch.stressLevel); }); };
  return (
    <div className="mood-picker">
      <div className={`mood-aura${compact ? ' mood-aura--compact' : ''}`} role="group" aria-label={label ?? t('today.mood.title')}>
        {MOOD_CHOICES.map((m) => {
          const on = selected === m.key;
          return (
            <button
              key={m.key}
              type="button"
              className="mood-aura__btn"
              aria-pressed={on}
              aria-label={name(m.key)}
              title={name(m.key)}
              onClick={() => pick(m.key)}
              data-testid={`emoji-${m.key}`}
              style={{ '--mood': m.colour, '--mood-ink': m.ink } as CSSProperties}
            >
              <span className="mood-aura__ring" aria-hidden="true">
                <span className="mood-aura__dot" />
              </span>
              <span className="mood-aura__label">{name(m.key)}</span>
            </button>
          );
        })}
      </div>
      {entry && !noStress && <StressRow entry={entry} update={setStress} />}
    </div>
  );
}
