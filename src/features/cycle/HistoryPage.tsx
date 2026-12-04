import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ChevronLeft, Pencil } from 'lucide-react';
import { Card, SectionHeader, SortableStack } from '../../components/ui';
import { cycleHistory, summarizeHistory, type CycleRecord } from '../../lib/cycle-history.ts';
import type { DateKey } from '../../lib/db/entities.ts';
import { DaySheet } from './DaySheet.tsx';
import { FlowDrop } from './FlowIcons.tsx';
import { useCycle } from './store.ts';
import { FaceIcon } from '../../components/ui/FaceIcons.tsx';
import { MOOD_SCALE } from '../today/scales.ts';
import { FLOW_COLOUR_HEX } from './dayLevels.ts';
import type { Flow } from './symptoms.ts';
import './strings.ts';
import './historyStrings.ts';
import '../../styles/cycle-history.css';

/** The data behind the page (and the PDF export later): records newest first plus the summary. */
export function useCycleHistory() {
  const { loaded, model, days } = useCycle();
  return useMemo(() => {
    const records = cycleHistory(model, days);
    return { loaded, records, summary: summarizeHistory(records) };
  }, [loaded, model, days]);
}

function dateLabel(lang: string, key: DateKey, today: DateKey): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Intl.DateTimeFormat(lang === 'hr' ? 'hr-HR' : 'en-GB', { day: 'numeric', month: 'short', ...(y === Number(today.slice(0, 4)) ? {} : { year: 'numeric' }) }).format(new Date(y, m - 1, d));
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="hist-stat">
      <div className="ui-stat">{value}</div>
      <div className="ui-muted">{label}</div>
      {sub && <div className="ui-muted hist-stat__sub">{sub}</div>}
    </div>
  );
}

/** Past cycles (#/cycle/history): averages and shortest / longest on top, then one card per cycle (newest first). Tap a cycle to edit its days and period. */
export default function HistoryPage() {
  const { t, i18n } = useTranslation();
  const { today } = useCycle();
  const { loaded, records, summary } = useCycleHistory();
  const [edit, setEdit] = useState<DateKey | null>(null);
  const days = (n: number) => t('cycle.history.days', { count: n });
  const lang = i18n.language;
  const level = (n: number) => Math.min(4, Math.max(1, Math.round(n))) as Flow;
  return (
    <>
      <SectionHeader eyebrow={<Link to="/cycle" className="cal-back"><ChevronLeft className="nav-icon" aria-hidden="true" />{t('cycle.history.back')}</Link>} title={t('cycle.history.title')} />
      {!loaded ? null : records.length === 0 ? (
        <SortableStack pageId="cycle.history" className="rt-cols" items={[{ id: 'empty', node: <Card><p className="ui-empty">{t('cycle.history.empty')}</p></Card> }]} />
      ) : (
        <SortableStack pageId="cycle.history" className="rt-cols" items={[
          { id: 'summary', node: (
          <Card className="hist-summary" data-testid="hist-summary">
            {summary.cycles > 0 ? (
              <div className="hist-stats">
                {summary.avgCycle !== undefined && <Stat label={t('cycle.history.average')} value={days(summary.avgCycle)} />}
                {summary.avgPeriod !== undefined && <Stat label={t('cycle.history.averagePeriod')} value={days(summary.avgPeriod)} />}
                {summary.shortest && <Stat label={t('cycle.history.shortest')} value={days(summary.shortest.days)} sub={dateLabel(lang, summary.shortest.start, today)} />}
                {summary.longest && <Stat label={t('cycle.history.longest')} value={days(summary.longest.days)} sub={dateLabel(lang, summary.longest.start, today)} />}
              </div>
            ) : <p className="ui-empty">{t('cycle.history.none')}</p>}
          </Card>) },
          ...records.map((r: CycleRecord) => ({ id: `c-${r.start}`, node: (
                <Card className="hist-card" data-open="" onClick={() => setEdit(r.start)} data-testid="hist-card">
                  <div className="hist-card__btn">
                    <span className="hist-card__head">
                      <button type="button" className="hist-card__date hist-card__open" onClick={(e) => { e.stopPropagation(); setEdit(r.start); }} aria-label={`${t('cycle.history.edit')}: ${dateLabel(lang, r.start, today)}`}>{dateLabel(lang, r.start, today)}</button>
                      <span className="hist-card__len ui-muted">{r.cycleLength !== undefined ? days(r.cycleLength) : r.current ? t('cycle.history.current') : ''}</span>
                      <Pencil className="nav-icon hist-card__edit" aria-hidden="true" />
                    </span>
                    <span className="hist-card__facts">
                      {r.periodLength !== undefined && <span className="hist-fact"><span className="ui-muted">{t('cycle.history.period')}</span><span className="hist-fact__val">{days(r.periodLength)}</span></span>}
                      {r.avgFlow !== undefined && r.peakFlow !== undefined && (
                        <>
                          <span className="hist-fact" title={t('cycle.history.flowAvg')}><span className="ui-muted">{t('cycle.history.flowAvg')}</span><span className="hist-fact__val hist-drop"><FlowDrop level={level(r.avgFlow)} /></span></span>
                          <span className="hist-fact" title={t('cycle.history.flowPeak')}><span className="ui-muted">{t('cycle.history.flowPeak')}</span><span className="hist-fact__val hist-drop"><FlowDrop level={r.peakFlow} /></span></span>
                        </>
                      )}
                      {r.flowColour && (
                        <span className="hist-fact" title={t('cycle.log.colour')}><span className="ui-muted">{t('cycle.log.colour')}</span><span className="hist-fact__val hist-swatches"><span className="swatch__dot hist-dot" style={{ background: FLOW_COLOUR_HEX[r.flowColour] }} />{r.flowColourEnd && <span className="swatch__dot hist-dot" style={{ background: FLOW_COLOUR_HEX[r.flowColourEnd] }} />}</span></span>
                      )}
                      {r.peakCramps !== undefined && (
                        <span className="hist-fact" title={t('cycle.history.crampsPeak')}><span className="ui-muted">{t('cycle.history.crampsPeak')}</span><span className="hist-fact__val hist-drop"><FaceIcon name={MOOD_SCALE[r.peakCramps].key} /></span></span>
                      )}
                    </span>
                    {r.topSymptoms.length > 0 && (
                      <span className="hist-card__syms ui-muted">{r.topSymptoms.map((k) => t(`cycle.symptom.${k}`)).join(' · ')}</span>
                    )}
                  </div>
                </Card>) })),
        ]} />
      )}
      <DaySheet date={edit} onClose={() => setEdit(null)} />
    </>
  );
}
