import { useMemo, useRef, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { Button, Card, CloseButton, DaySwitcher, Disclosure, SortableStack, SwipeRow } from '../../components/ui';
import type { IllnessEntry, SymptomEntry } from '../../lib/db/health-entities.ts';
import { useLog } from '../../lib/log';
import { currentIllness, episodesPerYear, FEVER_C, groupByDay, illnessDays, illnessesOf, ongoingSymptoms, symptomsOf, tempOf, trends, type Trend } from '../../lib/symptoms.ts';
import { shortDay } from '../calendar/dates.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { dayKey } from '../water/water.ts';
import { endIllness, endSymptom, removeHealth } from './actions.ts';
import { IllnessSheet } from './IllnessSheet.tsx';
import { SymptomSheet } from './SymptomSheet.tsx';
import './strings.ts';
import './health.css';

const RECENT = 5;
const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]): T[] => l.filter((x) => !x.deletedAt);
const useNum = () => { const { i18n } = useTranslation(); return (n: number, dp = 1) => n.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: dp }); };
const nameOf = (e: { symptom: string; other?: string }, t: (k: string) => string) => (e.symptom === 'other' && e.other ? e.other : t(`tracker.symptom.${e.symptom}`));

/** `?day=YYYY-MM-DD` in the hash route, or null. */
function dayFromLink(): string | null { const d = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('day'); return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; }

const symptomsDayStore = { day: null as string | null, today: null as string | null };
function useSelectedSymptomsDay(today: string): [string, (next: string) => void] {
  const [day, setDayState] = useState(() => {
    const linked = dayFromLink();
    if (linked && linked <= today) { symptomsDayStore.day = linked; symptomsDayStore.today = today; return linked; }
    if (symptomsDayStore.today === today && symptomsDayStore.day && symptomsDayStore.day <= today) return symptomsDayStore.day;
    symptomsDayStore.day = today; symptomsDayStore.today = today;
    return today;
  });
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      if (day === prevToday.current || day > today) { setDayState(today); symptomsDayStore.day = today; }
      symptomsDayStore.today = today;
      prevToday.current = today;
    }
  }, [today, day]);
  const setDay = (next: string) => {
    const clamped = next > today ? today : next;
    symptomsDayStore.day = clamped; symptomsDayStore.today = today;
    setDayState(clamped);
  };
  return [day, setDay];
}

/** Health > Symptoms: the symptom diary and sick days (digestion has its own tab, Gut). Each card stands alone, every field is optional. */
export default function SymptomsPage() {
  const { items, loading } = useLog('healthLog');
  const today = dayKey();
  const [day, setDay] = useSelectedSymptomsDay(today);
  const syms = useMemo(() => symptomsOf(items), [items]);
  const [sheet, setSheet] = useState<{ entry?: SymptomEntry; preset?: string; defaultDate?: string } | null>(null);
  const [ill, setIll] = useState<{ entry?: IllnessEntry; defaultDate?: string } | null>(null);
  const tr = useMemo(() => trends(syms, today), [syms, today]);
  return (
    <>
      <DaySwitcher day={day} today={today} onChange={setDay} data-testid="symptoms-day" />
      <SortableStack pageId="symptoms" className="page-grid settings-grid settings-flow" testId="symptoms-page" items={[
        { id: 'diary', node: <DiaryCard syms={syms} items={items} loading={loading} day={day} onOpen={(s) => setSheet({ ...s, defaultDate: s.entry ? undefined : day })} /> },
        ...(tr.length ? [{ id: 'trends', node: <TrendsCard trends={tr} /> }] : []),
        { id: 'sick', node: <SickCard items={items} today={today} day={day} onOpen={(s) => setIll({ ...s, defaultDate: s.entry ? undefined : day })} /> },
      ]} />
      <SymptomSheet open={!!sheet} onClose={() => setSheet(null)} entry={sheet?.entry} preset={sheet?.preset} defaultDate={sheet?.defaultDate} />
      <IllnessSheet open={!!ill} onClose={() => setIll(null)} entry={ill?.entry} defaultDate={ill?.defaultDate} />
    </>
  );
}

/** Every symptom, grouped by day (opened from "Show all"). */
function AllSheet({ open, onClose, days, onOpen }: { open: boolean; onClose: () => void; days: ReturnType<typeof groupByDay>; onOpen: (e: SymptomEntry) => void }) {
  const { t, i18n } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} labelledBy="symptom-all-title">
      <div className="sheet__body" data-testid="symptom-all">
        <div className="sheet__head"><h2 id="symptom-all-title" className="ui-card__title">{t('tracker.sx.title')}</h2><CloseButton onClick={onClose} /></div>
        {days.map((d) => (
          <div key={d.date} className="health-days">
            <p className="health-day">{shortDay(d.date, i18n.language)}</p>
            <ul className="labs__hist">
              {d.entries.map((e) => <li key={e.id}><button type="button" className="labs__row" onClick={() => onOpen(e)}><span>{nameOf(e, t)} · {e.time}</span><b>{e.severity}/10</b></button></li>)}
            </ul>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

function DiaryCard({ syms, items, loading, day: _day, onOpen }: { syms: SymptomEntry[]; items: ReturnType<typeof useLog<'healthLog'>>['items']; loading: boolean; day: string; onOpen: (s: { entry?: SymptomEntry; preset?: string }) => void }) {
  const { t, i18n } = useTranslation();
  const [revealed, setRevealed] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const ongoing = ongoingSymptoms(items);
  const days = groupByDay(syms);
  const recent = [...syms].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)).slice(0, RECENT);
  return (
    <Card className="ui-stack" data-testid="symptom-card">
      <div className="labs__head">
        <h2 className="ui-card__title">{t('tracker.sx.title')}</h2>
        <button type="button" className="labs__add" onClick={() => onOpen({})} aria-label={t('tracker.sx.add')} data-testid="symptom-add"><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      {ongoing.length > 0 && (
        <div className="health-days" data-testid="symptom-ongoing">
          <p className="health-day">{t('tracker.sx.still')}</p>
          {ongoing.map((e) => (
            <div key={e.id} className="health-row" data-testid="symptom-still">
              <span className="health-row__main"><b>{nameOf(e, t)}</b><span className="ui-muted">{t('tracker.sx.since', { when: shortDay(e.date, i18n.language) })} · {e.severity}/10</span></span>
              <Button size="sm" onClick={() => void endSymptom(e)} data-testid="symptom-end">{t('tracker.sx.end')}</Button>
            </div>
          ))}
        </div>
      )}
      {!loading && syms.length === 0 && <p className="ui-empty" data-testid="symptom-empty">{t('tracker.sx.empty')}</p>}
      {recent.length > 0 && (
        <ul className="labs__hist" data-testid="symptom-recent">
          {recent.map((e) => (
            <li key={e.id}>
              <SwipeRow id={e.id} revealed={revealed === e.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeHealth(e, t('tracker.sx.removed')); }} label={nameOf(e, t)} testId="symptom-item">
                <button type="button" className="labs__row" onClick={() => onOpen({ entry: e })} data-testid="symptom-row"><span>{nameOf(e, t)} · {shortDay(e.date, i18n.language)} · {e.time}</span><b>{e.severity}/10</b></button>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
      {syms.length > RECENT && <Disclosure className="health-more" open={false} onToggle={() => setAll(true)} testId="symptom-earlier">{t('tracker.sx.showAll')}</Disclosure>}
      <AllSheet open={all} onClose={() => setAll(false)} days={days} onOpen={(e) => { setAll(false); onOpen({ entry: e }); }} />
    </Card>
  );
}

const DIR = { up: TrendingUp, down: TrendingDown, same: Minus, new: Plus } as const;
function TrendsCard({ trends: list }: { trends: Trend[] }) {
  const { t } = useTranslation();
  const n = useNum();
  return (
    <Card className="ui-stack" data-testid="symptom-trends">
      <h2 className="ui-card__title">{t('tracker.sx.trendTitle')}</h2>
      {list.slice(0, 6).map((x) => {
        const Icon = DIR[x.direction];
        return (
          <div key={x.key} className="health-trend" data-testid="symptom-trend" data-dir={x.direction}>
            <span className="health-row__main"><b>{nameOf(x, t)}</b><span className="ui-muted">{t('tracker.sx.trend', { count: x.count, avg: n(x.avgSeverity) })}</span></span>
            <span className="health-trend__dir"><Icon className="nav-icon" aria-hidden="true" />{t(`tracker.sx.${x.direction}`)}</span>
          </div>
        );
      })}
    </Card>
  );
}

function SickCard({ items, today, day: _day, onOpen }: { items: ReturnType<typeof useLog<'healthLog'>>['items']; today: string; day: string; onOpen: (s: { entry?: IllnessEntry }) => void }) {
  const { t, i18n } = useTranslation();
  const n = useNum();
  const readings = useLog('homeReadings').items;
  const now = currentIllness(items);
  const all = illnessesOf(items);
  const past = all.filter((e) => e.id !== now?.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const per = episodesPerYear(all).slice(0, 2);
  const temp = now ? tempOf(now, readings) : undefined;
  return (
    <Card className="ui-stack" data-testid="sick-card">
      <h2 className="ui-card__title">{t('tracker.ill.title')}</h2>
      {now ? (
        <>
          <button type="button" className="labs__row" onClick={() => onOpen({ entry: now })} data-testid="sick-now">
            <span className="health-row__main"><b>{t(`tracker.ill.${now.type}`)}</b><span className="ui-muted">{t('tracker.ill.now', { when: shortDay(now.date, i18n.language), n: illnessDays(now, today) })}</span></span>
            {temp && <b>{n(temp)} °C{temp >= FEVER_C ? ` · ${t('tracker.ill.fever')}` : ''}</b>}
          </button>
          <Button onClick={() => void endIllness(now)} data-testid="sick-end">{t('tracker.ill.better')}</Button>
        </>
      ) : (
        <Button onClick={() => onOpen({})} data-testid="sick-start">{t('tracker.ill.button')}</Button>
      )}
      {past.length > 0 && (
        <ul className="labs__hist">
          {past.map((e) => (
            <li key={e.id}><button type="button" className="labs__row" onClick={() => onOpen({ entry: e })} data-testid="sick-past"><span>{t(`tracker.ill.${e.type}`)} · {shortDay(e.date, i18n.language)}</span><b>{illnessDays(e, today) === 1 ? t('tracker.ill.day1') : t('tracker.ill.days', { n: illnessDays(e, today) })}</b></button></li>
          ))}
        </ul>
      )}
      {per.length > 0 && <p className="ui-muted labs__empty" data-testid="sick-peryear">{per.map((p) => t('tracker.ill.perYear', { count: p.count, year: p.year })).join(' · ')}</p>}
    </Card>
  );
}
