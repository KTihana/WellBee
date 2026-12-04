/** "Not for me" on a suggestion: kept on this device only (a preference, nothing medical), one list per section. */
const key = (kind: string) => `wellbee-${kind}-suggest-hidden`;
export function hiddenSuggestions(kind = 'skin'): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(key(kind)) ?? '[]') as string[]); } catch { return new Set(); }
}
export function hideSuggestion(id: string, kind = 'skin'): Set<string> {
  const s = hiddenSuggestions(kind); s.add(id);
  try { localStorage.setItem(key(kind), JSON.stringify([...s])); } catch { /* private mode: it stays for this visit */ }
  return s;
}
