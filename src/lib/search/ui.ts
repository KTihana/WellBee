import { create } from 'zustand';

/** Open/close state of the global search sheet (phone: full screen; desktop: command palette). */
export const useSearchUi = create<{ open: boolean; setOpen: (v: boolean) => void }>()((set) => ({ open: false, setOpen: (open) => set({ open }) }));
