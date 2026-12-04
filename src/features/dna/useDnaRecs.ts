import { useEffect, useMemo, useState } from 'react';
import { recommend, type DnaSection, type MarkerSourceDb, type SectionRecs } from '../../lib/dna/recommend.ts';
import { useDnaTargetProfile } from './useDnaTargets.ts';

let dbPromise: Promise<MarkerSourceDb> | null = null;
/** marker sources (links for "Why?"), loaded on first use so the big marker file stays out of the main bundle */
function useSourceDb(enabled: boolean): MarkerSourceDb | undefined {
  const [db, setDb] = useState<MarkerSourceDb>();
  useEffect(() => {
    if (!enabled) return;
    dbPromise ??= import('../../data/dna/markers.json').then((m) => (m.default ?? m) as unknown as MarkerSourceDb);
    let live = true;
    void dbPromise.then((d) => { if (live) setDb(d); });
    return () => { live = false; };
  }, [enabled]);
  return db;
}

/**
 * DNA recommendations for one section (docs/dna-integration.md). Without DNA (or while locked) `defaults` and `early` are empty, so a
 * section simply keeps its own defaults and shows nothing DNA-related.
 */
export function useDnaRecs(section: DnaSection): SectionRecs {
  const profile = useDnaTargetProfile();
  const db = useSourceDb(!!profile);
  return useMemo(() => recommend(profile, section, db), [profile, section, db]);
}

