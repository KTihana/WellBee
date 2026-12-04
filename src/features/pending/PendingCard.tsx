import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Stethoscope } from 'lucide-react';
import { Button, Card, CloseButton, Tick } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { useSettings } from '../../store/settings';
import { dayKeyOf } from '../nutrition/diary.ts';
import { doseLabel } from '../today/doseLabel.ts';
import { addPending, displayName, findPending, groupByDest, isSupplement, writeBatchState, type Batch, type PendingItem } from './pending.ts';
import './strings.ts';
import './pending.css';

const lbl = (d: { dose: number; unit: string }, lang: string) => doseLabel({ dose: d.dose, doseUnit: d.unit }, lang);

/**
 * Today: "N products ready to add" for a batch of products that ships with the app (see pending.ts). One compact row: "N products ready · Add all · Review". In the sheet: one round tick per row, all on; "Add all" puts them
 * on their shelves with one Undo; "Review" opens a sheet with the list (and "Not now" until tomorrow, "Dismiss" for good). It takes no space once there is nothing to offer.
 */
export function PendingCard() {
  const [found, setFound] = useState<{ batch: Batch; items: PendingItem[] } | null>(null);
  useEffect(() => { let on = true; void findPending().then((f) => { if (on) setFound(f); }).catch(() => undefined); return () => { on = false; }; }, []);
  return found ? <Offer batch={found.batch} items={found.items} onGone={() => setFound(null)} /> : null;
}

function Offer({ batch, items, onGone }: { batch: Batch; items: PendingItem[]; onGone: () => void }) {
  const { t, i18n } = useTranslation();
  const pregnancy = useSettings((s) => s.pregnancy) !== 'off';
  // a supplement that is not for pregnancy starts unticked while pregnancy mode is on; everything else is ticked
  const [off, setOff] = useState<ReadonlySet<string>>(() => new Set(items.filter((i) => pregnancy && isSupplement(i) && i.pregnancySafe === false).map((i) => i.id)));
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const chosen = items.filter((i) => !off.has(i.id));
  const flip = (id: string) => setOff((o) => { const n = new Set(o); if (!n.delete(id)) n.add(id); return n; });
  const run = async (fn: () => Promise<unknown>) => { if (busy) return; setBusy(true); try { await fn(); onGone(); } catch { setBusy(false); } };
  const label = chosen.length === items.length ? t('pending.addAll') : chosen.length ? t('pending.addSome', { count: chosen.length }) : t('pending.add');
  const add = () => void run(() => addPending(batch, chosen));
  return (
    <Card className="span-2 pending" data-testid="pending-card">
      <div className="pending__row">
        <div className="pending__title" data-testid="pending-title">{t('pending.ready', { count: items.length })}</div>
        <div className="pending__actions">
          <Button size="sm" variant="primary" disabled={!chosen.length || busy} onClick={add} data-testid="pending-add">{label}</Button>
          <Button size="sm" onClick={() => setOpen(true)} data-testid="pending-review">{t('pending.review')}</Button>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="pending-sheet-title">
        <div className="sheet__body ui-stack" data-testid="pending-sheet">
          <div className="sheet__head">
            <h2 id="pending-sheet-title" className="ui-card__title">{t('pending.title', { count: items.length })}</h2>
            <CloseButton onClick={() => setOpen(false)} />
          </div>
          {groupByDest(items).map((g) => (
            <section className="pending__group" key={g.dest} data-testid="pending-group" data-dest={g.dest}>
              <div className="pending__head">{t(`pending.shelf.${g.dest}`)}</div>
              <ul className="supp__list">
                {g.items.map((i) => {
                  const id = `pending-${i.id}`, name = displayName(i);
                  return (
                    <li className="supp-row" key={i.id} data-testid="pending-row" data-on={off.has(i.id) ? '0' : '1'}>
                      <Tick id={id} label={t('pending.tick', { name })} checked={!off.has(i.id)} onChange={() => flip(i.id)} data-testid="pending-tick" />
                      <label htmlFor={id} className="supp-row__main">
                        <span className="supp-row__name">{name}</span>
                        {isSupplement(i) && <span className="supp-row__sub">{i.doses.map((d) => `${lbl(d, i18n.language)} ${t(`pending.slot.${d.slot}`)}`).join(', ')}</span>}
                        {pregnancy && isSupplement(i) && i.pregnancySafe === false && <span className="fresh supp-row__flag" data-testid="pending-preg"><Stethoscope className="nav-icon" aria-hidden="true" />{t('pending.noPregnancy')}</span>}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <Button variant="primary" block disabled={!chosen.length || busy} onClick={add} data-testid="pending-sheet-add">{label}</Button>
          <div className="pending__more">
            <Button size="sm" disabled={busy} onClick={() => void run(() => writeBatchState(batch.id, { state: 'later', day: dayKeyOf() }))} data-testid="pending-later">{t('pending.later')}</Button>
            <Button size="sm" disabled={busy} onClick={() => void run(() => writeBatchState(batch.id, { state: 'dismissed' }))} data-testid="pending-dismiss">{t('pending.dismiss')}</Button>
          </div>
        </div>
      </Sheet>
    </Card>
  );
}
