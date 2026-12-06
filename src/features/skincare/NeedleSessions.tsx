import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Chip, CloseButton, Segmented, SwipeRow, RemoveButton, Tick } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { NEEDLE_SPOTS, NEEDLE_TYPES, type NeedleSetting, type Redness, type TreatmentEntry } from '../../lib/skin/treatments.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { skinNeedleApi, type NeedleApi } from './needleApi.ts';
import { useDateText } from './TreatmentsCard.tsx';
import './moreStrings.ts';

/** The session sheet: date, needle depth, needle type, product used, spots treated, where it was done, and calendar sync. */
export function SessionSheet({ open, onClose, session, today, selectedDate, last, api = skinNeedleApi }: { open: boolean; onClose: () => void; session: TreatmentEntry | null; today: DateKey; selectedDate?: DateKey; last?: TreatmentEntry; api?: NeedleApi }) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="skin-sess-title">
      <Form onClose={onClose} session={session} today={today} selectedDate={selectedDate} last={last} api={api} />
    </Sheet>
  );
}
function Form({ onClose, session, today, selectedDate, last, api }: { onClose: () => void; session: TreatmentEntry | null; today: DateKey; selectedDate?: DateKey; last?: TreatmentEntry; api: NeedleApi }) {
  const { t } = useTranslation();
  const [date, setDate] = useState<DateKey>(session?.date ?? selectedDate ?? today);
  const [depth, setDepth] = useState<number | undefined>(session ? session.depth : last?.depth);
  const [needle, setNeedle] = useState<string | undefined>(session ? session.needle : last?.needle);
  const [product, setProduct] = useState<string>(session?.product ?? last?.product ?? '');
  const [spots, setSpots] = useState<string[]>(session?.spots ?? last?.spots ?? []);
  const [setting, setSetting] = useState<NeedleSetting | undefined>(session ? session.setting : last?.setting);
  const [addToCal, setAddToCal] = useState<boolean>(!session);

  const toggleSpot = (s: string) => setSpots((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanProduct = product.trim() || undefined;
    if (session) {
      await api.update(session.id, { date: date || session.date, depth: depth ?? null, setting: setting ?? null, needle: needle ?? null, product: cleanProduct ?? null, spots: spots.length ? spots : null });
    } else {
      await api.log(date || selectedDate || today, depth, setting, { needle, product: cleanProduct, spots: spots.length ? spots : undefined, addToCal });
    }
    onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} data-testid="skin-sess-form">
      <div className="sheet__head"><h2 id="skin-sess-title" className="ui-card__title">{t(session ? 'skin.treat.editSession' : 'skin.treat.log')}</h2><CloseButton onClick={onClose} /></div>
      <div className="field">
        <label htmlFor="skin-sess-date" className="field__label">{t('skin.treat.date')}</label>
        <input id="skin-sess-date" type="date" className="ui-input field__input" value={date} max={today} onChange={(e) => setDate(e.target.value)} data-testid="skin-sess-date" />
      </div>
      <span className="field__label" id="skin-sess-depth-l">{t('skin.treat.depth')}</span>
      <div className="ui-chips" role="group" aria-labelledby="skin-sess-depth-l">
        {api.depths.map((d) => <Chip key={d} active={depth === d} onClick={() => setDepth(depth === d ? undefined : d)} data-testid={`skin-sess-depth-${d}`}>{t('skin.treat.mm', { n: d })}</Chip>)}
      </div>
      <span className="field__label" id="skin-sess-needle-l">{t('skin.treat.needleType')}</span>
      <div className="ui-chips" role="group" aria-labelledby="skin-sess-needle-l">
        {NEEDLE_TYPES.map((n) => <Chip key={n} active={needle === n} onClick={() => setNeedle(needle === n ? undefined : n)} data-testid={`skin-sess-needle-${n}`}>{t(`skin.treat.needleTypes.${n}`)}</Chip>)}
      </div>
      <div className="field">
        <label htmlFor="skin-sess-product" className="field__label">{t('skin.treat.product')}</label>
        <input id="skin-sess-product" type="text" className="ui-input field__input" value={product} onChange={(e) => setProduct(e.target.value)} placeholder={t('skin.treat.productPh')} data-testid="skin-sess-product" />
      </div>
      <span className="field__label" id="skin-sess-spots-l">{t('skin.treat.spots')}</span>
      <div className="ui-chips" role="group" aria-labelledby="skin-sess-spots-l">
        {NEEDLE_SPOTS.map((s) => <Chip key={s} active={spots.includes(s)} onClick={() => toggleSpot(s)} data-testid={`skin-sess-spot-${s}`}>{t(`skin.treat.spotNames.${s}`)}</Chip>)}
      </div>
      <span className="field__label" id="skin-sess-set-l">{t('skin.treat.setting')}</span>
      <Segmented<NeedleSetting | ''> labelledBy="skin-sess-set-l" value={setting ?? ''} onChange={(v) => setSetting(v === setting || !v ? undefined : v)}
        options={(['home', 'clinic'] as const).map((s) => ({ value: s, label: t(`skin.treat.${s}`), testId: `skin-sess-set-${s}` }))} />
      {!session && (
        <div className="ui-row" data-testid="skin-sess-cal-wrap" onClick={() => setAddToCal((v) => !v)}>
          <Tick checked={addToCal} onChange={(e) => setAddToCal(e.target.checked)} label={t('skin.treat.addCalOnSave')} data-testid="skin-sess-cal" onClick={(e) => e.stopPropagation()} />
          <span>{t('skin.treat.addCalOnSave')}</span>
        </div>
      )}
      <div className="sheet__actions">
        {session && <RemoveButton onClick={() => { onClose(); void api.remove(session.id); }} data-testid="skin-sess-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" data-testid="skin-sess-save">{t('skin.treat.save')}</Button>
      </div>
    </form>
  );
}

const diffDays = (from: DateKey, to: DateKey): number => Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000);

function relativeAgo(date: DateKey, today: DateKey, t: ReturnType<typeof useTranslation>['t']): string {
  const d = diffDays(date, today);
  if (d === 0) return t('skin.treat.agoToday');
  if (d === 1) return t('skin.treat.agoYesterday');
  if (d > 1 && d < 14) return t('skin.treat.agoDays', { count: d });
  if (d >= 14 && d < 60) return t('skin.treat.agoWeeks', { count: Math.round(d / 7) });
  if (d >= 60) return t('skin.treat.agoMonths', { count: Math.round(d / 30) });
  if (d === -1) return t('skin.treat.inTomorrow');
  return t('skin.treat.inDays', { count: Math.abs(d) });
}

/** Session history, newest first: date, product, depth/needle/where specs, treated spots, and redness timeline. Tap a session to edit or remove it. */
export function SessionsCard({ sessions, today, selectedDate, last, api = skinNeedleApi }: { sessions: TreatmentEntry[]; today: DateKey; selectedDate?: DateKey; last?: TreatmentEntry; api?: NeedleApi }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const [edit, setEdit] = useState<TreatmentEntry | null>(null);
  const [rev, setRev] = useState<string | null>(null);
  return (
    <Card className="skin-sessions ui-stack" data-testid="skin-sessions">
      <div className="skin-sess__head">
        <h2 className="ui-card__title">{t('skin.treat.history')}</h2>
        {sessions.length > 0 && <span className="skin-sess__count">{t('skin.treat.loggedCount', { count: sessions.length })}</span>}
      </div>
      {sessions.length === 0 ? <p className="ui-muted skin-empty" data-testid="skin-treat-empty">{t('skin.treat.none')}</p> : (
        <ul className="skin-sess-list">
          {sessions.map((e) => {
            const specs = [
              e.depth !== undefined ? { label: t('skin.treat.lblDepth'), value: t('skin.treat.mm', { n: e.depth }) } : null,
              e.needle ? { label: t('skin.treat.lblNeedle'), value: t(`skin.treat.needleTypes.${e.needle}`, { defaultValue: e.needle }) } : null,
              e.setting ? { label: t('skin.treat.lblWhere'), value: t(`skin.treat.${e.setting}`) } : null,
            ].filter((x): x is { label: string; value: string } => x !== null);
            const spotsText = e.spots?.length ? e.spots.map((s) => t(`skin.treat.spotNames.${s}`, { defaultValue: s })).join(', ') : '';
            const trail = (['0', '1', '2'] as const)
              .map((k, idx) => ({ day: idx, level: e.redness?.[k] as Redness | undefined }))
              .filter((x): x is { day: number; level: Redness } => !!x.level);
            return (
              <li key={e.id} className="skin-sess" data-testid="skin-treat-row">
                <SwipeRow id={e.id} revealed={rev === e.id} setRevealed={setRev} onRemove={() => void api.remove(e.id)} label={dateText(e.date)} className="rt-swipe">
                  <button type="button" className="skin-sess__btn" onClick={() => setEdit(e)} aria-label={`${t('skin.treat.editSession')} ${dateText(e.date)}`} data-testid="skin-treat-edit">
                    <span className="skin-sess__header">
                      <span className="skin-sess__top">
                        <span className="skin-sess__date">{dateText(e.date)}</span>
                        <span className="skin-sess__ago">{relativeAgo(e.date, today, t)}</span>
                      </span>
                      {e.product && <span className="skin-sess__product">{e.product}</span>}
                    </span>
                    {specs.length > 0 && (
                      <span className="skin-sess__specs">
                        {specs.map((s) => (
                          <span key={s.label} className="skin-sess__spec">
                            <span className="skin-sess__val">{s.value}</span>
                            <span className="skin-sess__lbl">{s.label}</span>
                          </span>
                        ))}
                      </span>
                    )}
                    {spotsText && (
                      <span className="skin-sess__sec">
                        <span className="skin-sess__lbl">{t('skin.treat.lblTreated')}</span>
                        <span className="skin-sess__spots">{spotsText}</span>
                      </span>
                    )}
                    {trail.length > 0 && (
                      <span className="skin-sess__sec">
                        <span className="skin-sess__lbl">{t('skin.treat.lblRedness')}</span>
                        <span className="skin-sess__trail" data-testid="skin-treat-trail">
                          {trail.map((item, i) => {
                            const align = trail.length === 1 || i === 0 ? 'start' : i === trail.length - 1 ? 'end' : 'center';
                            return (
                              <Fragment key={item.day}>
                                {i > 0 && <span className="skin-sess__line" aria-hidden="true" />}
                                <span className="skin-sess__node" data-align={align}>
                                  <span className="skin-sess__dot" data-level={item.level} aria-hidden="true" />
                                  <span className="skin-sess__rval">{t(`skin.treat.rd.${item.level}`)}</span>
                                  <span className="skin-sess__rday">{t('skin.treat.dayShort', { n: item.day })}</span>
                                </span>
                              </Fragment>
                            );
                          })}
                        </span>
                      </span>
                    )}
                  </button>
                </SwipeRow>
              </li>
            );
          })}
        </ul>
      )}
      <SessionSheet open={!!edit} onClose={() => setEdit(null)} session={edit} today={today} selectedDate={selectedDate} last={last} api={api} />
    </Card>
  );
}
