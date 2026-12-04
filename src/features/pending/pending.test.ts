import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { normalizeBarcode } from '../../lib/barcode/validate.ts';
import { HAIR_TYPES } from '../../lib/hair/catalog.ts';
import { TEETH_TYPES } from '../../lib/teethCatalog.ts';
import { findByBarcode, loadCatalog } from '../../lib/products/catalog.ts';
import { isTreatMask } from '../../lib/skin/masks.ts';
import { pregnancyView } from '../../lib/supplements/stack.ts';

vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} });
const { useToast } = await import('../../lib/log');
const P = await import('./pending.ts');
const { dayKeyOf } = await import('../nutrition/diary.ts');
const { doseLabel } = await import('../today/doseLabel.ts');

const SKIN_TYPES = ['cleanser', 'moisturiser', 'spf', 'retinoid', 'aha', 'scrub', 'azelaic', 'vitc', 'niacinamide', 'toner', 'oil', 'makeup', 'mask', 'other'];
/** Offer only one batch: the others are dismissed (a card shows one batch at a time). */
const focus = async (id: string) => { for (const b of await P.loadBatches()) { if (b.id === id) await P.clearBatchState(b.id); else await P.writeBatchState(b.id, { state: 'dismissed' }); } };
beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); await focus('2026-11-13-photos'); });
const batch = async () => (await P.loadBatches())[0];
const products = async () => (await batch()).items.filter((i): i is import('./pending.ts').PendingProduct => !P.isSupplement(i));
const shelves = async () => ({ hair: await repos.hairShelf.all(), skin: await repos.skinShelf.all(), teeth: await repos.teethShelf.all(), supp: await repos.supplements.all() });

describe('Sample data mode', () => {
  it('offers nothing while sample mode is on and leaves the batch state alone; the card is back in real mode', async () => {
    const store = new Map<string, string>([['wellbee.sample', '1']]);
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: () => {}, removeItem: (k: string) => { store.delete(k); } });
    const before = await repos.settings.all();
    expect(await P.findPending()).toBeNull();
    expect(await repos.settings.all()).toEqual(before);
    store.delete('wellbee.sample');
    expect((await P.findPending())?.items).toHaveLength(11);
    vi.unstubAllGlobals();
    vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} });
  });
});

describe('the bundled batch', () => {
  it('has 11 items: 10 shelf products and Hericium, each with an id, a shelf and a name', async () => {
    const b = await batch();
    expect(b.id).toBe('2026-11-13-photos');
    expect(b.items).toHaveLength(11);
    expect(new Set(b.items.map((i) => i.id)).size).toBe(11);
    expect((await products())).toHaveLength(10);
    for (const i of b.items) expect(i.name.trim().length).toBeGreaterThan(2);
  });
  it('maps every product to a valid draft: its shelf type, a real barcode, the ingredient list as read (unreadable ones stay empty)', async () => {
    for (const p of await products()) {
      const d = P.draftOf(p);
      expect(({ hair: HAIR_TYPES as readonly string[], skin: SKIN_TYPES, teeth: TEETH_TYPES as readonly string[] })[p.shelf]).toContain(d.type);
      expect(d.info.brand).toBe(p.brand);
      if (p.ean) { expect(normalizeBarcode(p.ean)?.code).toBe(p.ean); expect(d.info.barcode).toBe(p.ean); } else expect(d.info.barcode).toBeUndefined();
      if (p.inci.length) { expect(d.info.ingredients).toEqual(p.inci); expect(d.info.ingredientsUrl).toBe(''); } else expect(d.info.ingredients).toBeUndefined();
      expect(p.inci.every((x) => x.trim() === x && x.length > 1)).toBe(true);
    }
    const noList = (await products()).filter((p) => !p.inci.length).map((p) => p.id).sort();
    expect(noList).toEqual(['colgate-triple-action', 'fior-scrub']);
  });
  it('Hericium: two records (2 capsules morning, 2 evening), not for pregnancy, the label numbers in the note, no stock', async () => {
    const h = (await batch()).items.find(P.isSupplement)!;
    const recs = P.supplementRecords(h, 'en', '2026-11-13');
    expect(recs.map((r) => r.timesOfDay[0])).toEqual(['morning', 'evening']);
    expect(recs.map((r) => doseLabel(r, 'en'))).toEqual(['2 capsules', '2 capsules']);
    expect(recs.map((r) => doseLabel(r, 'hr'))).toEqual(['2 kapsule', '2 kapsule']);
    for (const r of recs) {
      expect(r).toMatchObject({ name: h.name, withFood: false, pregnancySafe: false, basis: 'self', startedOn: '2026-11-13', schedule: { kind: 'everyNDays', interval: 1 } });
      expect(r).toMatchObject({ brand: 'True Nature', groupKey: 'g-true-nature-hericium', barcode: '8720964280325', reason: 'self' });
      expect(r.actives).toEqual([{ name: 'Hericium erinaceus extract', amount: 1000, unit: 'mg' }, { name: 'Polysaccharides', amount: 300, unit: 'mg' }, { name: 'Beta glucan', amount: 50, unit: 'mg' }]); // per tick = 2 capsules
      expect(r.note).toMatch(/pregnancy/);
      expect(pregnancyView(r, 'pregnant')).toBe('hide');
      expect(pregnancyView(r, 'off')).toBe('show');
    }
    expect(P.supplementRecords(h, 'hr', '2026-11-13')[0].note).toContain('kapsul');
    expect(new Set(recs.map((r) => r.groupKey)).size).toBe(1); // ONE shelf product
  });
  it('the 10 care products are in the bundled catalogs (found by barcode, with their list)', async () => {
    for (const p of (await products()).filter((x) => x.ean)) {
      const hit = findByBarcode(await loadCatalog(p.shelf), p.ean!);
      expect(hit?.name, p.id).toBe(p.name);
      expect(hit?.inci).toEqual(p.inci);
    }
    for (const p of (await products()).filter((x) => !x.ean)) expect((await loadCatalog(p.shelf)).products.some((c) => c.name === p.name && c.brand === p.brandId), p.id).toBe(true);
  });
});

describe('masks and groups', () => {
  it('the 4 face masks are type mask (never routine products) with a pack count: 1 for sheet masks, 2 for the two-sachet packs; the scrub stays a routine product', async () => {
    const masks = (await products()).filter((p) => p.shelf === 'skin' && p.type === 'mask');
    expect(masks.map((p) => [p.id, p.count]).sort()).toEqual([['bevola-vital-mask', 2], ['cv-aloe-sheet', 1], ['cv-hydro-sheet', 1], ['nivea-bye-bye-mask', 2]]);
    expect(masks.every((p) => p.shelf === 'skin' && isTreatMask({ type: 'mask', name: p.name }))).toBe(true);
    const scrub = (await products()).find((p) => p.id === 'fior-scrub')!;
    expect(scrub.type).toBe('scrub');
    expect(isTreatMask({ type: 'scrub', name: scrub.name })).toBe(false);
  });
  it('the card groups the rows by destination: Hair, Skin, Masks, Teeth, Supplements', async () => {
    const g = P.groupByDest((await batch()).items);
    expect(g.map((x) => [x.dest, x.items.length])).toEqual([['hair', 3], ['skin', 1], ['masks', 4], ['teeth', 2], ['supplements', 1]]);
  });
});

describe('duplicates', () => {
  const have = (over: Partial<import('./pending.ts').Existing> = {}): import('./pending.ts').Existing => ({ products: [], supplements: [], ...over });
  it('the same barcode on the same shelf, or the same brand + name ignoring case and accents', async () => {
    const [oil, elseve] = await products();
    expect(P.isDuplicate(oil, have())).toBe(false);
    expect(P.isDuplicate(oil, have({ products: [{ shelf: 'hair', name: 'Whatever', barcode: '8006540124833' }] }))).toBe(true);
    expect(P.isDuplicate(oil, have({ products: [{ shelf: 'skin', name: 'Whatever', barcode: '8006540124833' }] }))).toBe(false);
    expect(P.isDuplicate(elseve, have({ products: [{ shelf: 'hair', name: 'elseve full resist reinforcing shampoo', brand: "L'OREAL PARIS" }] }))).toBe(true);
    expect(P.isDuplicate(elseve, have({ products: [{ shelf: 'hair', name: 'Elseve Total Repair 5 Shampoo', brand: "L'Oréal Paris" }] }))).toBe(false);
  });
  it('a supplement counts when one with that name is still taken, not a stopped one', async () => {
    const h = (await batch()).items.find(P.isSupplement)!;
    expect(P.isDuplicate(h, have({ supplements: [{ name: 'true nature hericium erinaceus', stopped: false }] }))).toBe(true);
    expect(P.isDuplicate(h, have({ supplements: [{ name: h.name, stopped: true }] }))).toBe(false);
    expect(P.isDuplicate(h, have({ supplements: [{ name: 'Hericium Erinaceus', stopped: false }] }))).toBe(true);
  });
});

describe('the batch state (a synced record)', () => {
  it('visible until added or dismissed; "later" only hides the same day; done/dismissed beat a later one from another device', () => {
    expect(P.batchVisible(undefined, '2026-11-13')).toBe(true);
    expect(P.batchVisible({ state: 'later', day: '2026-11-13' }, '2026-11-13')).toBe(false);
    expect(P.batchVisible({ state: 'later', day: '2026-11-13' }, '2026-11-14')).toBe(true);
    expect(P.batchVisible({ state: 'done' }, '2099-01-01')).toBe(false);
    expect(P.batchVisible({ state: 'dismissed' }, '2099-01-01')).toBe(false);
    expect(P.nextBatchState({ state: 'done' }, { state: 'later', day: '2026-11-13' })).toEqual({ state: 'done' });
    expect(P.nextBatchState({ state: 'dismissed' }, { state: 'later', day: '2026-11-13' })).toEqual({ state: 'dismissed' });
    expect(P.nextBatchState({ state: 'later', day: '2026-11-12' }, { state: 'done' })).toEqual({ state: 'done' });
    expect(P.nextBatchState(undefined, { state: 'dismissed' })).toEqual({ state: 'dismissed' });
  });
  it('is stored under batch:<id> in the settings store and read back', async () => {
    await P.writeBatchState('b1', { state: 'done' });
    await P.writeBatchState('b1', { state: 'later', day: '2026-11-13' }); // does not undo "done"
    expect(await P.readBatchState('b1')).toEqual({ state: 'done' });
    expect((await repos.settings.get('batch:b1'))?.id).toBe('batch:b1');
    await P.clearBatchState('b1');
    expect(await P.readBatchState('b1')).toBeUndefined();
  });
  it('"Not now" hides the card today only (findPending), "Dismiss" for good', async () => {
    const b = (await P.findPending())!;
    expect(b.items).toHaveLength(11);
    await P.writeBatchState(b.batch.id, { state: 'later', day: dayKeyOf() });
    expect(await P.findPending()).toBeNull();
    expect((await P.findPending('2099-01-01'))?.items).toHaveLength(11);
    await P.writeBatchState(b.batch.id, { state: 'dismissed' });
    expect(await P.findPending('2099-01-01')).toBeNull();
  });
});

describe('Add all', () => {
  it('adds only the ticked items to the right shelves, marks the batch done, and one Undo brings it all back', async () => {
    const found = (await P.findPending())!;
    const skip = found.items.find((i) => i.id === 'cv-aloe-sheet')!;
    const n = await P.addPending(found.batch, found.items.filter((i) => i.id !== skip.id));
    expect(n).toBe(10);
    const s = await shelves();
    expect(s.hair.map((p) => p.type).sort()).toEqual(['mask', 'oil', 'shampoo']);
    expect(s.hair.find((p) => p.type === 'shampoo')).toMatchObject({ paoMonths: 12, barcode: '3600522242451', info: { brand: "L'Oréal Paris" } });
    expect(s.hair.find((p) => p.type === 'mask')?.paoMonths).toBeUndefined();
    expect(s.skin).toHaveLength(4);
    expect(s.skin.find((p) => p.type === 'scrub')?.name).toBe('Scrub viso esfoliante');
    const masks = s.skin.filter((p) => p.type === 'mask');
    expect(masks).toHaveLength(3);
    expect(masks.every((p) => isTreatMask(p))).toBe(true);
    expect(masks.map((p) => p.packLeft).sort()).toEqual([1, 2, 2]);
    expect(s.skin.find((p) => p.type === 'scrub')?.packLeft).toBeUndefined();
    expect(s.skin.some((p) => p.name.includes('Aloe'))).toBe(false); // unticked: not added
    expect(s.teeth.map((p) => p.type).sort()).toEqual(['mouthwash', 'toothpaste']);
    expect(s.supp).toHaveLength(2);
    expect(s.supp.every((x) => x.pregnancySafe === false && x.doseUnit === 'capsules' && x.dose === 2)).toBe(true);
    expect(await P.readBatchState(found.batch.id)).toEqual({ state: 'done' });
    expect(await P.findPending()).toBeNull();
    const undo = useToast.getState().toast?.undo;
    expect(undo).toBeTruthy();
    expect(await undo!.undo()).toBe(true);
    const after = await shelves();
    expect([after.hair, after.skin, after.teeth, after.supp].map((x) => x.length)).toEqual([0, 0, 0, 0]);
    expect((await P.findPending())?.items).toHaveLength(11); // offered again
  });
  it('skips what is already on a shelf (same barcode) and never adds twice', async () => {
    await repos.hairShelf.put({ name: 'My own name', type: 'oil', barcode: '8006540124833' } as never);
    const found = (await P.findPending())!;
    expect(found.items).toHaveLength(10);
    expect(found.items.some((i) => i.id === 'pantene-argan-oil')).toBe(false);
    await P.addPending(found.batch, [...found.items, ...(await batch()).items.filter((i) => i.id === 'pantene-argan-oil')]);
    expect((await repos.hairShelf.all()).filter((p) => p.type === 'oil')).toHaveLength(1);
  });
  it('a batch whose items are all there is marked done, and a new batch id brings a new card', async () => {
    const b = await batch();
    await P.addPending(b, b.items);
    expect(await P.findPending()).toBeNull();
    expect(await P.readBatchState('2026-11-13-photos')).toEqual({ state: 'done' });
    expect(await P.readBatchState('2027-01-01-photos')).toBeUndefined(); // another batch id starts fresh
  });
});

describe('the second batch (2026-11-13-photos-2)', () => {
  const ID = '2026-11-13-photos-2';
  beforeEach(async () => { await focus(ID); });
  const items = async () => (await P.loadBatches()).find((b) => b.id === ID)!.items;
  it('has its own id and 3 new items, none of them in the first batch or the catalogs', async () => {
    const [b1, b2] = await P.loadBatches();
    expect(b2.id).toBe(ID);
    expect(b2.items.map((i) => i.id)).toEqual(['pantene-grow-abundant-serum', 'mivolis-zink-c', 'encian-b-kompleks']);
    expect(b2.items.some((i) => b1.items.some((j) => j.id === i.id))).toBe(false);
    const serum = b2.items[0] as import('./pending.ts').PendingProduct;
    expect(serum).toMatchObject({ shelf: 'hair', type: 'scalp', paoMonths: 12, brand: 'Pantene' });
    expect(serum.ean).toBeUndefined(); // the barcode is not readable in the photo
    expect(serum.inci.slice(0, 3)).toEqual(['Alcohol Denat.', 'Aqua', 'Niacinamide']);
    expect(serum.inci.at(-1)).toBe('CI 17200');
    const hit = (await loadCatalog('hair')).products.find((c) => c.name === serum.name && c.brand === 'pantene');
    expect(hit?.type).toBe('scalp');
    expect(hit?.inci).toEqual(serum.inci);
    expect(P.draftOf(serum).type).toBe('scalp');
    expect(P.draftOf(serum).info.directions).toBe('Daily, on the scalp'); // the one label direction we have; other hair products get none
    expect(P.draftOf(serum, 'hr').info.directions).toBe('Svaki dan, na vlasište');
  });
  it('Zink + C: one capsule in the morning, 300 mg vitamin C and 5 mg zinc per capsule, one shelf product; B-kompleks: one capsule with food, 7 actives', async () => {
    const [, zinc, b] = (await items()) as import('./pending.ts').PendingSupplement[];
    const z = P.supplementRecords(zinc, 'en', '2026-11-13');
    expect(z).toHaveLength(1);
    expect(z[0]).toMatchObject({ name: 'Zink + C', brand: 'Mivolis', dose: 1, doseUnit: 'capsule', timesOfDay: ['morning'], withFood: false, groupKey: 'g-mivolis-zink-c', pregnancySafe: null });
    expect(z[0].actives).toEqual([{ name: 'Vitamin C', amount: 300, unit: 'mg' }, { name: 'Zinc', amount: 5, unit: 'mg' }]);
    expect(z[0].note).toMatch(/gelatine/);
    const bk = P.supplementRecords(b, 'hr', '2026-11-13');
    expect(bk[0]).toMatchObject({ name: 'B-kompleks', brand: 'Encian', timesOfDay: ['noon'], withFood: true, dose: 1 });
    expect(bk[0].actives).toHaveLength(7);
    expect(bk[0].actives!.find((a) => a.name === 'Folic acid')).toEqual({ name: 'Folic acid', amount: 200, unit: 'µg' });
    expect(bk[0].note).toContain('uz jelo');
  });
  it('Add all puts the serum on the Hair care shelf and the two supplements on the shelf, then the card is done', async () => {
    const found = (await P.findPending())!;
    expect(found.batch.id).toBe(ID);
    expect(found.items).toHaveLength(3);
    expect(P.groupByDest(found.items).map((g) => [g.dest, g.items.length])).toEqual([['hair', 1], ['supplements', 2]]);
    expect(await P.addPending(found.batch, found.items)).toBe(3);
    const s = await shelves();
    expect(s.hair).toHaveLength(1);
    expect(s.hair[0]).toMatchObject({ type: 'scalp', paoMonths: 12 });
    expect(s.supp.map((x) => x.name).sort()).toEqual(['B-kompleks', 'Zink + C']);
    expect(await P.findPending()).toBeNull();
    const undo = useToast.getState().toast?.undo;
    expect(await undo!.undo()).toBe(true);
    expect((await shelves()).supp).toHaveLength(0);
    expect((await P.findPending())?.items).toHaveLength(3);
  });
});
