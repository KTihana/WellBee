import type { DateKey, SkinLogEntry, SkinProduct } from '../db/entities.ts';

/**
 * Face masks are treats: an occasional extra, never a step of the routine. A mask is a skin product of type 'mask', or an older product typed
 * "other" whose name says mask (so a mask she added before this section existed moves here by itself, nothing is migrated or deleted).
 * The routine builder, the Plan nights, Today's steps, the suggestion gaps and the layering all skip them.
 */
const NAME = /\b(masks?|maska|maske|masku|maski|maskom)\b|sheet\s*mask|pflegemaske|gesichtsmaske/i;
const NOT_FACE = /\b(hair|kosu|kosa|kose|haar|lip|lips|usne|body|tijelo)\b/i;
export function isTreatMask(p: Pick<SkinProduct, 'type' | 'name' | 'area'>): boolean {
  if (p.area) return false;
  if (p.type === 'mask') return true;
  return p.type === 'other' && NAME.test(p.name ?? '') && !NOT_FACE.test(p.name ?? '');
}
/** Shelf products that are not masks (the routine's pool). */
export const withoutMasks = <T extends Pick<SkinProduct, 'type' | 'name' | 'area'>>(list: readonly T[]): T[] => list.filter((p) => !isTreatMask(p));

/** Names of masks that are used up in one go. */
export const SHEET_NAME = /sheet\s*mask|tuchmaske|maska u maramici|maske u maramici|sachet|vre[cć]ica/i;
/** Is this mask single-use? Her own switch wins, then a count (she counts them down), then the name (a sheet mask). A tube or jar is not. */
export const isSingleUse = (p: Pick<SkinProduct, 'name' | 'packLeft' | 'singleUse'>): boolean => p.singleUse ?? (p.packLeft !== undefined || SHEET_NAME.test(p.name ?? ''));
/** How many single uses are left: the count, 1 for a single-use mask that was never counted; undefined for a tube or jar. */
export const usesLeft = (p: Pick<SkinProduct, 'name' | 'packLeft' | 'singleUse'>): number | undefined => (isSingleUse(p) ? (p.packLeft ?? 1) : undefined);

/** One use of a mask (store skinLog, `mask:<id>`). */
export interface MaskUse { id: string; productId: string; date: DateKey; counted: boolean; createdAt: string }
export const maskUsesOf = (items: readonly SkinLogEntry[]): MaskUse[] =>
  items.filter((e) => e.kind === 'mask' && e.maskId && e.date && !e.deletedAt)
    .map((e) => ({ id: e.id, productId: e.maskId!, date: e.date!, counted: !!e.maskCounted, createdAt: e.createdAt ?? '' }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.createdAt < b.createdAt ? 1 : -1));

/** The last use of one mask, or of any mask when no id is given. */
export const lastUse = (uses: readonly MaskUse[], productId?: string): MaskUse | undefined => uses.find((u) => !productId || u.productId === productId);
const dayNum = (d: DateKey): number => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000);
export const daysSince = (date: DateKey, today: DateKey): number => dayNum(today) - dayNum(date);

/** Quiet nudge: no mask for two weeks or more (only when she owns one and has used one before, or never, with the shelf not empty). */
export const TREAT_AFTER_DAYS = 14;
export function treatNudge(uses: readonly MaskUse[], masks: readonly SkinProduct[], today: DateKey): boolean {
  if (!masks.length) return false;
  const last = uses[0];
  return !last || daysSince(last.date, today) >= TREAT_AFTER_DAYS;
}

/** Packs left after one use: single-use packs count down to zero; an uncounted pack stays uncounted. */
export const packAfterUse = (left: number | undefined): number | undefined => (left === undefined ? undefined : Math.max(0, left - 1));
