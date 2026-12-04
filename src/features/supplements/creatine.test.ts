import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { DEFAULT_STACK, GUIDE_EXTRAS, guideMatches, isOwned, pregnancyView } from '../../lib/supplements/stack.ts';
import { doseStep, scoopLabel, stockPerDay } from '../../lib/supplements/dose.ts';
import { daysLeft } from '../../lib/supplements/stock.ts';
import { groupProducts, factsOf } from '../../lib/supplements/shelf.ts';
import { addSuggestion, nameOf, refill, saveProduct, toggle, type ProductForm } from './actions.ts';

vi.hoisted(() => { (globalThis as Record<string, unknown>).document = { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }; });

const D = '2026-11-10';
const stack = () => logService('supplements');
const inv = () => logService('inventory');
const CREATINE = [...DEFAULT_STACK, ...GUIDE_EXTRAS].find((g) => g.key === 'creatine')!;

describe('creatine: guide item, search, grams and scoops', () => {
  it('is a powder guide item: 5 g once a day, 1 scoop = 5 g, a 300 g tub', () => {
    expect(CREATINE).toMatchObject({ en: 'Creatine monohydrate', hr: 'Kreatin monohidrat', dose: 5, doseUnit: 'g', form: 'powder', scoopG: 5, pack: 300 });
  });
  it('search finds creatine, kreatin and creatine monohydrate (accents and case ignored)', () => {
    for (const q of ['creatine', 'Kreatin', 'creatine monohydrate', 'KREATIN MONOHIDRAT', 'monohydrate']) expect(guideMatches(CREATINE, q)).toBe(true);
    expect(guideMatches(CREATINE, 'zinc')).toBe(false);
    expect(guideMatches(CREATINE, '')).toBe(true);
  });
  it('scoop conversion: 5 g is 1 scoop, 10 g is 2 scoops, 7.5 g is 1.5, 3 g stays grams; HR plurals', () => {
    expect(scoopLabel({ dose: 5, doseUnit: 'g', scoopG: 5 }, 'en')).toBe('1 scoop (5 g)');
    expect(scoopLabel({ dose: 10, doseUnit: 'g', scoopG: 5 }, 'en')).toBe('2 scoops (10 g)');
    expect(scoopLabel({ dose: 7.5, doseUnit: 'g', scoopG: 5 }, 'en')).toBe('1.5 scoops (7.5 g)');
    expect(scoopLabel({ dose: 3, doseUnit: 'g', scoopG: 5 }, 'en')).toBeNull();
    expect(scoopLabel({ dose: 5, doseUnit: 'g' }, 'en')).toBeNull();
    expect(scoopLabel({ dose: 5, doseUnit: 'mg', scoopG: 5 }, 'en')).toBeNull();
    expect(scoopLabel({ dose: 5, doseUnit: 'g', scoopG: 5 }, 'hr')).toBe('1 mjerica (5 g)');
    expect(scoopLabel({ dose: 10, doseUnit: 'g', scoopG: 5 }, 'hr')).toBe('2 mjerice (10 g)');
    expect(scoopLabel({ dose: 25, doseUnit: 'g', scoopG: 5 }, 'hr')).toBe('5 mjerica (25 g)');
    expect(doseStep({ doseUnit: 'g', scoopG: 5 })).toBe(5);
    expect(doseStep({ doseUnit: 'g' })).toBe(1);
    expect(doseStep({ doseUnit: 'capsules', scoopG: 5 })).toBe(1);
  });
  it('days left from the tub: 300 g at 5 g a day is 60 days; two doses of 3 g is 50 days', () => {
    const rec = (dose: number) => ({ dose, doseUnit: 'g', timesOfDay: ['morning'] });
    expect(daysLeft(300, stockPerDay([rec(5)], { unit: 'g' }))).toBe(60);
    expect(daysLeft(300, stockPerDay([rec(3), rec(3)], { unit: 'g' }))).toBe(50);
    expect(stockPerDay([rec(5)], { unit: 'pcs' })).toBe(1); // servings counted: one a day
  });
});

describe('creatine on the shelf (fake IndexedDB)', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

  const form = (over: Partial<ProductForm> = {}): ProductForm => ({ name: 'Creatine monohydrate', brand: '', form: 'powder', dose: 5, doseUnit: 'g', doseTouched: true, slots: ['food'], count: 300, pack: 300, actives: [], paoMonths: null, bestBefore: '', note: '', scoopG: 5, ...over });

  it('one tap adds it as a powder with its scoop; pregnancy mode flags it (unknown, not marked safe)', async () => {
    await addSuggestion({ name: nameOf(CREATINE, 'en'), dose: CREATINE.dose, doseUnit: CREATINE.doseUnit, slot: CREATINE.slot, reason: 'guide:creatine', pack: CREATINE.pack, form: CREATINE.form, scoopG: CREATINE.scoopG });
    const [c] = await stack().list();
    expect(c).toMatchObject({ name: 'Creatine monohydrate', dose: 5, doseUnit: 'g', form: 'powder', scoopG: 5, pregnancySafe: null });
    expect(isOwned(c)).toBe(true);
    expect(pregnancyView(c, 'pregnant')).toBe('flag');
    expect(pregnancyView(c, 'off')).toBe('show');
  });

  it('a 300 g tub: a tick takes 5 g, untick gives it back, days left follows the grams, Bought a new pack adds the tub', async () => {
    await saveProduct(null, form());
    let c = (await stack().list())[0];
    const stock = async () => (await inv().get(c.inventoryItemId!))!;
    c = (await stack().get(c.id))!;
    expect(await stock()).toMatchObject({ quantity: 300, unit: 'g', packSize: 300 });
    await toggle(c, D);
    expect((await stock()).quantity).toBe(295);
    const p = groupProducts(await stack().list())[0];
    expect(factsOf(p, await stock(), D).daysLeft).toBe(59);
    await toggle(c, D);
    expect((await stock()).quantity).toBe(300);
    await toggle(c, D);
    await refill((await stack().get(c.id))!);
    expect((await stock()).quantity).toBe(295 + 300);
  });

  it('a nearly empty tub goes on the list at about a week of grams (35 g at 5 g a day)', async () => {
    await saveProduct(null, form({ count: 35 }));
    expect((await logService('shoppingList').list()).filter((e) => e.source === 'low-stock')).toHaveLength(1);
  });

  it('a dose of 10 g takes 10 g per tick', async () => {
    await saveProduct(null, form({ dose: 10 }));
    const c = (await stack().list())[0];
    await toggle(c, D);
    expect((await inv().get(c.inventoryItemId!))!.quantity).toBe(290);
  });
});
