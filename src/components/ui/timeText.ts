/** Pure helpers for TimeField: typed digits <-> 24-hour "HH:MM". */

/** "2330" -> "23:30", "730" -> "07:30", "7" -> "07:00", "23:30" / "23.30" / "7:5" ok. null when it is not a valid time. */
export function parseTime(text: string): string | null {
  const s = text.trim();
  if (!s) return null;
  let h: string; let m: string;
  if (/[:.,\s]/.test(s)) {
    const parts = s.split(/[:.,\s]+/);
    if (parts.length > 2 || parts.some((p, i) => p === '' && i === 0)) return null;
    [h, m = '0'] = parts;
    if (m === '') m = '0';
  } else {
    if (!/^\d{1,4}$/.test(s)) return null;
    if (s.length <= 2) { h = s; m = '0'; }
    else if (s.length === 3) { h = s[0]; m = s.slice(1); }
    else { h = s.slice(0, 2); m = s.slice(2); }
  }
  if (!/^\d{1,2}$/.test(h) || !/^\d{1,2}$/.test(m)) return null;
  const hh = Number(h); const mm = Number(m);
  if (hh > 23 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** What the box shows while typing: digits only, colon inserted ("233" -> "2:33", "2330" -> "23:30"). A typed colon or dot is kept as a colon until four digits are in. */
export function formatTyping(raw: string): string {
  if (/[:.,]/.test(raw) && raw.replace(/\D/g, '').length <= 3) {
    const [h = '', ...rest] = raw.split(/[:.,]/);
    const m = rest.join('').replace(/\D/g, '').slice(0, 2);
    return `${h.replace(/\D/g, '').slice(0, 2)}:${m}`;
  }
  const d = raw.replace(/\D/g, '').slice(0, 4);
  if (d.length <= 2) return d;
  return d.length === 3 ? `${d[0]}:${d.slice(1)}` : `${d.slice(0, 2)}:${d.slice(2)}`;
}

/** True when the typed text looks finished (so a bad value can be flagged) but is not a valid time, e.g. "25:00". */
export function isBadTime(text: string): boolean {
  const s = text.trim();
  if (!s) return false;
  const finished = /^\d{4}$/.test(s.replace(':', '')) || /^\d{1,2}:\d{2}$/.test(s);
  return finished && parseTime(s) === null;
}

/** One stepper tap: the next quarter hour up (dir 1) or down (dir -1), wrapping past midnight. Off-grid values snap to the grid first (23:10 + -> 23:15, 23:10 - -> 23:00). */
export function stepTime(value: string, dir: 1 | -1, step = 15): string {
  const p = parseTime(value) ?? '00:00';
  const [h, m] = p.split(':').map(Number);
  const total = h * 60 + m;
  const snapped = total % step === 0 ? total + dir * step : dir > 0 ? Math.ceil(total / step) * step : Math.floor(total / step) * step;
  const w = ((snapped % 1440) + 1440) % 1440;
  return `${String(Math.floor(w / 60)).padStart(2, '0')}:${String(w % 60).padStart(2, '0')}`;
}
