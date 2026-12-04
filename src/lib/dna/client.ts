import { createHandler } from './engine.ts';
import type { DnaRequest, DnaResult } from './engine.ts';
import type { DnaProfile, MarkerDb, ParseSummary, ProfileCtx } from './types.ts';

/** Promise API over the DNA worker. Falls back to running the same code in-process where Web Workers are unavailable. */
export interface DnaClient {
  info(): Promise<{ engine: string; markerDb: string }>;
  /** raw file bytes (csv/txt/vcf/zip/gz) -> packed genotypes + counts */
  parse(data: Uint8Array): Promise<{ packed: Uint8Array; summary: ParseSummary }>;
  profile(packed: Uint8Array, ctx: ProfileCtx): Promise<DnaProfile>;
  terminate(): void;
}

export class DnaWorkerError extends Error {
  readonly code?: string;
  constructor(name: string, message: string, code?: string) { super(message); this.name = name; this.code = code; }
}

type Pending = { resolve: (r: DnaResult) => void; reject: (e: Error) => void };

function wrap(send: (req: DnaRequest, transfer: Transferable[]) => Promise<DnaResult>, close: () => void): DnaClient {
  const expect = async <T extends DnaResult['type']>(req: DnaRequest, type: T, transfer: Transferable[] = []): Promise<Extract<DnaResult, { type: T }>> => {
    const r = await send(req, transfer);
    if (r.type !== type) throw new Error('Unexpected DNA worker reply');
    return r as Extract<DnaResult, { type: T }>;
  };
  return {
    async info() { const r = await expect({ type: 'info' }, 'info'); return { engine: r.engine, markerDb: r.markerDb }; },
    async parse(data) {
      const copy = data.slice(); // the worker takes ownership of the buffer; keep the caller's bytes intact
      const r = await expect({ type: 'parse', data: copy }, 'parse', [copy.buffer]);
      return { packed: r.packed, summary: r.summary };
    },
    async profile(packed, ctx) { return (await expect({ type: 'profile', packed, ctx }, 'profile')).profile; },
    terminate: close,
  };
}

export function createWorkerClient(): DnaClient {
  const worker = new Worker(new URL('./dna.worker.ts', import.meta.url), { type: 'module' });
  const pending = new Map<number, Pending>();
  let seq = 0;
  worker.onmessage = (ev: MessageEvent<{ id: number; ok: boolean; result?: DnaResult; error?: { name: string; message: string; code?: string } }>) => {
    const p = pending.get(ev.data.id);
    if (!p) return;
    pending.delete(ev.data.id);
    if (ev.data.ok) p.resolve(ev.data.result as DnaResult);
    else p.reject(new DnaWorkerError(ev.data.error?.name ?? 'Error', ev.data.error?.message ?? 'DNA worker error', ev.data.error?.code));
  };
  worker.onerror = (ev) => {
    for (const p of pending.values()) p.reject(new Error(ev.message || 'DNA worker crashed'));
    pending.clear();
  };
  return wrap((req, transfer) => new Promise<DnaResult>((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, req }, transfer);
  }), () => worker.terminate());
}

/** In-process client over an explicit marker DB (tests, tools). */
export function createInlineClient(db: MarkerDb): DnaClient {
  const handle = createHandler(db);
  return wrap(async (req) => handle(req).result, () => {});
}

let shared: DnaClient | null = null;
/** App-wide client: a Worker when available, else the in-process engine with the marker DB loaded lazily. */
export function getDnaClient(): DnaClient {
  if (shared) return shared;
  if (typeof Worker !== 'undefined') shared = createWorkerClient();
  else {
    let inner: Promise<DnaClient> | null = null;
    const load = () => (inner ??= import('../../data/dna/markers.json').then((m) => createInlineClient(m.default as unknown as MarkerDb)));
    shared = {
      info: async () => (await load()).info(),
      parse: async (d) => (await load()).parse(d),
      profile: async (p, c) => (await load()).profile(p, c),
      terminate() {},
    };
  }
  return shared;
}
