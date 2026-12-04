import { useEffect } from 'react';
import { warmLogs, type LogStore } from '../../lib/log';
import { repos } from '../../lib/db/repos.ts';
import { warmCalendarToday } from '../calendar/hooks.ts';
import { warmRoutines } from '../calendar/routines.ts';
import { warmCycle } from '../cycle/store.ts';
import { warmRecipeNutrition } from '../recipes/load.ts';
import { warmDnaSummary } from '../dna/DnaSettingsCard.tsx';
import { stapleIdeas } from '../nutrition/staples.ts';
import i18n from '../../i18n';
import { seedFitnessNow } from '../fitness/seedNow.ts';
import { useProfile } from '../setup/profileStore.ts';

/** Every plain log store (not the single-record ones): read once after unlock so screens open with their data already in memory. */
const STORES = (Object.keys(repos) as (keyof typeof repos)[]).filter((k) => !['settings', 'profile', 'dnaGenotypes', 'dnaProfile', 'kv', 'photos'].includes(k)) as LogStore[];

/** Pages are lazy chunks; fetching them all while idle means a tab switch never waits for (or shows a fallback for) a download. */
const CHUNKS: (() => Promise<unknown>)[] = [
  () => import('../sleep/SleepPage.tsx'), () => import('../cycle/CyclePage.tsx'), () => import('../fitness/FitnessPage.tsx'),
  () => import('../nutrition/DiaryPage.tsx'), () => import('../recipes/RecipesPage.tsx'), () => import('../inventory/InventoryPage.tsx'), () => import('../supplements/SupplementsPage.tsx'),
  () => import('../skincare/SkinTabs.tsx'), () => import('../haircare/HairTabs.tsx'),
  () => import('../dna/DnaPage.tsx'), () => import('../labs/LabsPage.tsx'), () => import('../labs/CheckupsPage.tsx'),
  () => import('../review/ReviewPage.tsx'), () => import('../experiments/ExperimentsPage.tsx'),
];
const idle = (fn: () => void) => { const w = window as unknown as { requestIdleCallback?: (f: () => void) => number }; if (w.requestIdleCallback) w.requestIdleCallback(fn); else setTimeout(fn, 200); };

/** Mounted once inside the unlocked app. Warms the data caches first (so the first screens are complete), then the page chunks when idle. */
export function WarmRunner() {
  useEffect(() => {
    let off = false;
    void (async () => { try {
      await Promise.all([warmLogs(STORES), warmRoutines(), warmCalendarToday(), warmCycle(), useProfile.getState().loaded ? undefined : useProfile.getState().load()]);
      void seedFitnessNow().catch(() => undefined); // Fitness opens with its routines already there (plain async call: this runs outside the router)
      for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) { if (off) return; await new Promise<void>((r) => idle(r)); await stapleIdeas(meal, i18n.language === 'hr' ? 'hr' : 'en').catch(() => undefined); }
      await new Promise<void>((r) => idle(r)); await warmRecipeNutrition(i18n.language === 'hr' ? 'hr' : 'en').catch(() => undefined);
      await new Promise<void>((r) => idle(r)); await warmDnaSummary();
      for (const load of CHUNKS) { if (off) return; await new Promise<void>((r) => idle(r)); void load().catch(() => undefined); }
    } catch { /* warming is only an optimisation: a failure here must never blank the app */ } })();
    return () => { off = true; };
  }, []);
  return null;
}
