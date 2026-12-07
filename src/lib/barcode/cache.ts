import { Repo } from '../db/repo.ts';
import { productId, type Product, type ProductDraft } from './product.ts';

/** Scanned products kept on this device (encrypted store `products`, included in backups). The next scan of the same code is instant and works offline. */
const repo = new Repo<Product>('products');

export const getCachedProduct = (code: string): Promise<Product | undefined> => repo.get(productId(code));

/** Save or replace a product (keeps the first createdAt). */
export async function cacheProduct(draft: ProductDraft): Promise<Product> {
  const id = productId(draft.code);
  const prev = await repo.get(id);
  return repo.put({ ...draft, id, createdAt: prev?.createdAt });
}

const fold = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Foods she added herself (code `own-...` or manual/AI-scanned barcode products) whose name or brand contains every word of the query, newest first. */
export async function searchOwnFoods(query: string): Promise<Product[]> {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const all = await repo.all();
  return all
    .filter((p) => (p.code.startsWith('own-') || p.source === 'manual') && words.every((w) => fold(`${p.name} ${p.brand ?? ''}`).includes(w)))
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
}
