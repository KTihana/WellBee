import { describe, expect, it } from 'vitest';
import { checkinFirst, dreamAnswer } from './checkinLogic.ts';

const at = (h: number, m = 0) => new Date(2026, 10, 10, h, m);
describe('checkinFirst', () => {
  it('is true until 10:59 and false from 11:00', () => {
    expect(checkinFirst(at(5))).toBe(true);
    expect(checkinFirst(at(10, 59))).toBe(true);
    expect(checkinFirst(at(11))).toBe(false);
    expect(checkinFirst(at(20))).toBe(false);
  });
});
describe('dreamAnswer', () => {
  it('yes wins over no', () => { expect(dreamAnswer(true, true)).toBe('yes'); });
  it('no after dismissal, empty otherwise', () => { expect(dreamAnswer(false, true)).toBe('no'); expect(dreamAnswer(false, false)).toBe(''); });
});
