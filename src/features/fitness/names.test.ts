import { beforeAll, describe, expect, it } from 'vitest';
import { EXERCISES, exerciseByName } from '../../lib/fitness/library.ts';

// i18n touches document.documentElement.lang; there is no DOM in this test environment.
let i18n: typeof import('../../i18n').default;
let exLabel: typeof import('./names.ts').exLabel;
let routineLabel: typeof import('./names.ts').routineLabel;
beforeAll(async () => {
  (globalThis as { document?: unknown }).document ??= { documentElement: {} };
  i18n = (await import('../../i18n')).default;
  ({ exLabel, routineLabel } = await import('./names.ts'));
});

const KEYS = ['leg', 'full', 'knee', 'incline', 'easy'];

describe('Fitness names follow the app language', () => {
  it('every starter key and every library exercise has a non-empty HR string different from a missing key', () => {
    for (const k of KEYS) { const hr = i18n.t(`fit.names.${k}`, { lng: 'hr' }); expect(hr, k).toBeTruthy(); expect(hr, k).not.toBe(`fit.names.${k}`); }
    for (const e of EXERCISES) { expect(e.name.hr.trim(), e.id).not.toBe(''); expect(e.cues.hr.every((c) => c.trim()), e.id).toBe(true); }
  });
  it('translates unedited starters in both directions, keeps her own names and non-starters', async () => {
    await i18n.changeLanguage('hr');
    expect(routineLabel('starter-leg', 'Leg day')).toBe('Dan za noge');
    expect(routineLabel('starter-leg-week', 'Dan nogu')).toBe('Dan za noge');
    expect(routineLabel('starter-walk', 'Incline treadmill walk')).toBe('Hodanje na traci uz nagib');
    expect(routineLabel('starter-leg', 'My legs')).toBe('My legs');
    expect(routineLabel('abc', 'Leg day')).toBe('Leg day');
    expect(exLabel('Goblet squat')).toBe('Čučanj s bučicom');
    expect(exLabel('Goblet čučanj')).toBe('Čučanj s bučicom');
    expect(exerciseByName('Hod uzbrdo na traci')?.id).toBe('incline-walk');
    await i18n.changeLanguage('en');
    expect(routineLabel('starter-leg', 'Dan za noge')).toBe('Leg day');
    expect(exLabel('Čučanj s bučicom')).toBe('Goblet squat');
    expect(exLabel('Something custom')).toBe('Something custom');
  });
  it('the wind-down routine and its steps follow the language too (stored in either)', async () => {
    const { readyTitle } = await import('./names.ts');
    await i18n.changeLanguage('en');
    expect(routineLabel('r1', 'Smirivanje')).toBe('Wind-down');
    expect(exLabel('Priguši svjetla i odloži ekrane')).toBe('Dim the lights and put screens away');
    expect(readyTitle('Smirivanje')).toBe('Wind-down');
    await i18n.changeLanguage('hr');
    expect(routineLabel('r1', 'Wind-down')).toBe('Smirivanje');
    expect(exLabel('Breathe slowly for 3 minutes')).toBe('Diši polako 3 minute');
    expect(routineLabel('r1', 'My own')).toBe('My own');
  });
});
