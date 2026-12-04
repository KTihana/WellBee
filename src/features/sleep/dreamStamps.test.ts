import { describe, expect, it } from 'vitest';
import type { Dream } from '../../lib/db/entities.ts';
import { filterDreams, nightmareToTag, tagCounts } from './dreamNotes.ts';

const d = (id: string, p: Partial<Dream>): Dream => ({ id, date: '2026-11-0' + id, text: id, lucid: false, tags: [], createdAt: '2026-11-0' + id, updatedAt: '2026-11-0' + id, ...p }) as Dream;

describe('dream stamps', () => {
  const all = [d('1', { lucid: true }), d('2', { vivid: true }), d('3', {})];
  it('Lucid and Vivid stamps filter; older dreams without the vivid flag still work', () => {
    expect(filterDreams(all, '', 'lucid').map((x) => x.id)).toEqual(['1']);
    expect(filterDreams(all, '', 'vivid').map((x) => x.id)).toEqual(['2']);
    expect(filterDreams(all, '', 'all')).toHaveLength(3);
  });
  it('the old nightmare flag becomes a #nightmare tag and nothing else is lost', () => {
    const old = d('4', { nightmare: true, tags: ['doors'], vividness: 3, lucid: true });
    expect(nightmareToTag(old)).toEqual({ nightmare: undefined, tags: ['doors', 'nightmare'] });
    expect(nightmareToTag(d('5', { nightmare: true, tags: ['Nightmare'] }))).toEqual({ nightmare: undefined, tags: ['Nightmare'] });
    expect(nightmareToTag(d('6', { tags: ['x'] }))).toBeNull();
  });
  it('hashtags are counted, filterable and searchable', () => {
    const t = [d('1', { tags: ['water', 'sea'] }), d('2', { tags: ['Water'], lucid: true }), d('3', { tags: ['sea'] }), d('4', { tags: ['water'], deletedAt: '2026-11-09' })];
    expect(tagCounts(t)).toEqual([{ tag: 'sea', n: 2 }, { tag: 'water', n: 2 }].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)));
    expect(filterDreams(t, '', 'all', 'water').map((x) => x.id).sort()).toEqual(['1', '2']);
    expect(filterDreams(t, '', 'lucid', 'water').map((x) => x.id)).toEqual(['2']);
    expect(filterDreams(t, '#wat', 'all').map((x) => x.id).sort()).toEqual(['1', '2']);
    expect(filterDreams(t, 'sea', 'all').map((x) => x.id).sort()).toEqual(['1', '3']);
  });
  it('a tag lists every dream that has it, from the tag line or #words in the text, on any date', () => {
    const t = [d('1', { tags: ['meow'], date: '2026-01-02' }), d('2', { tags: ['Meow'], date: '2026-06-02' }), d('3', { text: 'the cat said #meow all night', date: '2026-10-02' }), d('4', { tags: ['woof'] })];
    expect(filterDreams(t, '', 'all', 'meow').map((x) => x.id).sort()).toEqual(['1', '2', '3']);
    expect(filterDreams(t, '', 'all', '#MEOW')).toHaveLength(3);
    expect(tagCounts(t)[0]).toEqual({ tag: 'meow', n: 3 });
  });
});
