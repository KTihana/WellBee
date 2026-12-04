import { describe, expect, it } from 'vitest';
import { normalizeOverlays, toggleOverlay } from './overlays.ts';

describe('calendar overlays are mutually exclusive', () => {
  it('turning one on turns the other off', () => {
    expect(toggleOverlay({ mood: true, cycle: false }, 'cycle')).toEqual({ mood: false, cycle: true });
    expect(toggleOverlay({ mood: false, cycle: true }, 'mood')).toEqual({ mood: true, cycle: false });
  });
  it('turning one off leaves both off', () => {
    expect(toggleOverlay({ mood: false, cycle: true }, 'cycle')).toEqual({ mood: false, cycle: false });
  });
  it('remembered "both on" keeps Mood only', () => {
    expect(normalizeOverlays({ mood: true, cycle: true })).toEqual({ mood: true, cycle: false });
    expect(normalizeOverlays({ mood: false, cycle: true })).toEqual({ mood: false, cycle: true });
  });
});
