import type { Profile } from './db/entities.ts';

/** Smart defaults used until a question is asked (see docs/data-model.md "Profile and ask-once"). */
export const DEFAULT_PROFILE: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> = {
  goals: [], bedTime: '23:00', wakeTime: '07:00', skinConcerns: [], equipment: [], diet: 'vegetarian',
  allergies: [], dislikes: [], pregnancyMode: 'off', asked: {},
};

const META = new Set(['id', 'createdAt', 'updatedAt', 'history', 'deletedAt', 'setupDoneAt']);
const DEFAULTS = DEFAULT_PROFILE as unknown as Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Never answered: missing, empty, false, or still the smart default. */
const unset = (key: string, v: unknown) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length) || (key in DEFAULTS && same(v, DEFAULTS[key]));
const RANK = { answered: 2, dismissed: 1 } as const;
const minIso = (a?: string, b?: string) => (!a ? b : !b ? a : a < b ? a : b);

/**
 * First sync between a device and a group (docs/sync.md "Profile merge"): the two profiles are merged field by field, so neither
 * side's answers are lost whichever device joined whom. Lists are united, an answer beats a default or a blank, and when both
 * sides answered differently the more recently saved profile wins. `asked` keeps the strongest state per key (answered > dismissed).
 */
export function mergeProfiles(a: Profile, b: Profile): Profile {
  const [newer, older] = (a.updatedAt ?? '') >= (b.updatedAt ?? '') ? [a, b] : [b, a];
  const n = newer as unknown as Record<string, unknown>, o = older as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = { ...o, ...n };
  for (const key of new Set([...Object.keys(n), ...Object.keys(o)])) {
    if (META.has(key)) continue;
    const vn = n[key], vo = o[key];
    if (key === 'diet') {
      // only a diet she picked (dietChosen) counts as an answer: a legacy fixed 'lacto-ovo' never beats or flips anything (src/lib/diet.ts)
      out.diet = (n.dietChosen ? vn : o.dietChosen ? vo : DEFAULT_PROFILE.diet) as never;
    } else if (key === 'asked') {
      const an = (vn ?? {}) as Record<string, 'answered' | 'dismissed'>, ao = (vo ?? {}) as Record<string, 'answered' | 'dismissed'>;
      const asked: Record<string, 'answered' | 'dismissed'> = { ...ao };
      for (const [k, s] of Object.entries(an)) if (!asked[k] || (RANK[s] ?? 0) >= (RANK[asked[k]] ?? 0)) asked[k] = s;
      out.asked = asked;
    } else if (Array.isArray(vn) || Array.isArray(vo)) {
      const list = [...((vn as unknown[]) ?? []), ...((vo as unknown[]) ?? [])];
      out[key] = list.filter((x, i) => list.findIndex((y) => same(x, y)) === i);
    } else if (unset(key, vn) && !unset(key, vo)) out[key] = vo;
    else out[key] = vn === undefined ? vo : vn;
  }
  out.id = 'main';
  out.createdAt = minIso(a.createdAt, b.createdAt);
  out.setupDoneAt = minIso(a.setupDoneAt, b.setupDoneAt);
  if (out.setupDoneAt === undefined) delete out.setupDoneAt;
  delete out.history; delete out.deletedAt;
  return out as unknown as Profile;
}
