import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { RemoveButton, SortableStack, Tick } from '../../components/ui';
import { liftText, type LastLift } from '../../lib/live.ts';
import { NumBox } from './NumBox.tsx';
import type { Row, RowStatus } from './exerciseRows.ts';
import './strings.ts';
import { exLabel } from './names.ts';

const summary = (r: Row) => (r.unit === 'min' ? `${r.durationMin ?? 30} min` : `${r.sets ?? 3} × ${r.reps ?? 10}${r.unit === 'sec' ? ' s' : r.weightKg ? ` · ${r.weightKg} kg` : ''}`);

interface Props {
  rows: Row[];
  onPatch: (id: string, p: Partial<Row>) => void;
  onRemove: (id: string) => void;
  lastOf: (title: string) => LastLift | undefined;
  /** this day's progress per exercise (saved routines): a round tick at the start of each row */
  status?: Map<string, RowStatus>;
  onTick?: (row: Row, on: boolean) => void;
  /** drag to reorder (hold on touch): the page id the order is kept under; the caller applies the order */
  sortId?: string;
  /** a read-only list (the Calendar's routine sheet): rows do not open, only the ticks work */
  plain?: boolean;
}

/** THE list of a routine's exercises: compact rows ("Squat  3 × 8") that open in place to Sets / Reps / kg / Rest and the round trash. Used when making a routine and on every saved routine's card. */
export function ExerciseRows({ rows, onPatch, onRemove, lastOf, status, onTick, sortId, plain }: Props) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);
  const unitLabel = (u: Row['unit']) => (u === 'sec' ? t('fit.builder.sec') : t('fit.builder.reps'));
  const one = (r: Row): ReactNode => {
    const last = r.unit === 'min' ? undefined : lastOf(r.title);
    const open = !plain && openId === r.id;
    const st = status?.get(r.id);
    const part = st && st.setsDone > 0 && st.setsDone < st.setsPlanned && r.unit !== 'min' ? t('fit.rows.sets', { done: st.setsDone, of: st.setsPlanned }) : null;
    return (
      <div className="fit-ex" data-testid="fit-ex" data-open={open ? 'yes' : 'no'} data-done={st?.done ? 'yes' : undefined}>
        <div className="fit-ex__head" data-plain={plain || undefined} onClick={plain ? undefined : () => setOpenId(open ? null : r.id)} data-testid="fit-ex-open">
          {onTick && <Tick label={t('fit.rows.done', { name: exLabel(r.title) })} checked={!!st?.done} onChange={(e) => onTick(r, e.target.checked)} onClick={(e) => e.stopPropagation()} data-testid="fit-ex-tick" />}
          <span className="fit-ex__name">{exLabel(r.title)}</span>
          {open && last ? <span className="ui-muted fit-ex__sum" data-testid="fit-last">{t('fit.builder.last', { text: liftText(last[0], 'kg') })}</span> : <span className="ui-muted fit-ex__sum">{part ?? summary(r)}</span>}
          {!plain && <button type="button" className="fit-ex__chev" aria-expanded={open} aria-label={t('fit.builder.open', { name: exLabel(r.title) })}><ChevronDown className="sheet__chev" aria-hidden="true" /></button>}
        </div>
        {open && (
          <div className="fit-ex__body">
            {r.unit === 'min' ? (
              <div className="fit-boxes fit-boxes--1"><NumBox label={t('fit.builder.minutes')} value={r.durationMin} onChange={(v) => onPatch(r.id, { durationMin: v })} testId="fit-min" /></div>
            ) : (
              <div className={r.unit === 'sec' ? 'fit-boxes fit-boxes--3' : 'fit-boxes'}>
                <NumBox label={t('fit.builder.sets')} value={r.sets} onChange={(v) => onPatch(r.id, { sets: v })} testId="fit-sets" />
                <NumBox label={unitLabel(r.unit)} value={r.reps} onChange={(v) => onPatch(r.id, { reps: v })} testId="fit-reps" />
                {r.unit !== 'sec' && <NumBox label={t('fit.builder.kg')} value={r.weightKg} decimal onChange={(v) => onPatch(r.id, { weightKg: v })} testId="fit-kg" />}
                <NumBox label={t('fit.builder.rest')} value={r.restSec} onChange={(v) => onPatch(r.id, { restSec: v })} testId="fit-rest" />
              </div>
            )}
            <RemoveButton className="fit-ex__x" label={t('fit.builder.removeEx', { name: exLabel(r.title) })} onClick={() => onRemove(r.id)} data-testid="fit-ex-remove" />
          </div>
        )}
      </div>
    );
  };
  if (sortId) return <SortableStack pageId={sortId} className="fit-exlist__rows" items={rows.map((r) => ({ id: r.id, node: one(r), title: r.title }))} />;
  return <div className="fit-exlist__rows">{rows.map((r) => <div key={r.id}>{one(r)}</div>)}</div>;
}
