import { isUsable } from './normalise.ts';
import type { ResolvedCall } from './normalise.ts';
import type { MarkerDb, NotTestedEntry } from './types.ts';

/**
 * Curated list of important markers that a consumer chip often lacks, with the clinical test that answers each one.
 * This is the ONLY place where absent markers are surfaced (decision: no per-marker "not determinable" cards, no guesses).
 * An entry shows up when any of its rsIDs is missing or has no usable call. Entries whose markers are all `hidden` in the
 * marker DB are suppressed. Names/tests are English source text; the UI localises them by `id`.
 */
export interface NotTestedSpec { id: string; name: string; rsids: string[]; test: string; }

export const NOT_TESTED_CATALOGUE: NotTestedSpec[] = [
  { id: 'apoe', name: 'APOE genotype (e2/e3/e4)', rsids: ['rs429358', 'rs7412'], test: 'APOE genotyping at a clinical laboratory, ideally with genetic counselling' },
  { id: 'hfe_c282y', name: 'HFE C282Y (hereditary haemochromatosis)', rsids: ['rs1800562'], test: 'Ferritin and transferrin saturation blood tests; HFE genotyping if they are raised' },
  { id: 'brca1_founders', name: 'BRCA1 founder variants (185delAG, 5382insC)', rsids: ['rs80357914', 'rs80357906'], test: 'Clinical BRCA1/BRCA2 sequencing with deletion/duplication analysis, with genetic counselling' },
  { id: 'brca2_6174delt', name: 'BRCA2 6174delT', rsids: ['rs80359550'], test: 'Clinical BRCA1/BRCA2 sequencing with deletion/duplication analysis, with genetic counselling' },
  { id: 'f5_leiden', name: 'Factor V Leiden', rsids: ['rs6025'], test: 'Factor V Leiden test (activated protein C resistance screen, then F5 genotyping)' },
  { id: 'prothrombin', name: 'Prothrombin G20210A', rsids: ['rs1799963'], test: 'Prothrombin (F2) G20210A genotyping' },
  { id: 'serpina1_piz', name: 'Alpha-1 antitrypsin PI*Z', rsids: ['rs28929474'], test: 'Alpha-1 antitrypsin level in blood, then SERPINA1 genotyping if it is low' },
  { id: 'g6pd', name: 'G6PD deficiency (A- variant)', rsids: ['rs1050828', 'rs5030868'], test: 'G6PD enzyme activity test' },
];

export function buildNotTested(
  db: MarkerDb, state: (rsid: string) => ResolvedCall | undefined, catalogue: NotTestedSpec[] = NOT_TESTED_CATALOGUE,
): NotTestedEntry[] {
  const byRsid = new Map(db.markers.filter((m) => m.rsid).map((m) => [m.rsid as string, m]));
  const out: NotTestedEntry[] = [];
  for (const spec of catalogue) {
    const entries = spec.rsids.map((r) => byRsid.get(r));
    if (entries.every((m) => m?.hidden)) continue;
    const missing: string[] = [];
    let absent = 0;
    for (const r of spec.rsids) {
      const c = state(r);
      if (!c || c.status === 'absent') { missing.push(r); absent++; } else if (!isUsable(c)) missing.push(r);
    }
    if (!missing.length) continue;
    const reason = absent === spec.rsids.length ? 'absent' : absent > 0 ? 'partial' : 'no-call';
    out.push({ id: spec.id, name: spec.name, missing, reason, test: spec.test });
  }
  return out;
}
