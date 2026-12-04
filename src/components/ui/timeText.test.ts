import { describe, expect, it } from 'vitest';
import { formatTyping, isBadTime, parseTime, stepTime } from './timeText.ts';

describe('parseTime', () => {
  it.each([['2330', '23:30'], ['730', '07:30'], ['715', '07:15'], ['7', '07:00'], ['23', '23:00'], ['0', '00:00'], ['23:30', '23:30'], ['23.30', '23:30'], ['7:5', '07:05'], ['7:', '07:00'], ['0000', '00:00'], [' 0730 ', '07:30']])('%s -> %s', (i, o) => expect(parseTime(i)).toBe(o));
  it.each(['', '25:00', '2500', '24', '1260', '12:60', '99', 'ab', '1:2:3', ':30', '12345'])('rejects %s', (i) => expect(parseTime(i)).toBeNull());
});

describe('formatTyping', () => {
  it.each([['', ''], ['2', '2'], ['23', '23'], ['233', '2:33'], ['2330', '23:30'], ['23305', '23:30'], ['23:3', '23:3'], ['2:330', '23:30'], ['23:30', '23:30'], ['23:305', '23:30'], ['23.30', '23:30'], ['7:15', '7:15'], ['ab2c3', '23']])('%s -> %s', (i, o) => expect(formatTyping(i)).toBe(o));
});

describe('isBadTime', () => {
  it('flags finished but impossible input only', () => {
    expect(isBadTime('25:00')).toBe(true);
    expect(isBadTime('2500')).toBe(true);
    expect(isBadTime('12:60')).toBe(true);
    expect(isBadTime('2')).toBe(false);
    expect(isBadTime('23:3')).toBe(false);
    expect(isBadTime('23:30')).toBe(false);
    expect(isBadTime('')).toBe(false);
  });
});

describe('stepTime', () => {
  it.each([['23:30', 1, '23:45'], ['23:45', 1, '00:00'], ['00:00', -1, '23:45'], ['07:15', -1, '07:00'], ['23:10', 1, '23:15'], ['23:10', -1, '23:00'], ['23:00', -1, '22:45']] as const)('%s %i -> %s', (v, d, o) => expect(stepTime(v, d)).toBe(o));
  it('a bad value starts from midnight', () => expect(stepTime('', 1)).toBe('00:15'));
});
