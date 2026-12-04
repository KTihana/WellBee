import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Button, Card, Chip, CloseButton, DaySwitcher, Disclosure, SortableStack, SwipeRow, Tag } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { useLog } from '../../lib/log';
import { alongside } from '../../lib/gut.ts';
import { bloatingOf, frequency, latestStool, recentStool, shapeOf, STOOL_FLAGS, stoolsOf } from '../../lib/symptoms.ts';
import { shortDay } from '../calendar/dates.ts';
import { LineChart } from '../fitness/LineChart.tsx';
import { dayKey } from '../water/water.ts';
import { StoolSheet } from './StoolSheet.tsx';
import { BloodSheet, BristolSheet, ShapeTiles, SizePicker, bloodSummary } from './StoolParts.tsx';
import { logBloating, logStool, removeHealth, setNoneToday, setStool } from './actions.ts';
import './strings.ts';
import './health.css';

const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]): T[] => l.filter((x) => !x.deletedAt);
const useNum = () => { const { i18n } = useTranslation(); return (n: number, dp = 1) => n.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: dp }); };

/** The flags of one entry (Urgent, Pain, ...) as the shared tags, not bold text. */
function Flags({ e }: { e: Partial<Record<(typeof STOOL_FLAGS)[number], unknown>> }) {
  const { t } = useTranslation();
  const on = STOOL_FLAGS.filter((x) => e[x]);
  return on.length ? <span className="gut-tags">{on.map((x) => <Tag key={x} testId={`stool-tag-${x}`}>{t(`tracker.dig.flag.${x}`)}</Tag>)}</span> : null;
}

/** `?day=YYYY-MM-DD` in the hash route, or null. */
function dayFromLink(): string | null { const d = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('day'); return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; }

const gutDayStore = { day: null as string | null, today: null as string | null };
function useSelectedGutDay(today: string): [string, (next: string) => void] {
  const [day, setDayState] = useState(() => {
    const linked = dayFromLink();
    if (linked && linked <= today) { gutDayStore.day = linked; gutDayStore.today = today; return linked; }
    if (gutDayStore.today === today && gutDayStore.day && gutDayStore.day <= today) return gutDayStore.day;
    gutDayStore.day = today; gutDayStore.today = today;
    return today;
  });
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      if (day === prevToday.current || day > today) { setDayState(today); gutDayStore.day = today; }
      gutDayStore.today = today;
      prevToday.current = today;
    }
  }, [today, day]);
  const setDay = (next: string) => {
    const clamped = next > today ? today : next;
    gutDayStore.day = clamped; gutDayStore.today = today;
    setDayState(clamped);
  };
  return [day, setDay];
}

/** Health > Gut: bowel movements (each its own row in the same `healthLog` store as before), bloating, and, once there are two weeks of data, a plain side-by-side with fibre and water. */
export default function GutPage() {
  const { items } = useLog('healthLog');
  const food = useLog('foodLog').items, water = useLog('waterLog').items;
  const today = dayKey();
  const [day, setDay] = useSelectedGutDay(today);
  const side = useMemo(() => alongside(items, food, water, today), [items, food, water, today]);
  return (
    <>
      <DaySwitcher day={day} today={today} onChange={setDay} data-testid="gut-day" />
      <SortableStack pageId="gut" className="page-grid settings-grid settings-flow" testId="gut-page" items={[
        { id: 'digestion', node: <DigestionCard items={items} today={today} day={day} /> },
        { id: 'earlier', node: <EarlierCard items={items} today={today} day={day} /> },
        ...(side.length >= 2 ? [{ id: 'alongside', node: <AlongsideCard rows={side} /> }] : []),
      ]} />
    </>
  );
}

function AlongsideCard({ rows }: { rows: ReturnType<typeof alongside> }) {
  const { t, i18n } = useTranslation();
  const n = useNum();
  const dash = '–';
  return (
    <Card className="ui-stack" data-testid="gut-alongside">
      <h2 className="ui-card__title">{t('tracker.gut.alongside')}</h2>
      <div className="gut-table" role="table" aria-label={t('tracker.gut.alongside')}>
        <div className="gut-table__row gut-table__head" role="row"><span role="columnheader">{t('tracker.gut.week')}</span><span role="columnheader">{t('tracker.gut.bowel')}</span><span role="columnheader">{t('tracker.gut.fibre')}</span><span role="columnheader">{t('tracker.gut.water')}</span></div>
        {rows.slice(-4).reverse().map((r) => (
          <div key={r.start} className="gut-table__row" role="row" data-testid="gut-alongside-row">
            <span role="cell">{shortDay(r.start, i18n.language)}</span>
            <span role="cell">{r.bowel === null ? dash : n(r.bowel)}</span>
            <span role="cell">{r.fibreG === null ? dash : n(r.fibreG, 0)}</span>
            <span role="cell">{r.waterMl === null ? dash : n(r.waterMl, 0)}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

const DUP_CONFIRM_MS = 8000;

/** One action: "Log one" adds ONE movement now. The shape tiles, blood and the chips only EDIT the newest one (never add). Logging again within 3 minutes asks first. */
function DigestionCard({ items, today, day }: { items: ReturnType<typeof useLog<'healthLog'>>['items']; today: string; day: string }) {
  const { t, i18n } = useTranslation();
  const n = useNum();
  const [sheet, setSheet] = useState<string | null>(null);
  const [exact, setExact] = useState(false);
  const [blood, setBlood] = useState(false);
  const [more, setMore] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const dayStools = stoolsOf(items).filter((e) => e.date === day).sort((a, b) => a.time.localeCompare(b.time) || a.createdAt.localeCompare(b.createdAt));
  const latest = latestStool(items, day);
  const bloated = bloatingOf(items).find((e) => e.date === day);
  const none = alive(items).find((e) => e.kind === 'stoolNone' && e.date === day);
  const f = frequency(items, day);
  /** one point per week with entries; a week with none is left out (unknown, never drawn as zero) */
  const series = f.weeks.filter((w) => w.perDay !== null).map((w) => ({ date: w.start, value: w.perDay! }));
  const ask = params.get('again');
  useEffect(() => { if (ask) { setConfirm(true); setParams({}, { replace: true }); } }, [ask, setParams]);
  useEffect(() => { if (!confirm) return; const id = window.setTimeout(() => setConfirm(false), DUP_CONFIRM_MS); return () => window.clearTimeout(id); }, [confirm]);
  const logOne = () => { if (day === today && recentStool(items, Date.now())) setConfirm(true); else void logStool(day); };
  const shape = latest ? shapeOf(latest) : undefined;
  const caption = !latest ? t('tracker.dig.logFirstShort') : latest.bristol ? t('tracker.bristol.type', { n: latest.bristol }) : shape ? '–' : t('tracker.dig.whatLike');
  const lineOf = (e: (typeof dayStools)[number]) => [e.time, shapeOf(e) ? t(`tracker.shape.${shapeOf(e)!}`) : '', e.size ? t(`tracker.dig.sizes.${e.size}`) : ''].filter(Boolean).join(' · ');
  return (
    <Card className="ui-stack" data-testid="digestion-card">
      <div className="health-head">
        <h2 className="ui-card__title">{t('tracker.dig.cardTitle')}</h2>
        <span className="ui-muted health-count" data-testid="stool-latest-time">{latest?.time ?? '–'}</span>
      </div>
      <div className="health-actions health-actions--log">
        {confirm ? (
          <div className="stool-confirm" role="group" aria-label={t('tracker.dig.again')} data-testid="stool-confirm">
            <span>{t('tracker.dig.again')}</span>
            <Button variant="primary" onClick={() => { setConfirm(false); void logStool(day); }} data-testid="stool-confirm-yes">{t('tracker.dig.yes')}</Button>
            <Button onClick={() => setConfirm(false)} data-testid="stool-confirm-no">{t('tracker.dig.no')}</Button>
          </div>
        ) : (
          <>
            <Button variant="primary" onClick={logOne} data-testid="stool-add"><Plus className="nav-icon" aria-hidden="true" />{t('tracker.dig.logOne')}</Button>
            <Chip active={!!none} disabled={dayStools.length > 0} onClick={() => void setNoneToday(!none, none, day)} data-testid="stool-none">{t('tracker.dig.none')}</Chip>
            <span className="health-count" data-testid="stool-today">{f.today === null ? '–' : t('tracker.dig.today', { n: f.today })}</span>
          </>
        )}
      </div>
      <ShapeTiles entry={latest} />
      <SizePicker entry={latest} />
      <ul className="labs__hist gut-rows">
        <li><button type="button" className="labs__row" disabled={!latest} onClick={() => setExact(true)} data-testid="stool-exact"><span>{t('tracker.dig.exact')}</span><span className="gut-rows__value"><span className="ui-muted" data-testid="stool-caption-text">{caption}</span><ChevronRight className="nav-icon" aria-hidden="true" /></span></button></li>
        <li><button type="button" className="labs__row" disabled={!latest} onClick={() => setBlood(true)} data-testid="stool-blood"><span>{t('tracker.dig.bloodLabel')}</span><span className="gut-rows__value"><span className="ui-muted" data-testid="blood-summary">{latest ? bloodSummary(latest, t as never) : '–'}</span><ChevronRight className="nav-icon" aria-hidden="true" /></span></button></li>
        <li><button type="button" className="labs__row" aria-expanded={more} onClick={() => setMore(!more)} data-testid="stool-more"><span>{t('tracker.dig.more')}</span><span className="gut-rows__value"><ChevronDown className={`nav-icon${more ? ' gut-rows__open' : ''}`} aria-hidden="true" /></span></button></li>
      </ul>
      {more && (
        <div className="ui-chips" role="group" aria-label={t('tracker.dig.flags')} data-testid="stool-chips">
          {(['urgency', 'pain', 'straining'] as const).map((k) => <Chip key={k} active={!!latest?.[k]} disabled={!latest} onClick={() => latest && void setStool(latest.id, { [k]: !latest[k] || undefined } as never)} data-testid={`stool-flag-${k}`}>{t(`tracker.dig.flag.${k}`)}</Chip>)}
          <Chip active={!!bloated} onClick={() => (bloated ? void removeHealth(bloated, t('tracker.dig.removed')) : void logBloating(day))} data-testid="bloating">{t('tracker.dig.bloated')}</Chip>
        </div>
      )}
      {dayStools.length > 0 && (
        <ul className="labs__hist" data-testid="stool-list">
          {dayStools.map((e) => (
            <li key={e.id}>
              <SwipeRow id={e.id} revealed={revealed === e.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeHealth(e, t('tracker.dig.entryRemoved')); }} label={`${e.time} ${t('tracker.dig.cardTitle')}`} testId="stool-item">
                <button type="button" className="labs__row" onClick={() => setSheet(e.id)} data-testid="stool-row"><span>{lineOf(e)}</span><Flags e={e} /></button>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
      <div className="field" data-testid="stool-freq">
        <span className="field__label">{t('tracker.dig.weekBars')}</span>
        {series.length > 1 && <LineChart testId="stool-chart" points={series} from={series[0].date} to={today} unit={t('tracker.dig.perDayUnit')} label={t('tracker.dig.weekBars')} decimals={1} locale={i18n.language === 'hr' ? 'hr-HR' : 'en-GB'} fromLabel={shortDay(series[0].date, i18n.language)} toLabel={shortDay(today, i18n.language)} />}
        <p className="ui-muted labs__empty" data-testid="stool-avg">{f.perDay === null ? t('tracker.dig.unknown') : `${t('tracker.dig.avgDay', { n: n(f.perDay) })} · ${t('tracker.dig.knownDays', { n: f.knownDays })}`}</p>
      </div>
      <StoolSheet id={sheet} onClose={() => setSheet(null)} />
      <BristolSheet entry={exact ? latest : undefined} onClose={() => setExact(false)} />
      <BloodSheet entry={blood ? latest : undefined} onClose={() => setBlood(false)} />
    </Card>
  );
}

/** Every earlier bowel movement, newest first: swipe to remove, tap to edit (the same rows as today's list). */
function EarlierCard({ items, today, day }: { items: ReturnType<typeof useLog<'healthLog'>>['items']; today: string; day: string }) {
  const { t, i18n } = useTranslation();
  const [sheet, setSheet] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const rows = stoolsOf(items).filter((e) => e.date !== day).sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  if (!rows.length) return null;
  const row = (e: (typeof rows)[number]) => (
    <li key={e.id}>
      <SwipeRow id={e.id} revealed={revealed === e.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeHealth(e, t('tracker.dig.entryRemoved')); }} label={`${e.date} ${e.time}`} testId="stool-past-item">
        <button type="button" className="labs__row" onClick={() => setSheet(e.id)} data-testid="stool-past-row"><span>{[shortDay(e.date, i18n.language), e.time, shapeOf(e) ? t(`tracker.shape.${shapeOf(e)!}`) : '', e.size ? t(`tracker.dig.sizes.${e.size}`) : ''].filter(Boolean).join(' · ')}</span><Flags e={e} /></button>
      </SwipeRow>
    </li>
  );
  return (
    <Card className="ui-stack" data-testid="stool-earlier">
      <h2 className="ui-card__title">{t('tracker.dig.history')}</h2>
      <ul className="labs__hist">{rows.slice(0, 5).map(row)}</ul>
      {rows.length > 5 && <Disclosure className="health-more" open={false} onToggle={() => setAll(true)} testId="stool-earlier-all">{t('tracker.sx.showAll')}</Disclosure>}
      <Sheet open={all} onClose={() => setAll(false)} labelledBy="stool-all-title">
        <div className="sheet__body" data-testid="stool-all">
          <div className="sheet__head"><h2 id="stool-all-title" className="ui-card__title">{t('tracker.dig.history')}</h2><CloseButton onClick={() => setAll(false)} /></div>
          <ul className="labs__hist">{rows.map(row)}</ul>
        </div>
      </Sheet>
      <StoolSheet id={sheet} onClose={() => setSheet(null)} />
    </Card>
  );
}
