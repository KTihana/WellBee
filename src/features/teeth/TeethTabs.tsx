import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DaySwitcher, SortableStack } from '../../components/ui';
import { DentistCard, GumsLatelyCard, TrendCard } from './Gums.tsx';
import { GuideCard } from './Guide.tsx';
import { GUIDE } from './guide.ts';
import { TeethPlan } from './TeethPlan.tsx';
import { TeethProducts } from './TeethProducts.tsx';
import { GumCheckCard, TeethToday } from './TeethToday.tsx';
import { useTeeth, type Teeth } from './data.ts';
import './strings.ts';

/** Teeth: the same pill sub-tabs and layout as Skin and Hair care (Today | Plan | Products | Gums | Guide), one export per tab. */
function Tab({ children }: { children: (teeth: Teeth) => ReactNode }) { return <>{children(useTeeth())}</>; }

function dayFromLink(): string | null {
  const d = new URLSearchParams(window.location.hash.split('?')[1] ?? window.location.search).get('day');
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
}

const teethDayStore = { day: null as string | null, today: null as string | null };
export function useSelectedTeethDay(today: Teeth['today']): [Teeth['today'], (next: Teeth['today']) => void] {
  const [day, setDayState] = useState(() => {
    const linked = dayFromLink();
    if (linked && linked <= today) { teethDayStore.day = linked; teethDayStore.today = today; return linked; }
    if (teethDayStore.today === today && teethDayStore.day && teethDayStore.day <= today) return teethDayStore.day;
    teethDayStore.day = today; teethDayStore.today = today;
    return today;
  });
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      if (day === prevToday.current || day > today) { setDayState(today); teethDayStore.day = today; }
      teethDayStore.today = today;
      prevToday.current = today;
    }
  }, [today, day]);
  const setDay = (next: Teeth['today']) => {
    const clamped = next > today ? today : next;
    teethDayStore.day = clamped; teethDayStore.today = today;
    setDayState(clamped);
  };
  return [day, setDay];
}

export function TeethTodayTab() {
  return <Tab>{(teeth) => <TodayBody teeth={teeth} />}</Tab>;
}
function TodayBody({ teeth }: { teeth: Teeth }) {
  const [day, setDay] = useSelectedTeethDay(teeth.today);
  return (
    <>
      <DaySwitcher day={day} today={teeth.today} onChange={setDay} data-testid="teeth-day" />
      <SortableStack pageId="teeth.today" className="rt-cols" testId="teeth" items={[
        { id: 'today', node: <TeethToday teeth={teeth} date={day} /> },
        { id: 'gum', node: <GumCheckCard teeth={teeth} date={day} /> },
      ]} />
    </>
  );
}
export function TeethPlanTab() { return <Tab>{(teeth) => <TeethPlan teeth={teeth} />}</Tab>; }
export function TeethProductsTab() { return <Tab>{(teeth) => <TeethProducts teeth={teeth} />}</Tab>; }
export function TeethGumsTab() {
  return <Tab>{(teeth) => <GumsBody teeth={teeth} />}</Tab>;
}
function GumsBody({ teeth }: { teeth: Teeth }) {
  const [day, setDay] = useSelectedTeethDay(teeth.today);
  return (
    <>
      <DaySwitcher day={day} today={teeth.today} onChange={setDay} data-testid="teeth-day" />
      <SortableStack pageId="teeth.gums" className="rt-cols" testId="teeth-gums" items={[
        { id: 'trend', node: <TrendCard teeth={teeth} today={day} /> },
        { id: 'lately', node: <GumsLatelyCard teeth={teeth} today={day} /> },
        { id: 'dentist', node: <DentistCard teeth={teeth} /> },
      ]} />
    </>
  );
}
export function TeethGuideTab() {
  return <Tab>{() => <SortableStack pageId="teeth.guide" className="rt-cols" testId="teeth-guide" items={GUIDE.map((g) => ({ id: g.id, node: <GuideCard id={g.id} /> }))} />}</Tab>;
}
