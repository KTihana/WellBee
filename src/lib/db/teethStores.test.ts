import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { SYNC_STORES } from '../sync/tracker.ts';
import { deleteDatabase, getDb } from './database.ts';
import { repos } from './repos.ts';
import { ENCRYPTED_STORES } from './schema.ts';
import { session } from './session.ts';
import { build } from '../products/catalog.ts';
import catalogFile from '../../data/teeth/products.json';
import { TEETH_TYPES, guessTeethType } from '../teethCatalog.ts';
import { draftFromCatalog, draftFromName } from '../../features/products/draft.ts';
import { LOG_STORES } from '../../features/restart/restart.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

describe('teeth stores', () => {
  it('are encrypted without a plain date index and synced', () => {
    for (const s of ['teethShelf', 'teethLog'] as const) { expect(ENCRYPTED_STORES[s]).toEqual({ dateIndex: false }); expect(SYNC_STORES).toContain(s); }
    expect(LOG_STORES).toContain('teethLog');
  });
  it('every tick is its own row with its time (never overwritten); bleeding is stored with that tick; ciphertext only', async () => {
    const a = await repos.teethLog.put({ kind: 'tick', date: '2026-11-13', at: '2026-11-13T07:30:00Z', step: 'brush', slot: 'am', bleeding: 'little' } as never);
    await repos.teethLog.put({ kind: 'tick', date: '2026-11-13', at: '2026-11-13T20:30:00Z', step: 'interdental', slot: 'pm' } as never);
    const raw = await (await getDb()).get('teethLog', a.id);
    expect(Object.keys(raw).sort()).toEqual(['ct', 'id', 'iv', 'updatedAt', 'v']);
    const all = await repos.teethLog.all();
    expect(all.length).toBe(2);
    expect(all.find((e) => e.step === 'interdental')?.bleeding).toBeUndefined(); // skipped = unknown
    expect(all.find((e) => e.step === 'brush')?.bleeding).toBe('little');
  });
});

describe('teeth products: brand, name and size for every type', () => {
  it('stores brand and size on any type of shelf product', async () => {
    for (const type of TEETH_TYPES) {
      const p = await repos.teethShelf.put({ name: `Some ${type}`, type, info: { brand: 'Oral-B', size: type === 'interdental' ? '0.6' : undefined } } as never);
      const back = await repos.teethShelf.get(p.id);
      expect(back?.info?.brand).toBe('Oral-B');
      if (type === 'interdental') expect(back?.info?.size).toBe('0.6');
    }
  });
  it('the bundled catalog has the common dental brands and a product of every type with a brand', () => {
    const c = build('teeth', catalogFile as never);
    const names = c.brands.map((b) => b.name);
    for (const b of ['Oral-B', 'Colgate', 'Sensodyne', 'Parodontax', 'elmex', 'meridol', 'Curaprox', 'TePe', 'Listerine', 'Philips Sonicare']) expect(names).toContain(b);
    expect(names.some((n) => n.startsWith('GUM'))).toBe(true);
    for (const type of TEETH_TYPES) expect(c.products.some((p) => p.type === type && p.brandName), `a ${type} with a brand`).toBe(true);
    const floss = c.products.find((p) => p.type === 'floss')!;
    expect(draftFromCatalog(floss).info.brand).toBe(floss.brandName);
  });
  it('guesses the type from the name, and a typed name (Add your own) is a draft the brand can be added to', () => {
    expect(guessTeethType('Satin floss')).toBe('floss');
    expect(guessTeethType('TePe interdental brush 0.6')).toBe('interdental');
    expect(guessTeethType('Tongue scraper')).toBe('scraper');
    expect(guessTeethType('Listerine Cool Mint')).toBe('mouthwash');
    expect(guessTeethType('Oral-B iO brush head')).toBe('brush');
    expect(draftFromName('teeth', 'Elmex Sensitive').type).toBe('toothpaste');
  });
});
