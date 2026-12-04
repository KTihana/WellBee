import { useCallback, useEffect, useState } from 'react';
import type { DateKey } from '../../lib/db/entities.ts';
import { logService, onLogChange } from '../../lib/log';
import { latestMoodByDay, type DayMood } from './moodDay.ts';

/** Moods per day for a range (live). Only loaded while `enabled`. */
export function useMoodByDay(range: { from: DateKey; to: DateKey }, enabled: boolean): Map<DateKey, DayMood> {
  const [map, setMap] = useState<Map<DateKey, DayMood>>(new Map());
  const { from, to } = range;
  const reload = useCallback(async () => {
    try { setMap(latestMoodByDay(await logService('moodLog').repo.byDateRange(from, to))); } catch { setMap(new Map()); }
  }, [from, to]);
  useEffect(() => {
    if (!enabled) return;
    void reload();
    return onLogChange((s) => { if (s === 'moodLog') void reload(); });
  }, [enabled, reload]);
  return enabled ? map : new Map();
}

const KEY = 'wellbee-calendar-mood';
/** "Mood" overlay on/off, remembered on this device (off by default; storage may be unavailable). */
export function useMoodOverlay(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } });
  return [on, (v) => { setOn(v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ } }];
}
