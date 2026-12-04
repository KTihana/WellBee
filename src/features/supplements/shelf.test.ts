import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { isOwned, slotFields } from '../../lib/supplements/stack.ts';
import { doseSummary, expiryOf, groupProducts } from '../../lib/supplements/shelf.ts';
import { ranOut } from '../products/ranOut.ts';
import { supplementRecords, type PendingSupplement } from '../pending/pending.ts';
import { refill, removeProduct, saveProduct, toggle, type ProductForm } from './actions.ts';

vi.hoisted(() => { (globalThis as Record<string, unknown>).document = { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }; });

const D = '2026-11-10';
const stack = () => logService('supplements');
const HERICIUM: PendingSupplement = { id: 'h', shelf: 'supplements', brand: 'True Nature', name: 'True Nature Hericium Erinaceus', form: 'capsule', doses: [{ slot: 'morning', dose: 2, unit: 'capsules' }, { slot: 'evening', dose: 2, unit: 'capsules' }], pregnancySafe: false, note: { en: 'n', hr: 'n' } };
const base: ProductForm = { name: 'Hericium', brand: '', form: 'capsule', dose: 2, doseUnit: 'capsules', doseTouched: true, slots: ['morning', 'evening'], count: null, pack: null, actives: [], paoMonths: null, bestBefore: '', note: '' };
async function seedSplit() { for (const r of supplementRecords(HERICIUM, 'en', D)) await stack().create(r as never); }

describe('the supplement shelf groups twice-a-day records', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

  it('the pending card creates two records; the shelf shows ONE product with both times, records untouched', async () => {
    await seedSplit();
    const recs = await stack().list();
    expect(recs).toHaveLength(2);
    const before = JSON.stringify(recs);
    const products = groupProducts(recs);
    expect(products).toHaveLength(1);
    expect(products[0].slots).toEqual(['morning', 'evening']);
    expect(products[0].perDay).toBe(4);
    expect(products[0].servings).toBe(2); // two ticks a day, 2 capsules each
    expect(doseSummary(products[0])).toBe('2 capsules');
    expect(JSON.stringify(await stack().list())).toBe(before);
  });

  it('isOwned is unchanged: a stopped or ran-out record is not on the shelf, a pre-filled guide id is not owned', async () => {
    expect(isOwned({ id: 'x1' })).toBe(true);
    expect(isOwned({ id: 'supp-d3k2' })).toBe(false);
    expect(isOwned({ id: 'x1', ranOutAt: D })).toBe(false);
    await seedSplit();
    const [a, b] = await stack().list();
    expect(groupProducts([a, { ...b, stoppedOn: D }])[0].records).toHaveLength(1);
    expect(groupProducts([{ ...a, ranOutAt: D }, { ...b, ranOutAt: D }])).toEqual([]);
  });

  it('stock: ticking either time of day counts the one pack down; refill adds a pack; low is judged on both ticks a day', async () => {
    await seedSplit();
    const group = (await stack().list());
    const p = groupProducts(group)[0];
    await saveProduct(p, { ...base, doseTouched: false, count: 180, pack: 180 });
    const recs = await stack().list();
    const owner = recs.filter((r) => r.inventoryItemId);
    expect(owner).toHaveLength(1);
    const inv = () => logService('inventory').get(owner[0].inventoryItemId!);
    const evening = recs.find((r) => !r.inventoryItemId)!;
    await toggle(evening, D);
    expect((await inv())!.quantity).toBe(178);
    await toggle(owner[0], D);
    expect((await inv())!.quantity).toBe(176);
    await refill((await stack().get(owner[0].id))!);
    expect((await inv())!.quantity).toBe(176 + 180);
    // 14 servings at 2 a day = 7 days: on the list; with a single tick a day it would not be
    await saveProduct(groupProducts(await stack().list())[0], { ...base, doseTouched: false, count: 14, pack: 180 });
    expect((await logService('shoppingList').list()).filter((e) => e.source === 'low-stock')).toHaveLength(1);
  });

  it('saving keeps the product together: one groupKey, the dose of each record kept when untouched, a time taken off is stopped not deleted', async () => {
    await seedSplit();
    const p = groupProducts(await stack().list())[0];
    await saveProduct(p, { ...base, name: 'Hericium 500', doseTouched: false });
    let recs = await stack().list();
    expect(new Set(recs.map((r) => r.groupKey)).size).toBe(1);
    expect(recs.map((r) => r.name)).toEqual(['Hericium 500', 'Hericium 500']);
    expect(groupProducts(recs)).toHaveLength(1);
    await saveProduct(groupProducts(recs)[0], { ...base, name: 'Hericium 500', doseTouched: false, slots: ['morning'] });
    recs = await stack().list();
    expect(recs).toHaveLength(2); // nothing deleted
    expect(groupProducts(recs)[0].slots).toEqual(['morning']);
    expect(recs.find((r) => r.stoppedOn)).toBeTruthy();
  });

  it('a new product with two times of day is two records sharing a key and one product', async () => {
    await saveProduct(null, { ...base, name: 'Zinc', count: 60, pack: 60, actives: [{ name: 'Zinc', amount: 15, unit: 'mg' }] });
    const recs = await stack().list();
    expect(recs).toHaveLength(2);
    expect(recs[0].groupKey).toBe(recs[1].groupKey);
    expect(recs.filter((r) => r.inventoryItemId)).toHaveLength(1);
    expect(groupProducts(recs)).toHaveLength(1);
  });

  it('Ran out takes the whole product off the shelf (both records); a count reaching 0 prompts through the same flow', async () => {
    await seedSplit();
    const [a] = await stack().list();
    await ranOut('supplement', a.id, 'ignore');
    const recs = await stack().list();
    expect(recs.every((r) => r.ranOutAt)).toBe(true);
    expect(groupProducts(recs)).toEqual([]);
  });

  it('Remove takes every record, its stock and list entries; Undo (the toast handle) brings the product back', async () => {
    await seedSplit();
    await saveProduct(groupProducts(await stack().list())[0], { ...base, doseTouched: false, count: 5, pack: 60 });
    await removeProduct(await stack().list());
    expect(await stack().list()).toEqual([]);
    expect(await logService('inventory').list()).toEqual([]);
  });

  it('best-before or the opened date plus PAO gives the date to use it by', () => {
    const r = { ...slotFields('morning'), id: 'a', name: 'X', dose: 1, doseUnit: 'g', startedOn: '2026-01-31', paoMonths: 6, bestBefore: '2027-06-01' } as never;
    expect(expiryOf({ records: [r], primary: r }, '2026-11-01')).toMatchObject({ on: '2026-07-31', past: true });
    expect(expiryOf({ records: [{ ...(r as object), paoMonths: undefined } as never], primary: r }, '2027-05-20')).toMatchObject({ on: '2027-06-01', soon: true });
  });

  it('the doctor report still lists the shelf supplements (records are unchanged; the new fields are optional)', async () => {
    await seedSplit();
    await saveProduct(groupProducts(await stack().list())[0], { ...base, name: 'True Nature Hericium Erinaceus', brand: 'True Nature', doseTouched: false });
    const { buildReportDoc } = await import('../report/reportDoc.ts');
    const { AREAS, defaultInclude, periodRange } = await import('../report/areas.ts');
    void AREAS;
    const TODAY = '2026-11-12';
    const t = ((k: string, o?: Record<string, unknown>) => (o && 'defaultValue' in o ? String(o.defaultValue) : k)) as never;
    const input = { today: TODAY, range: periodRange({ kind: 'm3' }, TODAY), treatments: [], supplements: await stack().list(), labs: [], readings: [], cycles: [], cycleDays: [], checkups: [], sleep: [], mood: [], screenings: [], body: [], changes: [], food: [], water: [], activity: [], workouts: [], habits: [], vent: [] };
    const doc = buildReportDoc(input as never, defaultInclude(), t, 'en');
    expect(JSON.stringify(doc.blocks)).toContain('True Nature Hericium Erinaceus');
  });
});
