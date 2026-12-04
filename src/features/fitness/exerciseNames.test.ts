import { beforeAll, describe, expect, it } from 'vitest';
import { EXERCISES, exerciseById, exerciseByName } from '../../lib/fitness/library.ts';

let exLabel: typeof import('./names.ts').exLabel;
let i18n: typeof import('../../i18n').default;
beforeAll(async () => {
  (globalThis as { document?: unknown }).document ??= { documentElement: {} };
  i18n = (await import('../../i18n')).default;
  ({ exLabel } = await import('./names.ts'));
});

describe('built-in exercise names (one map, keyed by id)', () => {
  it('every exercise has an English and a Croatian name, and Croatian differs from English where it is a translation', () => {
    for (const e of EXERCISES) { expect(e.name.en.trim(), e.id).not.toBe(''); expect(e.name.hr.trim(), e.id).not.toBe(''); }
    const same = EXERCISES.filter((e) => e.name.en === e.name.hr).map((e) => e.id);
    expect(same.sort()).toEqual(['plank']); // the common gym word is the same in Croatian
  });
  it('shows the Croatian name in HR whichever language the stored name is in, and keeps her own names', async () => {
    await i18n.changeLanguage('hr');
    expect(exLabel('Hip thrust')).toBe('Potisak kukovima');
    expect(exLabel('Dumbbell Romanian deadlift')).toBe('Rumunjsko mrtvo dizanje s bučicama');
    expect(exLabel('Glute bridge')).toBe('Most za gluteuse');
    expect(exLabel('Podizanje kukova')).toBe('Most za gluteuse');
    expect(exerciseByName('Podizanje kukova')?.id).toBe('glute-bridge');
    expect(exLabel('Dumbbell bench press')).toBe('Potisak s bučicama na klupi');
    expect(exLabel('Moje vlastito')).toBe('Moje vlastito');
    await i18n.changeLanguage('en');
    expect(exLabel('Most za gluteuse')).toBe('Glute bridge');
    expect(exerciseById('barbell-back-squat')?.name.hr).toBe('Čučanj s šipkom');
  });
  it('the sample workouts use library names (so they translate)', async () => {
    for (const n of ['Barbell back squat', 'Dumbbell Romanian deadlift', 'Dumbbell bench press', 'One-arm dumbbell row', 'Hip thrust', 'Plank']) expect(exerciseByName(n), n).toBeTruthy();
  });
});
