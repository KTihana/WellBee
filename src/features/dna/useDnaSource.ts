import { useEffect, useMemo, useState } from 'react';
import { demoRequested } from '../../lib/dev/demoMode.ts';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useDnaProfile } from '../../lib/dna/useDnaProfile.ts';
import type { DnaProfile } from '../../lib/dna/types.ts';
import { buildView } from './view.ts';
import type { DbMarker, DnaView } from './view.ts';
import { mergeHr } from './text.ts';
import type { LangTexts } from './text.ts';

let dbPromise: Promise<DbMarker[]> | null = null;
/** The marker DB (1.3 MB, plus the Croatian texts markers.hr.json) is loaded on first use of the DNA tab and shared; it is never part of the main bundle. */
export function loadMarkerDb(): Promise<DbMarker[]> {
  dbPromise ??= Promise.all([import('../../data/dna/markers.json'), import('../../data/dna/markers.hr.json')]).then(([m, hr]) => {
    const texts = hr.default as unknown as Record<string, LangTexts>;
    return mergeHr((m.default as unknown as { markers: DbMarker[] }).markers, texts);
  });
  return dbPromise;
}

/**
 * Dev only: the SYNTHETIC demo profile when the URL has `?dnaDemo=1` (never real DNA), else null. Shared by the DNA tab and by the
 * features that read DNA-driven targets, so screenshots of them can show the effect. Removed from production bundles.
 */
export function useDemoProfile(): { demo: boolean; profile: DnaProfile | null; db: DbMarker[] | null } {
  const [params] = useSearchParams();
  const demo = demoRequested(params);
  const [db, setDb] = useState<DbMarker[] | null>(null);
  const [profile, setProfile] = useState<DnaProfile | null>(null);
  useEffect(() => {
    if (!import.meta.env.DEV || !demo) return;
    let live = true;
    void loadMarkerDb().then((d) => {
      if (!live) return;
      setDb(d);
      void import('./demo.ts').then((m) => { if (live) setProfile(m.buildDemoProfile(d)); });
    });
    return () => { live = false; };
  }, [demo]);
  return { demo, profile, db };
}

export interface DnaSource {
  status: 'locked' | 'loading' | 'none' | 'ready' | 'error';
  view: DnaView | null;
  profile: DnaProfile | null;
  error: string | null;
  demo: boolean;
}

/**
 * Real profile (useDnaProfile) joined with the lazily loaded marker DB. Dev builds only: `?dnaDemo=1` swaps in a SYNTHETIC
 * profile (src/features/dna/demo.ts) so screenshots never touch real DNA. `import.meta.env.DEV` is a build-time constant,
 * so the demo branch and its module are removed from production bundles.
 */
export function useDnaSource(): DnaSource {
  const real = useDnaProfile();
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const demo = demoRequested(params);
  const [db, setDb] = useState<DbMarker[] | null>(null);
  const [demoProfile, setDemoProfile] = useState<DnaProfile | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    loadMarkerDb().then((d) => { if (live) setDb(d); }, (e: unknown) => { if (live) setFailed(e instanceof Error ? e.message : 'Could not load the marker database'); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!import.meta.env.DEV || !demo || !db) return;
    let live = true;
    void import('./demo.ts').then((m) => { if (live) setDemoProfile(m.buildDemoProfile(db)); });
    return () => { live = false; };
  }, [demo, db]);

  const profile = demo ? demoProfile : real.profile;
  const view = useMemo(() => {
    if (!profile || !db) return null;
    const tr = (id: string, part: 'name' | 'test', fb: string) => (i18n.exists(`dna.nt.${id}.${part}`) ? t(`dna.nt.${id}.${part}`) : fb);
    return buildView(profile, db, { name: (id, fb) => tr(id, 'name', fb), test: (id, fb) => tr(id, 'test', fb) });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, db, i18n.language]);
  const status: DnaSource['status'] = failed ? 'error'
    : demo ? (view ? 'ready' : 'loading')
      : real.status === 'ready' ? (view ? 'ready' : 'loading') : real.status;
  return { status, view, profile, error: failed ?? real.error, demo };
}
