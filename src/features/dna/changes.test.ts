import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import targetsJson from '../../data/dna/targets.json';
import en from './changes.en.json';
import hr from './changes.hr.json';
import { buildDemoProfile } from './demo.ts';
import { moveOf } from './changeCards.ts';
import { reasonPath } from './reasons.ts';
import { buildChanges, type DbMarker } from './view.ts';

const keys = Object.keys((targetsJson as { targets: Record<string, unknown> }).targets).filter((k) => !k.startsWith('nutrition.targets.') || true);
const rk = (t: string) => t.replace(/\./g, '_');
const profile = buildDemoProfile((markersJson as unknown as { markers: DbMarker[] }).markers); // SYNTHETIC demo profile

describe('change reasons', () => {
  it('every change target has a reason sentence in EN and HR', () => {
    for (const t of keys) {
      expect((en.reason as Record<string, string>)[rk(t)], `en ${t}`).toBeTruthy();
      expect((hr.reason as Record<string, string>)[rk(t)], `hr ${t}`).toBeTruthy();
    }
    expect(Object.keys(en.reason).sort()).toEqual(Object.keys(hr.reason).sort());
  });
  it('numeric targets have a name and unit in both languages', () => {
    for (const g of buildChanges(profile)) for (const l of g.lines) if (typeof l.value === 'number') {
      const tail = l.target.split('.').pop() as string;
      if (tail in en.name) { expect((hr.name as Record<string, string>)[tail]).toBeTruthy(); expect((en.unit as Record<string, string>)[tail]).toBeTruthy(); expect((hr.unit as Record<string, string>)[tail]).toBeTruthy(); }
    }
  });
  it('before -> after uses the badge baselines', () => {
    expect(moveOf(profile, 'nutrition.targets.waterMl')).toEqual({ from: 7, to: 8 });
    expect(moveOf(profile, 'nutrition.targets.calciumMg')).toEqual({ from: 950, to: 1250 });
    expect(moveOf(profile, 'nutrition.targets.caffeineMgMax')).toBeNull();
  });
});

describe('change reasons follow the marker that fired', () => {
  const DBM = (markersJson as unknown as { markers: { id: string; affects?: { effects: { op: string; target: string }[] }[] }[] }).markers;
  const pairs = DBM.flatMap((m) => (m.affects ?? []).flatMap((a) => a.effects.filter((e) => e.op !== 'flag').map((e) => [e.target, m.id] as const)));
  const has = (j: unknown) => (p: string) => { let o = j as Record<string, unknown> | string | undefined; for (const k of p.split('.')) o = typeof o === 'object' && o ? (o as Record<string, unknown>)[k] as never : undefined; return typeof o === 'string' && o.length > 0; };
  it('every (target, marker) pair in markers.json resolves to a reason in EN and HR', () => {
    expect(pairs.length).toBeGreaterThan(100);
    for (const [t, id] of pairs) for (const j of [en, hr]) expect(reasonPath(t, [id], has(j)), `${t} ${id}`).toBeTruthy();
  });
  it('marker-specific reasons exist only for real pairs, in both languages', () => {
    const ok = new Set(pairs.map(([t, id]) => `${t.replace(/\./g, '_')}.${id}`));
    for (const j of [en, hr]) for (const [t, d] of Object.entries((j as { reasonFor: Record<string, Record<string, string>> }).reasonFor)) for (const id of Object.keys(d)) expect(ok.has(`${t}.${id}`), `${t} ${id}`).toBe(true);
    expect(Object.keys(en.reasonFor)).toEqual(Object.keys(hr.reasonFor));
  });
  it('picks the sentence of the marker that fired, and the general one when markers disagree', () => {
    const t = 'nutrition.targets.caffeineMgMax';
    expect(reasonPath(t, ['rs762551'], has(en))).toBe('reasonFor.nutrition_targets_caffeineMgMax.rs762551');
    expect(reasonPath(t, ['rs762551', 'rs5751876'], has(en))).toBe('reason.nutrition_targets_caffeineMgMax');
    expect(reasonPath('nutrition.targets.fiberG', ['rs7903146'], has(en))).toContain('rs7903146');
  });
  it('the corrected causes are in the text', () => {
    expect(en.reason.nutrition_targets_waterMl).toMatch(/kidney stone/);
    expect(en.reason.nutrition_targets_satFatGMaxPct).not.toMatch(/cholesterol/);
    expect(hr.reason.nutrition_targets_caffeineMgMax).not.toMatch(/oslobađa/);
  });
});

import { dedupeLines, groupChanges, rowText } from './changeCards.ts';
describe('What changed grouping', () => {
  const p = buildDemoProfile((markersJson as unknown as { markers: DbMarker[] }).markers); // SYNTHETIC demo profile
  const all = buildChanges(p);
  it('keeps one group per area, with at least one row, in the original order', () => {
    const g = groupChanges(all, p);
    expect(g.length).toBeGreaterThan(0);
    for (const x of g) expect(x.lines.length).toBeGreaterThan(0);
    expect(g.map((x) => x.module)).toEqual(all.filter((a) => groupChanges([a], p).length).map((a) => a.module));
  });
  it('shows a number target once', () => {
    for (const x of groupChanges(all, p)) {
      const nums = x.lines.filter((l) => typeof l.value === 'number' && moveOf(p, l.target)).map((l) => l.target);
      expect(new Set(nums).size).toBe(nums.length);
      expect(dedupeLines(x.lines, p)).toHaveLength(x.lines.length);
    }
  });
  it('drops empty areas', () => { expect(groupChanges([{ module: 'skin', lines: [] }], p)).toEqual([]); });
  it('makes a short row', () => { expect(rowText('Added sugar: 10 g less a day')).toBe('Added sugar · 10 g less a day'); });
});
