import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { useSettings } from '../../store/settings';
import { applyPrefs, resetPrefs, startPrefSync, stopPrefSync } from '../sync/prefs.ts';
import { applyDnaTargets } from './dnaTargets.ts';
import { CAL_MAX, CAL_MIN, calorieBudget, clampCalories, stepCalories, validCalories, workoutBonus, workoutKcal } from './calorieGoal.ts';
import { dailyTargets, energyTargetKcal, macroTargets, suggestKcal } from './targets.ts';

const w = (o: Partial<Parameters<typeof workoutKcal>[0]> & { date?: string } = {}) => ({ date: '2026-11-13', kind: 'strength' as const, durationMin: 60, ...o });

describe('calorie goal bounds and steps', () => {
  it('allows 1000-4500 only', () => {
    expect([validCalories(999), validCalories(1000), validCalories(4500), validCalories(4501), validCalories(null), validCalories(NaN)]).toEqual([false, true, true, false, false, false]);
    expect(clampCalories(200)).toBe(CAL_MIN);
    expect(clampCalories(9000)).toBe(CAL_MAX);
    expect(clampCalories(1999.6)).toBe(2000);
  });
  it('steps by 50 to the next multiple and stays inside the bounds', () => {
    expect(stepCalories(2000, 1)).toBe(2050);
    expect(stepCalories(2000, -1)).toBe(1950);
    expect(stepCalories(1975, 1)).toBe(2000);
    expect(stepCalories(1975, -1)).toBe(1950);
    expect(stepCalories(CAL_MIN, -1)).toBe(CAL_MIN);
    expect(stepCalories(CAL_MAX, 1)).toBe(CAL_MAX);
  });
});

describe('the automatic suggestion follows her size', () => {
  it('a small woman gets well under the old age-only figure (Mifflin-St Jeor x 1.375)', () => {
    const s = suggestKcal({ ageYears: 25, heightCm: 158, weightKg: 50 });
    expect(s).toMatchObject({ basis: 'body', bmr: 1202, kcal: 1650, adjust: 'keep' });
    expect(s.kcal).toBeLessThan(energyTargetKcal(25) - 400);
  });
  it('a taller, heavier woman gets more', () => {
    expect(suggestKcal({ ageYears: 25, heightCm: 175, weightKg: 75 }).kcal).toBeGreaterThan(suggestKcal({ ageYears: 25, heightCm: 158, weightKg: 50 }).kcal);
  });
  it('fat loss takes about 15 % off, never below resting energy or 1,200; other goals keep it', () => {
    const keep = suggestKcal({ ageYears: 25, heightCm: 165, weightKg: 70, goals: ['strength', 'skin'] });
    const lose = suggestKcal({ ageYears: 25, heightCm: 165, weightKg: 70, goals: ['fatLoss'] });
    expect(keep.adjust).toBe('keep');
    expect(lose.adjust).toBe('lose');
    expect(Math.abs(lose.kcal - keep.kcal * 0.85)).toBeLessThanOrEqual(10);
    const tiny = suggestKcal({ ageYears: 60, heightCm: 145, weightKg: 38, goals: ['fatLoss'] });
    expect(tiny.kcal).toBeGreaterThanOrEqual(1200);
    expect(tiny.kcal).toBeGreaterThanOrEqual(tiny.bmr!);
  });
  it('stays inside 1,000-4,500', () => {
    expect(suggestKcal({ ageYears: 90, heightCm: 100, weightKg: 20 }).kcal).toBeGreaterThanOrEqual(1000);
    expect(suggestKcal({ ageYears: 20, heightCm: 210, weightKg: 200 }).kcal).toBeLessThanOrEqual(4500);
  });
  it('without height or weight it falls back to the EFSA age figure, and without an age it uses the baseline age', () => {
    expect(suggestKcal({ ageYears: 35, weightKg: 60 })).toMatchObject({ basis: 'age', kcal: energyTargetKcal(35) });
    expect(suggestKcal({ ageYears: 35, heightCm: 160 }).basis).toBe('age');
    expect(suggestKcal({}).kcal).toBe(energyTargetKcal());
    expect(suggestKcal({ heightCm: 160, weightKg: 55 }).ageYears).toBe(29);
  });
  it('the budget uses the suggestion until she sets her own number', () => {
    const b = calorieBudget({ body: { ageYears: 25, heightCm: 158, weightKg: 50 } });
    expect(b).toMatchObject({ auto: 1650, base: 1650, custom: false });
    expect(calorieBudget({ body: { ageYears: 25, heightCm: 158, weightKg: 50 }, custom: 1800 })).toMatchObject({ auto: 1650, base: 1800, custom: true });
  });
});

describe('the goal is used everywhere (one source)', () => {
  it('automatic when none is set; her own number when set; an out-of-range stored value is ignored', () => {
    expect(calorieBudget({ body: { ageYears: 29 } })).toMatchObject({ base: energyTargetKcal(29), custom: false, bonus: 0, total: energyTargetKcal(29) });
    expect(calorieBudget({ body: { ageYears: 29 }, custom: 2000 })).toMatchObject({ base: 2000, custom: true, total: 2000, auto: energyTargetKcal(29) });
    expect(calorieBudget({ body: { ageYears: 29 }, custom: 50 }).custom).toBe(false);
    expect(calorieBudget({ body: { ageYears: 29 }, custom: null }).total).toBe(energyTargetKcal(29)); // back to automatic
  });
  it('dailyTargets, macro ranges, protein-by-energy and the DNA saturated-fat cap follow the number', () => {
    expect(dailyTargets({ kcal: 2000 }).kcal?.amount).toBe(2000);
    expect(dailyTargets({}).kcal?.amount).toBe(energyTargetKcal());
    const m = macroTargets({ kcal: 2000 });
    expect(m.kcal).toBe(2000);
    expect(m.carbsG).toEqual({ min: 225, max: 300 });
    expect(m.protein.basis).toBe('energy');
    expect(m.protein).toMatchObject({ min: 75, max: 125 });
    expect(macroTargets({ kcal: 2000, weightKg: 60 }).protein.basis).toBe('weight'); // weight still wins; protein, fibre and water do not move
    expect(dailyTargets({ kcal: 2000, weightKg: 60 }).fibre?.amount).toBe(25);
    expect(applyDnaTargets(dailyTargets({ kcal: 2000 }), null).targets.kcal?.amount).toBe(2000);
  });
});

describe('workout allowance (about half of the estimated burn)', () => {
  it('no workout adds nothing', () => { expect(workoutBonus([], '2026-11-13', 60)).toBe(0); });
  it('MET x kg x hours, half of it, to the nearest 10', () => {
    expect(workoutKcal(w(), 60)).toBe(300); // 5 MET x 60 kg x 1 h
    expect(workoutBonus([w()], '2026-11-13', 60)).toBe(150);
    expect(workoutBonus([w({ durationMin: 45 })], '2026-11-13', 70)).toBe(130); // 5 x 70 x .75 = 262.5 -> 131.25 -> 130
  });
  it('several workouts on a day add up; other days do not count', () => {
    expect(workoutBonus([w(), w({ kind: 'walk', durationMin: 30 }), w({ date: '2026-11-12' })], '2026-11-13', 60)).toBe(Math.round((300 + 3.8 * 60 * 0.5) / 2 / 10) * 10);
  });
  it('its own recorded kcalBurned wins; a zero-length workout adds nothing; unknown weight uses 60 kg', () => {
    expect(workoutBonus([w({ kcalBurned: 400 })], '2026-11-13', 90)).toBe(200);
    expect(workoutBonus([w({ durationMin: 0 })], '2026-11-13', 60)).toBe(0);
    expect(workoutBonus([w()], '2026-11-13', undefined)).toBe(150);
  });
  it('a removed workout takes its bonus away (the list no longer has it)', () => {
    const list = [w(), w({ kind: 'cardio', durationMin: 30 })];
    const before = workoutBonus(list, '2026-11-13', 60);
    expect(workoutBonus(list.slice(1), '2026-11-13', 60)).toBeLessThan(before);
    expect(workoutBonus([], '2026-11-13', 60)).toBe(0);
  });
  it('is added on top of a custom goal as well as the automatic one', () => {
    const bonus = workoutBonus([w()], '2026-11-13', 60);
    expect(calorieBudget({ body: { ageYears: 29 }, custom: 2000, bonus })).toMatchObject({ base: 2000, bonus: 150, total: 2150 });
    expect(calorieBudget({ body: { ageYears: 29 }, bonus }).total).toBe(energyTargetKcal(29) + 150);
  });
});

describe('the goal syncs as its own record', () => {
  beforeAll(() => { if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto }); });
  beforeEach(async () => {
    stopPrefSync(); await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32))); await getDb();
    useSettings.setState({ calorieGoal: null, pregnancy: 'off' } as never);
  });
  it('is written as pref:calorieGoal, merged from another device, and cleared back to automatic', async () => {
    await startPrefSync();
    useSettings.getState().setCalorieGoal(2000);
    await new Promise((r) => setTimeout(r, 50));
    expect((await repos.settings.get('pref:calorieGoal' as never) as any)?.value).toBe(2000);
    await repos.settings.put({ id: 'pref:calorieGoal', value: 1800 } as never, { silent: true }); // another device
    await applyPrefs();
    expect(useSettings.getState().calorieGoal).toBe(1800);
    useSettings.getState().setCalorieGoal(null);
    await new Promise((r) => setTimeout(r, 50));
    expect((await repos.settings.get('pref:calorieGoal' as never) as any)?.value).toBeNull();
    stopPrefSync();
  });
  it('an old install without the record stays automatic; Restart resets it', async () => {
    await startPrefSync();
    expect(useSettings.getState().calorieGoal).toBeNull();
    expect(await repos.settings.get('pref:calorieGoal' as never)).toBeUndefined();
    useSettings.setState({ calorieGoal: 2200 } as never);
    await resetPrefs();
    expect(useSettings.getState().calorieGoal).toBeNull();
    stopPrefSync();
  });
});
