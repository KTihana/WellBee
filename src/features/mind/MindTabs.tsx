import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router';

import { ChevronLeft, ChevronRight, Eye, Hand, Search, Waves, Wind, type LucideIcon } from 'lucide-react';
import { Button, Card, ClearButton, CloseButton, DaySwitcher, Disclosure, SectionHeader, SeeLink, Segmented, SortableStack, SwipeRow } from '../../components/ui';
import { HabitsCard } from '../habits/HabitsCard.tsx';
import type { CalmKind, Reflection } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { bandOf, isLowestBand } from '../../lib/mind/reflection.ts';
import { dueWeekly, history as screenHistory, live, needsSupportLine, nextDue } from '../../lib/mind/screening.ts';
import { avg, dayPoints, loggedDayPoints, monthEnd, monthStart, shiftDay, weekStart } from '../../lib/mind/series.ts';
import { MOOD_SCALE, STRESS_SCALE } from '../today/scales.ts';
import { FeelingCard } from '../today/CheckInCard.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { journalList, journalShown } from './journal.ts';
import { useCalmUi } from '../calm/ui.ts';
import { useNow } from '../today/useNow.ts';
import { dayKey } from '../water/water.ts';
import { burnDue, burnNeedsSupport, energyKey, focusKey, ofKind, perDay, showSunday } from '../../lib/mind/care.ts';
import { entryMinutes, nightsOf } from '../../lib/sleep.ts';
import { BurnSummary, CheckInStepper, HighNote, WeekSummary, WhyNote, weekWords } from './CheckIn.tsx';
import { CheckInExtras, GoodCard, GoodListCard, HardPatternCard, HardRow, HelpsCard, PhaseCard, SundayCard } from './CareCards.tsx';
import { RecsCard } from './RecsCard.tsx';
import { SupportCard } from './Support.tsx';
import { TrendChart } from './TrendChart.tsx';
import { VentCard } from './VentCard.tsx';
import { JournalBook } from './JournalBook.tsx';
import { AskQuestionCard } from './AskQuestionCard.tsx';
import '../calm/strings.ts';
import '../today/strings.ts';
import '../today/stressStrings.ts';
import './strings.ts';
import './careStrings.ts';
import './mind.css';

export { MindMeditate, MindCold } from './PracticeTab.tsx';
export { MindMoodBoard } from './MoodBoardTab.tsx';
export { MindVision } from './VisionTab.tsx';
export { MindMemories } from './MemoriesTab.tsx';
export { MindBucket } from './BucketListTab.tsx';
const GRID = 'page-grid settings-grid settings-flow';
const useLoc = () => { const { i18n } = useTranslation(); return i18n.language === 'hr' ? 'hr-HR' : 'en-GB'; };
const dateLabel = (d: string, loc: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString(loc, o);

/** Mind > Today: vent, today's mood and stress (the very same check-in as on Today), a few suggestions, and who to call. */
export function MindToday() {
  const [params, setParams] = useSearchParams();
  const now = useNow();
  const todayKey = dayKey(now);
  const paramDay = params.get('day');
  const validDay = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) && paramDay <= todayKey ? paramDay : null;
  const [day, setDayState] = useState(validDay ?? todayKey);
  const setDay = (nextDay: string) => {
    setDayState(nextDay);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextDay === todayKey) next.delete('day');
      else next.set('day', nextDay);
      return next;
    }, { replace: true });
  };
  const loc = useLocation();
  // "Who to call" from a Reflection note lands here and scrolls to the contacts
  useEffect(() => { if ((loc.state as { support?: boolean } | null)?.support) window.setTimeout(() => document.getElementById('mind-support')?.scrollIntoView({ block: 'center' }), 150); }, [loc.state]);
  return (
    <>
      <DaySwitcher day={day} today={todayKey} onChange={setDay} data-testid="mind-day" />
      <SortableStack pageId="mind.today" className={GRID} testId="mind-today" items={[
        { id: 'vent', node: <VentCard now={now} date={day} /> },
        { id: 'feeling', node: <FeelingCard now={now} date={day} extra={(stress) => <CheckInExtras now={now} date={day} stress={stress} />} /> },
        { id: 'habits', node: <HabitsCard day={day} /> },
        ...(showSunday(day) ? [{ id: 'sunday', node: <SundayCard today={day} /> }] : []),
        { id: 'recs', node: <RecsCard /> },
        { id: 'helps', node: <HelpsCard /> },
        { id: 'good', node: <GoodCard now={now} date={day} /> },
        { id: 'help', node: <SupportCard id="mind-support" top={<HardRow />} /> },
      ]} />
    </>
  );
}

/** Mind > Journal: the newest entries, searchable ("Show all" opens every one). Date left and time right on one line. Swipe (or hover trash) to remove, with Undo. */
export function MindJournal() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const now = useNow();
  const todayKey = dayKey(now);
  const paramDay = params.get('day');
  const validDay = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) && paramDay <= todayKey ? paramDay : null;
  const [day, setDayState] = useState(validDay ?? todayKey);
  const setDay = (nextDay: string) => {
    setDayState(nextDay);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextDay === todayKey) next.delete('day');
      else next.set('day', nextDay);
      return next;
    }, { replace: true });
  };
  return (
    <SortableStack pageId="mind.journal" className="ui-stack" items={[
      { id: 'book', node: <JournalBook today={todayKey} day={day} onDay={setDay} /> },
      { id: 'ask', node: <AskQuestionCard today={day} /> },
    ]} />
  );
}

type Span = 'week' | 'month';
/** Mind > Mood: mood and stress over a week or a month, from the daily check-in, with any notes. */
export function MindMood() {
  const { t } = useTranslation();
  const loc = useLoc();
  const log = useLog('moodLog');
  const mindLog = useLog('mindLog');
  const sleepLog = useLog('sleepLog');
  const today = dayKey();
  const [span, setSpan] = useState<Span>('week');
  const [offset, setOffset] = useState(0);
  const pageSize = span === 'week' ? 7 : 30;
  const focusByDay = useMemo(() => perDay(mindLog.items, 'focus'), [mindLog.items]);
  const energyByDay = useMemo(() => perDay(mindLog.items, 'energy'), [mindLog.items]);
  const sleepByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of nightsOf(sleepLog.items)) {
      const m = entryMinutes(n);
      if (m != null) map.set(n.date, Math.round((m / 60) * 10) / 10);
    }
    return map;
  }, [sleepLog.items]);
  const extraDays = useMemo(() => new Set([...focusByDay.keys(), ...energyByDay.keys(), ...sleepByDay.keys()]), [focusByDay, energyByDay, sleepByDay]);
  const allPts = useMemo(() => loggedDayPoints(log.items, today, extraDays), [log.items, extraDays, today]);
  const hasLogged = allPts.length > 0;
  const endIdx = hasLogged ? Math.max(Math.min(pageSize, allPts.length), allPts.length - offset * pageSize) : 0;
  const startIdx = hasLogged ? Math.max(0, endIdx - pageSize) : 0;
  const fallbackFrom = span === 'week' ? weekStart(today) : monthStart(today);
  const fallbackTo = span === 'week' ? shiftDay(fallbackFrom, 6) : monthEnd(today);
  const pts = useMemo(
    () => (hasLogged ? allPts.slice(startIdx, endIdx) : dayPoints(log.items, fallbackFrom, fallbackTo)),
    [hasLogged, allPts, startIdx, endIdx, log.items, fallbackFrom, fallbackTo],
  );
  const from = pts[0]?.date ?? fallbackFrom;
  const to = pts[pts.length - 1]?.date ?? fallbackTo;
  const step = (dir: 1 | -1) => setOffset((o) => Math.max(0, o - dir));
  const label = from === to ? dateLabel(from, loc, { day: 'numeric', month: 'short' }) : `${dateLabel(from, loc, { day: 'numeric', month: 'short' })} – ${dateLabel(to, loc, { day: 'numeric', month: 'short' })}`;
  const hasGaps = pts.length > 1 && Math.round((Date.parse(to) - Date.parse(from)) / 864e5) >= pts.length;
  const xOf = (list: readonly { date: string }[]) => (list.length <= 7
    ? list.map((p) => <span key={p.date}>{dateLabel(p.date, loc, hasGaps ? { day: 'numeric', month: 'short' } : { weekday: 'short' })}</span>)
    : [<span key="a">{dateLabel(list[0].date, loc, { day: 'numeric', month: 'short' })}</span>, <span key="b">{dateLabel(list[list.length - 1].date, loc, { day: 'numeric', month: 'short' })}</span>]);
  const nameOf = (v: number | undefined, kind: 'mood' | 'stress') => v == null ? '' : kind === 'mood' ? t(`today.mood.level.${MOOD_SCALE[Math.round(v) - 1].key}`) : t(`today.stress.level.${STRESS_SCALE[Math.round(v) - 1].key}`);
  const logged = pts.filter((p) => p.mood != null || p.stress != null).length;
  const notes = pts.filter((p) => p.note);
  const chartCard = (kind: 'mood' | 'stress') => {
    const filled = pts.filter((p) => p[kind] != null);
    const use = filled.length ? filled : pts;
    const values = use.map((p) => p[kind]);
    const cLabels = use.map((p) => dateLabel(p.date, loc, { weekday: 'short', day: 'numeric', month: 'short' }));
    const a = avg(values);
    return (
      <Card className="mind-trend" data-testid={`mind-${kind}`}>
        <div className="mind-trend__head">
          <h2 className="ui-card__title">{t(`mind.mood.${kind}`)}</h2>
          <span className="ui-muted mind-trend__avg" data-testid={`${kind}-avg`}>{a != null ? `${t('mind.mood.average')}: ${nameOf(a, kind)}` : ''}</span>
        </div>
        <TrendChart values={values} labels={cLabels} label={t('mind.mood.chart', { name: t(`mind.mood.${kind}`) })} dashed={kind === 'stress'} testId={`${kind}-chart`} />
        <div className="mind-trend__x" data-span={use.length <= 7 ? 'week' : 'month'} aria-hidden="true">{xOf(use)}</div>
        <p className="ui-muted mind-trend__foot">{kind === 'mood' ? (logged ? t('mind.mood.days', { count: logged }) : t('mind.mood.noData')) : t('mind.mood.higherMore')}</p>
      </Card>
    );
  };
  const focusPts = pts.filter((p) => focusByDay.get(p.date)?.level != null);
  const focusUse = focusPts.length ? focusPts : pts;
  const focuses = focusUse.map((p) => focusByDay.get(p.date)?.level);
  const focusLabels = focusUse.map((p) => dateLabel(p.date, loc, { weekday: 'short', day: 'numeric', month: 'short' }));
  const energyPts = pts.filter((p) => energyByDay.get(p.date)?.level != null);
  const energyUse = energyPts.length ? energyPts : pts;
  const energies = energyUse.map((p) => energyByDay.get(p.date)?.level);
  const energyLabels = energyUse.map((p) => dateLabel(p.date, loc, { weekday: 'short', day: 'numeric', month: 'short' }));
  const sleepPts = pts.filter((p) => sleepByDay.get(p.date) != null);
  const sleepUse = sleepPts.length ? sleepPts : pts;
  const sleeps = sleepUse.map((p) => sleepByDay.get(p.date));
  const sleepLabels = sleepUse.map((p) => dateLabel(p.date, loc, { weekday: 'short', day: 'numeric', month: 'short' }));
  const sleepVals = sleeps.filter((v): v is number => v != null);
  const sleepMin = sleepVals.length ? Math.min(4, Math.floor(Math.min(...sleepVals))) : 4;
  const sleepMax = sleepVals.length ? Math.max(10, Math.ceil(Math.max(...sleepVals))) : 10;
  const sleepAvg = avg(sleeps);
  return (
    <SortableStack pageId="mind.mood" className={GRID} testId="mind-mood" items={[
      { id: 'bar', node: (
        <Card className="mind-bar">
          <Segmented className="mind-bar__seg" label={t('mind.mood.range')} value={span} onChange={(v) => { setSpan(v); setOffset(0); }} options={[{ value: 'week', label: t('mind.mood.week'), testId: 'mood-week' }, { value: 'month', label: t('mind.mood.month'), testId: 'mood-month' }]} />
          <div className="day-switcher mind-bar__step">
            <button type="button" className="day-switcher__btn" aria-label={t('mind.mood.prev')} disabled={startIdx === 0} onClick={() => step(-1)} data-testid="mood-prev"><ChevronLeft className="nav-icon" aria-hidden="true" /></button>
            <div className="day-switcher__label mind-bar__label" data-testid="mood-label" aria-live="polite">{label}</div>
            <button type="button" className="day-switcher__btn" aria-label={t('mind.mood.next')} disabled={offset === 0} onClick={() => step(1)} data-testid="mood-next"><ChevronRight className="nav-icon" aria-hidden="true" /></button>
          </div>
        </Card>) },
      { id: 'mood', node: chartCard('mood') },
      { id: 'sleep', node: (
        <Card className="mind-trend" data-testid="mind-sleep">
          <div className="mind-trend__head">
            <h2 className="ui-card__title">{t('mind.mood.sleep')}</h2>
            <span className="ui-muted mind-trend__avg" data-testid="sleep-avg">
              {sleepAvg != null ? `${t('mind.mood.average')}: ${sleepAvg.toLocaleString(loc, { maximumFractionDigits: 1 })}\u00A0h` : ''}
            </span>
          </div>
          <TrendChart values={sleeps} labels={sleepLabels} min={sleepMin} max={sleepMax} step={2} label={t('mind.mood.chart', { name: t('mind.mood.sleep') })} testId="sleep-chart" />
          <div className="mind-trend__x" data-span={sleepUse.length <= 7 ? 'week' : 'month'} aria-hidden="true">{xOf(sleepUse)}</div>
          <p className="ui-muted mind-trend__foot">{sleepVals.length ? t('mind.mood.days', { count: sleepVals.length }) : t('mind.mood.noData')}</p>
        </Card>) },
      { id: 'energy', node: (
        <Card className="mind-trend" data-testid="mind-energy">
          <div className="mind-trend__head">
            <h2 className="ui-card__title">{t('mind.mood.energy')}</h2>
            <span className="ui-muted mind-trend__avg" data-testid="energy-avg">{avg(energies) != null ? `${t('mind.mood.average')}: ${t(`care.energy.${energyKey(avg(energies)!)}`)}` : ''}</span>
          </div>
          <TrendChart values={energies} labels={energyLabels} label={t('mind.mood.chart', { name: t('mind.mood.energy') })} testId="energy-chart" />
          <div className="mind-trend__x" data-span={energyUse.length <= 7 ? 'week' : 'month'} aria-hidden="true">{xOf(energyUse)}</div>
          <p className="ui-muted mind-trend__foot">{energies.some((v) => v != null) ? t('mind.mood.days', { count: energies.filter((v) => v != null).length }) : t('mind.mood.noData')}</p>
        </Card>) },
      { id: 'focus', node: (
        <Card className="mind-trend" data-testid="mind-focus">
          <div className="mind-trend__head">
            <h2 className="ui-card__title">{t('care.focus.trend')}</h2>
            <span className="ui-muted mind-trend__avg" data-testid="focus-avg">{avg(focuses) != null ? `${t('mind.mood.average')}: ${t(`care.focus.${focusKey(avg(focuses)!)}`)}` : ''}</span>
          </div>
          <TrendChart values={focuses} labels={focusLabels} label={t('mind.mood.chart', { name: t('care.focus.trend') })} testId="focus-chart" />
          <div className="mind-trend__x" data-span={focusUse.length <= 7 ? 'week' : 'month'} aria-hidden="true">{xOf(focusUse)}</div>
          <p className="ui-muted mind-trend__foot">{focuses.some((v) => v != null) ? t('mind.mood.days', { count: focuses.filter((v) => v != null).length }) : t('mind.mood.noData')}</p>
        </Card>) },
      { id: 'stress', node: chartCard('stress') },
      { id: 'phase', node: <PhaseCard /> },
      { id: 'hardp', node: <HardPatternCard /> },
      { id: 'goodl', node: <GoodListCard /> },
      ...(notes.length ? [{ id: 'notes', node: (
        <Card data-testid="mind-notes">
          <h2 className="ui-card__title">{t('mind.mood.notes')}</h2>
          <ul className="mind-notes">{notes.map((p) => <li key={p.date}><span className="mind-entry__time">{dateLabel(p.date, loc, { day: 'numeric', month: 'short' })}</span><span>{p.note}</span></li>)}</ul>
        </Card>) }] : []),
    ]} />
  );
}

/** Mind > Reflection: the weekly reflection (one statement at a time, only when due), then last week in words and the week-by-week list; a quiet link to "For my doctor". No numbers anywhere on this tab. */
export function MindScreen() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const loc = useLoc();
  const refl = useLog('reflections');
  const scr = useLog('screenings');
  const mind = useLog('mindLog');
  const todayKey = dayKey();
  const paramDay = params.get('day');
  const validDay = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) && paramDay <= todayKey ? paramDay : null;
  const [selectedDay, setSelectedDayState] = useState(validDay ?? todayKey);
  const setSelectedDay = (nextDay: string) => {
    setSelectedDayState(nextDay);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextDay === todayKey) next.delete('day');
      else next.set('day', nextDay);
      return next;
    }, { replace: true });
  };
  const [finished, setFinished] = useState(false);
  const [burnDone, setBurnDone] = useState<number[] | null>(null);
  const burnLast = ofKind(mind.items, 'burnout').at(-1);
  const showBurn = !mind.loading && (burnDue(mind.items, selectedDay) || !!burnDone);
  const [revealed, setRevealed] = useState<string | null>(null);
  const rh = live(refl.items), last = rh.at(-1);
  const lastS = screenHistory(scr.items).at(-1);
  const due = dueWeekly(refl.items, selectedDay);
  const showStepper = !refl.loading && (due || finished);
  const lowWeek = !!last && isLowestBand(last.answers);
  const highDoctor = !!lastS && needsSupportLine(lastS.phqScore, lastS.gadScore);
  const burnHigh = !!(burnDone ?? burnLast?.answers) && burnNeedsSupport((burnDone ?? burnLast?.answers) as number[]);
  const day = (d: string) => dateLabel(d, loc, { day: 'numeric', month: 'short' });
  return (
    <>
      <DaySwitcher day={selectedDay} today={todayKey} onChange={setSelectedDay} data-testid="screen-day" />
      <SortableStack pageId="mind.screen" className={GRID} testId="mind-screen" items={[
        ...(showBurn ? [{ id: 'burn', node: <CheckInStepper kind="burnout" date={selectedDay} onFinished={(r) => setBurnDone((r as { answers?: number[] }).answers ?? [])} /> }]
          : burnLast?.answers ? [{ id: 'burnlast', node: (
            <Card className="mind-latest" data-testid="burn-latest">
              <div className="mind-trend__head"><h2 className="ui-card__title">{t('care.burn.title')}</h2><span className="ui-muted">{day(burnLast.date)}</span></div>
              <BurnSummary answers={burnLast.answers} />
              <p className="ui-muted mind-sum__cmp">{t('care.burn.next', { day: dateLabel(shiftDay(burnLast.date, 30), loc, { day: 'numeric', month: 'long' }) })}</p>
            </Card>) }] : []),
        ...(burnHigh && !lowWeek && !highDoctor ? [{ id: 'burnhigh', node: <HighNote /> }] : []),
        ...(showStepper ? [{ id: 'stepper', node: <CheckInStepper kind="week" date={selectedDay} onFinished={() => setFinished(true)} /> }] : []),
        ...(last && !showStepper ? [{ id: 'latest', node: (
          <Card className="mind-latest" data-testid="mind-latest">
            <div className="mind-trend__head"><h2 className="ui-card__title">{t('mind.week.latest')}</h2><span className="ui-muted">{day(last.date)}</span></div>
            <WeekSummary answers={last.answers} />
            <p className="ui-muted mind-sum__cmp" data-testid="next-due">{t('mind.week.next', { day: dateLabel(nextDue(refl.items, selectedDay), loc, { weekday: 'long' }) })}</p>
          </Card>) }] : []),
        ...(lowWeek || highDoctor ? [{ id: 'high', node: <HighNote /> }] : []),
        ...(rh.length ? [{ id: 'history', node: (
          <Card className="mind-trend" data-testid="mind-week-history">
            <h2 className="ui-card__title">{t('mind.week.history')}</h2>
            <ul className="water__list">
              {[...rh].reverse().slice(0, 12).map((r) => (
                <li key={r.id}>
                  <SwipeRow id={r.id} revealed={revealed === r.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void refl.remove(r.id, t('mind.week.removed')); }} label={t('mind.week.remove')} testId="week-row">
                    <div className="mind-hist"><span className="mind-entry__time">{day(r.date)}</span><span>{weekWords(r.answers, t as never).opener}</span></div>
                  </SwipeRow>
                </li>
              ))}
            </ul>
          </Card>) }] : []),
        { id: 'doctor', node: (
          <Card className="mind-doctor" data-testid="mind-doctor">
            <h2 className="ui-card__title">{t('mind.screen.title')}</h2>
            <p className="ui-muted mind-doctor__intro">{t('mind.screen.introShort')}</p>
            <WhyNote testId="doctor-why">{t('mind.screen.intro')}</WhyNote>
            {lastS && <p className="ui-muted mind-doctor__intro">{t('mind.screen.last')} · {day(lastS.date)}</p>}
            <SeeLink to="/mind/doctor" data-testid="doctor-open">{t('mind.screen.open')}</SeeLink>
          </Card>) },
      ]} />
    </>
  );
}

/** Mind > For my doctor: the standard PHQ-2 + GAD-2, exactly as published, with the numbers a doctor wants (they are shown only here and in the doctor report). */
export function MindDoctor() {
  const { t } = useTranslation();
  const loc = useLoc();
  const scr = useLog('screenings');
  const [started, setStarted] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const sh = screenHistory(scr.items), lastS = sh.at(-1);
  const high = !!lastS && needsSupportLine(lastS.phqScore, lastS.gadScore);
  const day = (d: string) => dateLabel(d, loc, { day: 'numeric', month: 'short' });
  return (
    <>
      <SectionHeader eyebrow={t('mind.screen.title2')} title={t('mind.screen.title')} />
      <Link to="/mind/screen" className="ui-link mind-back" data-testid="doctor-back"><ChevronLeft className="nav-icon" aria-hidden="true" />{t('nav.screen')}</Link>
      <SortableStack pageId="mind.doctor" className={GRID} testId="mind-doctor-page" items={[
        started ? { id: 'stepper', node: <CheckInStepper kind="doctor" /> } : { id: 'start', node: (
          <Card className="mind-doctor">
            <p className="ui-muted mind-doctor__intro">{t('mind.screen.intro')}</p>
            {lastS && (
              <>
                <div className="mind-score"><span>{t('mind.screen.last')} · {day(lastS.date)}</span></div>
                <div className="mind-score"><span>{t('mind.screen.moodScore')}</span><b data-testid="doctor-phq">{t('mind.screen.of6', { n: lastS.phqScore })}</b></div>
                <div className="mind-score"><span>{t('mind.screen.worryScore')}</span><b data-testid="doctor-gad">{t('mind.screen.of6', { n: lastS.gadScore })}</b></div>
              </>
            )}
            <Button block onClick={() => setStarted(true)} data-testid="doctor-start">{t('mind.screen.start')}</Button>
          </Card>) },
        ...(high ? [{ id: 'high', node: <Card className="mind-highcard" data-testid="doctor-note-link"><SeeLink to="/mind/screen">{t('mind.screen.seeNote')}</SeeLink></Card> }] : []),
        ...(sh.length ? [{ id: 'history', node: (
          <Card className="mind-trend" data-testid="doctor-history">
            <h2 className="ui-card__title">{t('mind.screen.history')}</h2>
            {sh.length > 1 && (['phq', 'gad'] as const).map((k) => (
              <div key={k} className="mind-trend__chart">
                <div className="ui-muted mind-trend__cap">{t(k === 'phq' ? 'mind.screen.moodScore' : 'mind.screen.worryScore')}</div>
                <TrendChart values={sh.slice(-12).map((s) => (k === 'phq' ? s.phqScore : s.gadScore))} labels={sh.slice(-12).map((s) => day(s.date))} min={0} max={6} dashed={k === 'gad'} label={t(k === 'phq' ? 'mind.screen.moodScore' : 'mind.screen.worryScore')} testId={`${k}-trend`} />
              </div>
            ))}
            <ul className="water__list">
              {[...sh].reverse().slice(0, 12).map((s) => (
                <li key={s.id}>
                  <SwipeRow id={s.id} revealed={revealed === s.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void scr.remove(s.id, t('mind.screen.removed')); }} label={t('mind.screen.remove')} testId="screen-row">
                    <div className="mind-hist"><span className="mind-entry__time">{day(s.date)}</span><span>{t('mind.screen.moodShort')} {s.phqScore}/6</span><span>{t('mind.screen.worryShort')} {s.gadScore}/6</span></div>
                  </SwipeRow>
                </li>
              ))}
            </ul>
          </Card>) }] : []),
      ]} />
    </>
  );
}

const CALM_KINDS: { kind: CalmKind; icon: LucideIcon }[] = [
  { kind: 'breathing', icon: Wind }, { kind: 'lookAround', icon: Eye }, { kind: 'grounding', icon: Hand }, { kind: 'bodyScan', icon: Waves },
];
/** Mind > Calm: the calm exercises (one tap opens the full-screen guide) and your recent calm moments. */
export function MindCalm() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const loc = useLoc();
  const show = useCalmUi((s) => s.show);
  const log = useLog('calmLog');
  const todayKey = dayKey();
  const paramDay = params.get('day');
  const validDay = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) && paramDay <= todayKey ? paramDay : null;
  const [day, setDayState] = useState(validDay ?? todayKey);
  const setDay = (nextDay: string) => {
    setDayState(nextDay);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextDay === todayKey) next.delete('day');
      else next.set('day', nextDay);
      return next;
    }, { replace: true });
  };
  const [revealed, setRevealed] = useState<string | null>(null);
  const recent = log.items.filter((c) => !c.deletedAt).sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '')).slice(0, 8);
  const len = (s: number) => (s >= 60 ? t('mind.calm.min', { n: Math.round(s / 60) }) : t('mind.calm.sec', { n: s }));
  return (
    <>
      <DaySwitcher day={day} today={todayKey} onChange={setDay} data-testid="calm-day" />
      <SortableStack pageId="mind.calm" className={GRID} testId="mind-calm" items={[
      { id: 'kinds', node: (
        <Card className="mind-calm" data-testid="mind-calm-card">
          <h2 className="ui-card__title">{t('mind.calm.title')}</h2>
          <ul className="mind-calm__list">
            {CALM_KINDS.map(({ kind, icon: Icon }) => (
              <li key={kind}>
                <button type="button" className="mind-calm__row" onClick={() => show(kind, undefined, day)} data-testid={`mind-calm-${kind}`}>
                  <span className="mind-calm__icon"><Icon className="nav-icon" aria-hidden="true" /></span>
                  <span className="mind-recs__text"><b>{t(`calm.kind.${kind}`)}</b><span className="ui-muted">{t(`calm.kindHint.${kind}`)}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </Card>) },
      ...(recent.length ? [{ id: 'recent', node: (
        <Card data-testid="mind-calm-recent">
          <h2 className="ui-card__title">{t('mind.calm.recent')}</h2>
          <ul className="water__list">
            {recent.map((c) => (
              <li key={c.id}>
                <SwipeRow id={c.id} revealed={revealed === c.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void log.remove(c.id, t('mind.calm.removed')); }} label={t('mind.journal.remove')} testId="calm-row">
                  <div className="mind-hist"><span className="mind-entry__time">{dateLabel(c.date, loc, { day: 'numeric', month: 'short' })}</span><span>{t(`calm.kind.${c.kind}`)}</span><span className="ui-muted">{len(c.durationSec)}{c.helped ? ` · ${t('mind.calm.helped')}` : ''}</span></div>
                </SwipeRow>
              </li>
            ))}
          </ul>
        </Card>) }] : []),
      ]} />
    </>
  );
}

