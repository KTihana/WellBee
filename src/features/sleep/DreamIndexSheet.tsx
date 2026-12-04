import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { Chip, ClearButton, CloseButton, Segmented, SwipeRow } from '../../components/ui';
import type { Dream } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { pageText } from './DreamPage.tsx';
import { filterDreams, tagCounts, type DreamFilter } from './dreamNotes.ts';
import './dreamStrings.ts';

const FILTERS: [DreamFilter, string][] = [['all', 'sleep.diary.all'], ['lucid', 'sleep.diary.lucid'], ['vivid', 'sleep.dream.vividTag']];
const firstLine = (text: string) => text.split(/\n/).map((l) => l.trim()).find(Boolean) ?? '';

/** "All pages": every dream as a list with search and filters; tap a row to open that page, swipe or hover trash to Remove (Undo toast). */
export function DreamIndexSheet({ open, onClose, onPick, when }: { open: boolean; onClose: () => void; onPick: (d: Dream) => void; when: (date: string) => string }) {
  const { t } = useTranslation();
  const log = useLog('dreams');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DreamFilter>('all');
  const [revealed, setRevealed] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const tags = tagCounts(log.items);
  const list = filterDreams(log.items, query, filter, tag ?? undefined);
  const live = log.items.filter((d) => !d.deletedAt).length;
  return (
    <Sheet open={open} onClose={onClose} labelledBy="dream-index-title">
      <div className="sheet__body" data-testid="dream-index">
        <div className="sheet__head">
          <h2 id="dream-index-title" className="ui-card__title">{t('sleep.diary.allPages')}</h2>
          <CloseButton onClick={onClose} />
        </div>
        <label className="sleep-diary__search">
          <Search className="nav-icon" aria-hidden="true" />
          <input type="search" className="ui-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('sleep.diary.search')} aria-label={t('sleep.diary.search')} data-testid="dream-index-search" />
          {query && <ClearButton className="sleep-diary__clear" aria-label={t('search.clear')} onClick={() => setQuery('')} />}
        </label>
        <Segmented<DreamFilter> label={t('sleep.diary.title')} value={filter} onChange={setFilter} testId="dream-filter" options={FILTERS.map(([k, label]) => ({ value: k, label: t(label), testId: `filter-${k}` }))} />
        {tags.length > 0 && (
          <div className="ui-chips" role="group" aria-label={t('sleep.diary.tags')} data-testid="dream-tag-filter">
            {tags.map((x) => <Chip key={x.tag} active={tag?.toLowerCase() === x.tag.toLowerCase()} onClick={() => setTag(tag?.toLowerCase() === x.tag.toLowerCase() ? null : x.tag)} data-testid="dream-tag-chip">{x.tag}</Chip>)}
          </div>
        )}
        {!log.loading && live === 0 && <p className="ui-muted" data-testid="dream-empty">{t('sleep.diary.empty')}</p>}
        {live > 0 && list.length === 0 && <p className="ui-muted" data-testid="dream-none">{t('sleep.diary.none')}</p>}
        {list.length > 0 && (
          <ul className="water__list sleep-diary__list" data-testid="dream-diary-list">
            {list.map((d) => {
              const { title, body } = pageText(d);
              return (
                <li key={d.id}>
                  <SwipeRow id={d.id} revealed={revealed === d.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void log.remove(d.id, t('sleep.dream.removed')); }} label={firstLine(d.text) || t('sleep.diary.untitled')} testId="dream-diary-row">
                    <button type="button" className="sleep-dream-row" onClick={() => onPick(d)} aria-label={t('sleep.diary.rowLabel', { date: when(d.date) })} data-testid="dream-index-open">
                      <span className="sleep-dream-row__top"><span className="sleep-dream-row__date">{when(d.date)}</span>
                        <span className="sleep-dream-row__chips">
                          {d.lucid && <span className="dream-chip">{t('sleep.dream.lucid')}</span>}
                          {d.vivid && <span className="dream-chip">{t('sleep.dream.vividTag')}</span>}
                          {d.vividness ? <span className="dream-chip">{t('sleep.dream.vivid', { n: d.vividness })}</span> : null}
                        </span></span>
                      <span className="sleep-dream-row__text">{title || body || t('sleep.diary.untitled')}</span>
                      {d.tags?.length > 0 && <span className="ui-muted sleep-dream-row__tags">{d.tags.map((x) => `#${x}`).join(' ')}</span>}
                    </button>
                  </SwipeRow>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
