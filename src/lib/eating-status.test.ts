import { describe, expect, it } from 'vitest';
import { appliedWindow, eatingStatus, leftParts } from './eating-status.ts';

const rec = { start: '08:30', end: '20:00' };
const at = (h: number, m = 0) => h * 60 + m;

describe('appliedWindow', () => {
  it('is null until applied or without a recommendation', () => {
    expect(appliedWindow(rec, { on: false })).toBeNull();
    expect(appliedWindow(null, { on: true })).toBeNull();
  });
  it('follows the recommendation, edited times win per side', () => {
    expect(appliedWindow(rec, { on: true })).toEqual(rec);
    expect(appliedWindow({ start: '09:00', end: '19:30' }, { on: true })).toEqual({ start: '09:00', end: '19:30' });
    expect(appliedWindow(rec, { on: true, end: '19:00' })).toEqual({ start: '08:30', end: '19:00' });
    expect(appliedWindow(rec, { on: true, start: '10:00' })).toEqual({ start: '10:00', end: '20:00' });
  });
});

describe('eatingStatus', () => {
  it('is null without a window or with an empty one', () => {
    expect(eatingStatus(null, at(12))).toBeNull();
    expect(eatingStatus({ start: '08:00', end: '08:00' }, at(12))).toBeNull();
  });
  it('eating inside the window, with the time left to its end', () => {
    expect(eatingStatus(rec, at(12))).toEqual({ state: 'eating', until: '20:00', leftMin: 480 });
    expect(eatingStatus(rec, at(8, 30))).toEqual({ state: 'eating', until: '20:00', leftMin: 690 });
    expect(eatingStatus(rec, at(19, 59))).toEqual({ state: 'eating', until: '20:00', leftMin: 1 });
  });
  it('not eating from the end, with the time left to the start (evening, night, before waking)', () => {
    expect(eatingStatus(rec, at(20))).toEqual({ state: 'not', until: '08:30', leftMin: 750 });
    expect(eatingStatus(rec, at(22))).toEqual({ state: 'not', until: '08:30', leftMin: 630 });
    expect(eatingStatus(rec, at(0))).toEqual({ state: 'not', until: '08:30', leftMin: 510 });
    expect(eatingStatus(rec, at(8, 29))).toEqual({ state: 'not', until: '08:30', leftMin: 1 });
  });
  it('a window across midnight', () => {
    const w = { start: '18:00', end: '02:00' };
    expect(eatingStatus(w, at(23))).toEqual({ state: 'eating', until: '02:00', leftMin: 180 });
    expect(eatingStatus(w, at(1))).toEqual({ state: 'eating', until: '02:00', leftMin: 60 });
    expect(eatingStatus(w, at(2))).toEqual({ state: 'not', until: '18:00', leftMin: 960 });
    expect(eatingStatus(w, at(12))).toEqual({ state: 'not', until: '18:00', leftMin: 360 });
    expect(eatingStatus(w, at(18))).toEqual({ state: 'eating', until: '02:00', leftMin: 480 });
  });
});

describe('leftParts', () => {
  it('rounds to 10 min, whole minutes in the last 10', () => {
    expect(leftParts(200)).toEqual({ h: 3, min: 20 });
    expect(leftParts(203)).toEqual({ h: 3, min: 20 });
    expect(leftParts(207)).toEqual({ h: 3, min: 30 });
    expect(leftParts(570)).toEqual({ h: 9, min: 30 });
    expect(leftParts(60)).toEqual({ h: 1, min: 0 });
    expect(leftParts(42)).toEqual({ h: 0, min: 40 });
    expect(leftParts(10)).toEqual({ h: 0, min: 10 });
    expect(leftParts(7)).toEqual({ h: 0, min: 7 });
    expect(leftParts(1)).toEqual({ h: 0, min: 1 });
  });
});
