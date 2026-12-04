/** Seasonal produce in Croatia (src/data/seasonal.hr.json). Pure; month is 1-12. */
import data from '../data/seasonal.hr.json';

export interface Seasonal { id: string; name: { en: string; hr: string }; kind: 'fruit' | 'veg'; months: number[]; basis: 'ludens' | 'hzjz' | 'general' }
export const SEASONAL = (data as unknown as { items: Seasonal[] }).items;
export const SEASONAL_SOURCES = (data as unknown as { sources: { id: string; label: string; url: string }[] }).sources;

/** what is in season in `month` (1-12), fruit and vegetables mixed, those peaking now (fewer months in season) first */
export function inSeason(month: number): Seasonal[] {
  return SEASONAL.filter((s) => s.months.includes(month)).sort((a, b) => a.months.length - b.months.length || a.name.en.localeCompare(b.name.en));
}
