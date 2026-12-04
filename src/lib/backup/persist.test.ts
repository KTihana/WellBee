import { describe, expect, it } from 'vitest';
import { isSafariLike } from './persist.ts';

describe('isSafariLike', () => {
  it('Safari and iOS browsers yes, Chrome and Edge no', () => {
    expect(isSafariLike('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15')).toBe(true);
    expect(isSafariLike('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/120 Mobile/15E148 Safari/604.1')).toBe(true);
    expect(isSafariLike('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36')).toBe(false);
  });
});
