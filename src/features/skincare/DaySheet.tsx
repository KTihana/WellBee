import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, Segmented } from '../../components/ui';
import { useLog } from '../../lib/log';
import type { DateKey } from '../../lib/db/entities.ts';
import { findClashes } from '../../lib/skin/clash.ts';
import { normalFeel } from '../../lib/skin/tracker.ts';
import { rednessDue } from '../../lib/skin/treatments.ts';
import { stepProducts, type When } from '../../lib/skin/routine.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { AlsoRow } from '../routine/AlsoRow.tsx';
import { dowText } from '../routine/dates.ts';
import { StepProductPicker } from '../routine/StepProductPicker.tsx';
import { useRowDrag } from '../routine/useRowDrag.ts';
import { weekdayOf } from '../../lib/careDays.ts';
import { nightOfType } from '../../lib/skin/catalog.ts';
import type { SkinNight } from '../../lib/db/entities.ts';
import { FaceCheck } from '../routine/ProgressCard.tsx';
import { StepList } from '../routine/TodayCard.tsx';
import { reorderVisible } from '../../lib/skin/move.ts';
import { effective } from '../../lib/skin/suggest.ts';
import { resetDay, saveRoutine, setDayAdd, setDayNight, setDayOrder, setDaySkip, setFeel, tapStep } from './actions.ts';
import { addPhoto } from './moreActions.ts';
import { Thumb, Viewer } from './PhotosCard.tsx';
import { weekAdd, weekNight, weekSkip } from './weekEdit.ts';
import { NightGlyph } from './NightGlyph.tsx';
import './dayStrings.ts';
import './nightStrings.ts';
import { ClashLines } from './ClashLines.tsx';
import { skinDayRows } from './dayRows.tsx';
import { useTicks, type Skin } from './hooks.ts';
import { RednessFaces } from './RednessCard.tsx';
import './strings.ts';

/**
 * One day in a sheet (opened from Plan or Progress): Morning and Evening as tick rows (past days can be ticked or unticked afterwards), the check-in faces,
 * the redness check when a microneedling session is within two days, and what else was logged that day (massage, session, body / lips / hands).
 */
export function DaySheet({ skin, date, onClose }: { skin: Skin; date: DateKey | null; onClose: () => void }) {
  return (
    <Sheet open={!!date} onClose={onClose} labelledBy="skin-day-title">
      {date && <Body skin={skin} date={date} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ skin, date, onClose }: { skin: Skin; date: DateKey; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const [why, setWhy] = useState(false);
  const ticks = useTicks(date, date);
  const title = `${dowText(date, i18n.language, 'long')} ${new Date(`${date}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { day: 'numeric', month: 'long' })}`;
  const plan = skin.nights(date, 1)[0];
  const night = plan.night;
  const editable = date >= skin.today; // past days can be ticked (logged), not planned
  const [scope, setScope] = useState<'one' | 'week'>('one');
  const [adding, setAdding] = useState<When | null>(null);
  const wd = weekdayOf(date);
  const dayRows = { am: skinDayRows(skin, date, 'am', ticks.am.has(date), t), pm: skinDayRows(skin, date, 'pm', ticks.pm.has(date), t) };
  const dndAm = useRowDrag((f, to) => reorder('am', f.i, to.i), { cross: false, lengthOf: () => dayRows.am.rows.length });
  const dndPm = useRowDrag((f, to) => reorder('pm', f.i, to.i), { cross: false, lengthOf: () => dayRows.pm.rows.length });
  const dnd = { am: dndAm, pm: dndPm };
  function reorder(w: When, from: number, to: number) {
    const ids = dayRows[w].rows.map((r) => r.id); const [m] = ids.splice(from, 1); ids.splice(Math.min(to, ids.length), 0, m);
    if (scope === 'one') void setDayOrder(date, w, ids);
    else { const list = effective(skin.routineProducts, w, skin.saved[w], skin.ranOut); const inList = (id: string) => list.some((p) => p.id === id); void saveRoutine(w, reorderVisible(list, dayRows[w].rows.map((r) => r.id).filter(inList), ids.filter(inList)), skin.saved[w], skin.products); } // every <weekday>: the routine's own order
  }
  const productOf = (id: string) => (skin.allProducts ?? skin.products).find((p) => p.id === id);
  const removeStep = (w: When, id: string) => { const p = productOf(id); if (!p) return; void (scope === 'one' ? setDaySkip(date, id) : weekSkip(skin, w, p, date)); };
  const addStep = (w: When, id: string) => { const p = productOf(id); if (!p) return; void (scope === 'one' ? setDayAdd(date, w, id, true) : weekAdd(skin, w, p, date)); };
  const nightsOffered: SkinNight[] = ['C', ...(['R', 'G', 'A'] as const).filter((n) => !(n === 'A' && skin.level === 'experienced' && night !== 'A') && skin.routineProducts.some((p) => nightOfType(p.type) === n))];
  const pickNight = (n: SkinNight) => void (scope === 'one' ? setDayNight(date, n, plan.auto) : weekNight(skin, n, date));
  const edited = skin.edited.has(date);
  const clashes = [...findClashes(stepProducts(skin.steps('pm', false, night, date, true)), skin.pregnancy, true), ...skin.clashes.filter((c) => c.id.startsWith('preg'))].filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i);
  const due = rednessDue(skin.treatments, date);
  const session = skin.treatments.find((e) => e.kind === 'microneedling' && e.date === date);
  const body = (skin.addonTicks[date] ?? []).map((id) => skin.products.find((p) => p.id === id)?.name).filter(Boolean);
  const mins = skin.massages[date];
  const logged: string[] = [session && t('skin.treat.due'), mins ? t('skin.massage.loggedMin', { n: mins }) : '', body.length ? body.join(' · ') : ''].filter(Boolean) as string[];
  return (
    <div className="sheet__body skin-dayview" data-testid="skin-dayview" data-date={date} data-night={night}>
      <div className="sheet__head">
        <h2 id="skin-day-title" className="ui-card__title" data-testid="skin-day-title">{title}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {plan.reason === 'period' && <p className="skin-dayview__note">{t('skin.hero.gentle')}</p>}
      {editable && (
        <Segmented<'one' | 'week'> label={t('skin.day.scope')} value={scope} onChange={setScope} testId="skin-day-scope"
          options={[{ value: 'one', label: t('skin.day.only'), testId: 'skin-day-scope-one' }, { value: 'week', label: (t('skin.day.everyWd', { returnObjects: true }) as string[])[wd - 1], testId: 'skin-day-scope-week' }]} />
      )}
      {(['am', 'pm'] as const).map((w: When) => {
        const d = dayRows[w];
        const rows = editable ? d.rows.map((r) => (productOf(r.id) ? { ...r, onOpen: () => undefined, onRemove: () => removeStep(w, r.id) } : r)) : d.rows;
        return (
          <section key={w} className="skin-dayblock" data-testid={`skin-day-${w}`}>
            <h3 className="skin-routine__name">{t(`skin.sched.${w}`)}</h3>
            {editable && w === 'pm' && (
              <div className="ui-chips skin-daynights" role="group" aria-label={t('skin.day.night')} data-testid="skin-day-nights">
                {nightsOffered.map((n) => <Chip key={n} active={night === n} onClick={() => pickNight(n)} data-testid={`skin-day-night-${n}`} data-night={n}>{n === 'C' ? t('skin.night.rest') : <><NightGlyph night={n} size={12} /> {t(`skin.tag.${n}`)}</>}</Chip>)}
              </div>
            )}
            <StepList prefix="skin-day" steps={rows} ticked={d.ticked} skipped={d.skipped} onToggle={(id) => void tapStep(w, date, d.everyId, id, d.snap)}
              {...(editable ? { drag: { list: w, rowProps: dnd[w].rowProps, endProps: dnd[w].endProps }, onAddStep: () => setAdding(w) } : {})} />
            <AlsoRow prefix={`skin-day-${w}`} items={d.also} ticked={d.ticked} onToggle={(id) => void tapStep(w, date, d.everyId, id, d.snap)} />
          </section>
        );
      })}
      {adding && <StepProductPicker kind="skin" type="" title={t('skin.day.pick')} open onClose={() => setAdding(null)}
        options={(skin.allProducts ?? skin.products).map((p) => ({ id: p.id, name: p.name }))} onPick={(id) => addStep(adding, id)} />}
      {editable && edited && <Button onClick={() => void resetDay(date)} data-testid="skin-day-back">{t('skin.day.back')}</Button>}
      {!editable && <p className="skin-dayview__note ui-muted" data-testid="skin-day-past">{t('skin.day.pastNote')}</p>}
      <section className="skin-dayblock">
        <h3 className="skin-routine__name">{t('skin.check.title')}</h3>
        <FaceCheck prefix="skin-day" label={t('skin.check.title')} cur={normalFeel(skin.feels[date])} onPick={(k) => void setFeel(date, k)} />
      </section>
      {due && <section className="skin-dayblock"><h3 className="skin-routine__name">{t('skin.treat.redTitle')} · {t('skin.treat.redDay', { count: due.offset })}</h3><RednessFaces session={due.session} offset={due.offset} /></section>}
      <DayPhotosSection skin={skin} date={date} />
      {logged.length > 0 && <p className="skin-dayview__note" data-testid="skin-day-logged">{logged.join(' · ')}</p>}
      {night !== 'C' && <Disclosure open={why} onToggle={() => setWhy(!why)} className="skin-hero__why" testId="skin-hero-why">{t('skin.clash.why')}</Disclosure>}
      {night !== 'C' && why && <p className="skin-dayview__note" data-testid="skin-hero-why-text">{t('skin.hero.why')}</p>}
      <ClashLines clashes={clashes} />
    </div>
  );
}

function DayPhotosSection({ skin, date }: { skin: Skin; date: DateKey }) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const photosLog = useLog('photos');
  const dayPhotos = photosLog.items.filter((p) => p.kind === 'skin' && p.date === date);
  const [viewId, setViewId] = useState<string | null>(null);
  const viewing = viewId ? dayPhotos.find((p) => p.id === viewId) ?? null : null;
  return (
    <section className="skin-dayblock" data-testid="skin-day-photos">
      <div className="skin-dayblock__head">
        <h3 className="skin-routine__name">{t('skin.photos.title')}</h3>
        <Button size="sm" onClick={() => fileRef.current?.click()} data-testid="skin-day-photo-add">
          <Plus className="nav-icon" aria-hidden="true" />{t('skin.photos.add')}
        </Button>
        <input ref={fileRef} type="file" accept="image/*" className="skin-sr" tabIndex={-1} aria-hidden="true" data-testid="skin-day-photo-file"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void addPhoto(f, date); }} />
      </div>
      {dayPhotos.length > 0 && <div className="skin-photos__grid">{dayPhotos.map((p) => <Thumb key={p.id} p={p} onOpen={() => setViewId(p.id)} />)}</div>}
      {viewing && <Viewer photo={viewing} today={skin.today} onClose={() => setViewId(null)} />}
    </section>
  );
}
