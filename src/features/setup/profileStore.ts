import { create } from 'zustand';
import type { Profile } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { plaintextDev } from '../../lib/db/repo.ts';
import { session } from '../../lib/db/session.ts';
import { DEFAULT_PROFILE } from '../../lib/profile.ts';
import { useSettings } from '../../store/settings';

export { DEFAULT_PROFILE }; // smart defaults live in lib/profile.ts (sync merges profiles with them)

interface ProfileStore {
  loaded: boolean;
  profile: Profile | null;
  load: () => Promise<void>;
  save: (patch: Partial<Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<Profile>;
  reset: () => void;
}

export const useProfile = create<ProfileStore>()((set, get) => ({
  loaded: false,
  profile: null,
  async load() {
    if (!session.isUnlocked() && !plaintextDev()) return; // plain-http dev stores unencrypted: the profile still loads, so pages that wait for it draw
    // A read that FAILS is not "no profile": showing first-launch setup then would make her data look gone, and finishing it would write
    // defaults over her profile. Stay "not loaded" and try again shortly; only a read that succeeds and finds nothing means setup.
    let p: Profile | undefined;
    try { p = await repos.profile.getMain(); } catch (e) {
      console.error('profile: could not be read, trying again', e);
      setTimeout(() => { if (!get().loaded) void get().load(); }, 2000);
      return;
    }
    set({ profile: p ?? null, loaded: true });
  },
  async save(patch) {
    // Always start from what is stored now (another device may have changed it via sync); a stale in-memory copy must never be written back.
    const cur = (await repos.profile.getMain().catch(() => undefined)) ?? get().profile;
    const next = await repos.profile.setMain({ ...DEFAULT_PROFILE, ...(cur ?? {}), ...patch, createdAt: cur?.createdAt } as never);
    if (patch.pregnancyMode) useSettings.getState().setPregnancy(patch.pregnancyMode);
    set({ profile: next, loaded: true });
    return next;
  },
  reset: () => set({ loaded: false, profile: null }),
}));

/**
 * askOnce: ask a question the first time a feature needs it, never again.
 *   const q = useAskOnce('sleepTimes');  if (q.pending) return <AskCard topic="sleep" askKey="sleepTimes" />
 * `answer(patch)` stores the answer and marks the key answered; `dismiss()` marks it dismissed ("Not now" never nags again).
 */
export function useAskOnce(key: string) {
  const { loaded, profile, save } = useProfile();
  const pending = loaded && !profile?.asked?.[key];
  const mark = (status: 'answered' | 'dismissed', patch: Partial<Profile> = {}) =>
    save({ ...patch, asked: { ...(profile?.asked ?? {}), [key]: status } });
  return { pending, answer: (patch: Partial<Profile>) => mark('answered', patch), dismiss: () => mark('dismissed') };
}
