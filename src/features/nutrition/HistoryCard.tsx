import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { parseISO } from 'date-fns';
import { Card, CloseButton, MacroLegend, Segmented, StackedMacroBar } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { useLog } from '../../lib/log';
import type { DateKey } from '../../lib/db/entities.ts';
import { useProfile } from '../setup/profileStore.ts';
import { fmtKcal } from './calorieStrings.ts';
import { averageTotals, averages, historyDays, niceTicks, type DayMacros } from './macroSplit.ts';
import { NutrientList } from './NutrientList.tsx';
import { mergeSupplementAverages } from './supplementNutrients.ts';
import { useCalorieBase } from './useCalorieBudget.ts';
import { useKnownWeightKg } from './useKnownWeight.ts';
import { useNutrientTargets } from './useNutrientTargets.ts';
import './strings.ts';
import './summaryStrings.ts';
import './historyStrings.ts';

type Range = '7' | '30';
const ROOM = 1.08;

/**
 * Calories by day for the last 7 or 30 days: one stacked bar per day (protein / carbs / fat), a dashed line at that day's own goal (with its workout allowance),
 * hatch + cap on what went past it. A day with nothing logged is an empty slot, never a zero. A tap on a bar opens that day. Fixed height, so 7 / 30 never moves the page.
 */
export default function HistoryCard({ today, selected, onPick }: { today: DateKey; selected: DateKey; onPick: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const [range, setRange] = useState<Range>('7');
  const [details, setDetails] = useState(false);
  const [tip, setTip] = useState<DateKey | null>(null);
  const n = Number(range);
  const food = useLog('foodLog').items;
  const workouts = useLog('workouts').items;
  const base = useCalorieBase();
  const profile = useProfile((s) => s.profile);
  const weightKg = useKnownWeightKg(profile?.weightKg);
  const days = useMemo(() => historyDays({ entries: food, workouts, base, weightKg, to: today, days: n }), [food, workouts, base, weightKg, today, n]);
  const avg = useMemo(() => averages(days), [days]);
  const ticks = useMemo(() => niceTicks(Math.max(...days.map((d) => Math.max(d.split.total, d.budget)), 1)), [days]);
  const top = ticks[ticks.length - 1];
  const from = days[0].date;
  const lastDate = days[days.length - 1].date;
  const hasGaps = days.length > 1 && Math.round((parseISO(lastDate).getTime() - parseISO(from).getTime()) / 864e5) >= days.length;
  const loc = lang === 'hr' ? 'hr-HR' : 'en-GB';
  const dateLong = (d: DateKey) => parseISO(d).toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' });
  const clean = (x: string) => x.replace(/\./g, '');
  // <= 7 logged days: "16 Nov" when days were skipped or "Mo 9" when consecutive; > 7 days: every 7th bar counted back from the latest logged day
  const xLabel = (d: DateKey, i: number) => (days.length <= 7
    ? (hasGaps ? clean(parseISO(d).toLocaleDateString(loc, { day: 'numeric', month: 'short' })) : `${clean(parseISO(d).toLocaleDateString(loc, { weekday: 'short' })).slice(0, 2)} ${parseISO(d).getDate()}`)
    : (days.length - 1 - i) % 7 === 0 ? clean(parseISO(d).toLocaleDateString(loc, { day: 'numeric', month: 'short' })) : '');
  const slotLabel = (d: (typeof days)[number]) => (!d.logged ? t('hist.dayEmpty', { date: dateLong(d.date) }) : d.over
    ? t('hist.dayOver', { date: dateLong(d.date), kcal: fmtKcal(Math.round(d.macros.kcal)), over: fmtKcal(Math.round(d.macros.kcal - d.budget)) })
    : t('hist.day', { date: dateLong(d.date), kcal: fmtKcal(Math.round(d.macros.kcal)), goal: fmtKcal(Math.round(d.budget)) }));
  const shownDay = days.find((d) => d.date === (tip ?? selected)) ?? days[days.length - 1];
  const g = (v: number) => Math.round(v);
  type MacroKey = 'protein' | 'carbs' | 'fat';
  // a macro nobody knew is "–", never 0 g; a no-break space keeps the number and its unit together
  const macroG = (m: DayMacros, k: MacroKey) => (m.known[k] ? `${g(m[k])}\u00a0g` : '–');
  const avgG = (v: number | null) => (v == null ? '–' : `${v}\u00a0g`);
  return (
    <Card className="hist" data-testid="history">
      <div className="hist__head">
        <h2 className="ui-card__title">{t('hist.title')}</h2>
        <Segmented className="hist__range" label={t('hist.range')} value={range} onChange={(v) => { setRange(v); }} testId="hist-range"
          options={[{ value: '7', label: t('hist.days7'), testId: 'hist-7' }, { value: '30', label: t('hist.days30'), testId: 'hist-30' }]} />
      </div>
      <div className="hist__tip" data-testid="hist-tip" data-date={shownDay.date}>
        <div className="hist__tipmain">
          <span className="hist__tiptext"><b>{dateLong(shownDay.date)}</b>{shownDay.logged ? <> · {t('hist.kcal', { kcal: fmtKcal(g(shownDay.macros.kcal)) })}</> : <span className="ui-muted"> · {t('hist.none')}</span>}</span>
          <button type="button" className="hist__open ui-link" onClick={() => { onPick(shownDay.date); setTip(null); }} disabled={shownDay.date === selected} data-testid="hist-open" aria-hidden={shownDay.date === selected || undefined} tabIndex={shownDay.date === selected ? -1 : 0}>{t('hist.open')}<ChevronRight className="nav-icon" aria-hidden="true" /></button>
        </div>
        <div className="hist__tipmacros ui-muted">{shownDay.logged ? [['pAbbr', 'protein'], ['cAbbr', 'carbs'], ['fAbbr', 'fat']].map(([a, k]) => `${t(`hist.${a}`)} ${macroG(shownDay.macros, k as MacroKey)}`).join(' · ') : ''}</div>
      </div>
      <div className="hist__chart" data-days={n} role="group" aria-label={t('hist.chart')} data-testid="hist-chart">
        <div className="hist__y" aria-hidden="true">
          <span className="hist__ysize">{fmtKcal(top)}</span>
          <div className="hist__yin">{ticks.map((v) => <span key={v} className="hist__ytick" style={{ bottom: `${(v / top) * 100}%` }}>{fmtKcal(v)}</span>)}</div>
        </div>
        <div className="hist__plot">
          {ticks.slice(1).map((v) => <span key={v} className="hist__grid" aria-hidden="true" style={{ bottom: `${(v / top) * 100}%` }} />)}
          <span className="hist__goal-label" style={{ bottom: `${(base / top) * 100}%` }} data-testid="hist-goal-label">{t('hist.goal', { kcal: fmtKcal(Math.round(base)) })}</span>
          <div className="hist__bars">
            {days.map((d) => (
              <button key={d.date} type="button" className={`hist__slot${d.date === shownDay.date ? ' hist__slot--on' : ''}`} onClick={() => { onPick(d.date); setTip(null); }} aria-label={slotLabel(d)} aria-pressed={d.date === shownDay.date}
                data-testid="hist-day" data-date={d.date} data-logged={d.logged || undefined} data-over={d.over || undefined}>
                <span className="hist__col">
                  <StackedMacroBar p={d.split.p} c={d.split.c} f={d.split.f} rest={d.split.rest} goal={d.budget} scale={top} orientation="vertical" size="column" label={slotLabel(d)} />
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="hist__xrow" aria-hidden="true">
          {days.map((d, i) => <span key={d.date} className={`hist__x${d.date === shownDay.date ? ' hist__x--on' : ''}${d.logged ? '' : ' hist__x--empty'}`}><span>{xLabel(d.date, i)}</span></span>)}
        </div>
      </div>
      <MacroLegend />
      <div className="hist__avg" data-testid="hist-avg">
        {avg ? (
          <>
            <div className="hist__line"><b>{t('hist.avg', { kcal: fmtKcal(avg.kcal) })}</b> · {t('hist.near', { near: avg.near, n: avg.logged })}</div>
            <div className="hist__line ui-muted">{t('hist.pAbbr')} {avgG(avg.protein)} · {t('hist.cAbbr')} {avgG(avg.carbs)} · {t('hist.fAbbr')} {avgG(avg.fat)}</div>
          </>
        ) : <div className="hist__line ui-muted">{t('hist.empty')}</div>}
      </div>
      <button type="button" className="ui-link hist__details" onClick={() => setDetails(true)} disabled={!avg} data-testid="hist-details">{t('hist.details')}<ChevronRight className="nav-icon" aria-hidden="true" /></button>
      <Sheet open={details} onClose={() => setDetails(false)} labelledBy="hist-sheet-title">
        {details && <Details from={from} to={today} days={n} onClose={() => setDetails(false)} age={profile?.ageYears} kg={profile?.weightKg} food={food} />}
      </Sheet>
    </Card>
  );
}

function Details({ from, to, days, onClose, age, kg, food }: { from: DateKey; to: DateKey; days: number; onClose: () => void; age?: number; kg?: number; food: Parameters<typeof averageTotals>[0] }) {
  const { t } = useTranslation();
  const { targets, dna, dnaProfile, veg } = useNutrientTargets(to, age, kg);
  const supps = useLog('supplements').items;
  const completions = useLog('calendarCompletions').items;
  const totals = useMemo(() => {
    const base = averageTotals(food, from, to);
    return mergeSupplementAverages(base, supps, completions, from, to);
  }, [food, supps, completions, from, to]);
  return (
    <div className="sheet__body" data-testid="hist-sheet">
      <div className="sheet__head">
        <h2 id="hist-sheet-title" className="ui-card__title">{t('hist.sheetTitle', { n: days })}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <p className="ui-muted hist__note">{t('hist.sheetNote')}</p>
      <NutrientList totals={totals} targets={targets} dna={dna} profile={dnaProfile} veg={veg} />
    </div>
  );
}

