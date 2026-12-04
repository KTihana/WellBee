import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODY_AREAS, DURATIONS, ILLNESS_TYPES, SYMPTOMS, TRIGGERS, BRISTOL, STOOL_FLAGS } from '../../lib/symptoms.ts';
import { REACTIONS, RELATIVES, SEVERITIES, VACCINES } from '../../lib/medicalHistory.ts';

(globalThis as { document?: unknown }).document ??= { documentElement: {} };
(globalThis as { localStorage?: unknown }).localStorage ??= { getItem: () => null, setItem: () => undefined };

describe('tracker strings', () => {
  it('every tracker.* key used in code exists in English and Croatian', async () => {
    const { default: i18n } = await import('../../i18n/index.ts');
    await import('./strings.ts');
    const files = [...readdirSync('src/features/health').filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).map((f) => `src/features/health/${f}`), 'src/lib/symptoms.ts', 'src/lib/medicalHistory.ts', 'src/lib/trackersReport.ts'];
    const keys = new Set<string>();
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/['"`](tracker\.[A-Za-z0-9_.]+)['"`]/g)) keys.add(m[1]);
    const add = (p: string, l: readonly (string | number)[]) => l.forEach((x) => keys.add(`tracker.${p}.${x}`));
    add('symptom', SYMPTOMS); add('area', BODY_AREAS); add('dur', DURATIONS); add('trigger', TRIGGERS); add('ill', ILLNESS_TYPES); add('bristol', BRISTOL); add('dig.flag', STOOL_FLAGS);
    add('react', REACTIONS); add('rel', RELATIVES); add('sev', SEVERITIES); add('vaccine', VACCINES);
    const missing: string[] = [];
    for (const lng of ['en', 'hr']) for (const k of keys) { const v = i18n.getFixedT(lng)(k, { n: 1, count: 1 }) as string; if (!v || v === k) missing.push(`${lng}:${k}`); }
    expect(missing).toEqual([]);
  });
});
