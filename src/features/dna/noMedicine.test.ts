import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import markersHr from '../../data/dna/markers.hr.json';
import en from '../../i18n/en.json';
import hr from '../../i18n/hr.json';
import changesEn from './changes.en.json';
import changesHr from './changes.hr.json';
import plainEn from './plain.en.json';
import plainHr from './plain.hr.json';
import storyEn from './story.en.json';
import storyHr from './story.hr.json';
import valuesEn from './values.en.json';
import valuesHr from './values.hr.json';

/** Medicines / drug response (pharmacogenomics) are not part of WellBee DNA (user, 2026-11-11). */
const EN = /\b(medicines?|medications?|drugs?|prescri\w*|pharmac\w*|warfarin|statins?|opioids?|contracepti\w*|chemotherapy|antidepressants?)\b/i;
const HR = /\b(lijek|farmak|varfarin|kontracep|propis)/i;

function strings(o: unknown, path: string, out: [string, string][] = []): [string, string][] {
  if (typeof o === 'string') out.push([path, o]);
  else if (Array.isArray(o)) o.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) strings(v, `${path}.${k}`, out);
  return out;
}
const hit = (all: [string, string][], re: RegExp) => all.filter(([, s]) => re.test(s)).map(([p, s]) => `${p}: ${s.slice(0, 80)}`);

describe('no medicine / drug-response content in the bundled DNA data', () => {
  it('has no pharmacogenomic markers, composites or meds.flag rules', () => {
    const ms = (markersJson as unknown as { markers: { id: string; tier: string; category: string; affects: { effects: { target: string }[] }[] }[] }).markers;
    expect(ms.filter((m) => m.tier === 'pharmaco' || m.category.startsWith('pgx')).map((m) => m.id)).toEqual([]);
    expect(ms.filter((m) => m.affects.some((a) => a.effects.some((e) => e.target === 'meds.flag'))).map((m) => m.id)).toEqual([]);
    for (const id of ['CYP2C19_diplotype', 'WARFARIN_pgx', 'DPYD_activity_score', 'TPMT_NUDT15_status', 'OC_clotting_risk']) expect(ms.find((m) => m.id === id)).toBeUndefined();
  });
  it('no displayed English text (marker texts, plain words, story, values, changes, UI strings) mentions medicines or drug response', () => {
    const ms = (markersJson as unknown as { markers: { id: string; caveat?: string; variant?: string; genotypes: Record<string, unknown> }[] }).markers;
    const marker: [string, string][] = ms.flatMap((m) => strings({ caveat: m.caveat, genotypes: m.genotypes, sources: (m as unknown as { sources?: { label: string }[] }).sources?.map((x) => x.label) }, m.id));
    const all = [...marker, ...strings(plainEn, 'plain'), ...strings(storyEn, 'story'), ...strings(valuesEn, 'values'), ...strings(changesEn, 'changes'), ...strings((en as { dna: unknown }).dna, 'i18n.dna')];
    expect(hit(all, EN)).toEqual([]);
  });
  it('no displayed Croatian text mentions medicines or drug response', () => {
    const all = [...strings(markersHr, 'markers.hr'), ...strings(plainHr, 'plain'), ...strings(storyHr, 'story'), ...strings(valuesHr, 'values'), ...strings(changesHr, 'changes'), ...strings((hr as { dna: unknown }).dna, 'i18n.dna')];
    expect(hit(all, HR)).toEqual([]);
  });
});
