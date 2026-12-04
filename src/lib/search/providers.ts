import { GROUPS } from '../../components/layout/nav.ts';
import i18n from '../../i18n';
import type { Entry } from './engine.ts';
import { hiddenNow, sectionOff } from '../sections.ts';
import { humanize } from '../../features/dna/text.ts';

export type Lang = 'en' | 'hr';
const tr = (lang: Lang, key: string) => i18n.getFixedT(lang)(key) as string;
const both = (key: string) => `${tr('en', key)} ${tr('hr', key)}`;

/** Settings and quick actions: EN + HR titles and keywords (searchable in either language). */
const SETTINGS: { id: string; en: string; hr: string; kw: string; icon: string; to?: string }[] = [
  { id: 'appearance', en: 'Appearance', hr: 'Izgled', kw: 'theme dark light mode cycle phase colour text size tema tamni svijetli nacin boje velicina teksta', icon: 'palette', to: '/settings/settings' },
  { id: 'language', en: 'Language', hr: 'Jezik', kw: 'english croatian hrvatski engleski', icon: 'languages' },
  { id: 'lock', en: 'PIN and lock', hr: 'PIN i zaključavanje', kw: 'security privacy password auto-lock sigurnost privatnost lozinka', icon: 'lock' },
  { id: 'backup', en: 'Backup and export', hr: 'Sigurnosna kopija i izvoz', kw: 'export import restore data kopija izvoz podaci', icon: 'archive' },
  { id: 'units', en: 'Units', hr: 'Mjerne jedinice', kw: 'kg lb cm ml kcal metric jedinice', icon: 'ruler' },
];
const ACTIONS: { id: string; en: string; hr: string; kw: string; to?: string; run?: string; icon: string }[] = [
  { id: 'whatBuy', en: 'What should I buy?', hr: 'Što bih trebala kupiti?', kw: 'shopping list store vitamins supplements recommend suggestions buy popis kupnja trgovina vitamini dodaci preporuka kupiti', to: '/nutrition/inventory?suggest=1', icon: 'cart' },
  { id: 'water', en: 'Log water', hr: 'Dodaj vodu', kw: 'drink glass add voda piti casa', run: 'water', icon: 'droplet' },
  { id: 'newBrush', en: 'New toothbrush', hr: 'Nova četkica za zube', kw: 'teeth tooth brush head replace changed new zubi cetkica nastavak zamjena nova', run: 'teeth:newBrush', icon: 'toothbrush' },
  { id: 'breathe', en: 'Breathe', hr: 'Diši', kw: 'calm relax stress anxiety breathing breath box sigh smiri opusti stres anksioznost disanje dah', run: 'calm:breathing', icon: 'wind' },
  { id: 'grounding', en: 'Grounding', hr: 'Uzemljenje', kw: '54321 5-4-3-2-1 anxious panic senses calm uzemljenje panika osjetila', run: 'calm:grounding', icon: 'hand' },
  { id: 'lookAround', en: 'Look around', hr: 'Pogledaj oko sebe', kw: 'notice pause reset quick calm primijeti pauza', run: 'calm:lookAround', icon: 'eye' },
  { id: 'poop', en: 'Poop', hr: 'Stolica', kw: 'bowel movement toilet log gut digestion stool wc probava zahod crijeva', run: 'poop', icon: 'heart' },
  { id: 'bloated', en: 'Bloated', hr: 'Nadutost', kw: 'bloating gas gut digestion stomach nadut trbuh probava', run: 'bloated', icon: 'heart' },
  { id: 'doctorQ', en: 'Add question for doctor', hr: 'Dodaj pitanje za liječnika', kw: 'visit appointment ask pitanje liječnik pregled doktor', to: '/health/review?ask=1', icon: 'heart' },
  { id: 'dna', en: 'My DNA', hr: 'Moja DNK', kw: 'genes genetics dna dnk geni genetika add upload import file dodaj učitaj datoteka', to: '/dna', icon: 'dna' },
  { id: 'settings', en: 'Settings', hr: 'Postavke', kw: 'options preferences postavke opcije', to: '/settings/settings', icon: 'settings' },
];
export const QUICK_ACTION_IDS = ['water', 'dna', 'settings'] as const;

export function navEntries(lang: Lang): Entry[] {
  const out: Entry[] = [];
  for (const a of ACTIONS) if (!(a.run === 'teeth:newBrush' && sectionOff(hiddenNow(), 'teeth'))) out.push({ id: `action:${a.id}`, group: 'action', title: a[lang], terms: `${a.en} ${a.hr} ${a.kw}`, to: a.to, run: a.run, icon: a.icon });
  const hidden = hiddenNow();
  for (const g of GROUPS) {
    if (sectionOff(hidden, g.key)) continue; // switched off in Customize: not offered
    out.push({ id: `nav:${g.key}`, group: 'nav', title: tr(lang, `nav.${g.key}`), terms: both(`nav.${g.key}`), to: `/${g.path}`, icon: g.key });
    for (const s of g.sections) {
      out.push({ id: `nav:${g.key}/${s}`, group: 'nav', title: tr(lang, `nav.${s}`), subtitle: tr(lang, `nav.${g.key}`), terms: both(`nav.${s}`), to: `/${g.path}/${s}`, icon: s });
    }
  }
  for (const s of SETTINGS) {
    out.push({ id: `nav:settings/${s.id}`, group: 'nav', title: s[lang], subtitle: tr(lang, 'nav.settings'), terms: `${s.en} ${s.hr} ${s.kw}`, to: s.to ?? '/settings/settings', icon: s.icon });
  }
  return out;
}

/** DNA markers: gene, rsID and plain words. Hidden / not-standalone / unverified / not-on-chip markers are never indexed. */
export async function dnaEntries(): Promise<Entry[]> {
  const [{ loadMarkerDb }, { hiddenMarkerIds }] = await Promise.all([import('../../features/dna/useDnaSource.ts'), import('../../features/dna/view.ts')]);
  const db = await loadMarkerDb();
  const hidden = hiddenMarkerIds(db);
  const out: Entry[] = [];
  for (const m of db) {
    if (hidden.has(m.id) || m.hidden || m.notCallable || m.type === 'limitation') continue;
    if (m.directionVerified === false || (m as { onChip?: unknown }).onChip === false) continue; // never-guess: same gate as the DNA engine
    const rs = m.rsid ?? m.id;
    const words = (m.category ?? '').split('.').map(humanize).join(' · ');
    out.push({
      id: `dna:${m.id}`, group: 'dna', title: m.gene ? `${m.gene} ${m.type === 'haplotype' ? '' : rs}`.trim() : rs,
      subtitle: words, terms: `${m.id} ${rs} ${m.variant ?? ''} ${(m.category ?? '').replace(/[._]/g, ' ')}`,
      to: `/dna?m=${encodeURIComponent(m.id)}`, icon: 'dna',
    });
  }
  return out;
}

/** Price-estimate foods (slim JSON, 22 kB, lazy). Both languages are searchable. */
export async function foodEntries(lang: Lang): Promise<Entry[]> {
  if (hiddenNow().includes('nutrition')) return [];
  const foods = (await import('../../data/foods/price-foods.json')).default as { id: string; en: string; hr: string; cat: string; pkg: string; eur: number }[];
  return foods.map((f) => ({
    id: `food:${f.id}`, group: 'foods' as const, title: f[lang], terms: `${f.en} ${f.hr} ${f.cat}`,
    subtitle: `${f.pkg} · ~${f.eur.toFixed(2)} EUR`, to: '/nutrition/inventory', icon: 'apple',
  }));
}

/** Logs, decrypted in memory only for as long as the palette is open. Add a store here when its feature ships. */
export async function logEntries(lang: Lang): Promise<Entry[]> {
  const { logService } = await import('../log/index.ts');
  const out: Entry[] = [];
  try {
    const water = await logService('waterLog').list();
    for (const w of water.slice(-120)) {
      out.push({ id: `log:water:${w.id}`, group: 'logs', title: `${w.ml} ml ${lang === 'hr' ? 'vode' : 'water'}`, subtitle: `${w.date}${w.time ? ` ${w.time}` : ''}`, terms: 'water voda', to: '/', icon: 'droplet' });
    }
  } catch { /* locked: no log results */ }
  return out;
}

/** Recipes: the bundled starters (both languages searchable) and the user's own. Opens the recipe view on the Recipes tab. */
export async function recipeEntries(lang: Lang = 'en'): Promise<Entry[]> {
  const { starterRecipes } = await import('../recipes/starter.ts');
  const en = starterRecipes('en'), hr = starterRecipes('hr');
  const out: Entry[] = en.map((r, i) => ({
    id: `recipe:${r.id}`, group: 'recipes' as const, title: (lang === 'hr' ? hr : en)[i]!.name, terms: `${r.name} ${hr[i]!.name} ${r.ingredients.map((x) => x.name).join(' ')} ${hr[i]!.ingredients.map((x) => x.name).join(' ')}`,
    subtitle: `${r.minutes ?? ''} min`.trim(), to: `/nutrition/recipes?open=${encodeURIComponent(r.id)}`, icon: 'apple',
  }));
  try {
    const { logService } = await import('../log/index.ts');
    for (const r of await logService('recipes').list()) {
      out.push({ id: `recipe:${r.id}`, group: 'recipes', title: r.name, terms: r.ingredients.map((x) => x.name).join(' '), subtitle: lang === 'hr' ? 'Moj recept' : 'My recipe', to: `/nutrition/recipes?open=${encodeURIComponent(r.id)}`, icon: 'apple' });
    }
  } catch { /* locked: starters only */ }
  return out;
}
export const routineEntries = async (): Promise<Entry[]> => [];
