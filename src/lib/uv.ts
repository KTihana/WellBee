/**
 * Live UV (Today chip). Pure logic plus the one network call.
 * Privacy: the ONLY thing that leaves the device is the request below, with the location rounded to 1 decimal (about 10 km).
 * No referrer, no cookies, no identifiers, no health data. The rounded location is stored on this device only (kv store, not synced).
 */
export type UvCategory = 'low' | 'moderate' | 'high' | 'veryHigh' | 'extreme';

/** WHO advises sun protection from this UV index. */
export const NUDGE_AT = 3;
/** The forecast is re-fetched at most this often (and only while the app is open). */
export const REFRESH_MS = 3 * 60 * 60 * 1000;
/** Lowest SPF the chip names; the DNA minimum wins when higher. */
export const SPF_FLOOR = 30;

export const roundCoord = (n: number): number => Math.round(n * 10) / 10;
export const validCoords = (lat: number, lon: number): boolean => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

/** The whole-number index a phone shows. */
export const uvLevel = (uv: number): number => Math.max(0, Math.round(uv));

/** WHO categories: 0-2 Low, 3-5 Moderate, 6-7 High, 8-10 Very high, 11+ Extreme. */
export function uvCategory(uv: number): UvCategory {
  const n = uvLevel(uv);
  return n <= 2 ? 'low' : n <= 5 ? 'moderate' : n <= 7 ? 'high' : n <= 10 ? 'veryHigh' : 'extreme';
}

export const spfNumber = (dnaMin?: number | null): number => Math.max(SPF_FLOOR, dnaMin ?? 0);
export const isFresh = (fetchedAt: number, nowMs: number): boolean => nowMs - fetchedAt >= 0 && nowMs - fetchedAt < REFRESH_MS;

/** Hourly values in the place's own time: `time` is 'YYYY-MM-DDTHH:00'. `max` is the daily peak by date. */
export interface UvForecast { time: string[]; uv: number[]; clear: number[]; max: Record<string, number> }

export function forecastUrl(lat: number, lon: number): string {
  const p = new URLSearchParams({
    latitude: String(roundCoord(lat)), longitude: String(roundCoord(lon)),
    hourly: 'uv_index,uv_index_clear_sky', daily: 'uv_index_max', timezone: 'auto', forecast_days: '2',
  });
  return `https://api.open-meteo.com/v1/forecast?${p.toString()}`;
}

/** Open-Meteo response -> forecast, or null when it does not look right. */
export function parseForecast(json: unknown): UvForecast | null {
  const j = json as { hourly?: { time?: unknown; uv_index?: unknown; uv_index_clear_sky?: unknown }; daily?: { time?: unknown; uv_index_max?: unknown } } | null;
  const h = j?.hourly;
  if (!h || !Array.isArray(h.time) || !Array.isArray(h.uv_index)) return null;
  const time = h.time.map(String);
  const uv = (h.uv_index as unknown[]).map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0));
  if (!time.length || time.length !== uv.length) return null;
  const clearRaw = Array.isArray(h.uv_index_clear_sky) ? (h.uv_index_clear_sky as unknown[]) : [];
  const clear = uv.map((u, i) => (typeof clearRaw[i] === 'number' && Number.isFinite(clearRaw[i] as number) ? (clearRaw[i] as number) : u));
  const max: Record<string, number> = {};
  const d = j?.daily;
  if (d && Array.isArray(d.time) && Array.isArray(d.uv_index_max)) d.time.forEach((day, i) => { const v = (d.uv_index_max as unknown[])[i]; if (typeof v === 'number' && Number.isFinite(v)) max[String(day)] = v; });
  return { time, uv, clear, max };
}

/** What a request sends and how: nothing but the rounded coordinates, no referrer, no cookies. */
export async function fetchForecast(lat: number, lon: number, fetchImpl: typeof fetch = fetch): Promise<UvForecast | null> {
  if (!validCoords(lat, lon)) return null;
  const res = await fetchImpl(forecastUrl(lat, lon), { referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store' });
  if (!res.ok) return null;
  return parseForecast(await res.json());
}

export interface UvHour { hour: number; uv: number; clear: number }
export interface UvSummary {
  /** UV right now (this hour) and what a clear sky would give */
  now: number; clearNow: number;
  /** today's peak and its hour */
  peak: number; peakHour: number;
  /** the highest UV from this hour to the end of today */
  ahead: number;
  /** today's daylight hours (the sun is up: clear-sky UV above zero) */
  hours: UvHour[]; nowHour: number;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** The forecast's time strings are local to the place, which is normally where the phone is. */
export const localHourKey = (d: Date): { day: string; hour: number } => ({ day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hour: d.getHours() });

/** Today's picture from a forecast, or null when the forecast does not cover this hour (too old: hide the chip). */
export function summarise(f: UvForecast, now: Date): UvSummary | null {
  const { day, hour } = localHourKey(now);
  const all: UvHour[] = [];
  f.time.forEach((t, i) => { if (t.startsWith(day)) all.push({ hour: Number(t.slice(11, 13)), uv: f.uv[i], clear: f.clear[i] }); });
  const cur = all.find((h) => h.hour === hour);
  if (!cur) return null;
  const hours = all.filter((h) => h.clear > 0 || h.uv > 0);
  const top = all.reduce((a, b) => (b.uv > a.uv ? b : a), all[0]);
  return {
    now: cur.uv, clearNow: cur.clear, peak: Math.max(top.uv, f.max[day] ?? 0), peakHour: top.hour,
    ahead: Math.max(...all.filter((h) => h.hour >= hour).map((h) => h.uv)), hours, nowHour: hour,
  };
}

/** Nudge to wear SPF: UV now or still to come today is 3+, or an active (retinoid / AHA) is on the skin and there is daylight left. */
export function shouldNudge(s: Pick<UvSummary, 'now' | 'ahead'>, activeDay: boolean): boolean {
  return uvLevel(s.now) >= NUDGE_AT || uvLevel(s.ahead) >= NUDGE_AT || (activeDay && uvLevel(s.ahead) >= 1);
}

/** Cloud cut: clear-sky UV is at least 1 above the real UV right now. */
export const cloudsCutUv = (s: Pick<UvSummary, 'now' | 'clearNow'>): boolean => s.clearNow - s.now >= 1;
