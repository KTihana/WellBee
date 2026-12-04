import { useEffect } from 'react';
import { create } from 'zustand';
import { repos } from '../../lib/db/repos.ts';
import { fetchForecast, isFresh, roundCoord, validCoords, type UvForecast } from '../../lib/uv.ts';

/**
 * Live UV state, on this device only: the rounded location, the "Live UV" switch and the last forecast.
 * Kept in the encrypted `kv` store (never synced to other devices, never in localStorage). Read from the first call after unlock.
 */
const ID = 'live-uv';
interface Saved { on: boolean; loc: { lat: number; lon: number } | null; data: { at: number; f: UvForecast } | null }
export type LocateResult = 'ok' | 'denied' | 'unsupported' | 'error';

interface UvState extends Saved {
  loaded: boolean; busy: boolean; denied: boolean;
  hydrate: () => Promise<void>;
  setOn: (v: boolean) => Promise<LocateResult | 'off'>;
  locate: () => Promise<LocateResult>;
  refresh: (force?: boolean) => Promise<void>;
  forget: () => Promise<void>;
}

async function save(s: Saved): Promise<void> {
  try { await repos.kv.put({ id: ID, value: JSON.stringify({ on: s.on, loc: s.loc, data: s.data }) }); } catch { /* locked: kept in memory only */ }
}

/** One position, rounded to 1 decimal BEFORE anything is stored or sent. */
function position(): Promise<{ lat: number; lon: number } | LocateResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve('unsupported');
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => { const lat = roundCoord(p.coords.latitude), lon = roundCoord(p.coords.longitude); resolve(validCoords(lat, lon) ? { lat, lon } : 'error'); },
      (e) => resolve(e.code === 1 ? 'denied' : 'error'),
      { enableHighAccuracy: false, maximumAge: 60 * 60 * 1000, timeout: 15000 },
    );
  });
}

export const useUv = create<UvState>()((set, get) => ({
  on: true, loc: null, data: null, loaded: false, busy: false, denied: false,
  hydrate: async () => {
    if (get().loaded) return;
    try {
      const r = await repos.kv.get(ID);
      const v = r ? (JSON.parse(r.value) as Partial<Saved>) : {};
      const loc = v.loc && validCoords(v.loc.lat, v.loc.lon) ? { lat: roundCoord(v.loc.lat), lon: roundCoord(v.loc.lon) } : null;
      set({ on: v.on !== false, loc, data: v.data && v.data.f && typeof v.data.at === 'number' ? v.data : null, loaded: true });
    } catch { set({ loaded: true }); }
  },
  locate: async () => {
    const p = await position();
    if (typeof p === 'string') { set({ denied: p === 'denied' }); return p; }
    set({ loc: p, on: true, denied: false, data: null });
    await save(get());
    await get().refresh(true);
    return 'ok';
  },
  setOn: async (v) => {
    set({ on: v });
    if (!v) { await save(get()); return 'off'; }
    if (!get().loc) return get().locate();
    await save(get());
    void get().refresh();
    return 'ok';
  },
  refresh: async (force = false) => {
    const { loc, on, data, busy } = get();
    if (!loc || !on || busy) return;
    if (!force && data && isFresh(data.at, Date.now())) return;
    set({ busy: true });
    try {
      const f = await fetchForecast(loc.lat, loc.lon);
      if (f) { set({ data: { at: Date.now(), f } }); await save(get()); }
    } catch { /* offline: the last forecast stays */ } finally { set({ busy: false }); }
  },
  forget: async () => { set({ loc: null, data: null, on: false }); await save(get()); },
}));

/** Mount once (the chip): loads the saved state, refreshes while the app is open (at most every ~3 hours), and picks the location up silently when the browser already allows it. */
export function useUvSync(): void {
  const hydrate = useUv((s) => s.hydrate);
  const loaded = useUv((s) => s.loaded);
  const hasLoc = useUv((s) => !!s.loc);
  useEffect(() => { void hydrate(); }, [hydrate]);
  useEffect(() => {
    if (!loaded) return;
    const st = useUv.getState();
    if (!hasLoc && st.on && !st.denied) {
      // already allowed in the browser: no prompt appears, so it is safe to do on its own
      void navigator.permissions?.query({ name: 'geolocation' as PermissionName }).then((p) => { if (p.state === 'granted') void useUv.getState().locate(); }).catch(() => undefined);
      return;
    }
    void st.refresh();
    const id = window.setInterval(() => { void useUv.getState().refresh(); }, 10 * 60 * 1000);
    const vis = () => { if (document.visibilityState === 'visible') void useUv.getState().refresh(); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [loaded, hasLoc]);
}
