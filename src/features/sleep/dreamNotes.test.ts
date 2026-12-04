import { describe, expect, it } from 'vitest';
import type { Dream } from '../../lib/db/entities.ts';
import { nightDreams, recallWeek, recurringTag } from './dreamNotes.ts';

const dream = (date: string, tags: string[] = []) => ({ id: date + tags.join(), date, text: 'x', lucid: false, tags } as unknown as Dream);

describe('dream notes', () => {
  it('counts recall nights in the last 7', () => {
    expect(recallWeek([dream('2026-11-09'), dream('2026-11-09'), dream('2026-11-05'), dream('2026-11-01')], '2026-11-09')).toBe(2);
  });
  it('finds a tag that shows up 3+ times this month only', () => {
    const ds = [dream('2026-11-01', ['Water']), dream('2026-11-03', ['water']), dream('2026-10-30', ['water']), dream('2026-11-05', ['water', 'sea'])];
    expect(recurringTag(ds, '2026-11-09')).toEqual({ tag: 'water', count: 3 });
    expect(recurringTag(ds.slice(0, 2), '2026-11-09')).toBeUndefined();
  });
});

describe('nightDreams', () => {
  const d = (id: string, date: string, createdAt: string, extra: Partial<Dream> = {}) => ({ id, date, createdAt, text: id, lucid: false, tags: [], ...extra }) as unknown as Dream;
  it('lists several dreams of one night in the order they were written', () => {
    const list = [d('b', '2026-11-09', '2026-11-09T07:30:00Z'), d('a', '2026-11-09', '2026-11-09T06:00:00Z'), d('c', '2026-11-08', '2026-11-08T07:00:00Z')];
    expect(nightDreams(list, '2026-11-09').map((x) => x.id)).toEqual(['a', 'b']);
  });
  it('ignores removed dreams and other nights, and keeps old single-dream nights as they are', () => {
    const list = [d('a', '2026-11-09', 'x', { deletedAt: 'y' }), d('b', '2026-11-08', 'z')];
    expect(nightDreams(list, '2026-11-09')).toEqual([]);
    expect(nightDreams(list, '2026-11-08').map((x) => x.id)).toEqual(['b']);
  });
});
