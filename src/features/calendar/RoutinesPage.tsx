import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Link } from 'react-router';
import { CalendarPlus, Check, ChevronLeft, Dumbbell, ListChecks, Pill, Plus, Sparkles } from 'lucide-react';
import { Button, Card, SectionHeader, SortableStack } from '../../components/ui';
import type { CalendarItem, Routine, RoutineKind } from '../../lib/db/entities.ts';
import { repeatText, repeatToRule } from '../../lib/routines.ts';
import { dayKey } from '../water/water.ts';
import { putOnCalendar, takeOffCalendar, useRoutines } from './routines.ts';
import { RoutineSheet } from './RoutineSheet.tsx';
import { openSuggestions, UseSuggestion } from './suggestions.tsx';
import { WindDownSuggestion } from '../sleep/WindDownCard.tsx';
import './strings.ts';
import { routineLabel } from '../fitness/names.ts';

const ICONS: Record<RoutineKind, typeof Dumbbell> = { workout: Dumbbell, skincare: Sparkles, supplement: Pill, custom: ListChecks };

/** "Mon, Wed, Fri · 18:00" while on the calendar, otherwise "Not on calendar". */
function summary(r: Routine, item: CalendarItem | undefined, t: TFunction): string {
  if (!item) return t('routines.notOn');
  const wd = [0, 1, 2, 3, 4, 5, 6].map((i) => t(`calendar.wd.${i}`));
  const rep = repeatText(item.recurrence, wd, (n) => (n === 1 ? t('routines.daily') : t('routines.every', { n })), t('routines.once'));
  return [rep, item.time].filter(Boolean).join(' · ');
}

/**
 * All routines the user made, on the calendar or not. Extension point: suggested routines (source 'wellbee') will be listed
 * here later with an "Add to calendar" button.
 */
export default function RoutinesPage() {
  const { t } = useTranslation();
  const { routines, onCalendar, loading } = useRoutines();
  const [editing, setEditing] = useState<Routine | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <div className="page-grid cal" data-testid="routines-page">
      <div className="span-all">
        <SectionHeader eyebrow={<Link to="/calendar" className="cal-back"><ChevronLeft className="nav-icon" aria-hidden="true" />{t('routines.back')}</Link>} title={t('routines.title')} />
      </div>
      <div className="span-all cal-newbar">
        <Button variant="primary" onClick={() => setAdding(true)} data-testid="routine-new"><Plus className="nav-icon" aria-hidden="true" />{t('routines.new')}</Button>
      </div>
      <SortableStack pageId="calendar.routines" className="span-all" items={[{ id: 'list', node: (
      <Card className="routine-list" data-testid="routine-list">
        {!loading && routines.length === 0 && openSuggestions(routines).length === 0 && <p className="ui-muted cal-empty">{t('routines.empty')}</p>}
        <WindDownSuggestion />
        {!loading && openSuggestions(routines).map((sg) => {
          const Icon = ICONS[sg.kind];
          const name = t(`routines.sug.${sg.key}.name`);
          return (
            <div key={sg.key} className="routine-row" data-testid="routine-suggestion" data-key={sg.key}>
              <div className="routine-row__main">
                <span className="routine-row__icon" data-kind={sg.kind}><Icon className="nav-icon" aria-hidden="true" /></span>
                <span className="routine-row__text">
                  <span className="routine-row__name">{name}</span>
                  <span className="ui-muted">{t('routines.suggested')} · {summary({ defaultRepeat: sg.repeat } as Routine, { recurrence: repeatToRule(sg.repeat, dayKey()), time: sg.time } as CalendarItem, t)}</span>
                </span>
              </div>
              <UseSuggestion sg={sg} />
            </div>
          );
        })}
        {routines.map((r) => {
          const item = onCalendar.get(r.id);
          const Icon = ICONS[r.kind];
          return (
            <div key={r.id} className="routine-row" data-testid="routine-row" data-on={item ? 'yes' : 'no'}>
              <button type="button" className="routine-row__main" onClick={() => setEditing(r)} aria-label={t('routines.openRoutine', { name: routineLabel(r.id, r.name) })}>
                <span className="routine-row__icon" data-kind={r.kind}><Icon className="nav-icon" aria-hidden="true" /></span>
                <span className="routine-row__text">
                  <span className="routine-row__name">{routineLabel(r.id, r.name)}</span>
                  <span className="ui-muted">{summary(r, item, t)}</span>
                </span>
              </button>
              <button type="button" className={`routine-toggle${item ? ' routine-toggle--on' : ''}`} aria-pressed={!!item} data-testid="routine-toggle"
                aria-label={t(item ? 'routines.toggleOff' : 'routines.toggleOn', { name: routineLabel(r.id, r.name) })}
                onClick={() => void (item ? takeOffCalendar(item, dayKey()) : putOnCalendar(r))}>
                {item ? <Check className="routine-toggle__check" aria-hidden="true" /> : <CalendarPlus className="routine-toggle__check" aria-hidden="true" />}{t(item ? 'routines.onShort' : 'routines.addShort')}
              </button>
            </div>
          );
        })}
      </Card>) }]} />
      <RoutineSheet open={adding} onClose={() => setAdding(false)} />
      <RoutineSheet open={!!editing} onClose={() => setEditing(null)} routine={editing ?? undefined} linked={editing ? onCalendar.get(editing.id) : undefined} />
    </div>
  );
}
