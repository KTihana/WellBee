import { describe, it, expect, vi, beforeEach } from 'vitest';
import { repos } from '../db/repos.ts';
import { dayKey } from '../../features/water/water.ts';
import { buildWellBeeContext, DEFAULT_AI_SCOPE } from './context.ts';

describe('buildWellBeeContext — live supplements & nutrients', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('includes taken-today supplements and merges their Omega-3 into today nutrient totals', async () => {
    const today = dayKey();
    vi.spyOn(repos.profile, 'all').mockResolvedValue([]);
    vi.spyOn(repos.foodLog, 'all').mockResolvedValue([]);
    vi.spyOn(repos.waterLog, 'all').mockResolvedValue([]);
    vi.spyOn(repos.inventory, 'all').mockResolvedValue([]);
    vi.spyOn(repos.shoppingList, 'all').mockResolvedValue([]);
    vi.spyOn(repos.supplements, 'all').mockResolvedValue([
      { id: 's1', name: 'Mivolis Omega-3', dose: 1000, doseUnit: 'mg', createdAt: '2026-12-01', updatedAt: '2026-12-01' } as never,
      { id: 's2', name: 'Vitamin D3', dose: 2000, doseUnit: 'IU', createdAt: '2026-12-01', updatedAt: '2026-12-01' } as never,
    ]);
    vi.spyOn(repos.calendarCompletions, 'all').mockResolvedValue([
      { id: 'c1', itemId: 's1', date: today, status: 'done', createdAt: '2026-12-06', updatedAt: '2026-12-06' } as never,
    ]);

    const snap = await buildWellBeeContext({
      ...DEFAULT_AI_SCOPE,
      sleep: false, cycle: false, fitness: false, care: false, health: false, mind: false, journal: false, dna: false,
    }, 'en');

    expect(snap.systemPrompt).toContain(`TAKEN TODAY (${today}): Mivolis Omega-3 (1000 mg)`);
    expect(snap.systemPrompt).toContain('Not yet taken today: Vitamin D3 (2000 IU)');
    expect(snap.systemPrompt).toContain("Today's nutrient totals");
    expect(snap.systemPrompt).toContain('omega3(ALA/EPA/DHA)=1 g');
  });
});
