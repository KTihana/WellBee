import i18n from '../../i18n';
import { needsHeadsUp } from '../../lib/caffeine.ts';
import { dayKey } from '../water/water.ts';
import './strings.ts';

/** Today's "Last caffeine" time, kept up to date by `useCaffeineCutoffSync` (mounted once in the app shell). */
let cutoff: string | undefined;
export const setCaffeineCutoff = (t: string | undefined) => { cutoff = t; };

const KEY = 'wellbee-caffeine-hint-day';
const read = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (d: string) => { try { localStorage.setItem(KEY, d); } catch { /* private mode: the hint may repeat, harmless */ } };

/** The gentle line to append to the "added" toast, or undefined. At most once per day; never blocks, never asks anything. */
export function caffeineHeadsUp(entries: Parameters<typeof needsHeadsUp>[0]): string | undefined {
  const today = dayKey();
  if (!cutoff || read() === today || !needsHeadsUp(entries, today, cutoff)) return undefined;
  write(today);
  return i18n.t('sleep.caffeineHint', { time: cutoff });
}
