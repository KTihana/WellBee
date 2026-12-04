import markers from '../../data/dna/markers.json';
import { createHandler } from './engine.ts';
import type { DnaRequest } from './engine.ts';
import type { MarkerDb } from './types.ts';

/**
 * Web Worker shell around the pure engine. No network APIs are used here (CI-style test greps src/lib/dna for them).
 * Messages: { id, req: DnaRequest } -> { id, ok: true, result } | { id, ok: false, error: { name, code?, message } }.
 */
const scope = self as unknown as {
  onmessage: ((ev: MessageEvent<{ id: number; req: DnaRequest }>) => void) | null;
  postMessage(msg: unknown, transfer?: Transferable[]): void;
};
const handle = createHandler(markers as unknown as MarkerDb);

scope.onmessage = (ev) => {
  const { id, req } = ev.data;
  try {
    const { result, transfer } = handle(req);
    scope.postMessage({ id, ok: true, result }, transfer);
  } catch (e) {
    const err = e as { name?: string; code?: string; message?: string };
    scope.postMessage({ id, ok: false, error: { name: err.name ?? 'Error', code: err.code, message: err.message ?? 'DNA worker error' } });
  }
};
