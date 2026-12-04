import { useCallback, useEffect, useState } from 'react';
import type { DateKey } from '../../lib/db/entities.ts';

const STORAGE_KEY = 'wellbee:low-energy-days';
const CHANGE_EVENT = 'wellbee:low-energy-changed';
const MAX_DAYS = 60;

/** Cards kept visible on Today when Low-energy day mode is active. */
export const LOW_ENERGY_CARD_IDS = new Set<string>([
  'low-energy-banner',
  'quicklog',
  'checkin',
  'water',
  'supplements',
]);

export function readLowEnergyDays(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
  } catch {
    return [];
  }
}

export function isLowEnergyDay(day: DateKey): boolean {
  return readLowEnergyDays().includes(day);
}

export function setLowEnergyDay(day: DateKey, on: boolean): boolean {
  const cur = readLowEnergyDays();
  const has = cur.includes(day);
  if (on === has) return on;
  const next = on
    ? [...cur, day].sort().slice(-MAX_DAYS)
    : cur.filter((d) => d !== day);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore storage quota errors */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { day, on } }));
  }
  return on;
}

/** Reactive per-day Low-energy mode state (automatically resets on a fresh day). */
export function useLowEnergyDay(day: DateKey): [boolean, () => void, (on: boolean) => void] {
  const [on, setOn] = useState<boolean>(() => isLowEnergyDay(day));

  useEffect(() => {
    setOn(isLowEnergyDay(day));
  }, [day]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => setOn(isLowEnergyDay(day));
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [day]);

  const set = useCallback((next: boolean) => {
    setLowEnergyDay(day, next);
    setOn(next);
  }, [day]);

  const toggle = useCallback(() => {
    set(!isLowEnergyDay(day));
  }, [day, set]);

  return [on, toggle, set];
}
