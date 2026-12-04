import { beforeAll, describe, expect, it } from 'vitest';

let movedMessage: (to: string, lang?: string) => string;
beforeAll(async () => {
  (globalThis as { document?: unknown }).document ??= { documentElement: {} }; // i18n sets <html lang>
  ({ movedMessage } = await import('./hooks.ts'));
});

describe('move toast', () => {
  it('shows a short date, never the raw ISO day', () => {
    expect(movedMessage('2026-11-13', 'en')).toBe('Moved to Fri 13 Nov');
    expect(movedMessage('2026-11-13', 'hr')).toMatch(/^Premješteno na pet 13\. /);
    expect(movedMessage('2026-11-13', 'en')).not.toContain('2026-');
  });
});
