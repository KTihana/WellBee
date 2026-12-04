import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { ChevronLeft, Search, Sparkles } from 'lucide-react';
import { Button, ClearButton, SectionHeader } from '../../components/ui';
import type { Dream } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import { DreamIndexSheet } from './DreamIndexSheet.tsx';
import { DreamInsightsSheet } from './DreamInsightsSheet.tsx';
import './dreamAiStrings.ts';
import { DreamNotes } from './DreamNotes.tsx';
import { DreamCta } from './DreamCta.tsx';
import { NightBook } from './NightBook.tsx';
import { useDictation } from './useDictation.ts';
import { filterDreams } from './dreamNotes.ts';
import { useSleepInputs } from './hooks.ts';
import './dreamStrings.ts';
import './strings.ts';

/**
 * The dream diary (#/sleep/dreams) as a journal: one ruled page per dream (two side by side on desktop), newest first, day tabs for the last
 * week, older / newer links in the page footer. "All pages" opens the list with search and filters. "Write a new entry" and the mic add a dream
 * (the mic starts listening at once). Tap a page to read or edit; Remove (with Undo) is in that sheet and in the list.
 */
export default function DreamDiaryPage() {
  const { t, i18n } = useTranslation();
  const log = useLog('dreams');
  const inputs = useSleepInputs();
  const today = dayKey();
  const [deskQuery, setDeskQuery] = useState('');
  const [day, setDay] = useState<string>(today);
  const [pick, setPick] = useState<{ id: string; n: number } | undefined>();
  const appendRef = useRef<((piece: string) => void) | null>(null);
  const dictation = useDictation((piece) => appendRef.current?.(piece));
  const [index, setIndex] = useState(false);
  const [insights, setInsights] = useState(false);
  const lang = i18n.language === 'en' ? 'en-GB' : i18n.language; // day before month, like the design
  const heading = (date: string) => new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date(`${date}T12:00:00`));
  const open = (d: Dream) => { setDay(d.date); setPick((p) => ({ id: d.id, n: (p?.n ?? 0) + 1 })); };
  const search = (q: string) => { setDeskQuery(q); const hit = filterDreams(log.items, q, 'all')[0]; if (q.trim() && hit) open(hit); };
  return (
    <div className="dd" data-testid="dream-diary">
      <div className="dd__head"><SectionHeader eyebrow={<Link to="/sleep" className="cal-back"><ChevronLeft className="nav-icon" aria-hidden="true" />{t('nav.sleep')}</Link>} title={t('sleep.diary.title')} /></div>
      <div className="dd__tools">
        <label className="sleep-diary__search dd__search">
          <Search className="nav-icon" aria-hidden="true" />
          <input type="search" className="ui-input" value={deskQuery} onChange={(e) => search(e.target.value)} placeholder={t('sleep.diary.search')} aria-label={t('sleep.diary.search')} data-testid="dream-search" />
          {deskQuery && <ClearButton className="sleep-diary__clear" aria-label={t('search.clear')} onClick={() => search('')} />}
        </label>
        <Button size="sm" onClick={() => setInsights(true)} data-testid="dream-ai-insights"><Sparkles className="nav-icon" aria-hidden="true" />{t('dreamAi.insightsBtn')}</Button>
        <Button size="sm" onClick={() => setIndex(true)} data-testid="dream-all-pages">{t('sleep.diary.allPages')}</Button>
      </div>
      <DreamCta dictation={dictation} />
      <div className="dd__main">
        <NightBook day={day} today={today} onDay={setDay} allowSpread dictation={dictation} appendRef={appendRef} testPrefix="dream-diary" pick={pick} />
        <DreamNotes dreams={log.items} inputs={inputs} today={today} />
      </div>
      <DreamIndexSheet open={index} onClose={() => setIndex(false)} when={heading} onPick={(d) => { open(d); setDeskQuery(''); setIndex(false); }} />
      <DreamInsightsSheet open={insights} onClose={() => setInsights(false)} dreams={log.items} />
    </div>
  );
}
