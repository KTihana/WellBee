import type { ProductInfo } from '../db/entities.ts';
import data from '../../data/skin/storage.json';

export type Box = 'shelf' | 'fridge';
export interface FridgeSource { label: string; url: string }
interface Rule { brand: string; name: string; source: FridgeSource }

/** Which box a product lives in: what she chose, else the shelf. */
export const boxOf = (info?: Pick<ProductInfo, 'storage'>): Box => (info?.storage === 'fridge' ? 'fridge' : 'shelf');

/**
 * The source that says this product belongs in the fridge (the brand's own instructions, data/skin/storage.json), or null. Without a source
 * nothing is suggested: the default is the shelf. Cooling an eye cream, or "it might last longer", is not a reason.
 */
export function fridgeSource(name: string, brand?: string): FridgeSource | null {
  const text = `${brand ?? ''} ${name}`.toLowerCase();
  const rule = (data.rules as Rule[]).find((r) => text.includes(r.brand) && text.includes(r.name));
  return rule?.source ?? null;
}

/** The box a new product starts in: the fridge only when a source says so. */
export const defaultBox = (name: string, brand?: string): Box => (fridgeSource(name, brand) ? 'fridge' : 'shelf');
