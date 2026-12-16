import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Camera, Feather } from 'lucide-react';
import { useHiddenSections, useSectionOn } from '../lib/sections';
import { Button, Card, DaySwitcher, SectionHeader, SortableStack, type SortItem } from '../components/ui';
import { dayKey } from '../features/water/water.ts';
import { PendingCard } from '../features/pending/PendingCard';
import { PillsCard } from '../features/today/PillsCard';
import { BackupReminder } from '../features/backup/BackupReminder';
import { CalmNudge } from '../features/calm/CalmNudge';
import { FeelingCard, LastNightCard } from '../features/today/CheckInCard';
import { CheckInExtras } from '../features/mind/CareCards';
import { checkinFirst } from '../features/today/checkinLogic';
import { LOW_ENERGY_CARD_IDS, useLowEnergyDay } from '../features/today/lowEnergy';
import { QuickLogCard } from '../features/today/QuickLogCard';
import { PeriodCard } from '../features/today/PeriodCard';
import { HeadsUpCard } from '../features/today/HeadsUpCard';
import { MoreToday } from '../features/today/MoreToday';
import { ReviewNudge } from '../features/review/ReviewNudge';
import { TodayNotes } from '../features/today/TodayNotes';
import { TodaySummary } from '../features/today/TodaySummary';
import { RipplesCard } from '../features/today/RipplesCard';
import { TopActions } from '../features/today/TopActions';
import { useNow } from '../features/today/useNow';
import { YourPlan } from '../features/today/YourPlan';
import { HomeCare } from '../features/routine/HomeCare';
import { PeptideDueRow } from '../features/peptides/PeptideDueRow';
import { HabitsCard } from '../features/habits/HabitsCard';
import { DailyStaplesCard } from '../features/nutrition/DailyStaplesCard';
import { WaterToday } from '../features/water/WaterToday';
import { TodayTeasCard } from '../features/teas/TodayTeasCard';
import { SpfNote } from '../features/skincare/SpfNote';
import { dateEyebrow } from './Placeholder';
import '../features/scanner/strings.ts';

const ProductPhotoScannerSheet = lazy(() => import('../features/scanner/ProductPhotoScannerSheet.tsx'));

/**
 * Today. Order is decided ONCE when the page opens (never while she is on it): morning = summary, check-in, then the rest; later = summary, plan, eaten, water, then the check-in.
 * Phone: one stack; desktop: two columns with the same gap; the plan spans two rows. Cards never resize when something is answered.
 */
export function Today() {
  const { i18n, t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const now = useNow();
  const todayKey = dayKey(now);
  const paramDay = params.get('day');
  const validDay = paramDay && /^\d{4}-\d{2}-\d{2}$/.test(paramDay) && paramDay <= todayKey ? paramDay : null;
  const day = validDay ?? todayKey;
  const setDay = (nextDay: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextDay === todayKey) next.delete('day');
      else next.set('day', nextDay);
      return next;
    }, { replace: true });
  };

  const [checkinOnTop] = useState(() => checkinFirst(now));
  const [moodSuggest, setMoodSuggest] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [lowEnergy, toggleLowEnergy, setLowEnergy] = useLowEnergyDay(day);
  const hidden = useHiddenSections();
  const sleepOn = useSectionOn('sleep');
  const checkin = [
    { id: 'checkin', node: <FeelingCard now={now} date={day} onSuggest={setMoodSuggest} extra={<CheckInExtras now={now} date={day} />} />, className: 'sortable-item--half' },
    ...(sleepOn ? [{ id: 'lastnight', node: <LastNightCard now={now} date={day} />, className: 'sortable-item--half' }] : []),
  ];
  const items: SortItem[] = [
    ...(lowEnergy ? [{
      id: 'low-energy-banner',
      node: (
        <Card className="low-energy-banner" data-testid="low-energy-banner">
          <div className="low-energy-banner__text">
            <div className="low-energy-banner__title">
              <Feather className="nav-icon" aria-hidden="true" />
              <span>{t('today.lowEnergy.title')}</span>
            </div>
            <p className="low-energy-banner__desc ui-muted">{t('today.lowEnergy.desc')}</p>
          </div>
          <Button size="sm" onClick={() => setLowEnergy(false)} data-testid="low-energy-exit">
            {t('today.lowEnergy.showAll')}
          </Button>
        </Card>
      ),
      className: 'sortable-item--half',
    }] : []),
    { id: 'quicklog', node: <QuickLogCard day={day} />, className: 'sortable-item--half' },
    { id: 'backup', node: <BackupReminder /> },
    { id: 'notes', node: <TodayNotes />, className: 'sortable-item--strip' },
    { id: 'pending', node: <PendingCard /> },
    { id: 'summary', node: <TodaySummary day={day} />, className: 'sortable-item--half' },
    { id: 'ripples', node: <RipplesCard day={day} />, className: 'sortable-item--half' },
    ...(checkinOnTop ? checkin : []),
    { id: 'period', node: <PeriodCard day={day} />, className: 'sortable-item--half' },
    { id: 'headsup', node: <HeadsUpCard /> },
    { id: 'review', node: <ReviewNudge /> },
    { id: 'calm', node: <CalmNudge skipMood={moodSuggest} /> },
    { id: 'actions', node: <TopActions day={day} /> },
    { id: 'peptides', node: <PeptideDueRow /> },
    { id: 'plan', node: <YourPlan day={day} />, className: 'sortable-item--half' },
    { id: 'care', node: <HomeCare day={day} />, className: 'sortable-item--half' },
    { id: 'supplements', node: <PillsCard day={day} />, className: 'sortable-item--half' },
    { id: 'staples', node: <TodayStaples day={day} />, className: 'sortable-item--half' },
    { id: 'water', node: <WaterToday date={day} />, className: 'sortable-item--half' },
    { id: 'teas', node: <TodayTeasCard day={day} />, className: 'sortable-item--half' },
    { id: 'habits', node: <HabitsCard day={day} /> },
    ...(!checkinOnTop ? checkin : []),
  ];
  const visible = items.filter((it) => {
    if (lowEnergy && !LOW_ENERGY_CARD_IDS.has(it.id)) return false;
    return !hidden.includes(`today:${it.id}`) && !(it.id === 'habits' && hidden.includes('habits'));
  });
  return (
    <>
      <SectionHeader eyebrow={dateEyebrow(i18n.language, now)} title={t('nav.today')} action={<SpfNote />} />
      <div className="today-bar">
        <DaySwitcher day={day} today={todayKey} onChange={setDay} data-testid="today-day" />
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <button
            type="button"
            className="low-energy-btn"
            onClick={() => setScanOpen(true)}
            data-testid="today-scan-btn"
          >
            <Camera className="nav-icon" aria-hidden="true" />
            <span>{t('scanner.scanAny')}</span>
          </button>
          <button
            type="button"
            className="low-energy-btn"
            aria-pressed={lowEnergy}
            onClick={toggleLowEnergy}
            data-testid="low-energy-toggle"
          >
            <Feather className="nav-icon" aria-hidden="true" />
            <span>{lowEnergy ? t('today.lowEnergy.active') : t('today.lowEnergy.toggle')}</span>
          </button>
        </div>
      </div>
      <SortableStack pageId="today" className="today-grid" items={visible} />
      {!lowEnergy && <div className="today-more"><MoreToday /></div>}
      {scanOpen && (
        <Suspense fallback={null}>
          <ProductPhotoScannerSheet open initialMode="auto" date={day} onClose={() => setScanOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

/** Hidden when Nutrition is off. */
function TodayStaples({ day }: { day?: string } = {}) { return useSectionOn('nutrition') ? <DailyStaplesCard testId="staples-today" date={day} /> : null; }
