import { resample16k } from './chunker.ts';

/** Microphone to 16 kHz mono pieces, in memory only (nothing is recorded to a file, nothing is stored). */
export type MicError = 'denied' | 'unavailable';
export interface Capture { stop: () => void }

const WORKLET = `class P extends AudioWorkletProcessor { process(i){ const c=i[0]&&i[0][0]; if(c) this.port.postMessage(c.slice(0)); return true; } } registerProcessor('wb-pcm', P);`;

/** Asks for the microphone now (never earlier). Rejects with a MicError. `source` lets tests feed a prepared stream. */
export async function startCapture(onSamples: (a: Float32Array) => void, source?: MediaStream): Promise<Capture> {
  let stream: MediaStream;
  try {
    stream = source ?? await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    throw ((e as DOMException)?.name === 'NotAllowedError' || (e as DOMException)?.name === 'SecurityError' ? 'denied' : 'unavailable') satisfies MicError;
  }
  try {
    const ctx = new AudioContext();
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const src = ctx.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(ctx, 'wb-pcm');
    node.port.onmessage = (e: MessageEvent<Float32Array>) => onSamples(resample16k(e.data, ctx.sampleRate));
    const mute = ctx.createGain(); mute.gain.value = 0;
    src.connect(node); node.connect(mute); mute.connect(ctx.destination);
    return { stop: () => { node.port.onmessage = null; src.disconnect(); stream.getTracks().forEach((t) => t.stop()); void ctx.close(); } };
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    throw 'unavailable' satisfies MicError;
  }
}
