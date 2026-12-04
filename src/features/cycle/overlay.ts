import { useMemo, useState } from 'react';
import { hasData, predictedDays, type Phase } from '../../lib/cycle.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { useCycle } from './store.ts';

export type CycleMarkKind = 'period' | 'expected' | 'ovulation' | 'fertile';
/** `tone` picks the day's colour (same tokens as the ring and the 4-phases card): logged and expected period = menstrual, ovulation/fertile = ovulatory, other days = their phase. */
export interface CycleDayMark { mark: CycleMarkKind | null; tone: Phase }

const KEY = 'wellbee-calendar-cycle';
/** Calendar "Period" overlay on/off, remembered on this device like the Mood one (off by default; storage may be unavailable). */
export function useCycleOverlayToggle(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } });
  return [on, (v) => { setOn(v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ } }];
}

/**
 * Cycle marks for a date range (Calendar overlay): logged period days, expected (predicted) period days, fertile days, and the colour tone of every day. Empty while `enabled` is off, without data, and while pregnancy mode pauses tracking.
 * One mark per day: period, expected, ovulation, then fertile.
 */
export function useCycleOverlay(range: { from: DateKey; to: DateKey }, enabled: boolean): Map<DateKey, CycleDayMark> {
  const { model, paused } = useCycle();
  const { from, to } = range;
  return useMemo(() => {
    const out = new Map<DateKey, CycleDayMark>();
    if (!enabled || paused || !hasData(model)) return out;
    for (const d of predictedDays(model, from, to)) {
      const mark: CycleMarkKind | null = d.period ? 'period' : d.predictedPeriod ? 'expected' : d.ovulation ? 'ovulation' : d.fertile ? 'fertile' : null;
      const tone: Phase = mark === 'period' || mark === 'expected' ? 'menstrual' : mark ? 'ovulatory' : d.phase;
      out.set(d.date, { mark, tone });
    }
    return out;
  }, [enabled, model, paused, from, to]);
}
