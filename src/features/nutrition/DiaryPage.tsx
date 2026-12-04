import { useMemo, useState } from 'react';
import { Card, DaySwitcher, SortableStack } from '../../components/ui';
import { useLog } from '../../lib/log';
import type { FoodLogEntry } from '../../lib/db/entities.ts';
import { useProfile } from '../setup/profileStore.ts';
import { removeEntry } from './actions.ts';
import { dayKeyOf, dayTotals } from './diary.ts';
import EntrySheet from './EntrySheet.tsx';
import MealList from './MealList.tsx';
import { DailyStaplesCard } from './DailyStaplesCard.tsx';
import { WaterToday } from '../water/WaterToday';
import SummaryCard from './SummaryCard.tsx';
import HistoryCard from './HistoryCard.tsx';
import { EatingWindow } from './EatingWindow.tsx';
import { PhaseTip } from '../cycle/PhaseTip.tsx';
import './strings.ts';
import './mealStrings.ts';
import './diaryStrings.ts';

export default function DiaryPage() {
  const today = dayKeyOf();
  const [day, setDay] = useState(today);
  const isToday = day === today;
  const log = useLog('foodLog', { date: day });
  const profile = useProfile((s) => s.profile);
  const [editing, setEditing] = useState<FoodLogEntry | null>(null);

  const entries = useMemo(() => [...log.items].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt)), [log.items]);
  const totals = useMemo(() => dayTotals(entries), [entries]);

  const save = (e: FoodLogEntry, patch: Partial<FoodLogEntry>) => { setEditing(null); void log.update(e.id, patch); };
  const remove = (e: FoodLogEntry) => { setEditing(null); void removeEntry(e.id); };

  return (
    <div className="diary">
      <DaySwitcher day={day} today={today} onChange={setDay} data-testid="diary-day" />

      <SortableStack pageId="diary" className="diary__cols" items={[
        { id: 'tip', node: isToday ? <PhaseTip tab="nutrition" className="diary-tip" /> : null },
        { id: 'summary', node: <SummaryCard totals={totals} weightKg={profile?.weightKg} ageYears={profile?.ageYears} date={day} /> },
        { id: 'history', node: <HistoryCard today={today} selected={day} onPick={setDay} /> },
        { id: 'window', node: <EatingWindow /> },
        { id: 'staples', node: <DailyStaplesCard date={day} testId="staples-diary" /> },
        { id: 'water', node: <WaterToday date={day} /> },
        { id: 'meals', node: <Card className="meals" data-testid="meals"><MealList entries={entries} day={day} onEdit={setEditing} /></Card> },
      ]} />

      <EntrySheet entry={editing} onClose={() => setEditing(null)} onSave={save} onRemove={remove} />
    </div>
  );
}
