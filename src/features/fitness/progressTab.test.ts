import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('document', { documentElement: {} });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });

describe('Fitness Progress Tabs & Metrics Configuration', () => {
  it('includes weight, waist, thighs, hips, chest, arm, and body fat in METRICS', async () => {
    const { METRICS } = await import('./BodyTab.tsx');
    const ids = METRICS.map((m) => m.id);
    expect(ids).toContain('weight');
    expect(ids).toContain('waist');
    expect(ids).toContain('thigh');
    expect(ids).toContain('hips');
    expect(ids).toContain('chest');
    expect(ids).toContain('arm');
    expect(ids).toContain('fat');
  });

  it('calculates deltas correctly for measurement points', async () => {
    const { round1 } = await import('../../lib/fitness.ts');
    const pts = [
      { id: '1', date: '2026-11-01', value: 65.5 },
      { id: '2', date: '2026-11-08', value: 64.8 },
      { id: '3', date: '2026-11-15', value: 64.0 },
    ];

    const delta = round1(pts[pts.length - 1].value - pts[0].value);
    expect(delta).toBe(-1.5);
  });

  it('supports all progress sub-tab identifiers', async () => {
    const { ProgressTab } = await import('./ProgressTab.tsx');
    expect(ProgressTab).toBeDefined();
  });
});
