import { create } from 'zustand';
import type { UndoHandle } from './service.ts';

export const TOAST_MS = 3000;

export interface ToastItem { id: number; message: string; undo?: UndoHandle; actionLabel?: string }
interface ToastState { toast: ToastItem | null; show: (message: string, undo?: UndoHandle) => void; dismiss: () => void }

let seq = 0;
/** One global toast at a time (a new one replaces the old). Rendered by <ToastHost/> in the app shell. */
export const useToast = create<ToastState>()((set) => ({
  toast: null,
  show: (message, undo) => set({ toast: { id: ++seq, message, undo } }),
  dismiss: () => set({ toast: null }),
}));
