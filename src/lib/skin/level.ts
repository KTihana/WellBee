import type { SkinProduct } from '../db/entities.ts';

/**
 * Skin tolerance level: how often the strong actives come round. Standard is the cautious cycling (one active a night, spaced out);
 * Gentle starts slowly (strong actives once a week); Experienced is the schedule of someone who has used actives for years.
 * Stored as one synced `skinLog` record (`level`), additive: no record = Standard.
 */
export type SkinLevel = 'gentle' | 'standard' | 'experienced';
export const SKIN_LEVELS: readonly SkinLevel[] = ['gentle', 'standard', 'experienced'];
export const LEVEL_ID = 'level';

/** Experienced week (ISO weekdays, Mon = 1): retinoid five nights, one exfoliating night (never a retinoid night), Sunday recovery. Azelaic is a morning step every day. */
export const EXP_RETINOID_DAYS: readonly number[] = [1, 2, 4, 5, 6];
export const EXP_EXFOLIANT_DAYS: readonly number[] = [3];

export function levelFrom(items: readonly { id?: string; kind: string; level?: SkinLevel; deletedAt?: string }[]): SkinLevel {
  const r = items.find((e) => e.kind === 'level' && !e.deletedAt);
  return r?.level && SKIN_LEVELS.includes(r.level) ? r.level : 'standard';
}

/**
 * The shelf as the routine sees it. Experienced: azelaic acid belongs to the morning (its Use is read as Morning; the stored product is never changed),
 * so it leaves the evening rotation by itself and comes back with Standard.
 */
export function forLevel<T extends Pick<SkinProduct, 'type' | 'use'>>(products: readonly T[], level: SkinLevel): T[] {
  return level === 'experienced' ? products.map((p) => (p.type === 'azelaic' && p.use !== 'am' ? { ...p, use: 'am' as const } : p)) : [...products];
}

/** Azelaic ids she put on an evening herself (her own evening days include this weekday): they stay beside the night's retinoid. The cap of one active a night is two only for azelaic + retinoid. */
export function azelaicTonight(level: SkinLevel, days: Record<string, number[]> | undefined, products: readonly Pick<SkinProduct, 'id' | 'type'>[], weekday: number): Set<string> {
  const out = new Set<string>();
  if (level === 'experienced') for (const p of products) if (p.type === 'azelaic' && days?.[p.id]?.includes(weekday)) out.add(p.id);
  return out;
}

/** Sources behind the Experienced "Why?" line (daily azelaic is a normal regimen; retinoid frequency and daily SPF: AAD, DermNet). */
export const LEVEL_SOURCES: readonly { label: string; url: string }[] = [
  { label: 'DermNet: azelaic acid', url: 'https://dermnetnz.org/topics/azelaic-acid' },
  { label: 'AAD: retinoids', url: 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol' },
  { label: 'DermNet: retinoids', url: 'https://dermnetnz.org/topics/topical-retinoids' },
];
