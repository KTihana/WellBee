import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} });

describe('settings defaults', () => {
  it('a fresh store resolves to the Light theme', async () => {
    const { useSettings } = await import('./settings.ts');
    expect(useSettings.getState().theme).toBe('light');
    useSettings.getState().setTheme('lavender');
    expect(useSettings.getState().theme).toBe('lavender');
  });
  it('saved dark, sky, auto, cycle and unknown themes become light; current ones stay', async () => {
    const { normalizeTheme } = await import('./settings.ts');
    for (const old of ['dark', 'sky', 'auto', 'cycle', 'nonsense', undefined]) expect(normalizeTheme(old)).toBe('light');
    expect(normalizeTheme('lavender')).toBe('lavender');
    expect(normalizeTheme('mono')).toBe('mono');
  });
});
