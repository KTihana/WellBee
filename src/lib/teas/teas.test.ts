import { describe, expect, it } from 'vitest';
import { cupsRemaining, defaultTeaStock, formatSteep, inferTeaMeta, isTeaLow } from './catalog.ts';
import { isCalmEveningTea, isHighTanninTea, isTeaFoodEntry, isVitCHerbalTea, stackTeaSummary, teaVitaminNotes } from './interactions.ts';
import { isFoodListItem } from '../inventory/listKind.ts';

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
