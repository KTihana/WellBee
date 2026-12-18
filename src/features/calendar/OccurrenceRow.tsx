import { useRef, useState } from 'react';
import { ChevronDown, GripVertical } from 'lucide-react';
import { TickMark } from '../../components/ui';
import { useTranslation } from 'react-i18next';
import type { Occurrence } from '../../lib/calendar.ts';
import { toggleOccurrenceDone } from './hooks.ts';
import { StartIcon } from '../live';
import { dropDateAt, moveOccurrenceToDay } from './drag.ts';
import './strings.ts';
import './routineStrings.ts';
import { routineLabel } from '../fitness/names.ts';
import { routineTarget } from './routineTarget.ts';
import { useRoutines } from './routines.ts';
import { RoutineDay } from './RoutineDay.tsx';

/** One agenda row: a 1-tap tick on the left, the item (tap = details) in the middle. Done = solid, skipped = faded. */
export function OccurrenceRow({ occ, onOpen }: { occ: Occurrence; onOpen: (o: Occurrence) => void }) {
  const { t } = useTranslation();
  const { item, status } = occ;
  const [expanded, setExpanded] = useState(false);
  const { routines } = useRoutines();
  const routine = routines.find((r) => r.id === item.routineId);
  const target = routineTarget(item, routine);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const start = useRef<{ x: number; y: number; over: Element | null } | null>(null);
  const over = (el: Element | null) => { if (start.current?.over !== el) { start.current?.over?.classList.remove('cal-drop--over'); el?.classList.add('cal-drop--over'); if (start.current) start.current.over = el; } };
  const targetEl = (e: React.PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop-date]') ?? null;
  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => { if (e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); start.current = { x: e.clientX, y: e.clientY, over: null }; setDrag({ dx: 0, dy: 0 }); };
  const onMove = (e: React.PointerEvent) => { if (!start.current) return; setDrag({ dx: e.clientX - start.current.x, dy: e.clientY - start.current.y }); over(targetEl(e)); };
  const end = (e: React.PointerEvent, drop: boolean) => {
    if (!start.current) return;
    const date = drop ? dropDateAt(e.clientX, e.clientY) : null;
    over(null); start.current = null; setDrag(null);
    if (date) void moveOccurrenceToDay(occ, date);
  };
  const meta = [occ.time ?? t('calendar.allDay'), t(`calendar.kind.${item.type}`), item.durationMin ? `${item.durationMin} min` : null, status === 'skipped' ? t('calendar.skipped') : null].filter(Boolean).join(' · ');
  return (
    <div className={`cal-occ-wrap${expanded ? ' cal-occ-wrap--expanded' : ''}`} data-testid="cal-occ-wrap">
      <div className={`cal-occ cal-occ--${status}${drag ? ' cal-occ--drag' : ''}`} data-testid="cal-occ" data-status={status} style={drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}>
        <button type="button" className="cal-occ__tick" aria-pressed={status === 'done'} aria-label={t(status === 'done' ? 'calendar.untick' : 'calendar.tick', { title: routineLabel(item.routineId, item.title) })}
          onClick={() => void toggleOccurrenceDone(occ.itemId, occ.date)} data-testid="cal-tick">
          <TickMark />
        </button>
        <button type="button" className="cal-occ__main" onClick={() => onOpen(occ)} data-testid="cal-open">
          <span className="cal-occ__dot" data-kind={item.type} aria-hidden="true" />
          <span className="cal-occ__text">
            <span className="cal-occ__title">{routineLabel(item.routineId, item.title)}</span>
            <span className="ui-muted">{meta}</span>
          </span>
        </button>
        <button type="button" className="cal-occ__grip" aria-label={t('calendar.dragHandle', { title: routineLabel(item.routineId, item.title) })} data-testid="cal-grip"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)}>
          <GripVertical className="nav-icon" aria-hidden="true" />
        </button>
        {status === 'pending' && (
          <span className="row-slot">
            <StartIcon routineId={item.routineId} itemId={occ.itemId} date={occ.date} title={routineLabel(item.routineId, item.title)} />
          </span>
        )}
      </div>
      {target && (
        <div className="cal-occ__subbar">
          <button
            type="button"
            className="cal-occ__toggle"
            aria-expanded={expanded}
            aria-label={t(expanded ? 'calendar.routine.hideSteps' : 'calendar.routine.showSteps')}
            onClick={() => setExpanded((v) => !v)}
            data-testid="cal-occ-toggle"
          >
            <span className="cal-occ__toggle-text">{t(expanded ? 'calendar.routine.hideSteps' : 'calendar.routine.showSteps')}</span>
            <ChevronDown className={`cal-occ__chevron${expanded ? ' cal-occ__chevron--open' : ''}`} aria-hidden="true" />
          </button>
        </div>
      )}
      {expanded && target && (
        <div className="cal-occ__inline-routine" data-testid="cal-occ-inline-steps">
          <RoutineDay target={target} date={occ.date} routine={routine} onClose={() => {}} inline />
        </div>
      )}
    </div>
  );
}
