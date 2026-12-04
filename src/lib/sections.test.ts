import { describe, expect, it } from 'vitest';
import { isHidden, sectionOfItemType, sectionOfPath, sectionOff, toggleSection } from './sections';

describe('sections', () => {
  it('maps routes to sections', () => {
    expect(sectionOfPath('/fitness/routine/abc')).toBe('fitness');
    expect(sectionOfPath('/nutrition/inventory')).toBe('nutrition');
    expect(sectionOfPath('/')).toBeNull();
    expect(sectionOfPath('/settings/customize')).toBeNull();
    expect(sectionOfPath('/health/labs')).toBe('health');
    expect(sectionOfPath('/dna')).toBe('dna');
  });
  it('maps calendar item types', () => {
    expect(sectionOfItemType('workout')).toBe('fitness');
    expect(sectionOfItemType('custom')).toBeNull();
    expect(isHidden(['fitness'], sectionOfItemType('workout'))).toBe(true);
    expect(isHidden(['fitness'], null)).toBe(false);
  });
});

describe('opt-in sections (Peptides)', () => {
  it('start off, switch on with an on: token, and old lists keep working', () => {
    expect(sectionOff([], 'peptides')).toBe(true);
    expect(sectionOff(['on:peptides'], 'peptides')).toBe(false);
    expect(sectionOff(['mind'], 'mind')).toBe(true);
    expect(toggleSection([], 'peptides')).toEqual(['on:peptides']);
    expect(toggleSection(['on:peptides', 'mind'], 'peptides')).toEqual(['mind']);
  });
  it('are shown in Sample data mode without touching the settings list', () => {
    const s = new Map<string, string>([['wellbee.sample', '1']]);
    (globalThis as { sessionStorage?: unknown }).sessionStorage = { getItem: (k: string) => s.get(k) ?? null };
    try { expect(sectionOff([], 'peptides')).toBe(false); expect(toggleSection([], 'peptides')).toEqual([]); expect(sectionOff(['mind'], 'mind')).toBe(true); }
    finally { delete (globalThis as { sessionStorage?: unknown }).sessionStorage; }
  });
});
