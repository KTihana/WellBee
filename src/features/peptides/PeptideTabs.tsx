import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DaySwitcher, SortableStack } from '../../components/ui';
import { CheckCard, DosesCard, NextDoseCard, PregnancyNote, SupplyNotes, VialsCard, VitalsCard } from './PeptideCards.tsx';
import { GuideFold, SourcesFold } from './Guide.tsx';
import { FOLDS } from './guide.ts';
import { usePeptides, type Peptides } from './data.ts';
import './strings.ts';
import './guideStrings.ts';

/** `?day=YYYY-MM-DD` in the hash route, or null. */
function dayFromLink(): string | null { const d = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('day'); return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; }

const peptideDayStore = { day: null as string | null, today: null as string | null };
function useSelectedPeptideDay(today: string): [string, (next: string) => void] {
  const [day, setDayState] = useState(() => {
    const linked = dayFromLink();
    if (linked && linked <= today) { peptideDayStore.day = linked; peptideDayStore.today = today; return linked; }
    if (peptideDayStore.today === today && peptideDayStore.day && peptideDayStore.day <= today) return peptideDayStore.day;
    peptideDayStore.day = today; peptideDayStore.today = today;
    return today;
  });
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      if (day === prevToday.current || day > today) { setDayState(today); peptideDayStore.day = today; }
      peptideDayStore.today = today;
      prevToday.current = today;
    }
  }, [today, day]);
  const setDay = (next: string) => {
    const clamped = next > today ? today : next;
    peptideDayStore.day = clamped; peptideDayStore.today = today;
    setDayState(clamped);
  };
  return [day, setDay];
}

/** Peptides: pill sub-tabs Today | Log | Supplies | Guide, one export per tab. */
function Tab({ children }: { children: (d: Peptides) => ReactNode }) { return <>{children(usePeptides())}</>; }

export function PeptidesToday() {
  return <Tab>{(d) => <TodayBody data={d} />}</Tab>;
}
function TodayBody({ data: d }: { data: Peptides }) {
  const [day, setDay] = useSelectedPeptideDay(d.today);
  return (
    <>
      <DaySwitcher day={day} today={d.today} onChange={setDay} data-testid="peptides-day" />
      <SortableStack pageId="peptides.today" className="rt-cols" testId="peptides" items={[
        { id: 'warn', node: <PregnancyNote /> },
        { id: 'next', node: <NextDoseCard data={d} day={day} /> },
        { id: 'check', node: <CheckCard data={d} day={day} /> },
        { id: 'notes', node: <SupplyNotes data={d} /> },
      ]} />
    </>
  );
}
export function PeptidesLog() {
  return <Tab>{(d) => <LogBody data={d} />}</Tab>;
}
function LogBody({ data: d }: { data: Peptides }) {
  const [day, setDay] = useSelectedPeptideDay(d.today);
  return (
    <>
      <DaySwitcher day={day} today={d.today} onChange={setDay} data-testid="peptides-log-day" />
      <SortableStack pageId="peptides.log" className="rt-cols" testId="peptides-log" items={[
        { id: 'doses', node: <DosesCard data={d} day={day} /> },
        { id: 'vitals', node: <VitalsCard data={d} /> },
      ]} />
    </>
  );
}
export function PeptidesSupplies() { return <Tab>{(d) => <SortableStack pageId="peptides.supplies" className="rt-cols" testId="peptides-supplies" items={[{ id: 'vials', node: <VialsCard data={d} /> }]} />}</Tab>; }
export function PeptidesGuide() {
  return (
    <SortableStack pageId="peptides.guide" className="rt-cols" testId="peptides-guide" items={[
      { id: 'warn', node: <PregnancyNote /> },
      ...FOLDS.map((f) => ({ id: f.id, node: <GuideFold id={f.id} startOpen={f.id === 'status'} /> })),
      { id: 'sources', node: <SourcesFold /> },
    ]} />
  );
}
