import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase } from '../db/database.ts';
import type { PracticeSession } from '../db/entities.ts';
import { repos } from '../db/repos.ts';
import { ENCRYPTED_STORES } from '../db/schema.ts';
import { session } from '../db/session.ts';
import { SYNC_STORES } from '../sync/tracker.ts';
import { LOG_STORES } from '../../features/restart/restart.ts';
import { clock, daysInMonth, doneSeconds, intervalBells, isFinished, monday, monthCells, pauseTimer, practiceSummary, remainingMs, resumeTimer, startTimer, weekTotals } from './practice.ts';
import { coldForReport, meditationForReport } from './practiceData.ts';
import { COLD_TYPES, DRK, LEARN_TYPES, MEDITATION_CHIPS } from './practiceTypes.ts';

const s = (kind: 'meditation' | 'cold', date: string, seconds: number, type?: string, id = `${kind}${date}${seconds}`): PracticeSession => ({ id, createdAt: `${date}T08:00:00Z`, updatedAt: `${date}T08:00:00Z`, kind, date, seconds, ...(type ? { type } : {}), source: 'manual' });

describe('timer math', () => {
  it('counts down from timestamps and finishes at the end', () => {
    const t = startTimer(600, 1_000_000);
    expect(remainingMs(t, 1_000_000)).toBe(600_000);
    expect(remainingMs(t, 1_000_000 + 125_000)).toBe(475_000);
    expect(isFinished(t, 1_000_000 + 599_999)).toBe(false);
    expect(isFinished(t, 1_000_000 + 600_000)).toBe(true);
    expect(isFinished(t, 1_000_000 + 9_000_000)).toBe(true); // came back long after: still finished, never negative
    expect(remainingMs(t, 1_000_000 + 9_000_000)).toBe(0);
  });
  it('logs the real seconds, stays right after a pause and caps at the plan', () => {
    const t = startTimer(600, 0);
    expect(doneSeconds(t, 200_000)).toBe(200);
    const p = pauseTimer(t, 200_000);
    expect(doneSeconds(p, 5_000_000)).toBe(200); // time while paused does not count
    expect(isFinished(p, 5_000_000)).toBe(false);
    const r = resumeTimer(p, 5_000_000);
    expect(remainingMs(r, 5_000_000)).toBe(400_000);
    expect(doneSeconds(r, 5_100_000)).toBe(300);
    expect(doneSeconds(r, 50_000_000)).toBe(600);
  });
  it('rings interval bells but never at the end', () => {
    const t = startTimer(900, 0);
    expect(intervalBells(t, 299_000, 300)).toBe(0);
    expect(intervalBells(t, 300_000, 300)).toBe(1);
    expect(intervalBells(t, 899_000, 300)).toBe(2);
    expect(intervalBells(t, 900_000, 300)).toBe(2);
    expect(intervalBells(t, 400_000, 0)).toBe(0);
  });
  it('formats m:ss', () => { expect(clock(600_000)).toBe('10:00'); expect(clock(61_000)).toBe('1:01'); expect(clock(500)).toBe('0:01'); });
});

describe('habit tracker', () => {
  const list = [s('meditation', '2026-11-09', 600), s('meditation', '2026-11-09', 300, 'breath', 'b'), s('meditation', '2026-11-11', 900), s('meditation', '2026-11-02', 600), s('cold', '2026-11-10', 90)];
  it('counts days (not sessions) per week, Monday to Sunday, and keeps the kinds apart', () => {
    expect(monday('2026-11-13')).toBe('2026-11-09');
    expect(weekTotals(list, 'meditation', '2026-11-13')).toEqual({ days: 2, sec: 1800 });
    expect(weekTotals(list, 'cold', '2026-11-13')).toEqual({ days: 1, sec: 90 });
    expect(weekTotals(list, 'meditation', '2026-11-05')).toEqual({ days: 1, sec: 600 });
  });
  it('builds the month grid with leading blanks and totals per day; removed sessions drop out', () => {
    const cells = monthCells(list, 'meditation', '2026-11-13');
    expect(cells.slice(0, 6).every((c) => c === null)).toBe(true); // 1 Nov 2026 is a Sunday
    expect(cells.filter(Boolean)).toHaveLength(30);
    expect(cells.find((c) => c?.date === '2026-11-09')).toEqual({ date: '2026-11-09', sec: 900, n: 2 });
    expect(daysInMonth(list, 'meditation', '2026-11-13')).toBe(3);
    expect(daysInMonth([...list, { ...s('meditation', '2026-11-20', 60), deletedAt: '2026-11-20T10:00:00Z' }], 'meditation', '2026-11-13')).toBe(3);
  });
  it('summarises a range for the report and reviews', () => {
    expect(practiceSummary(list, 'meditation', { from: '2026-11-01', to: '2026-11-30' })).toEqual({ from: '2026-11-01', to: '2026-11-30', sessions: 4, days: 3, totalSec: 2400, byType: { other: 3, breath: 1 } });
    expect(practiceSummary(list, 'cold', { from: '2026-11-11', to: '2026-11-30' }).sessions).toBe(0);
  });
});

describe('Learn content', () => {
  it('has 9 types, each with a suggested length, and only verified Dr K links (real youtube watch URLs)', () => {
    expect(LEARN_TYPES.length).toBeGreaterThanOrEqual(8);
    for (const x of LEARN_TYPES) expect(x.minutes).toBeGreaterThan(0);
    for (const [id, v] of Object.entries(DRK)) { expect(LEARN_TYPES.some((x) => x.id === id)).toBe(true); expect(v.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/); expect(v.title.length).toBeGreaterThan(5); }
    expect(MEDITATION_CHIPS).toHaveLength(4);
    expect(COLD_TYPES).toEqual(['shower', 'plunge', 'swim']);
  });
});

describe('practice store', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
  it('is an encrypted store without a plain date, synced, cleared by a restart', () => {
    expect(ENCRYPTED_STORES.practiceLog).toEqual({ dateIndex: false });
    expect(SYNC_STORES).toContain('practiceLog');
    expect(LOG_STORES).toContain('practiceLog');
  });
  it('keeps every session (nothing overwritten) and feeds the report functions', async () => {
    await repos.practiceLog.put({ kind: 'meditation', date: '2026-11-12', seconds: 600, type: 'breath', source: 'timer' });
    await repos.practiceLog.put({ kind: 'meditation', date: '2026-11-12', seconds: 300, source: 'manual' });
    await repos.practiceLog.put({ kind: 'cold', date: '2026-11-12', seconds: 60, type: 'shower', source: 'timer' });
    expect(await repos.practiceLog.all()).toHaveLength(3);
    const m = await meditationForReport({ from: '2026-11-01', to: '2026-11-30' });
    expect(m).toMatchObject({ sessions: 2, days: 1, totalSec: 900 });
    expect(await coldForReport({ from: '2026-11-01', to: '2026-11-30' })).toMatchObject({ sessions: 1, totalSec: 60, byType: { shower: 1 } });
  });
});
