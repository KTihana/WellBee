/** A soft bell made with WebAudio (no audio files), a gentle vibration, and the screen wake lock. Each is best effort: where the browser lacks it, nothing happens. */
type Ctx = AudioContext;
let ctx: Ctx | null = null;
const Ctor = (): (new () => Ctx) | undefined => (typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as unknown as { webkitAudioContext?: new () => Ctx }).webkitAudioContext);

/** Call from the Start tap: iOS only lets audio start from a user gesture. */
export function prepareAudio(): void {
  try { const C = Ctor(); if (!C) return; ctx ??= new C(); void ctx.resume(); } catch { /* no audio */ }
}
/** A bell: three soft sine partials with a long fade. `soft` is the quieter interval bell. */
export function ringBell(soft = false): void {
  try {
    if (!ctx) return;
    void ctx.resume();
    const now = ctx.currentTime, out = ctx.createGain();
    out.gain.value = soft ? 0.16 : 0.32;
    out.connect(ctx.destination);
    for (const [mul, amp] of [[1, 1], [2.76, 0.4], [5.4, 0.15]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 440 * mul;
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(amp, now + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + (soft ? 2.2 : 4));
      o.connect(g); g.connect(out); o.start(now); o.stop(now + 4.2);
    }
  } catch { /* no audio */ }
}
export function softVibrate(): void { try { if (typeof navigator.vibrate === 'function') navigator.vibrate([60, 80, 60]); } catch { /* no vibration */ } }

interface Sentinel { release(): Promise<void> }
let lock: Sentinel | null = null;
export async function keepAwake(on: boolean): Promise<void> {
  try {
    if (!on) { await lock?.release(); lock = null; return; }
    const wl = (navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<Sentinel> } }).wakeLock;
    if (wl && !lock) lock = await wl.request('screen');
  } catch { lock = null; }
}
