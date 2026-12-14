import { describe, expect, it } from 'vitest';
import { cupsRemaining, defaultTeaStock, formatSteep, inferTeaMeta, isTeaLow } from './catalog.ts';
import { isCalmEveningTea, isHighTanninTea, isTeaFoodEntry, isVitCHerbalTea, stackTeaSummary, teaVitaminNotes } from './interactions.ts';
import { recommendTeasForSlot, teaSlotForHour } from './recommend.ts';
import { isFoodListItem } from '../inventory/listKind.ts';
import type { InventoryItem } from '../db/entities.ts';

describe('tea catalog & smart defaults', () => {
  it('infers tea type, temp, steep time, and caffeine from EN & HR names', () => {
    const sencha = inferTeaMeta('Uji Sencha');
    expect(sencha.teaType).toBe('green');
    expect(sencha.tempC).toBe(80);
    expect(sencha.steepSec).toBe(120);
    expect(sencha.caffeine).toBe('medium');

    const kamilica = inferTeaMeta('Kamilica vrećice');
    expect(kamilica.teaType).toBe('herbal');
    expect(kamilica.form).toBe('bags');
    expect(kamilica.caffeine).toBe('none');
    expect(kamilica.caffeineMg).toBe(0);

    const earl = inferTeaMeta('Earl Grey Decaf');
    expect(earl.teaType).toBe('black');
    expect(earl.caffeine).toBe('none');
    expect(earl.caffeineMg).toBe(0);

    const matcha = inferTeaMeta('Ceremonial Matcha');
    expect(matcha.teaType).toBe('matcha');
    expect(matcha.form).toBe('powder');
    expect(matcha.caffeine).toBe('high');
  });

  it('formats steep duration and calculates low stock & cups remaining', () => {
    expect(formatSteep(45)).toBe('45\u00A0s');
    expect(formatSteep(120)).toBe('2\u00A0min');
    expect(formatSteep(150)).toBe('2m\u00A030s');
    expect(isTeaLow(10, 'g')).toBe(true);
    expect(isTeaLow(50, 'g')).toBe(false);
    expect(isTeaLow(3, 'bags')).toBe(true);
    expect(isTeaLow(15, 'bags')).toBe(false);
    expect(cupsRemaining(50, 'g', 2.5)).toBe(20);
    expect(cupsRemaining(12, 'bags')).toBe(12);
    expect(defaultTeaStock('bags')).toEqual({ quantity: 20, unit: 'bags' });
  });

  it('keeps tea wishlist items strictly separate from food shopping list', () => {
    expect(isFoodListItem({ kind: 'tea' }, new Set())).toBe(false);
    expect(isFoodListItem({}, new Set())).toBe(true);
  });
});

describe('tea & daily vitamin interactions', () => {
  it('flags 1h spacing for high-tannin teas with Iron and Zinc', () => {
    const black = { name: 'Assam Black', tea: inferTeaMeta('Assam Black') };
    const notes = teaVitaminNotes(black, [{ name: 'Iron bisglycinate' }, { name: 'Zinc' }]);
    expect(notes.map((n) => n.id)).toEqual(['iron-space', 'minerals-space']);
    expect(notes[0].severity).toBe('space');
  });

  it('recognizes iron-friendly rosehip/hibiscus and rooibos teas', () => {
    const sipak = { name: 'Čaj od šipka', tea: inferTeaMeta('Čaj od šipka') };
    expect(isVitCHerbalTea(sipak.name, sipak.tea)).toBe(true);
    const notes = teaVitaminNotes(sipak, [{ name: 'Željezo' }]);
    expect(notes[0].id).toBe('iron-boost');
    expect(notes[0].severity).toBe('good');

    const rooibos = { name: 'Vanilla Rooibos', tea: inferTeaMeta('Vanilla Rooibos') };
    expect(isHighTanninTea(rooibos.name, rooibos.tea)).toBe(false);
    expect(teaVitaminNotes(rooibos, [{ name: 'Iron' }])[0].id).toBe('iron-safe');
  });

  it('pairs calm caffeine-free evening teas with Magnesium', () => {
    const cham = { name: 'Kamilica', tea: inferTeaMeta('Kamilica') };
    expect(isCalmEveningTea(cham.name, cham.tea)).toBe(true);
    const notes = teaVitaminNotes(cham, [{ name: 'Magnezij glicinat' }]);
    expect(notes.some((n) => n.id === 'mag-calm' && n.severity === 'good')).toBe(true);
  });

  it('summarizes interactions across the shelf and detects tea food entries', () => {
    const summary = stackTeaSummary(
      [
        { name: 'Sencha', tea: inferTeaMeta('Sencha') },
        { name: 'Rooibos', tea: inferTeaMeta('Rooibos') },
      ],
      [{ name: 'Iron' }, { name: 'Methylfolate' }, { name: 'Magnesium glycinate' }],
    );
    expect(summary.map((s) => s.id)).toContain('iron-space');
    expect(summary.map((s) => s.id)).toContain('iron-safe');
    expect(summary.map((s) => s.id)).toContain('folate-egcg');
    expect(summary.map((s) => s.id)).toContain('mag-calm');

    expect(isTeaFoodEntry({ name: 'Uji Sencha', portionLabel: 'tea:123' })).toBe(true);
    expect(isTeaFoodEntry({ name: 'Zeleni čaj' })).toBe(true);
    expect(isTeaFoodEntry({ name: 'Oatmeal' })).toBe(false);
  });
});

describe('time-of-day tea recommendations', () => {
  const mkTea = (id: string, name: string): InventoryItem => ({
    id,
    createdAt: '2026-12-14T08:00:00Z',
    updatedAt: '2026-12-14T08:00:00Z',
    kind: 'tea',
    name,
    quantity: 50,
    unit: 'g',
    prices: [],
    tea: inferTeaMeta(name),
  });
  const shelf = [
    mkTea('1', 'Ceremonial Matcha'),
    mkTea('2', 'Uji Sencha'),
    mkTea('3', 'Chamomile'),
    mkTea('4', 'Vanilla Rooibos'),
  ];

  it('maps hours to morning, noon, afternoon, and evening slots', () => {
    expect(teaSlotForHour(8)).toBe('morning');
    expect(teaSlotForHour(12)).toBe('noon');
    expect(teaSlotForHour(16)).toBe('afternoon');
    expect(teaSlotForHour(21)).toBe('evening');
  });

  it('recommends energising teas in the morning and green/oolong at noon', () => {
    const am = recommendTeasForSlot(shelf, { hour: 8, timeHHMM: '08:30', caffeineCutoff: '15:00' });
    expect(am.slot).toBe('morning');
    expect(am.caffeineFreeOnly).toBe(false);
    expect(am.picks[0].name).toBe('Ceremonial Matcha');

    const noon = recommendTeasForSlot(shelf, { hour: 12, timeHHMM: '12:30', caffeineCutoff: '15:00' });
    expect(noon.slot).toBe('noon');
    expect(noon.picks[0].name).toBe('Uji Sencha');
  });

  it('switches to caffeine-free picks after caffeine cutoff and in the evening', () => {
    const pmLate = recommendTeasForSlot(shelf, { hour: 16, timeHHMM: '16:00', caffeineCutoff: '15:00' });
    expect(pmLate.caffeineFreeOnly).toBe(true);
    expect(pmLate.picks.every((p) => p.tea?.caffeine === 'none')).toBe(true);

    const eve = recommendTeasForSlot(shelf, { hour: 21, timeHHMM: '21:00', caffeineCutoff: '15:00' });
    expect(eve.slot).toBe('evening');
    expect(eve.caffeineFreeOnly).toBe(true);
    expect(eve.picks.map((p) => p.name)).toContain('Chamomile');
  });
});
