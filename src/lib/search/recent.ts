import { repos } from '../db/repos.ts';

const ID = 'search-recent';
const MAX = 6;

/** Recent searches live in the encrypted kv store (never plain localStorage). Failures (locked) are silent. */
export async function loadRecent(): Promise<string[]> {
  try { const r = await repos.kv.get(ID); return r ? (JSON.parse(r.value) as string[]).slice(0, MAX) : []; } catch { return []; }
}
export async function pushRecent(q: string): Promise<void> {
  const term = q.trim();
  if (term.length < 2) return;
  try {
    const cur = await loadRecent();
    const next = [term, ...cur.filter((x) => x.toLowerCase() !== term.toLowerCase())].slice(0, MAX);
    await repos.kv.put({ id: ID, value: JSON.stringify(next) });
  } catch { /* locked or storage error: recents are a convenience */ }
}
export async function clearRecent(): Promise<void> {
  try { await repos.kv.remove(ID); } catch { /* ignore */ }
}
