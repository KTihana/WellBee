import { useEffect, useMemo, useState } from 'react';
import { parseISO } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { Dots } from './Dots.tsx';
import { ChevronLeft, ChevronRight, Download, Droplet, ListChecks, Plus, Smile } from 'lucide-react';
import { Button, Card, Disclosure, Segmented, SectionHeader, SortableStack, type SortItem } from '../../components/ui';
import { groupByDate, monthEnd, monthStart, weekStart, type Occurrence } from '../../lib/calendar.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { useCalendarItems } from './hooks.ts';
import { dayNum, longDay, monthTitle, shift, shiftMonths, shortDay, weekRange, WEEKDAY_LETTERS, key } from './dates.ts';
import { DetailSheet } from './DetailSheet.tsx';
import { ItemSheet } from './ItemSheet.tsx';
import { CycleChip, CycleKey } from '../cycle/CycleMark.tsx';
import { useCycleOverlay, useCycleOverlayToggle } from '../cycle/overlay.ts';
import { MoodLegend } from '../today/MoodLegend.tsx';
import { MoodPicker } from '../today/MoodPicker.tsx';
import { normalizeOverlays, toggleOverlay, type Overlays } from './overlays.ts';
import { MoodChip } from './MoodChip.tsx';
import { MoodPatterns } from '../today/MoodPatterns.tsx';
import { useMoodByDay, useMoodOverlay } from './mood.ts';
import { downloadIcs } from './exportIcs.ts';
import { OccurrenceRow } from './OccurrenceRow.tsx';
import './strings.ts';

type View = 'month' | 'week' | 'day';
const VIEWS: View[] = ['month', 'week', 'day'];

function useDesktop(): boolean {
  const q = '(min-width: 900px)';
  const [d, setD] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const f = () => setD(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return d;
}

export default function CalendarPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const desktop = useDesktop();
  const today = key(new Date());
  // Deep link: #/calendar?view=day|week|month&date=YYYY-MM-DD&mood=1 (used by Today's mood card)
  const [params] = useSearchParams();
  const linkView = params.get('view');
  const linkDate = params.get('date');
  const linkMood = params.get('mood') === '1';
  const validDate = linkDate && /^\d{4}-\d{2}-\d{2}$/.test(linkDate) && key(parseISO(linkDate)) === linkDate ? linkDate : null;
  const validView = VIEWS.includes(linkView as View) ? (linkView as View) : null;
  const [view, setView] = useState<View>(() => validView ?? 'month');
  const [day, setDay] = useState<DateKey>(() => validDate ?? today);
  // The link can change while the page is already open (back/forward, another link)
  useEffect(() => { if (validView) setView(validView); if (validDate) setDay(validDate); }, [validView, validDate]);
  const [adding, setAdding] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [editing, setEditing] = useState<Occurrence | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const wStart = weekStart(day);
  const range = useMemo(() => {
    if (view === 'month') return { from: weekStart(monthStart(day)), to: shift(weekStart(monthEnd(day)), 6) };
    return { from: wStart, to: shift(wStart, 6) };
  }, [view, day, wStart]);
  const { occurrences } = useCalendarItems(range);
  const [moodOn, setMoodOn] = useMoodOverlay();
  const moods = useMoodByDay(range, moodOn);
  const moodLabel = (d: DateKey) => { const m = moods.get(d); return m ? t('calendar.moodOf', { mood: t(`today.mood.level.${m.mood}`, { defaultValue: m.mood }) }) : ''; };
  const [cycleOn, setCycleOn] = useCycleOverlayToggle();
  const setOverlays = (o: Overlays) => { setMoodOn(o.mood); setCycleOn(o.cycle); };
  // Mood and Period never show together: the deep link wins over a remembered Period, and old "both on" state keeps Mood only.
  useEffect(() => { setOverlays(normalizeOverlays({ mood: moodOn || linkMood, cycle: cycleOn && !linkMood })); }, [linkMood]); // eslint-disable-line react-hooks/exhaustive-deps
  const cyc = useCycleOverlay(range, cycleOn);
  const cycAttrs = (d: DateKey) => (cycleOn ? { 'data-cycle': cyc.get(d)?.mark ?? undefined, 'data-cyc': cyc.get(d)?.tone } : {});
  const cycLabel = (d: DateKey) => { const c = cyc.get(d); return c ? t(c.mark ? `cycle.legend.${c.mark}` : `cycle.${c.tone}`) : ''; };
  const dayLabel = (d: DateKey) => [longDay(d, lang), moodLabel(d), cycLabel(d)].filter(Boolean).join(', ');
  const cycKey = cycleOn && cyc.size > 0 ? <CycleKey days={[...cyc.values()]} /> : null;
  const byDay = useMemo(() => groupByDate(occurrences), [occurrences]);
  const open = openKey ? occurrences.find((o) => o.key === openKey) ?? null : null;
  const onOpen = (o: Occurrence) => setOpenKey(o.key);

  const step = (dir: 1 | -1) => setDay(view === 'month' ? shiftMonths(day, dir) : shift(day, dir * (view === 'week' ? 7 : 1)));
  const label = view === 'month' ? monthTitle(day, lang) : view === 'week' ? weekRange(wStart, lang)
    : day === today ? t('day.today') : day === shift(today, -1) ? t('day.yesterday') : day === shift(today, 1) ? t('calendar.tomorrow') : shortDay(day, lang);
  const goDay = (d: DateKey) => { setDay(d); setView('day'); };

  const agenda = (d: DateKey) => {
    const list = byDay.get(d) ?? [];
    return list.length ? list.map((o) => <OccurrenceRow key={o.key} occ={o} onOpen={onOpen} />) : <p className="ui-muted cal-empty">{t('calendar.empty')}</p>;
  };
  const dayCard = (d: DateKey, className: string) => {
    const n = (byDay.get(d) ?? []).length;
    return (
      <Card className={`cal-agenda ${className}`.trim()} data-testid="cal-agenda" data-drop-date={d}>
        <div className="cal-agenda__head">
          <h2 className="ui-card__title">{longDay(d, lang)}{moods.get(d) && <MoodChip colour={moods.get(d)!.colour} label={moodLabel(d)} />}{cyc.get(d) && <CycleChip {...cyc.get(d)!} />}</h2>
          {n > 0 && <span className="ui-muted">{t('calendar.items', { count: n })}</span>}
        </div>
        {agenda(d)}
      </Card>
    );
  };

  const letters = WEEKDAY_LETTERS[lang];
  const cell = (d: DateKey, inMonth: boolean) => {
    const occ = byDay.get(d) ?? [];
    return (
      <button key={d} type="button" className={`cal-cell${d === day ? ' cal-cell--sel' : ''}${d === today ? ' cal-cell--today' : ''}${inMonth ? '' : ' cal-cell--out'}`}
        aria-label={dayLabel(d)} aria-pressed={d === day} onClick={() => (desktop && view === 'month' ? setDay(d) : goDay(d))}
        data-testid="cal-cell" data-drop-date={d} {...cycAttrs(d)} data-mood={moods.get(d)?.mood} style={moods.get(d) ? ({ '--mood': moods.get(d)!.colour } as React.CSSProperties) : undefined}>
        <span className="cal-cell__num">{dayNum(d)}</span>
        <Dots occ={occ} />
      </button>
    );
  };

  const weekDays = Array.from({ length: 7 }, (_, i) => shift(wStart, i));
  const monthDays = (() => { const out: DateKey[] = []; for (let d = range.from; d <= range.to; d = shift(d, 1)) out.push(d); return out; })();

  const cards: SortItem[] = view === 'month' ? [
    { id: 'month', className: 'span-2', node: (
      <Card className="span-2 cal-month" data-testid="cal-month">
        <div className="cal-grid cal-grid--head" aria-hidden="true">{letters.map((l, i) => <span key={i}>{l}</span>)}</div>
        <div className="cal-grid">{monthDays.map((d) => cell(d, d.slice(0, 7) === day.slice(0, 7)))}</div>
        <Disclosure open={legendOpen} onToggle={() => setLegendOpen((v) => !v)} testId="cal-legend-toggle">
          {t('calendar.legend', { defaultValue: lang === 'hr' ? 'Legenda' : 'Legend' })}
        </Disclosure>
        {legendOpen && (
          <>
            <ul className="cal-key" data-testid="cal-key" aria-label={t('calendar.views')}>{(['pending', 'done', 'skipped'] as const).map((s) => <li key={s}><span className={`cal-dot cal-dot--${s}`} aria-hidden="true" />{t(`calendar.key.${s === 'pending' ? 'planned' : s}`)}</li>)}</ul>
            {moodOn && <MoodLegend className="cal-legend" />}
            {cycKey}
          </>
        )}
      </Card>) },
    { id: 'day', node: desktop ? (
      <div className="cal-side">
        {dayCard(day, '')}
        {moodOn && day <= today && (
          <Card className="cal-mood" data-testid="cal-mood-picker">
            <div className="ui-card__title">{day === today ? t('today.mood.title') : t('today.mood.pastTitle')}</div>
            <MoodPicker date={day} now={new Date()} label={t('today.mood.pastTitle')} />
          </Card>
        )}
      </div>) : null },
    { id: 'patterns', className: 'span-all', node: moodOn ? <MoodPatterns /> : null },
  ] : view === 'week' ? [
    { id: 'week', className: 'span-all', node: (
      <Card className="span-all cal-week" data-testid="cal-week">
        {weekDays.map((d) => {
          const list = byDay.get(d) ?? [];
          return (
            <section key={d} className={`cal-weekday${d === today ? ' cal-weekday--today' : ''}`} aria-label={longDay(d, lang)} data-drop-date={d}>
              <button type="button" className="cal-weekday__head" onClick={() => goDay(d)} aria-label={t('calendar.openDay', { day: longDay(d, lang) })}>
                <span className="cal-weekday__name">{longDay(d, lang)}{moods.get(d) && <MoodChip colour={moods.get(d)!.colour} label={moodLabel(d)} />}{cyc.get(d) && <CycleChip {...cyc.get(d)!} />}</span>
                {list.length > 0 && <span className="ui-muted">{t('calendar.items', { count: list.length })}</span>}
              </button>
              {list.length ? list.map((o) => <OccurrenceRow key={o.key} occ={o} onOpen={onOpen} />) : <p className="ui-muted cal-weekday__empty">{t('calendar.weekEmpty')}</p>}
            </section>
          );
        })}
        {cycKey}
      </Card>) },
    { id: 'patterns', className: 'span-all', node: moodOn ? <MoodPatterns /> : null },
  ] : [
    { id: 'strip', className: 'span-all', node: (
      <Card className="span-all cal-strip" data-testid="cal-strip">
        {weekDays.map((d, i) => (
          <button key={d} type="button" className={`cal-cell${d === day ? ' cal-cell--sel' : ''}${d === today ? ' cal-cell--today' : ''}`} aria-label={dayLabel(d)} aria-pressed={d === day} onClick={() => setDay(d)} data-drop-date={d} {...cycAttrs(d)}
            data-mood={moods.get(d)?.mood} style={moods.get(d) ? ({ '--mood': moods.get(d)!.colour } as React.CSSProperties) : undefined}>
            <span className="cal-cell__wd">{letters[i]}</span>
            <span className="cal-cell__num">{dayNum(d)}</span>
            <Dots occ={byDay.get(d) ?? []} />
          </button>
        ))}
        {cycKey}
      </Card>) },
    { id: 'mood', className: 'span-all', node: moodOn && day <= today ? (
      <Card className="span-all cal-mood" data-testid="cal-mood-picker">
        <div className="ui-card__title">{day === today ? t('today.mood.title') : t('today.mood.pastTitle')}</div>
        <MoodPicker date={day} now={new Date()} label={t('today.mood.pastTitle')} />
      </Card>) : null },
    { id: 'day', className: 'span-all', node: dayCard(day, 'span-all') },
    { id: 'patterns', className: 'span-all', node: moodOn ? <MoodPatterns /> : null },
  ];

  return (
    <div className="page-grid cal" data-testid="calendar">
      <div className="span-all"><SectionHeader eyebrow={monthTitle(day, lang)} title={t('nav.calendar')} /></div>

      <div className="cal-bar span-all">
        <Segmented className="cal-seg" label={t('calendar.views')} value={view} onChange={setView} options={VIEWS.map((v) => ({ value: v, label: t(`calendar.${v}`), testId: `view-${v}` }))} />
        <Button variant="primary" size="sm" className="cal-add" onClick={() => setAdding(true)} data-testid="cal-add"><Plus className="nav-icon" aria-hidden="true" />{t('calendar.add')}</Button>
        <div className="day-switcher cal-step">
          <button type="button" className="day-switcher__btn" aria-label={t('calendar.prev')} onClick={() => step(-1)}><ChevronLeft className="nav-icon" aria-hidden="true" /></button>
          <button type="button" className="day-switcher__label cal-step__label" title={t('calendar.jumpToday')} onClick={() => setDay(today)} data-testid="cal-label">{label}</button>
          <button type="button" className="day-switcher__btn" aria-label={t('calendar.next')} onClick={() => step(1)}><ChevronRight className="nav-icon" aria-hidden="true" /></button>
        </div>
        <Link to="/calendar/routines" className="ui-btn ui-btn--sm cal-routines" data-testid="cal-routines"><ListChecks className="nav-icon" aria-hidden="true" />{t('routines.link')}</Link>
      </div>

      <SortableStack pageId={`calendar.${view}`} className="page-grid span-all cal-cards" items={cards} />

      <div className="span-all cal-newbar">
        <div className="cal-tools">
          <button type="button" className={`ui-btn ui-btn--sm cal-mood-toggle${moodOn ? ' cal-mood-toggle--on' : ''}`} aria-pressed={moodOn} onClick={() => setOverlays(toggleOverlay({ mood: moodOn, cycle: cycleOn }, 'mood'))} data-testid="cal-mood-toggle"><Smile className="nav-icon" aria-hidden="true" />{t('calendar.mood')}</button>
          <button type="button" className={`ui-btn ui-btn--sm cal-mood-toggle${cycleOn ? ' cal-mood-toggle--on' : ''}`} aria-pressed={cycleOn} onClick={() => setOverlays(toggleOverlay({ mood: moodOn, cycle: cycleOn }, 'cycle'))} data-testid="cal-cycle-toggle"><Droplet className="nav-icon" aria-hidden="true" />{t('cycle.overlay')}</button>
        </div>
        <Disclosure open={moreOpen} onToggle={() => setMoreOpen(!moreOpen)} testId="cal-more">{moreOpen ? t('calendar.sheet.less') : t('calendar.sheet.more')}</Disclosure>
        {moreOpen && <Button onClick={() => void downloadIcs()} data-testid="cal-export"><Download className="nav-icon" aria-hidden="true" />{t('calendar.export')}</Button>}
      </div>

      <ItemSheet open={adding} onClose={() => setAdding(false)} day={day} onSaved={setDay} />
      <ItemSheet open={!!editing} onClose={() => setEditing(null)} day={day} item={editing?.series} occurrence={editing ?? undefined} />
      <DetailSheet occ={open && !editing ? open : null} onClose={() => setOpenKey(null)} onEdit={(o) => { setOpenKey(null); setEditing(o); }} />
    </div>
  );
}
