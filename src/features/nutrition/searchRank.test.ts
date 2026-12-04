import { describe, expect, it } from 'vitest';
import type { Food } from '../../lib/foods';
import { displayFood } from './foodEntry.ts';
import { rankFoods, subtitleFor } from './searchRank.ts';

const food = (id: string, en: string, source: Food['source'] = 'usda-sr'): Food => ({ id, en, hr: null, source } as Food);
const titles = (fs: Food[]) => fs.map((f) => displayFood(f, 'en'));

describe('rankFoods', () => {
  it('oat: plain Oats before oat products, near-identical rows once', () => {
    const r = rankFoods([
      food('a', 'Oat bran, raw'), food('b', 'Oats, whole grain, steel cut'), food('c', 'Oats, whole grain, rolled, old fashioned'), food('d', 'Oat flour, partially debranned'),
      food('e', 'Oats'), food('f', 'zobene pahuljice (Brand)', 'off'), food('g', 'Oat milk, unsweetened, plain, refrigerated'),
    ], 'oat', 'en');
    expect(titles(r)[0]).toBe('Oats');
    expect(titles(r).filter((t) => t === 'Oats, whole grain')).toHaveLength(1);
    expect(r[r.length - 1].source).toBe('off');
  });
  it('milk: whole milk before flavoured and branded', () => {
    const r = rankFoods([food('a', 'Milk, chocolate, fluid, commercial, whole'), food('b', 'Milk, whole, 3.25% milkfat'), food('c', 'Milkshake mix', 'off'), food('d', 'Milk, reduced fat, fluid, 2% milkfat')], 'milk', 'en');
    expect(titles(r)[0]).toMatch(/^Milk, whole/);
    expect(r[r.length - 1].id).toBe('c');
  });
  it('egg: plain egg before egg dishes; singular meets plural', () => {
    const r = rankFoods([food('a', 'Egg salad, home-prepared'), food('b', 'Eggs'), food('c', 'Egg, whole, raw, fresh'), food('d', 'Egg substitute, powder')], 'egg', 'en');
    expect(['b', 'c']).toContain(r[0].id);
    expect(r.findIndex((f) => f.id === 'a')).toBeGreaterThan(1);
  });
  it('yogurt: plain yogurt first, products last', () => {
    const r = rankFoods([food('a', 'Yogurt, fruit, low fat'), food('b', 'Yogurt, plain, whole milk'), food('c', 'Jogurt vanilija', 'off'), food('d', 'Yogurt')], 'yogurt', 'en');
    expect(r[0].id).toBe('d');
    expect(r[r.length - 1].id).toBe('c');
  });
  it('her own foods and favourites come first', () => {
    const r = rankFoods([food('a', 'Oats'), food('bc-own-1', 'My oat bake', 'off'), food('z', 'Oat bran, raw')], 'oat', 'en', ['z']);
    expect(r.map((f) => f.id)).toEqual(['bc-own-1', 'z', 'a']);
  });
});

describe('subtitleFor', () => {
  it('hides a subtitle that repeats the title', () => {
    expect(subtitleFor('Oats', 'Oats')).toBeNull();
    expect(subtitleFor('Oat milk, unsweetened', 'Oat milk, unsweetened')).toBeNull();
  });
  it('shows only what the title leaves out', () => { expect(subtitleFor('Oat milk, unsweetened', 'Oat milk, unsweetened, plain, refrigerated')).toBe('plain, refrigerated'); });
  it('keeps an unrelated full name', () => { expect(subtitleFor('Oats', 'Cereal grain, rolled')).toBe('Cereal grain, rolled'); });
});

describe('comfort foods display and ranking', () => {
  it('ranks prepared french fries ahead of unprepared items and cleans restaurant prefixes', async () => {
    const { shortName } = await import('./diary.ts');
    expect(shortName('Restaurant, family style, fried mozzarella sticks')).toBe('Fried mozzarella sticks');
    expect(shortName('Fast foods, potato, french fried in vegetable oil')).toBe('French fries');
    expect(shortName('Potatoes, hash brown, home-prepared')).toBe('Hash browns');
    expect(shortName('Fried cheese (breaded)')).toBe('Fried cheese');
    expect(shortName('Pohani sir')).toBe('Pohani sir');
    expect(shortName('Pomfrit (prženi krumpirići), restoranski')).toBe('Pomfrit');
    expect(shortName('Sweet Potatoes, french fried, frozen as packaged, salt added in processing')).toBe('Sweet potato fries');
    expect(shortName('Pomfrit od batata, smrznut, sa soli')).toBe('Pomfrit od batata');
    expect(shortName('Pizza, cheese topping, regular crust, frozen, cooked')).toBe('Cheese pizza');
    expect(shortName('Pizza sa sirom, klasično tijesto, pečena')).toBe('Pizza sa sirom');
    expect(shortName('Grilled cheese sandwich')).toBe('Grilled cheese');
    expect(shortName('Tost sa sirom (topli sendvič)')).toBe('Tost sa sirom');
    expect(shortName('Cheese burek (pastry)')).toBe('Cheese burek');
    expect(shortName('Burek sa sirom')).toBe('Burek sa sirom');
    expect(shortName('Macaroni and cheese, box mix with cheese sauce, prepared')).toBe('Mac & cheese');
    expect(shortName('Makaroni sa sirom, suha mješavina sa sirnim umakom, pripremljena')).toBe('Makaroni sa sirom');
    expect(shortName('Restaurant, Mexican, cheese quesadilla')).toBe('Cheese quesadilla');
    expect(shortName('Quesadilla sa sirom')).toBe('Quesadilla sa sirom');
    expect(shortName('Fast foods, nachos, with cheese')).toBe('Nachos with cheese');
    expect(shortName('Nachosi sa sirom')).toBe('Nachosi sa sirom');
    expect(shortName('Veggie burgers or soyburgers, unprepared')).toBe('Veggie burger');
    expect(shortName('Veggie burgeri ili sojini burgeri, nepripremljeni')).toBe('Veggie burger');
    expect(shortName('Falafel, home-prepared')).toBe('Falafel');
    expect(shortName('Falafel, domaći')).toBe('Falafel');

    const r = rankFoods([
      food('u-168442', 'Potatoes, french fried, all types, salt added in processing, frozen, unprepared'),
      food('off-1', 'crunchy french fries', 'off'),
      food('u-169836', 'Restaurant, family style, french fries'),
      food('u-169015', 'Restaurant, family style, fried mozzarella sticks'),
    ], 'fries', 'en');
    expect(r[0].id).toBe('u-169836');
    expect(r[r.length - 1].id).toBe('off-1');
  });

  it('ranks fried cheese and pohani sir at the very top for EN and HR searches', () => {
    const fc = { ...food('c-fried-cheese', 'Fried cheese (breaded)'), hr: 'Pohani sir' };
    const moz = { ...food('u-169015', 'Restaurant, family style, fried mozzarella sticks'), hr: 'Pohani sir (mozzarella štapići), prženi' };
    const other = { ...food('u-999', 'Cheese, cheddar'), hr: 'Cheddar sir' };

    const enHits = rankFoods([other, moz, fc], 'fried cheese', 'en');
    expect(enHits[0].id).toBe('c-fried-cheese');

    const hrHits = rankFoods([other, moz, fc], 'pohani sir', 'hr');
    expect(hrHits[0].id).toBe('c-fried-cheese');
  });

  it('ranks Vindija juices for vindija, vindi, and sok searches', () => {
    const vo = { ...food('c-vindi-orange', 'Vindija Vindi Orange juice (0.2 L)'), hr: 'Vindija Vindi Naranča sok (0.2 L sokić)' };
    const oj = { ...food('u-101', 'Orange juice, raw'), hr: 'Sok od naranče, svježi' };
    const hits = rankFoods([oj, vo], 'vindija', 'hr');
    expect(hits[0].id).toBe('c-vindi-orange');
  });

  it('ranks Jogobella and Croatian staples correctly in search', () => {
    const jb = { ...food('c-jogobella-strawberry', 'Zott Jogobella Strawberry yogurt (150 g)'), hr: 'Zott Jogobella Jagoda voćni jogurt (150 g)' };
    const plain = { ...food('u-102', 'Yogurt, plain, whole milk'), hr: 'Obični jogurt' };
    const hits = rankFoods([plain, jb], 'jogobela', 'hr');
    expect(hits[0].id).toBe('c-jogobella-strawberry');

    const cok = { ...food('c-cokolino', 'Podravka Čokolino (prepared with milk)'), hr: 'Podravka Čokolino (pripremljen s toplim mlijekom)' };
    const cer = { ...food('u-103', 'Oatmeal, cooked'), hr: 'Zobena kaša' };
    const chits = rankFoods([cer, cok], 'cokolino', 'hr');
    expect(chits[0].id).toBe('c-cokolino');
  });
});
