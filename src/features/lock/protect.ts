import { create } from 'zustand';
import { useLock } from './lockStore.ts';
import type { PinOffResult } from './lockStore.ts';

/**
 * "Protect this action": sensitive actions (adding, replacing or removing DNA) re-ask for the app PIN, using the same PIN check,
 * keypad and attempt limits as the lock screen. No separate password: the PIN is the one that unlocks the data key.
 *
 * EXTENSION POINT (Android): the native build registers a fingerprint confirmer with `setConfirmer()`, built on the
 * `BiometricProvider` in lib/crypto/lock.ts. When it is available and confirms, the PIN sheet is skipped; if it is unavailable
 * or declined, the PIN sheet is the fallback. Nothing else in the app changes.
 */
export interface Confirmer {
  isAvailable(): Promise<boolean>;
  /** Show the platform prompt; true only when the user was verified. */
  confirm(): Promise<boolean>;
}

let confirmer: Confirmer | null = null;
export function setConfirmer(c: Confirmer | null): void { confirmer = c; }

/** What the PIN is for: the sheet title names the action. */
export type ProtectReason = 'add' | 'replace' | 'remove' | 'turnOff';

interface ProtectState { open: boolean; reason: ProtectReason }
export const useProtect = create<ProtectState>()(() => ({ open: false, reason: 'add' }));

let waiting: ((ok: boolean) => void) | null = null;
let action: ((pin: string) => Promise<PinOffResult>) | null = null; // custom PIN check (turning "Ask for PIN" off needs the PIN itself)

/** Resolves true once the user is verified (fingerprint or PIN), false when they cancel. */
export async function requestProtection(reason: ProtectReason = 'add'): Promise<boolean> {
  if (!useLock.getState().askPin) return true; // "Ask for PIN" is off: the app is already open on this device, nothing to confirm
  try { if (confirmer && (await confirmer.isAvailable()) && (await confirmer.confirm())) return true; } catch { /* fall back to the PIN */ }
  waiting?.(false); action = null; // a second request replaces the first
  return new Promise<boolean>((resolve) => { waiting = resolve; useProtect.setState({ open: true, reason }); });
}

/** Same sheet, but the entered PIN goes to `check` (e.g. `turnOffPin`) instead of a plain verify. True once `check` returned 'ok'. */
export function requestPinFor(reason: ProtectReason, check: (pin: string) => Promise<PinOffResult>): Promise<boolean> {
  waiting?.(false);
  action = check;
  return new Promise<boolean>((resolve) => { waiting = resolve; useProtect.setState({ open: true, reason }); });
}

/** Called by the PIN sheet. 'ok' closes it and releases the waiting action; 'wrong' / 'backoff' keep it open. */
export async function answerProtection(pin: string): Promise<PinOffResult> {
  const r = await (action ?? useLock.getState().verifyPin)(pin);
  if (r === 'ok') { const w = waiting; waiting = null; action = null; useProtect.setState({ open: false }); w?.(true); }
  return r;
}

export function cancelProtection(): void {
  const w = waiting; waiting = null; action = null; useProtect.setState({ open: false }); w?.(false);
}
