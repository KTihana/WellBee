import { create } from 'zustand';
import type { CalmKind } from '../../lib/db/entities.ts';
import type { PatternId } from './engine.ts';

/** Open state of the calm sheet. `kind` (and for breathing `pattern`) preselect an option (search / nudge); otherwise the last used one is preselected. */
export const useCalmUi = create<{ open: boolean; kind?: CalmKind; pattern?: PatternId; date?: string; show: (kind?: CalmKind, pattern?: PatternId, date?: string) => void; hide: () => void }>()((set) => ({
  open: false, kind: undefined, pattern: undefined, date: undefined,
  show: (kind, pattern, date) => set({ open: true, kind, pattern, date }),
  hide: () => set({ open: false, kind: undefined, pattern: undefined, date: undefined }),
}));
