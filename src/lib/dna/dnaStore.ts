import { create } from 'zustand';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { getDnaClient } from './client.ts';
import { packageDeclined, setPackageDeclined } from './dnaPrefs.ts';
import { canStoreDna, DnaInsecureError, importDnaBytes, MAX_DNA_FILE_BYTES, removeDnaData } from './importDna.ts';
import type { ImportStage } from './importDna.ts';
import { fetchBundledPackage, installPackage, loadProfile, needsInstall, peekBundledHeader } from './provision.ts';
import { DnaParseError } from './types.ts';
import type { DnaProfile, ParseSummary, PregnancyMode, Sex } from './types.ts';

/**
 * Client state for the built-in DNA package and the profile.
 *   provision: idle -> checking -> (none | done | needs-pin) -> working -> (done | wrong-pin | error)
 * No genotypes live here: only the derived DnaProfile (the profile can be recomputed from the encrypted blob at any time).
 * `reset()` runs on lock so nothing decrypted outlives the session.
 */
export type ProvisionStatus = 'idle' | 'checking' | 'none' | 'done' | 'needs-pin' | 'working' | 'wrong-pin' | 'skipped' | 'error';
export type ProfileStatus = 'idle' | 'loading' | 'none' | 'ready' | 'error';

/** In-app import state. Counts only: never genotypes. `markers` = markers the file could answer (from the computed profile). */
export type ImportStatus =
  | { phase: 'idle' }
  | { phase: 'working'; stage: ImportStage }
  | { phase: 'done'; summary: ParseSummary; markers?: number }
  | { phase: 'error'; reason: 'insecure' | 'unreadable' | 'too-large' | 'failed' };

interface DnaState {
  import: ImportStatus;
  /** pick a file -> parse on device -> store encrypted with the app key. Refused unless encryption is active. */
  importFile: (file: File, ctx: { pregnancyMode: PregnancyMode }) => Promise<void>;
  /** call before opening the file picker: false (and an 'insecure' error) when encryption is not active, so nothing is ever read */
  startImport: () => boolean;
  dismissImport: () => void;
  /** delete the stored DNA for good (not undoable) */
  removeDna: () => Promise<void>;
  provision: ProvisionStatus;
  profileStatus: ProfileStatus;
  profile: DnaProfile | null;
  error: string | null;
  /** first-unlock check; `appPin` (the PIN just typed to unlock) is tried silently first, then the user is asked once */
  startProvisioning: (appPin?: string) => Promise<void>;
  submitProvisioningPin: (pin: string) => Promise<void>;
  skipProvisioning: () => void;
  refreshProfile: (ctx: { pregnancyMode: PregnancyMode; sex?: Sex }) => Promise<void>;
  reset: () => void;
}

let pending: Uint8Array | null = null; // the fetched package while waiting for the PIN (ciphertext only)
let epoch = 0;                          // bumps on reset so late async results from a previous session are dropped

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Unknown error');

export const useDna = create<DnaState>()((set, get) => ({
  provision: 'idle', profileStatus: 'idle', profile: null, error: null, import: { phase: 'idle' },

  async importFile(file, ctx) {
    if (!canStoreDna()) { set({ import: { phase: 'error', reason: 'insecure' } }); return; }
    const mine = epoch;
    if (file.size > MAX_DNA_FILE_BYTES) { set({ import: { phase: 'error', reason: 'too-large' } }); return; }
    set({ import: { phase: 'working', stage: 'reading' } });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const r = await importDnaBytes(getDnaClient(), bytes, (stage) => { if (mine === epoch) set({ import: { phase: 'working', stage } }); });
      if (mine !== epoch) return;
      set({ provision: 'done', profile: null, profileStatus: 'idle' }); // the profile cache was cleared: DNA tab and engine recompute
      await get().refreshProfile(ctx);
      const markers = get().profile?.diagnostics.markersCalled;
      if (mine === epoch) set({ import: { phase: 'done', summary: r.summary, markers } });
    } catch (e) {
      if (mine !== epoch) return;
      set({ import: { phase: 'error', reason: e instanceof DnaInsecureError ? 'insecure' : e instanceof DnaParseError ? 'unreadable' : 'failed' } });
    }
  },
  startImport() {
    if (canStoreDna()) { set({ import: { phase: 'idle' } }); return true; }
    set({ import: { phase: 'error', reason: 'insecure' } });
    return false;
  },
  dismissImport() { set({ import: { phase: 'idle' } }); },
  async removeDna() {
    await removeDnaData();
    set({ provision: 'skipped', profile: null, profileStatus: 'none', import: { phase: 'idle' } });
  },

  async startProvisioning(appPin) {
    if (!session.isUnlocked()) return;
    if (packageDeclined()) { set({ provision: (await repos.dnaGenotypes.getMain()) ? 'done' : 'skipped' }); return; } // "Not now" is permanent
    const mine = epoch;
    set({ provision: 'checking', error: null });
    try {
      const header = await peekBundledHeader();
      if (mine !== epoch) return;
      if (!header) { set({ provision: (await repos.dnaGenotypes.getMain()) ? 'done' : 'none' }); return; }
      if (!(await needsInstall(header))) { set({ provision: 'done' }); return; }
      const bytes = await fetchBundledPackage();
      if (mine !== epoch) return;
      if (!bytes) { set({ provision: 'error', error: 'The bundled DNA package could not be read.' }); return; }
      pending = bytes;
      if (appPin) {
        set({ provision: 'working' });
        if ((await installPackage(bytes, appPin)) === 'ok') { pending = null; if (mine === epoch) set({ provision: 'done' }); return; }
      }
      if (mine === epoch) set({ provision: 'needs-pin' });
    } catch (e) { if (mine === epoch) set({ provision: 'error', error: msg(e) }); }
  },

  async submitProvisioningPin(pin) {
    if (!pending || !session.isUnlocked()) return;
    const mine = epoch;
    set({ provision: 'working', error: null });
    try {
      if ((await installPackage(pending, pin)) === 'ok') { pending = null; if (mine === epoch) { set({ provision: 'done', profile: null, profileStatus: 'idle' }); } return; }
      if (mine === epoch) set({ provision: 'wrong-pin' });
    } catch (e) { if (mine === epoch) set({ provision: 'error', error: msg(e) }); }
  },

  skipProvisioning() { pending = null; setPackageDeclined(true); set({ provision: 'skipped' }); },

  async refreshProfile(ctx) {
    if (!session.isUnlocked()) return;
    const mine = epoch;
    set({ profileStatus: 'loading', error: null });
    try {
      let sex: Sex = ctx.sex ?? 'unknown';
      if (!ctx.sex) sex = (await repos.settings.getMain())?.profile?.sex ?? 'female'; // single-user app: female unless Settings says otherwise
      const profile = await loadProfile(getDnaClient(), { pregnancyMode: ctx.pregnancyMode, sex });
      if (mine !== epoch) return;
      set(profile ? { profile, profileStatus: 'ready' } : { profile: null, profileStatus: 'none' });
    } catch (e) { if (mine === epoch) set({ profileStatus: 'error', error: msg(e) }); }
  },

  reset() { epoch++; pending = null; set({ provision: 'idle', profileStatus: 'idle', profile: null, error: null, import: { phase: 'idle' } }); },
}));
