import { parseRawDna } from './formats.ts';
import { PackedGenotypes } from './packed.ts';
import { ENGINE_VERSION, buildDnaProfile } from './profile.ts';
import type { DnaProfile, MarkerDb, ParseSummary, ProfileCtx } from './types.ts';

/**
 * Request/response core shared by the Web Worker (dna.worker.ts) and the in-process fallback (tests, no-Worker hosts).
 * Pure: no DOM, no network, no storage. Errors carry codes/messages only, never genotypes.
 */
export type DnaRequest =
  | { type: 'info' }
  | { type: 'parse'; data: Uint8Array }
  | { type: 'profile'; packed: Uint8Array; ctx: ProfileCtx };

export type DnaResult =
  | { type: 'info'; engine: string; markerDb: string }
  | { type: 'parse'; packed: Uint8Array<ArrayBuffer>; summary: ParseSummary }
  | { type: 'profile'; profile: DnaProfile };

export function createHandler(db: MarkerDb): (req: DnaRequest) => { result: DnaResult; transfer: ArrayBuffer[] } {
  return (req) => {
    switch (req.type) {
      case 'info': return { result: { type: 'info', engine: ENGINE_VERSION, markerDb: db.meta.version }, transfer: [] };
      case 'parse': {
        const { packed, summary } = parseRawDna(req.data);
        return { result: { type: 'parse', packed, summary }, transfer: [packed.buffer] };
      }
      case 'profile': {
        const profile = buildDnaProfile(PackedGenotypes.fromBytes(req.packed), db, req.ctx);
        return { result: { type: 'profile', profile }, transfer: [] };
      }
    }
  };
}
