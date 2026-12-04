import type { Dream } from '../../lib/db/entities.ts';

const DAY = 86_400_000;
/** A date key moved by n days (calendar days, timezone-free). */
export const shiftDay = (date: string, n: number): string => new Date(new Date(`${date}T12:00:00Z`).getTime() + n * DAY).toISOString().slice(0, 10);

const live = (dreams: Dream[]) => dreams.filter((d) => !d.deletedAt);

/** How many of the last 7 nights (today included) have at least one dream. */
export function recallWeek(dreams: Dream[], today: string): number {
  const days = new Set(live(dreams).map((d) => d.date));
  return Array.from({ length: 7 }, (_, i) => shiftDay(today, -i)).filter((d) => days.has(d)).length;
}

/** The tag used in the most dreams this month, when it appears in at least 3 (else nothing). */
export function recurringTag(dreams: Dream[], today: string, min = 3): { tag: string; count: number } | undefined {
  const month = today.slice(0, 7);
  const n = new Map<string, { tag: string; count: number }>();
  for (const d of live(dreams)) {
    if (!d.date.startsWith(month)) continue;
    for (const tag of new Set((d.tags ?? []).map((x) => x.toLowerCase()))) n.set(tag, { tag, count: (n.get(tag)?.count ?? 0) + 1 });
  }
  const top = [...n.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))[0];
  return top && top.count >= min ? top : undefined;
}

/** The retired nightmare flag becomes a #nightmare tag (nothing is lost). Returns the patch to save, or null when the dream is already fine. */
export function nightmareToTag(d: Dream): Partial<Dream> | null {
  if (!d.nightmare) return null;
  const tags = d.tags ?? [];
  return { nightmare: undefined, tags: tags.some((x) => x.toLowerCase() === 'nightmare') ? tags : [...tags, 'nightmare'] };
}

/** A dream's hashtags: the tag line plus any #word typed in its title or text (case-insensitive, no duplicates). */
export function tagsOf(d: Dream): string[] {
  const out = new Map<string, string>();
  const add = (x: string) => { if (x && !out.has(x.toLowerCase())) out.set(x.toLowerCase(), x); };
  for (const x of d.tags ?? []) add(x.replace(/^#+/, ''));
  for (const m of `${d.title ?? ''}\n${d.text ?? ''}`.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)) add(m[1]);
  return [...out.values()];
}

export type DreamFilter = 'all' | 'lucid' | 'vivid';

/** Newest first; search looks in the text, title and tags; the filter narrows to dreams with that stamp. */
export function filterDreams(dreams: Dream[], query: string, filter: DreamFilter, tag?: string): Dream[] {
  const q = query.trim().toLowerCase().replace(/^#+/, '');
  return dreams.filter((d) => !d.deletedAt)
    .filter((d) => filter === 'all' || !!d[filter])
    .filter((d) => !tag || tagsOf(d).some((x) => x.toLowerCase() === tag.replace(/^#+/, '').toLowerCase()))
    .filter((d) => !q || [d.text, d.title ?? '', ...tagsOf(d)].some((x) => x.toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}


/** Every hashtag used in live dreams with how many dreams carry it, most used first. */
export function tagCounts(dreams: Dream[]): { tag: string; n: number }[] {
  const n = new Map<string, { tag: string; n: number }>();
  for (const d of dreams) if (!d.deletedAt) for (const x of tagsOf(d)) { const e = n.get(x.toLowerCase()) ?? { tag: x, n: 0 }; e.n++; n.set(x.toLowerCase(), e); }
  return [...n.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag));
}

/** The dreams of one night in the order they were written (a night can have several; each starts its own page). */
export function nightDreams(dreams: Dream[], date: string): Dream[] {
  return dreams.filter((d) => !d.deletedAt && d.date === date).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
