import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { TEST_KDF } from '../crypto/kdf.ts';
import { exportBackup, importBackup } from '../db/backup.ts';
import { deleteDatabase, getDb } from '../db/database.ts';
import type { MoodEntry, Screening } from '../db/entities.ts';
import { repos } from '../db/repos.ts';
import { ENCRYPTED_STORES, STORE_NAMES } from '../db/schema.ts';
import { session } from '../db/session.ts';
import { SYNC_STORES } from '../sync/tracker.ts';
import { LOG_STORES } from '../../features/restart/restart.ts';
import { buildScreening, dueWeekly, history, isHigh, needsSupportLine, nextDue, reportRows, scoreOf } from './screening.ts';
import { bandOf, buildReflection, isLowestBand, readingOf } from './reflection.ts';
import { recommend, type RecInput } from './recommend.ts';
import { avg, dayPoints, monthEnd, shiftMonth, weekStart } from './series.ts';

const scr = (date: string, phq: number, gad: number, createdAt = `${date}T09:00:00Z`): Screening => ({ id: `${date}${phq}${gad}`, createdAt, updatedAt: createdAt, date, phq2: [0, 0], gad2: [0, 0], phqScore: phq, gadScore: gad });

describe('PHQ-2 / GAD-2 scoring', () => {
  it('sums 0-3 items to 0-6 and flags 3 or more', () => {
    expect(scoreOf([0, 0])).toBe(0);
    expect(scoreOf([3, 3])).toBe(6);
    expect(isHigh(2)).toBe(false);
    expect(isHigh(3)).toBe(true);
    expect(needsSupportLine(2, 2)).toBe(false);
    expect(needsSupportLine(1, 3)).toBe(true);
    const r = buildScreening('2026-11-13', [2, 1], [1, 1]);
    expect(r.phqScore).toBe(3);
    expect(r.gadScore).toBe(2);
  });
  it('keeps full history oldest first and hands the doctor report its rows', () => {
    const list = [scr('2026-10-20', 4, 1), scr('2026-09-20', 1, 1), scr('2026-10-20', 2, 2, '2026-10-20T20:00:00Z')];
    expect(history(list).map((s) => s.phqScore)).toEqual([1, 4, 2]);
    expect(reportRows(list)[1]).toEqual({ date: '2026-10-20', phq2: 4, gad2: 1 });
  });
});

describe('weekly rhythm', () => {
  const first = scr('2026-11-02', 1, 1); // a Monday
  it('is offered weekly on the weekday of the first one and stays offered until done', () => {
    expect(dueWeekly([], '2026-11-13')).toBe(true);
    expect(dueWeekly([first], '2026-11-08')).toBe(false); // Sunday, same week
    expect(dueWeekly([first], '2026-11-09')).toBe(true);  // next Monday
    expect(dueWeekly([first], '2026-11-13')).toBe(true);  // missed Monday: still offered
    expect(dueWeekly([first, scr('2026-11-11', 1, 1)], '2026-11-13')).toBe(false); // done late on Wednesday
    expect(dueWeekly([first, scr('2026-11-11', 1, 1)], '2026-11-16')).toBe(true);
    expect(nextDue([first, scr('2026-11-11', 1, 1)], '2026-11-13')).toBe('2026-11-16');
    expect(nextDue([first], '2026-11-13')).toBe('2026-11-09');
  });
});

describe('personal weekly reflection (words only)', () => {
  it('keeps the answers as given and never makes a score', () => {
    expect(buildReflection('2026-11-13', [3, 3, 3, 3, 1, 3])).toEqual({ date: '2026-11-13', answers: [3, 3, 3, 3, 1, 3] });
  });
  it('has soft bands with the reverse-worded statement counted the other way; only the hardest gets the support line', () => {
    expect(bandOf([4, 4, 4, 4, 0, 4])).toBe('lighter');
    expect(bandOf([3, 3, 3, 3, 1, 3])).toBe('steady');
    expect(bandOf([3, 2, 3, 3, 3, 3])).toBe('steady');
    expect(bandOf([2, 2, 2, 2, 2, 2])).toBe('mixed');
    expect(bandOf([1, 1, 2, 2, 3, 1])).toBe('heavier');
    expect(bandOf([0, 0, 0, 0, 4, 0])).toBe('hard');
    expect(isLowestBand([0, 0, 0, 0, 4, 0])).toBe(true);
    expect(isLowestBand([1, 1, 2, 2, 3, 1])).toBe(false);
  });
  it('names the heaviest and an okay thing from the real answers', () => {
    expect(readingOf([2, 2, 3, 2, 4, 2])).toEqual({ band: 'mixed', heavy: 'worries', bright: 'sleep' });
    expect(readingOf([4, 4, 4, 4, 0, 4])).toEqual({ band: 'lighter', bright: 'calm' });
    expect(readingOf([2, 2, 2, 2, 2, 2])).toEqual({ band: 'mixed' });
    expect(readingOf([0, 1, 1, 0, 3, 1])).toEqual({ band: 'hard', heavy: 'calm' });
  });
});

describe('recommendations', () => {
  const base: RecInput = { today: '2026-11-13', stressRecent: [], stepsRecent: [], moodWeek: [] };
  it('gives the calm minute when nothing applies', () => { expect(recommend(base)).toEqual(['calmMinute']); });
  it('picks wind-down, breathing, walk and reach-out from the facts, at most three, reach-out first', () => {
    expect(recommend({ ...base, sleepMin: 300 })).toEqual(['windDown']);
    expect(recommend({ ...base, sleepQuality: 2 })).toEqual(['windDown']);
    expect(recommend({ ...base, stressToday: 4 })).toEqual(['breathe']);
    expect(recommend({ ...base, stressRecent: [4, 5, 2] })).toEqual(['breathe']);
    expect(recommend({ ...base, stressRecent: [4, 2, 2] })).toEqual(['calmMinute']);
    expect(recommend({ ...base, stepsRecent: [1200, 2000] })).toEqual(['walk']);
    expect(recommend({ ...base, stepsRecent: [1200, 8000] })).toEqual(['calmMinute']);
    expect(recommend({ ...base, moodWeek: [2, 1, 2, 4] })).toEqual(['reachOut']);
    expect(recommend({ ...base, moodWeek: [2, 1, 4, 4] })).toEqual(['calmMinute']);
    const all = recommend({ ...base, sleepMin: 300, stressToday: 5, stepsRecent: [100], moodWeek: [1, 1, 1] });
    expect(all).toEqual(['reachOut', 'windDown', 'breathe']);
  });
});

describe('mood series', () => {
  const m = (date: string, mood: string, time: string, extra: Partial<MoodEntry> = {}): MoodEntry => ({ id: date + time, createdAt: `${date}T${time}:00Z`, updatedAt: '', date, time, mood, colour: '', tags: [], ...extra });
  it('takes the latest mood per day, reads old stress through stressOf, and leaves gaps', () => {
    const pts = dayPoints([m('2026-11-10', 'low', '08:00'), m('2026-11-10', 'good', '20:00', { stress: 3 }), m('2026-11-12', 'rough', '09:00', { stressLevel: 5, note: 'hard' })], '2026-11-10', '2026-11-12');
    expect(pts.map((p) => p.mood)).toEqual([4, undefined, 1]);
    expect(pts.map((p) => p.stress)).toEqual([4, undefined, 5]);
    expect(pts[2].note).toBe('hard');
    expect(avg([undefined, 2, 4])).toBe(3);
  });
  it('finds week and month bounds', () => {
    expect(weekStart('2026-11-13')).toBe('2026-11-09');
    expect(monthEnd('2026-02-10')).toBe('2026-02-28');
    expect(shiftMonth('2026-01-31', 1)).toBe('2026-02-01');
  });
});

describe('Mind stores', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
  it('are encrypted without a plain date, sync, and go with a restart', () => {
    for (const s of ['ventLog', 'screenings', 'reflections'] as const) {
      expect(ENCRYPTED_STORES[s]).toEqual({ dateIndex: false });
      expect(STORE_NAMES).toContain(s);
      expect(SYNC_STORES).toContain(s);
      expect(LOG_STORES).toContain(s);
    }
  });
  it('keep text only as ciphertext, per-day history survives, and come back from the encrypted backup', async () => {
    const a = await repos.ventLog.put({ date: '2026-11-13', time: '21:00', text: 'a hard day', mood: 'low' });
    await repos.ventLog.put({ date: '2026-11-13', time: '22:00', text: 'better now' });
    await repos.screenings.put(buildScreening('2026-11-13', [1, 1], [2, 1]));
    await repos.reflections.put(buildReflection('2026-11-13', [3, 3, 3, 3, 1, 3]));
    const raw = await (await getDb()).get('ventLog', a.id);
    expect(Object.keys(raw).sort()).toEqual(['ct', 'id', 'iv', 'updatedAt', 'v']);
    expect(raw.text).toBeUndefined();
    const file = await exportBackup('correct horse', { kdf: TEST_KDF });
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
    await importBackup(file, 'correct horse', 'replace');
    expect((await repos.ventLog.all()).map((v) => v.text).sort()).toEqual(['a hard day', 'better now']);
    expect((await repos.screenings.all())[0].gadScore).toBe(3);
    expect((await repos.reflections.all())[0].answers).toEqual([3, 3, 3, 3, 1, 3]);
  });
});
