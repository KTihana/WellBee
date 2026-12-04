import { startCapture, type Capture, type MicError } from './capture.ts';
import { Chunker } from './chunker.ts';
import { prepareVoice, transcribe, useVoice, type VoiceLang } from './engine.ts';

/** Listening session: mic -> chunker -> Whisper (one piece at a time, in order) -> onText. Raw audio lives in memory only. */
export interface Session { stop: () => Promise<void> }

export async function startDictation(opts: { lang: () => VoiceLang; onText: (t: string) => void; onBusy: (busy: boolean) => void; source?: MediaStream }): Promise<Session> {
  const chunker = new Chunker();
  let queue: Promise<void> = Promise.resolve();
  let inflight = 0;
  const run = (piece: Float32Array) => {
    inflight++; opts.onBusy(true);
    queue = queue.then(async () => {
      try { opts.onText(await transcribe(piece, opts.lang())); } catch { /* a missed piece is not worth a nag */ }
      if (--inflight === 0) opts.onBusy(false);
    });
  };
  const loadP = prepareVoice().catch(() => undefined);
  // Pieces wait for the model; audio is already being captured meanwhile.
  const ready = () => useVoice.getState().status === 'ready';
  let cap: Capture;
  try {
    cap = await startCapture((s) => { for (const p of chunker.push(s)) { void loadP.then(() => ready() && run(p)); } }, opts.source);
  } catch (e) { throw e as MicError; }
  return {
    stop: async () => {
      cap.stop();
      const last = chunker.flush();
      if (last) void loadP.then(() => ready() && run(last));
      await loadP; await queue;
    },
  };
}
