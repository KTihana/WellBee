import { useToast, type UndoHandle } from '../../lib/log';

/** The shared "removed" toast with Undo for things that are saved as a whole (a routine's step list): `restore` puts the previous state back. */
export function removedToast(message: string, restore: () => void): void {
  const expiresAt = Date.now() + 6000;
  let used = false;
  const undo: UndoHandle = { expiresAt, undo: async () => { if (used || Date.now() > expiresAt) return false; used = true; restore(); return true; } };
  useToast.getState().show(message, undo);
}
