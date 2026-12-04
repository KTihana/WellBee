import { describe, expect, it } from 'vitest';
import { buildModel } from '../../lib/cycle.ts';
import { PHASE_TIPS, selectPhaseTip, TIP_TABS } from './tipPick.ts';

const started = (today: string) => buildModel([{ start: '2026-03-01', end: '2026-03-05' }, { start: '2026-03-29', end: '2026-04-02' }], today);

describe('phase tip selection', () => {
  it('needs cycle data and is off while pregnant', () => {
    expect(selectPhaseTip('fitness', buildModel([], '2026-04-10'), false)).toBeNull();
    expect(selectPhaseTip('fitness', started('2026-04-10'), true)).toBeNull();
    expect(selectPhaseTip('fitness', started('2026-04-10'), false)).toMatchObject({ phase: 'follicular', evidence: 'emerging' });
  });
  it('picks by phase: period -> iron foods, late luteal -> lighter sleep', () => {
    expect(selectPhaseTip('nutrition', started('2026-03-30'), false)).toMatchObject({ phase: 'menstrual', source: 'res.nutr.iron-veg' });
    expect(selectPhaseTip('sleep', started('2026-04-22'), false)).toMatchObject({ phase: 'luteal' });
  });
  it('skips a phase without a backed tip', () => {
    expect(selectPhaseTip('sleep', started('2026-04-10'), false)).toBeNull(); // follicular sleep: nothing backed
    expect(selectPhaseTip('skincare', started('2026-03-30'), false)).toBeNull();
  });
  it('every tip names an evidence source and a level', () => {
    for (const tab of TIP_TABS) for (const d of Object.values(PHASE_TIPS[tab])) { expect(d!.source).toMatch(/^res\./); expect(['strong', 'moderate', 'emerging']).toContain(d!.evidence); }
  });
});
