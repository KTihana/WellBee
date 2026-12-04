import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Columns2, Plus } from 'lucide-react';
import { Button, Card, CloseButton, Disclosure, RemoveButton } from '../../components/ui';
import { blobs } from '../../lib/db/blobs.ts';
import type { Photo } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { PhotoReminderToggle, usePhotoReminder } from '../calendar';
import type { Skin } from './hooks.ts';
import { addPhoto, removePhoto, setPhotoDate } from './moreActions.ts';
import { useDateText } from './TreatmentsCard.tsx';
import './moreStrings.ts';

/** A decrypted photo as an object URL (made when shown, released when gone). Nothing leaves the device. */
export function usePhotoUrl(blobId: string | undefined, mime = 'image/jpeg'): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let gone = false; let made: string | null = null;
    setUrl(null);
    if (!blobId) return;
    void blobs.get(blobId).then((b) => { if (gone || !b) return; made = URL.createObjectURL(new Blob([b], { type: mime })); setUrl(made); }).catch(() => undefined);
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [blobId, mime]);
  return url;
}

export function Thumb({ p, onOpen }: { p: Photo; onOpen: () => void }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const url = usePhotoUrl(p.blobId, p.mime);
  return (
    <button type="button" className="skin-photo" onClick={onOpen} aria-label={t('skin.photos.open', { date: dateText(p.date) })} data-testid="skin-photo">
      {url && <img src={url} alt="" className="skin-photo__img" />}
      <span className="skin-photo__date">{dateText(p.date)}</span>
    </button>
  );
}

/** Progress photos: private and encrypted, kept in the app's own photo store (never uploaded). Add, open, compare before and after with a slider. */
export function PhotosCard({ skin, selectedDate, onDateChange }: { skin: Skin; selectedDate?: Skin['today']; onDateChange?: (d: Skin['today']) => void }) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const log = useLog('photos');
  const photos = useMemo(() => log.items.filter((p) => p.kind === 'skin').sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1)), [log.items]);
  const dates = useMemo(() => photos.map((p) => p.date), [photos]);
  const rem = usePhotoReminder('skin', dates);
  const [all, setAll] = useState(false);
  const [viewId, setViewId] = useState<string | null>(null);
  const [cmp, setCmp] = useState(false);
  const [date, setDate] = useState(selectedDate ?? skin.today);
  const [moreOpts, setMoreOpts] = useState(false);
  const prevToday = useRef(skin.today);
  const prevSelected = useRef(selectedDate);
  useEffect(() => {
    if (prevToday.current !== skin.today) {
      if (date === prevToday.current || date > skin.today) setDate(skin.today);
      prevToday.current = skin.today;
    }
  }, [skin.today, date]);
  useEffect(() => {
    if (selectedDate && selectedDate !== prevSelected.current) {
      setDate(selectedDate <= skin.today ? selectedDate : skin.today);
      prevSelected.current = selectedDate;
    }
  }, [selectedDate, skin.today]);
  const view = viewId ? photos.find((p) => p.id === viewId) ?? null : null;
  const shown = all ? photos : photos.slice(0, 6);
  return (
    <Card className="skin-photos ui-stack" data-testid="skin-photos" data-card="skin-photos">
      <div className="skin-head">
        <div className="ui-card__title">{t('skin.photos.title')}</div>
        <Button size="sm" onClick={() => fileRef.current?.click()} data-testid="skin-photo-add"><Plus className="nav-icon" aria-hidden="true" />{t('skin.photos.add')}</Button>
        <input ref={fileRef} type="file" accept="image/*" className="skin-sr" tabIndex={-1} aria-hidden="true" data-testid="skin-photo-file"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void addPhoto(f, date); }} />
      </div>
      <Disclosure open={moreOpts} onToggle={() => setMoreOpts(!moreOpts)} testId="skin-photo-more-opts">{moreOpts ? t('skin.treat.lessOpts') : t('skin.treat.moreOpts')}</Disclosure>
      {(moreOpts || date < skin.today) && (
        <label className="field">
          <span className="field__label">{t('skin.treat.date')}</span>
          <input className="ui-input field__input" type="date" value={date} max={skin.today} onChange={(e) => { if (!e.target.value) return; setDate(e.target.value); onDateChange?.(e.target.value); }} data-testid="skin-photo-date" />
        </label>
      )}
      {photos.length > 0 && <PhotoReminderToggle area="skin" state={rem} dates={dates} />}
      {photos.length > 0 && <div className="skin-photos__grid">{shown.map((p) => <Thumb key={p.id} p={p} onOpen={() => setViewId(p.id)} />)}</div>}
      {photos.length > 6 && <Disclosure open={all} onToggle={() => setAll(!all)} testId="skin-photos-all">{all ? t('skin.sheet.less') : t('skin.sheet.more')}</Disclosure>}
      {photos.length >= 2 && <Button onClick={() => setCmp(true)} data-testid="skin-photo-compare"><Columns2 className="nav-icon" aria-hidden="true" />{t('skin.photos.compare')}</Button>}
      <Sheet open={!!view} onClose={() => setViewId(null)} labelledBy="skin-photo-title">{view && <Viewer photo={view} today={skin.today} onClose={() => setViewId(null)} />}</Sheet>
      <Sheet open={cmp} onClose={() => setCmp(false)} labelledBy="skin-cmp-title">{cmp && <Compare photos={photos} onClose={() => setCmp(false)} />}</Sheet>
    </Card>
  );
}

export function Viewer({ photo, today, onClose }: { photo: Photo; today: string; onClose: () => void }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const url = usePhotoUrl(photo.blobId, photo.mime);
  return (
    <div className="sheet__body" data-testid="skin-photo-view">
      <div className="sheet__head">
        <h2 id="skin-photo-title" className="ui-card__title">{dateText(photo.date)}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="skin-frame">{url && <img src={url} alt="" className="skin-frame__img" />}</div>
      <label className="field">
        <span className="field__label">{t('skin.treat.date')}</span>
        <input className="ui-input field__input" type="date" value={photo.date} max={today} onChange={(e) => { if (e.target.value && e.target.value <= today) void setPhotoDate(photo.id, e.target.value); }} data-testid="skin-photo-view-date" />
      </label>
      <div className="sheet__actions">
        <RemoveButton onClick={() => { onClose(); void removePhoto(photo); }} data-testid="skin-photo-delete" />
      </div>
    </div>
  );
}

/** Before / after: the oldest and the newest by default, any two by the pickers. Drag the slider: the before photo is revealed from the left. */
function Compare({ photos, onClose }: { photos: Photo[]; onClose: () => void }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const [before, setBefore] = useState(photos[photos.length - 1].id);
  const [after, setAfter] = useState(photos[0].id);
  const [pos, setPos] = useState(50);
  const b = photos.find((p) => p.id === before), a = photos.find((p) => p.id === after);
  const bu = usePhotoUrl(b?.blobId, b?.mime), au = usePhotoUrl(a?.blobId, a?.mime);
  const label = (p: Photo) => dateText(p.date);
  return (
    <div className="sheet__body" data-testid="skin-compare">
      <div className="sheet__head">
        <h2 id="skin-cmp-title" className="ui-card__title">{t('skin.photos.compare')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="skin-cmp" style={{ ['--pos' as string]: `${pos}%` }}>
        <div className="skin-frame">{au && <img src={au} alt="" className="skin-frame__img" />}</div>
        <div className="skin-cmp__before">{bu && <img src={bu} alt="" className="skin-frame__img" />}</div>
        <span className="skin-cmp__line" aria-hidden="true" />
        <span className="skin-cmp__tag skin-cmp__tag--l">{t('skin.photos.before')}</span>
        <span className="skin-cmp__tag skin-cmp__tag--r">{t('skin.photos.after')}</span>
      </div>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="skin-cmp__range" aria-label={t('skin.photos.slider')} data-testid="skin-compare-range" />
      <div className="skin-cmp__pick">
        <label className="field"><span className="field__label">{t('skin.photos.before')}</span>
          <select className="ui-input field__input" value={before} onChange={(e) => setBefore(e.target.value)} data-testid="skin-compare-before">{photos.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}</select></label>
        <label className="field"><span className="field__label">{t('skin.photos.after')}</span>
          <select className="ui-input field__input" value={after} onChange={(e) => setAfter(e.target.value)} data-testid="skin-compare-after">{photos.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}</select></label>
      </div>
    </div>
  );
}
