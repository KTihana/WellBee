/**
 * Today's top actions: things the Today screen does not already show. The plan, the pills and the water cards are on Today, so they are
 * NOT repeated here. What is left is what the app can suggest from DNA (strong and moderate evidence only, via lib/dna/recommend.ts):
 * a supplement her DNA points to that is not in her stack yet, one tap to add it, and a check-up that is due (Me > Check-ups), one tap "Done today".
 * Check-ups first. Pure; at most three; nothing known, nothing shown.
 */
export interface Suggestion { slug: string; /** display name (EN or HR) */ name: string }
export interface Candidate { id: string; kind: 'dna-supp' | 'checkup'; slug: string; name: string; /** check-up: its id and due day */ ref?: string; due?: string }
export interface DueCheckup { id: string; name: string; nextDue: string }

const norm = (s: string) => s.trim().toLowerCase();

/** DNA supplement suggestions not already in the stack, one per name (several slugs can mean the same supplement), at most three. */
export function topThree(suggest: Suggestion[], haveNames: string[], dueCheckups: DueCheckup[] = []): Candidate[] {
  const have = new Set(haveNames.map(norm));
  const seen = new Set<string>();
  const out: Candidate[] = [...dueCheckups].sort((a, b) => a.nextDue.localeCompare(b.nextDue)).map((c) => ({ id: `checkup:${c.id}`, kind: 'checkup' as const, slug: '', name: c.name, ref: c.id, due: c.nextDue }));
  for (const s of suggest) {
    const k = norm(s.name);
    if (have.has(k) || seen.has(k)) continue;
    seen.add(k);
    out.push({ id: `dna-supp:${k}`, kind: 'dna-supp', slug: s.slug, name: s.name });
  }
  return out.slice(0, 3);
}
