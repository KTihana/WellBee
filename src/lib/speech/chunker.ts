/** Cuts a live 16 kHz mono stream into pieces for Whisper: at a pause once there is enough speech, or at a hard maximum. Pure, no audio API. */
export const RATE = 16000;

export interface ChunkOpts { minSec: number; maxSec: number; pauseSec: number; silence: number }
export const CHUNK_DEFAULTS: ChunkOpts = { minSec: 4, maxSec: 12, pauseSec: 0.6, silence: 0.012 };

export function rms(a: Float32Array, from = 0, to = a.length): number {
  if (to <= from) return 0;
  let s = 0;
  for (let i = from; i < to; i++) s += a[i] * a[i];
  return Math.sqrt(s / (to - from));
}

/** True when a piece holds speech-level energy (silent pieces are dropped: Whisper invents words from silence). */
export const hasSpeech = (a: Float32Array, silence = CHUNK_DEFAULTS.silence): boolean => a.length >= RATE * 0.4 && rms(a) > silence;

export class Chunker {
  private parts: Float32Array[] = [];
  private len = 0;
  constructor(private o: ChunkOpts = CHUNK_DEFAULTS) {}

  private take(): Float32Array {
    const out = new Float32Array(this.len);
    let at = 0;
    for (const p of this.parts) { out.set(p, at); at += p.length; }
    this.parts = []; this.len = 0;
    return out;
  }

  /** Add samples; returns the pieces that are ready (0 or 1), silent ones already dropped. */
  push(samples: Float32Array): Float32Array[] {
    this.parts.push(samples); this.len += samples.length;
    const sec = this.len / RATE;
    if (sec < this.o.minSec) return [];
    const all = sec >= this.o.maxSec;
    if (!all) {
      const tail = this.tail(this.o.pauseSec * RATE);
      if (rms(tail) > this.o.silence) return [];
    }
    const piece = this.take();
    return hasSpeech(piece, this.o.silence) ? [piece] : [];
  }

  /** On stop: whatever is left. */
  flush(): Float32Array | null {
    const piece = this.take();
    return hasSpeech(piece, this.o.silence) ? piece : null;
  }

  private tail(n: number): Float32Array {
    const out = new Float32Array(Math.min(n, this.len));
    let at = out.length;
    for (let i = this.parts.length - 1; i >= 0 && at > 0; i--) {
      const p = this.parts[i];
      const k = Math.min(p.length, at);
      out.set(p.subarray(p.length - k), at - k);
      at -= k;
    }
    return out;
  }
}

/** Linear resample to 16 kHz (speech only, so linear is plenty). */
export function resample16k(a: Float32Array, from: number): Float32Array {
  if (from === RATE) return a;
  const ratio = from / RATE;
  const n = Math.floor(a.length / ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i * ratio, i0 = Math.floor(x), i1 = Math.min(i0 + 1, a.length - 1), f = x - i0;
    out[i] = a[i0] * (1 - f) + a[i1] * f;
  }
  return out;
}
