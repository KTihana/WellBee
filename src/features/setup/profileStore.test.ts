import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getMain = vi.fn();
const setMain = vi.fn();
vi.mock('../../lib/db/repos.ts', () => ({ repos: { profile: { getMain: (...a: unknown[]) => getMain(...a), setMain: (...a: unknown[]) => setMain(...a) } } }));
vi.mock('../../lib/db/session.ts', () => ({ session: { isUnlocked: () => true } }));

const { useProfile } = await import('./profileStore.ts');

describe('useProfile.load: a failed read is not "no profile"', () => {
  beforeEach(() => { vi.useFakeTimers(); getMain.mockReset(); setMain.mockReset(); useProfile.getState().reset(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('stays not loaded (no first-launch setup), writes nothing, and retries until the read works', async () => {
    const saved = { id: 'main', setupDoneAt: '2026-11-13T10:00:00.000Z', heightCm: 168 };
    getMain.mockRejectedValueOnce(new Error('DbReplacedError')).mockResolvedValueOnce(saved);
    await useProfile.getState().load();
    expect(useProfile.getState()).toMatchObject({ loaded: false, profile: null });
    expect(setMain).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(getMain).toHaveBeenCalledTimes(2);
    expect(useProfile.getState()).toMatchObject({ loaded: true, profile: saved });
    expect(setMain).not.toHaveBeenCalled();
  });

  it('a read that succeeds and finds nothing means setup (loaded, no profile)', async () => {
    getMain.mockResolvedValueOnce(undefined);
    await useProfile.getState().load();
    expect(useProfile.getState()).toMatchObject({ loaded: true, profile: null });
  });
});
