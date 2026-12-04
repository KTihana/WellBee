import { describe, expect, it, vi } from 'vitest';
import { cloudsCutUv, fetchForecast, forecastUrl, isFresh, parseForecast, REFRESH_MS, roundCoord, shouldNudge, spfNumber, summarise, uvCategory, validCoords } from './uv.ts';

const hours = (day: string, uv: number[], clear = uv) => ({ time: uv.map((_, h) => `${day}T${String(h).padStart(2, '0')}:00`), uv, clear });
const json = (day: string, uv: number[], clear = uv, daily = Math.max(...uv)) => ({ hourly: { ...hours(day, uv, clear), uv_index: uv, uv_index_clear_sky: clear }, daily: { time: [day], uv_index_max: [daily] } });
const DAY = Array.from({ length: 24 }, (_, h) => (h < 6 || h > 18 ? 0 : [0, 0.5, 1, 2, 3.4, 4.2, 5, 4, 3, 2, 1, 0.3, 0][h - 6] ?? 0));

describe('WHO categories', () => {
  it('maps the boundaries', () => {
    expect([0, 2, 2.4].map(uvCategory)).toEqual(['low', 'low', 'low']);
    expect([2.6, 3, 5].map(uvCategory)).toEqual(['moderate', 'moderate', 'moderate']);
    expect([5.6, 6, 7].map(uvCategory)).toEqual(['high', 'high', 'high']);
    expect([7.6, 8, 10].map(uvCategory)).toEqual(['veryHigh', 'veryHigh', 'veryHigh']);
    expect([10.6, 11, 14].map(uvCategory)).toEqual(['extreme', 'extreme', 'extreme']);
  });
});

describe('rounding and request', () => {
  it('rounds to one decimal', () => {
    expect(roundCoord(45.81234)).toBe(45.8);
    expect(roundCoord(-15.9781)).toBe(-16);
    expect(validCoords(91, 0)).toBe(false);
    expect(validCoords(45.8, 16)).toBe(true);
  });
  it('the URL carries only rounded coordinates and the weather parameters', () => {
    const u = new URL(forecastUrl(45.81234, 15.97811));
    expect(u.origin + u.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect([...u.searchParams.keys()].sort()).toEqual(['daily', 'forecast_days', 'hourly', 'latitude', 'longitude', 'timezone']);
    expect(u.searchParams.get('latitude')).toBe('45.8');
    expect(u.searchParams.get('longitude')).toBe('16');
    expect(u.searchParams.get('hourly')).toBe('uv_index,uv_index_clear_sky');
    expect(u.searchParams.get('daily')).toBe('uv_index_max');
    expect(u.searchParams.get('timezone')).toBe('auto');
  });
  it('fetches with no referrer and no credentials, and parses', async () => {
    const f = vi.fn(async () => ({ ok: true, json: async () => json('2026-11-13', DAY) })) as unknown as typeof fetch;
    const r = await fetchForecast(45.81234, 15.97811, f);
    expect(r?.uv).toHaveLength(24);
    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(url).not.toContain('45.81234');
    expect(init).toMatchObject({ referrerPolicy: 'no-referrer', credentials: 'omit' });
    expect(Object.keys(init).sort()).toEqual(['cache', 'credentials', 'referrerPolicy']);
  });
  it('bad responses give null, bad coordinates make no request', async () => {
    const f = vi.fn(async () => ({ ok: false })) as unknown as typeof fetch;
    expect(await fetchForecast(1, 1, f)).toBeNull();
    expect(await fetchForecast(500, 1, f)).toBeNull();
    expect((f as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(1);
    expect(parseForecast({})).toBeNull();
    expect(parseForecast({ hourly: { time: ['a'], uv_index: [] } })).toBeNull();
  });
});

describe('summary, nudge and freshness', () => {
  const f = parseForecast(json('2026-11-13', DAY, DAY.map((v) => v * 1.6)))!;
  it('reads now, peak and what is still ahead', () => {
    const s = summarise(f, new Date(2026, 10, 13, 10, 20))!;
    expect(s.now).toBe(3.4);
    expect(s.peak).toBe(5);
    expect(s.peakHour).toBe(12);
    expect(s.ahead).toBe(5);
    expect(s.hours[0].hour).toBe(7);
    expect(cloudsCutUv(s)).toBe(true);
    const late = summarise(f, new Date(2026, 10, 13, 16, 0))!;
    expect(late.ahead).toBe(late.now);
  });
  it('null when the forecast is for another day', () => {
    expect(summarise(f, new Date(2026, 10, 14, 10, 0))).toBeNull();
  });
  it('nudges at 3+ now or ahead, or on an active day with daylight left', () => {
    expect(shouldNudge({ now: 2.4, ahead: 2.4 }, false)).toBe(false);
    expect(shouldNudge({ now: 2.6, ahead: 2.6 }, false)).toBe(true);
    expect(shouldNudge({ now: 1, ahead: 3 }, false)).toBe(true);
    expect(shouldNudge({ now: 1, ahead: 1 }, true)).toBe(true);
    expect(shouldNudge({ now: 0, ahead: 0 }, true)).toBe(false);
  });
  it('SPF number and cache freshness', () => {
    expect([spfNumber(), spfNumber(15), spfNumber(50)]).toEqual([30, 30, 50]);
    expect(isFresh(0, REFRESH_MS - 1)).toBe(true);
    expect(isFresh(0, REFRESH_MS)).toBe(false);
  });
});
