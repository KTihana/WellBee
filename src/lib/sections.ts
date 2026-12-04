import { useSettings } from '../store/settings';
import { isSampleMode } from './sample/mode.ts';

/** Sections she can switch off (Today and Settings are always on). Hidden = off the nav, off Today, out of search; data is never touched. */
export const SECTION_KEYS = ['calendar', 'nutrition', 'fitness', 'sleep', 'skincare', 'haircare', 'teeth', 'cycle', 'health', 'mind', 'peptides', 'dna', 'coach'] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const isSectionKey = (k: string): k is SectionKey => (SECTION_KEYS as readonly string[]).includes(k);

/** The section a route belongs to ('' / 'settings' / unknown = none, always shown). */
export function sectionOfPath(pathname: string): SectionKey | null {
  const first = pathname.split('/').filter(Boolean)[0] ?? '';
  return isSectionKey(first) ? first : null;
}

/** Which section a calendar item / routine of this type belongs to. */
const TYPE_SECTION: Record<string, SectionKey> = { workout: 'fitness', skincare: 'skincare', haircare: 'haircare', supplement: 'nutrition' };
export function sectionOfItemType(type: string | undefined): SectionKey | null { return (type && TYPE_SECTION[type]) || null; }

/** Sections that start OFF (Peptides). Switched on = the list holds `on:<key>`; for every other section the list holds the ones switched off. Old lists therefore keep working, and sync as before. */
export const OPT_IN: readonly string[] = ['peptides'];
/** In Sample data mode the opt-in sections are shown (so the demo is complete); nothing is written to her settings for that. */
export const sectionOff = (hidden: readonly string[], k: string): boolean => (OPT_IN.includes(k) ? !isSampleMode() && !hidden.includes(`on:${k}`) : hidden.includes(k));
/** The list after she flips the switch of a section. */
export function toggleSection(hidden: readonly string[], k: string): string[] {
  if (OPT_IN.includes(k) && isSampleMode()) return [...hidden]; // always on in the demo
  const token = OPT_IN.includes(k) ? `on:${k}` : k;
  return hidden.includes(token) ? hidden.filter((x) => x !== token) : [...hidden, token];
}
export const isHidden = (hidden: readonly string[], k: SectionKey | null) => !!k && sectionOff(hidden, k);

/** True while the section is switched on. Use inside a section's own Today cards: `if (!useSectionOn('fitness')) return null`. */
export function useSectionOn(k: SectionKey): boolean { return useSettings((s) => !sectionOff(s.hiddenSections, k)); }
export function useHiddenSections(): readonly string[] { return useSettings((s) => s.hiddenSections); }
/** Non-hook read (search, reminders). */
export const hiddenNow = (): readonly string[] => useSettings.getState().hiddenSections;
