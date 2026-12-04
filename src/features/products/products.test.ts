import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { addToBuy, draftOfItem, gotIt, removeFromBuy, saveBuyIngredients } from './actions.ts';
import { draftFromCatalog, draftFromName, fullName } from './draft.ts';
import { build } from '../../lib/products/catalog.ts';
import skinFile from '../../data/skin/products.json';

vi.hoisted(() => { (globalThis as Record<string, unknown>).document = { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }; });

const list = () => logService('shoppingList').list();
const skin = build('skin', skinFile as never);

describe('product drafts', () => {
  it('a catalog pick keeps the brand, barcode and ingredient list with its source', () => {
    const p = skin.products.find((x) => x.brand === 'cerave' && x.ean === '3606000537729')!;
    const d = draftFromCatalog(p);
    expect(d).toMatchObject({ name: 'Moisturizing Cream', type: 'moisturiser', info: { brand: 'CeraVe', barcode: '3606000537729' } });
    expect(d.info.ingredients!.length).toBeGreaterThan(10);
    expect(d.info.ingredientsUrl).toContain('cerave.com');
  });
  it('a typed name gets a guessed type and no ingredients', () => {
    expect(draftFromName('skin', 'Retinol serum')).toEqual({ name: 'Retinol serum', type: 'retinoid', info: {} });
    expect(draftFromName('hair', 'Dry shampoo').type).toBe('dry');
  });
  it('shows the brand first unless the name has it', () => {
    expect(fullName('Niacinamide 10% + Zinc 1%', 'The Ordinary')).toBe('The Ordinary Niacinamide 10% + Zinc 1%');
    expect(fullName('CeraVe Cleanser', 'CeraVe')).toBe('CeraVe Cleanser');
    expect(fullName('Serum')).toBe('Serum');
  });
});

describe('skin and hair shopping list (fake IndexedDB)', () => {
  beforeEach(async () => {
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
  });
  it('adds an entry with ingredients and a note, kept apart from the food list by kind', async () => {
    const p = skin.products.find((x) => x.brand === 'the-ordinary')!;
    await addToBuy('skin', draftFromCatalog(p), { note: ' saw on TikTok ', link: ' https://example.com/x ' });
    await addToBuy('hair', draftFromName('hair', 'Argan oil'));
    const items = await list();
    expect(items).toHaveLength(2);
    const s = items.find((i) => i.kind === 'skin')!;
    expect(s).toMatchObject({ name: p.name, note: 'saw on TikTok', checked: false, source: 'manual', product: { brand: 'The Ordinary', link: 'https://example.com/x' } });
    expect(s.product!.ingredients!.length).toBeGreaterThan(5);
    expect(items.find((i) => i.kind === 'hair')!.product!.type).toBe('oil');
  });
  it('Got it makes the shelf product with the same ingredients and one Undo reverses both', async () => {
    await addToBuy('skin', draftFromCatalog(skin.products.find((x) => x.brand === 'the-ordinary')!));
    const item = (await list())[0];
    let made = 0;
    let undone = 0;
    await gotIt(item, async (d) => { made++; expect(d.info.ingredients).toEqual(item.product!.ingredients); expect(d.info.link).toBeUndefined(); return { expiresAt: Date.now() + 1000, undo: async () => { undone++; return true; } }; });
    expect(made).toBe(1);
    expect(await list()).toHaveLength(0);
    expect(draftOfItem(item).name).toBe(item.name);
    expect(undone).toBe(0);
  });
  it('removes an entry and saves a photo-read list onto one', async () => {
    await addToBuy('skin', draftFromName('skin', 'Mystery serum'));
    const item = (await list())[0];
    await saveBuyIngredients(item, ['Aqua (Water)', 'Glycerin', 'Niacinamide']);
    const again = (await list())[0];
    expect(again.product).toMatchObject({ ingredients: ['Aqua (Water)', 'Glycerin', 'Niacinamide'], ingredientsUrl: '' });
    await removeFromBuy(again);
    expect(await list()).toHaveLength(0);
  });
});
