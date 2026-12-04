import { Apple, Bot, Brain, CalendarDays, Dna, Droplet, Dumbbell, HeartPulse, House, Moon, Scissors, Settings, Syringe, Toothbrush, Sparkles, type LucideIcon } from 'lucide-react';

/** Navigation model: 12 nav items + the Settings button. Nutrition, Skin care, Hair care, Health and Settings have in-page sub-tabs (pill row). */
export interface NavGroup { key: string; path: string; icon: LucideIcon; sections: readonly string[] }

export const GROUPS: readonly NavGroup[] = [
  { key: 'today', path: '', icon: House, sections: [] },
  { key: 'calendar', path: 'calendar', icon: CalendarDays, sections: [] },
  { key: 'nutrition', path: 'nutrition', icon: Apple, sections: ['diary', 'recipes', 'inventory', 'supplements'] },
  { key: 'fitness', path: 'fitness', icon: Dumbbell, sections: [] },
  { key: 'sleep', path: 'sleep', icon: Moon, sections: [] },
  { key: 'skincare', path: 'skincare', icon: Sparkles, sections: ['today', 'plan', 'products', 'progress', 'massage', 'treatments'] },
  { key: 'haircare', path: 'haircare', icon: Scissors, sections: ['today', 'plan', 'products', 'progress'] },
  { key: 'teeth', path: 'teeth', icon: Toothbrush, sections: ['today', 'plan', 'products', 'gums', 'guide'] },
  { key: 'cycle', path: 'cycle', icon: Droplet, sections: [] },
  { key: 'health', path: 'health', icon: HeartPulse, sections: ['checkups', 'symptoms', 'gut', 'history', 'labs', 'review', 'experiments'] },
  { key: 'mind', path: 'mind', icon: Brain, sections: ['today', 'journal', 'mood', 'screen', 'calm', 'meditate', 'cold', 'vision', 'memories', 'moodboard', 'bucket'] },
  { key: 'peptides', path: 'peptides', icon: Syringe, sections: ['today', 'log', 'supplies', 'guide'] },
  { key: 'dna', path: 'dna', icon: Dna, sections: [] },
  { key: 'coach', path: 'coach', icon: Bot, sections: [] },
  { key: 'settings', path: 'settings', icon: Settings, sections: ['settings'] },
];

/** The 10 items shown in the nav bar / sidebar. Settings is not one of them: it has its own button (top-right on phone, sidebar foot on desktop). */
export const NAV_GROUPS: readonly NavGroup[] = GROUPS.filter((g) => g.key !== 'settings');

/** Old routes -> new home. */
export const LEGACY_REDIRECTS: Record<string, string> = {
  plan: '/calendar', 'plan/*': '/calendar', 'plan/calendar': '/calendar', 'plan/checkups': '/calendar',
  inventory: '/nutrition/inventory', care: '/settings/settings', 'settings/customize': '/settings/settings', 'me/skincare': '/skincare',
  body: '/fitness', 'body/*': '/fitness', 'body/fitness': '/fitness', 'body/sleep': '/sleep',
  calm: '/mind/calm', breathe: '/mind/calm', 'body/cycle': '/cycle', 'body/skincare': '/skincare', 'body/stress': '/fitness',
};

/** Where a page under the old "Me" section lives now (`sub` = the part after /me/; '' = /me itself). Used by the /me redirect, so old links, reminders and bookmarks keep working. */
export function meTarget(sub: string): string {
  const first = sub.split('/').filter(Boolean)[0] ?? '';
  if (first === 'dna') return '/dna';
  if (first === 'settings') return '/settings/settings';
  if (['labs', 'checkups', 'symptoms', 'gut', 'history', 'review', 'experiments'].includes(first)) return `/health/${first}`;
  return '/settings/settings';
}
