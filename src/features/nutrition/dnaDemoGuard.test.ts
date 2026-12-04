import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/** `?dnaDemo=1` is a dev-only, in-memory preview: it can never switch on in production or touch the stored real DNA. */
describe('dnaDemo guard', () => {
  const src = readFileSync('src/features/dna/useDnaSource.ts', 'utf8');
  const mode = readFileSync('src/lib/dev/demoMode.ts', 'utf8');
  it('demo needs DEV, an explicit localStorage flag and the URL query', () => {
    const req = mode.split('\n').find((l) => l.includes('export const demoRequested')) ?? '';
    expect(req).toContain('import.meta.env.DEV'); expect(req).toContain('flagOn()'); expect(req).toContain("'dnaDemo'");
    expect(src).not.toContain("params.get('dnaDemo')"); // only demoRequested decides
    expect(src.match(/demoRequested\(params\)/g)?.length).toBe(2);
  });
  it('the demo profile is state only: no storage write, no import of the DNA store', () => {
    const demo = src.slice(src.indexOf('export function useDemoProfile'), src.indexOf('export interface DnaSource'));
    expect(demo).not.toMatch(/dnaStore|repos\.|\.put\(|localStorage|indexedDB/);
  });
  it('links drop the demo flag, a banner shows, and DNA-derived writes are blocked', () => {
    expect(readFileSync('src/components/ui/DnaBadge.tsx', 'utf8')).not.toContain('dnaDemo');
    for (const f of ['src/features/skincare/actions.ts', 'src/features/haircare/actions.ts']) expect(readFileSync(f, 'utf8')).toContain("q.delete('dnaDemo')");
    expect(readFileSync('src/components/layout/AppShell.tsx', 'utf8')).toContain('<DemoBanner />');
    expect(readFileSync('src/features/supplements/actions.ts', 'utf8')).toMatch(/startsWith\('dna:'\) && blockDemoWrite\(\)/);
  });
  it('only the shared hooks read the demo, and nothing writes a demo profile', () => {
    const targets = readFileSync('src/features/dna/useDnaTargets.ts', 'utf8');
    expect(targets).toContain('demo.demo ? demo.profile : real.profile');
    expect(targets).not.toMatch(/\.put\(|save|import\(/);
  });
});
