import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import './strings';
import { Glass } from './Glass';
import { glassCount, glassFills, litres, tapTargetGlasses } from './glasses';
import { useWaterGoal } from './useWaterGoal';
import { Card, Disclosure, DnaBadge, SwipeRow } from '../../components/ui';
import { LogEditor } from '../../components/log/LogEditor';
import { useLog } from '../../lib/log';
import type { WaterEntry } from '../../lib/db/entities.ts';
import { addWater, dayKey, removeLatestWater, removeWater, setWaterGlasses, sortWater, waterFields } from './water';

/** Water card (Today and Diary): a row of glasses (tap glass N to set the day to N glasses, tap the highest filled one to step back one), + / - do the same; tap the total for the day's glasses (swipe or hover icon removes, tap edits). */
export function WaterToday({ date }: { date?: string } = {}) {
  const { t } = useTranslation();
  const day = date ?? dayKey();
  const log = useLog('waterLog', { date: day });
  const [editing, setEditing] = useState<WaterEntry | null>(null);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof log.history>>>([]);
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const items = sortWater(log.items);
  const total = items.reduce((s, e) => s + e.ml, 0);
  const { glasses: goal, dna: goalDna } = useWaterGoal();
  const [why, setWhy] = useState(false);
  const fills = glassFills(total, goal);
  const n = glassCount(total);
  const label = n >= goal ? t('water.glassesMore', { count: n, l: litres(total) }) : t('water.glassesOf', { n, count: goal, l: litres(total) });

  const edit = async (e: WaterEntry) => { setHistory(await log.history(e.id)); setEditing(e); };

  return (
    <Card className="water">
      <div className="water__head">
        <div>
          <div className="ui-card__title">{t('water.title')}{goalDna && <DnaBadge markers={goalDna.markers} from={t('water.goalValue', { count: goalDna.from })} to={t('water.goalValue', { count: goal })} />}</div>
          <Disclosure className="water__total" open={open} onToggle={() => setOpen(!open)} testId="water-total-btn" label={`${label}, ${total} ml. ${open ? t('water.hideList') : t('water.showList')}`}>
            <span className="ui-muted" data-testid="water-total" data-ml={total}>{label}</span>
          </Disclosure>
        </div>
        <div className="water__btns">
          <button type="button" className="icon-btn water__minus" aria-label={t('water.removeLast')} disabled={items.length === 0} onClick={() => void removeLatestWater(items)} data-testid="water-minus">
            <Minus className="nav-icon" aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn" aria-label={t('water.add')} onClick={() => void addWater(undefined, day)} data-testid="water-plus">
            <Plus className="nav-icon" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="water__glasses" role="group" aria-label={t('water.glassesLabel')} data-testid="water-glasses">
        {fills.map((f, i) => {
          const cls = `water__glass${f >= 1 ? ' water__glass--full' : ''}`;
          return (
            <button key={i} type="button" className={cls} aria-label={t('water.setGlasses', { count: i + 1 })} aria-pressed={f >= 1} data-testid="water-glass"
              onClick={() => void setWaterGlasses(items, tapTargetGlasses(total, i + 1), day)}><Glass fill={f} /></button>
          );
        })}
      </div>
      <Disclosure className="water__why" open={why} onToggle={() => setWhy(!why)} testId="water-why-toggle">{t('water.why')}</Disclosure>
      {why && (
        <div className="water__whytext" data-testid="water-why">
          <p className="ui-muted">{t('water.whyText')}</p>
        </div>
      )}
      {open && items.length > 0 && (
        <ul className="water__list" data-testid="water-list">
          {items.map((e) => (
            <li key={e.id}>
              <SwipeRow id={e.id} revealed={revealed === e.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeWater(e); }} label={`${e.ml} ml`} testId="water-entry">
                <button type="button" className="water__row" aria-label={`${t('log.edit')}: ${e.ml} ml ${e.time ?? ''}`} onClick={() => void edit(e)}>
                  <span className="water__ml">{e.ml} ml</span>
                  <span className="water__time">{e.time ?? ''}</span>
                </button>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
      <LogEditor open={!!editing} title={t('water.editTitle')} fields={waterFields(t)} values={(editing ?? {}) as unknown as Record<string, unknown>} history={history}
        onClose={() => setEditing(null)}
        onSave={(v) => { const id = editing!.id; setEditing(null); void log.update(id, { ml: Number(v.ml) || editing!.ml, time: v.time as string | undefined, date: String(v.date ?? editing!.date) }); }}
        onDelete={() => { const id = editing!.id; setEditing(null); void log.remove(id, t('water.removed')); }} />
    </Card>
  );
}
