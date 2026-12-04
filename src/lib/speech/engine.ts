import { create } from 'zustand';

/**
 * On-device speech to text (Whisper small, int8, in a Web Worker). Audio never leaves the device: the model is served from our own
 * origin (/models, `npm run models:fetch`), cached by the browser after the first download, and nothing is uploaded. docs/speech.md.
 */
export type VoiceLang = 'en' | 'hr';
export type VoiceStatus = 'idle' | 'loading' | 'ready' | 'error';
interface VoiceState { status: VoiceStatus; progress: number; error?: 'missing' | 'failed' }
export const useVoice = create<VoiceState>(() => ({ status: 'idle', progress: 0 }));

export interface WebSpeechResultEvent {
  resultIndex?: number;
  results: ArrayLike<{ isFinal?: boolean; 0?: { transcript?: string } }>;
}

export interface WebSpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: WebSpeechResultEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function hasNativeSpeech(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { WellBeeNative?: { startSpeech?: (locale: string) => void } };
  return typeof w.WellBeeNative?.startSpeech === 'function';
}

export function getWebSpeechCtor(): (new () => WebSpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognitionLike;
    webkitSpeechRecognition?: new () => WebSpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const FLAG = 'wellbee-voice-ready';
/** True when the model was loaded on this device before (so the first tap can start listening straight away). */
export function voiceCached(): boolean {
  if (hasNativeSpeech() || getWebSpeechCtor()) return true;
  try { return localStorage.getItem(FLAG) === '1'; } catch { return false; }
}
export function voiceSupported(): boolean {
  if (hasNativeSpeech() || getWebSpeechCtor()) return true;
  return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

let worker: Worker | null = null;
let loading: Promise<void> | null = null;
let seq = 0;
const pending = new Map<number, { ok: (t: string) => void; fail: (e: Error) => void }>();

function spawn(): Worker {
  const w = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (ev: MessageEvent) => {
    const m = ev.data as { type: string; pct?: number; id?: number; text?: string; why?: string; reason?: 'missing' | 'failed' };
    if (m.type === 'progress') useVoice.setState((s) => ({ progress: Math.max(s.progress, m.pct ?? 0) }));
    else if (m.type === 'result' && m.id != null) { pending.get(m.id)?.ok(m.text ?? ''); pending.delete(m.id); }
    else if (m.type === 'fail' && m.id != null) { pending.get(m.id)?.fail(new Error(m.why || 'transcribe')); pending.delete(m.id); }
  };
  return w;
}

/** Start loading (downloading the first time). Safe to call again: one load at a time. */
export function prepareVoice(): Promise<void> {
  if (useVoice.getState().status === 'ready') return Promise.resolve();
  if (loading) return loading;
  useVoice.setState({ status: 'loading', progress: 0, error: undefined });
  worker ??= spawn();
  const w = worker;
  loading = new Promise<void>((resolve, reject) => {
    const prev = w.onmessage!;
    w.onmessage = (ev: MessageEvent) => {
      const m = ev.data as { type: string; reason?: 'missing' | 'failed' };
      if (m.type === 'ready') { w.onmessage = prev; resolve(); }
      else if (m.type === 'error') { w.onmessage = prev; reject(Object.assign(new Error('load'), { reason: m.reason })); }
      else prev.call(w, ev);
    };
    w.postMessage({ type: 'load', origin: location.origin });
  }).then(() => {
    try { localStorage.setItem(FLAG, '1'); } catch { /* private mode: just reloads from cache next time */ }
    useVoice.setState({ status: 'ready', progress: 100 });
  }, (e: Error & { reason?: 'missing' | 'failed' }) => {
    worker?.terminate(); worker = null; loading = null;
    useVoice.setState({ status: 'error', error: e.reason ?? 'failed' });
    throw e;
  });
  return loading;
}

/** Transcribe one piece of 16 kHz mono audio. The samples are transferred to the worker and gone afterwards. */
export function transcribe(audio: Float32Array, lang: VoiceLang): Promise<string> {
  if (!worker) return Promise.reject(new Error('not loaded'));
  const id = ++seq;
  return new Promise((ok, fail) => { pending.set(id, { ok, fail }); worker!.postMessage({ type: 'run', id, audio, lang }, [audio.buffer]); });
}
