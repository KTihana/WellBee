import { describe, expect, it } from 'vitest';
import { dreamWriteLink, showDreamPrompt } from './dreamPromptLogic.ts';

describe('showDreamPrompt', () => {
  it('shows when nothing is saved and not dismissed', () => expect(showDreamPrompt('2026-11-09', [], null)).toBe(true));
  it('shows with only older dreams or an older dismissal', () => expect(showDreamPrompt('2026-11-09', [{ date: '2026-11-08' }], '2026-11-08')).toBe(true));
  it('hides after No today', () => expect(showDreamPrompt('2026-11-09', [], '2026-11-09')).toBe(false));
  it('hides when a dream is saved for today', () => expect(showDreamPrompt('2026-11-09', [{ date: '2026-11-09' }], null)).toBe(false));
  it('ignores a removed dream', () => expect(showDreamPrompt('2026-11-09', [{ date: '2026-11-09', deletedAt: 'x' }], null)).toBe(true));
});
describe('dreamWriteLink', () => { it('selects the night and asks to write', () => expect(dreamWriteLink('2026-11-09')).toBe('/sleep/dreams?date=2026-11-09&write=1')); });
