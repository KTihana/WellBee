import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { parseRawDna } from '../../lib/dna/formats.ts';
import { PackedGenotypes } from '../../lib/dna/packed.ts';
import { buildDnaProfile } from '../../lib/dna/profile.ts';
import { toMyHeritage } from '../../lib/dna/testFixtures.ts';
import type { MarkerDb } from '../../lib/dna/types.ts';
import { buildDemoProfile } from './demo.ts';
import { buildStory, STORY_DEFS } from './story.ts';
import storyEn from './story.en.json';
import storyHr from './story.hr.json';
import { buildView, hiddenMarkerIds } from './view.ts';
import type { DbMarker } from './view.ts';

const DB = (markersJson as unknown as { markers: DbMarker[] }).markers;
const storyFor = (map: Record<string, string>) => {
  const rows = Object.entries(map).map(([rsid, gt], i) => ({ rsid, chr: '1', pos: i + 1, gt }));
  const profile = buildDnaProfile(PackedGenotypes.fromBytes(parseRawDna(toMyHeritage(rows)).packed), { meta: { version: 't' }, markers: DB } as unknown as MarkerDb,
    { pregnancyMode: 'off', sex: 'female', now: '2026-11-08T00:00:00.000Z' });
  const view = buildView(profile, DB);
  return { view, story: buildStory(view) };
};
const keys = (items: { key: string }[]) => items.map((i) => i.key);

describe('story buckets', () => {
  it('puts lactase non-persistence under "be mindful of" and persistence under strengths, never both', () => {
    const gg = storyFor({ rs4988235: 'GG' }).story;
    expect(keys(gg.mindful)).toContain('lactose');
    expect(keys(gg.strengths)).not.toContain('lactaseOk');
    const aa = storyFor({ rs4988235: 'AA' }).story;
    expect(keys(aa.strengths)).toContain('lactaseOk');
    expect(keys(aa.mindful)).not.toContain('lactose');
  });
  it('uses copies thresholds: MTHFR needs two copies, ALDH2 one', () => {
    expect(keys(storyFor({ rs1801133: 'AG' }).story.mindful)).not.toContain('mthfr');
    expect(keys(storyFor({ rs1801133: 'AA' }).story.mindful)).toContain('mthfr');
    expect(keys(storyFor({ rs671: 'AG' }).story.mindful)).toContain('alcohol');
    expect(keys(storyFor({ rs671: 'GG' }).story.mindful)).not.toContain('alcohol');
  });
  it('fun facts: bitter taste and eye colour follow the copies; preliminary ones are marked', () => {
    const f = storyFor({ rs713598: 'GG', rs12913832: 'AG', rs73598374: 'CT' }).story.fun;
    expect(keys(f)).toEqual(expect.arrayContaining(['bitterHigh', 'eyesMixed']));
    expect(keys(f)).not.toContain('eyesLight');
    expect(keys(f)).not.toContain('bitterLow');
    const pre = storyFor({ rs73598374: 'CT' }).story.fun.find((i) => i.key === 'deepSleep');
    if (pre) expect(pre.evidence).toBe('preliminary');
  });
  it('carrier results: one copy and two copies are phrased apart; low-penetrance carriers are left out', () => {
    const one = storyFor({ rs113993960: 'DI' }).story.mindful.find((i) => i.key === 'carrier');
    expect(one?.genes).toEqual(['CFTR']);
    expect(one?.health).toBe(true);
    expect(keys(storyFor({ rs113993960: 'DD' }).story.mindful)).toContain('carrierTwo');
    expect(keys(storyFor({ rs17580: 'AT', rs3743930: 'CG' }).story.mindful)).not.toContain('carrier');
  });
  it('health-tier "be mindful" items are flagged for a doctor conversation', () => {
    const i = storyFor({ rs7903146: 'TT' }).story.mindful.find((x) => x.key === 'bloodSugar');
    expect(i?.health).toBe(true);
  });
  it('orders by evidence strength, then impact', () => {
    const s = storyFor({ rs1801133: 'AA', rs855791: 'AA', rs12325817: 'CC', rs699: 'GG' }).story.mindful;
    const ranks = s.map((i) => i.rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => b - a));
    expect(s.length).toBe(4);
  });
});

describe('story accuracy rules', () => {
  const all = (m: Record<string, string>) => { const st = storyFor(m).story; return keys([...st.mindful, ...st.strengths, ...st.fun]); };
  it('alcohol (ALDH2) has separate one-copy and two-copy entries', () => {
    expect(all({ rs671: 'AG' })).toContain('alcohol');
    expect(all({ rs671: 'AA' })).toEqual(expect.arrayContaining(['alcoholTwo']));
    expect(all({ rs671: 'AA' })).not.toContain('alcohol');
  });
  it('the common migraine genotype is no finding; the low-odds one is a strength', () => {
    expect(all({ rs10166942: 'TT' })).not.toContain('migraine');
    expect(keys(storyFor({ rs10166942: 'CC' }).story.strengths)).toContain('migraineLow');
  });
  it('two different carrier variants in one gene are "needs a proper check", not a single-copy carrier', () => {
    const cftr = storyFor({ rs113993960: 'DI', rs78655421: 'AG' }).story.mindful;
    expect(keys(cftr)).toContain('carrierTwo');
    expect(keys(cftr)).not.toContain('carrier');
    const hbb = storyFor({ rs334: 'AT', rs33930165: 'CT' }).story.mindful;
    expect(keys(hbb)).toContain('carrierTwo');
    expect(keys(hbb)).not.toContain('carrier');
  });
  it('a strength is hidden when its opposite "be mindful" entry fires', () => {
    expect(all({ rs16890979: 'TT' })).toContain('uricLow');
    const both = storyFor({ rs2231142: 'TT', rs16890979: 'TT' }).story;
    expect(keys(both.mindful)).toContain('uricAcid');
    expect(keys(both.strengths)).not.toContain('uricLow');
  });
  it('a genotype that is average for most Europeans (over 30%) is not a finding', () => {
    expect(all({ rs143383: 'AA' })).not.toContain('joints');
    expect(all({ rs2300478: 'GG' })).toContain('restlessLegs');
  });
});

describe('clinical-tier results reach "be mindful" only when non-typical', () => {
  const mind = (m: Record<string, string>) => keys(storyFor(m).story.mindful);
  it('G6PD (fava beans), alpha-1, MYOC, TREM2 and APOB appear for a non-typical call, never for the typical one', () => {
    expect(mind({ rs1050828: 'CT' })).toContain('g6pd');
    expect(mind({ rs1050828: 'CC' })).not.toContain('g6pd');
    expect(mind({ rs28929474: 'CT' })).toContain('alpha1');
    expect(mind({ rs28929474: 'CC' })).not.toContain('alpha1');
    expect(mind({ rs74315329: 'AG' })).toContain('glaucomaGene');
    expect(mind({ rs75932628: 'CT' })).toContain('trem2');
    expect(mind({ rs5742904: 'CT' })).toContain('apob');
    expect(mind({ rs5742904: 'CC', rs75932628: 'CC' })).toEqual([]);
  });
  it('every such entry carries the rare-variant caveat and the doctor note', () => {
    for (const k of ['g6pd', 'alpha1', 'glaucomaGene', 'trem2', 'apob']) {
      for (const l of [storyEn, storyHr] as Record<string, { what: string }>[]) expect(l[k].what, k).toMatch(/clinical test|kliničkim testom/);
      expect(STORY_DEFS.find((d) => d.key === k)?.health, k).toBe(true);
    }
  });
});

describe('story never shows what is absent', () => {
  it('a chip with one marker yields only entries for that marker', () => {
    const { story } = storyFor({ rs1801133: 'AA' });
    expect(keys([...story.mindful, ...story.strengths, ...story.fun])).toEqual(['mthfr']);
  });
  it('no DNA rows at all gives an empty story', () => {
    const { story } = storyFor({ rs1: 'AA' });
    expect(story.empty).toBe(true);
    expect(story.mindful.length + story.strengths.length + story.fun.length).toBe(0);
  });
  it('every row behind every entry is a present, usable, non-hidden result', () => {
    const view = buildView(buildDemoProfile(DB), DB);
    const hidden = hiddenMarkerIds(DB);
    const story = buildStory(view);
    const all = [...story.mindful, ...story.strengths, ...story.fun];
    expect(all.length).toBeGreaterThan(15);
    for (const item of all) for (const r of item.rows) {
      expect(view.byId.has(r.id), r.id).toBe(true);
      expect(hidden.has(r.id), r.id).toBe(false);
    }
    // the demo leaves APOE, HFE and Factor V out: nothing about them is ever told
    expect(JSON.stringify(all.map((i) => i.rows.map((r) => r.id)))).not.toMatch(/rs429358|rs7412|rs1800562|rs6025/);
  });
  it('an untested marker (left out of the file) never produces its entry', () => {
    const { story } = storyFor({ rs4988235: 'GG' });
    expect(keys(story.mindful)).toEqual(['lactose']);
  });
});

describe('story texts', () => {
  const en = storyEn as Record<string, { title: string; what: string; tip?: string }>;
  const hr = storyHr as Record<string, { title: string; what: string; tip?: string }>;
  const carrierKeys = ['carrier', 'carrierTwo'];
  it('every entry has English and Croatian text; mindful entries have a tip', () => {
    for (const k of [...STORY_DEFS.map((d) => d.key), ...carrierKeys]) {
      for (const lang of [en, hr]) { expect(lang[k]?.title?.trim(), k).toBeTruthy(); expect(lang[k]?.what?.trim(), k).toBeTruthy(); }
    }
    for (const d of STORY_DEFS.filter((x) => x.bucket === 'mindful')) { expect(en[d.key].tip?.trim(), d.key).toBeTruthy(); expect(hr[d.key].tip?.trim(), d.key).toBeTruthy(); }
    expect(Object.keys(en).sort()).toEqual(Object.keys(hr).sort());
  });
  it('every entry points at real markers and keys are unique', () => {
    const ids = new Set(DB.map((m) => m.id));
    for (const d of STORY_DEFS) for (const id of d.ids) expect(ids.has(id), `${d.key} ${id}`).toBe(true);
    expect(new Set(STORY_DEFS.map((d) => d.key)).size).toBe(STORY_DEFS.length);
  });
  it('no fear language or diagnosis wording', () => {
    const bad = /\b(you have (the )?(disease|cancer)|diagnos(is|ed with)|will develop|doomed|dangerous|deadly)\b/i;
    for (const [k, v] of Object.entries(en)) expect(`${v.what} ${v.tip ?? ''}`, k).not.toMatch(bad);
  });
});
