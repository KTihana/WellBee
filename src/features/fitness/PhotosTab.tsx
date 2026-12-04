import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Columns2 } from 'lucide-react';
import { Button, Card, CloseButton, Disclosure, RemoveButton } from '../../components/ui';
import type { Photo } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { PhotoReminderToggle, usePhotoReminder } from '../calendar';
import { dayKey } from '../water/water.ts';
import { addBodyPhoto, removeBodyPhoto, useHiddenPhotos, usePhotoUrl } from './photoStore.ts';
import './strings.ts';

const useDateText = () => {
  const { i18n } = useTranslation();
  return (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

function Thumb({ p, onOpen }: { p: Photo; onOpen: () => void }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const url = usePhotoUrl(p.blobId, p.mime);
  return (
    <button type="button" className="fit-photo" onClick={onOpen} aria-label={t('fit.photos.open', { date: dateText(p.date) })} data-testid="fit-photo">
      {url && <img src={url} alt="" className="fit-photo__img" />}
      <span className="fit-photo__date">{dateText(p.date)}</span>
    </button>
  );
}

function Viewer({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const url = usePhotoUrl(photo.blobId, photo.mime);
  return (
    <div className="sheet__body" data-testid="fit-photo-view">
      <div className="sheet__head"><h2 id="fit-photo-title" className="ui-card__title">{dateText(photo.date)}</h2><CloseButton onClick={onClose} /></div>
      <div className="fit-frame">{url && <img src={url} alt="" className="fit-photo__img" />}</div>
      <div className="sheet__actions">
        <RemoveButton onClick={() => { onClose(); removeBodyPhoto(photo); }} data-testid="fit-photo-delete" />
      </div>
    </div>
  );
}

function Side({ label, photos, value, onChange, testId }: { label: string; photos: Photo[]; value: string; onChange: (id: string) => void; testId: string }) {
  const dateText = useDateText();
  const p = photos.find((x) => x.id === value);
  const url = usePhotoUrl(p?.blobId, p?.mime);
  return (
    <div className="fit-side">
      <div className="fit-frame">{url && <img src={url} alt="" className="fit-photo__img" />}</div>
      <label className="field"><span className="field__label">{label}</span>
        <select className="ui-input field__input" value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId}>{photos.map((x) => <option key={x.id} value={x.id}>{dateText(x.date)}</option>)}</select></label>
    </div>
  );
}

/** Before and after side by side: the oldest and the newest by default, any two by the pickers. */
function Compare({ photos, onClose }: { photos: Photo[]; onClose: () => void }) {
  const { t } = useTranslation();
  const [before, setBefore] = useState(photos[photos.length - 1].id);
  const [after, setAfter] = useState(photos[0].id);
  return (
    <div className="sheet__body" data-testid="fit-compare">
      <div className="sheet__head"><h2 id="fit-cmp-title" className="ui-card__title">{t('fit.photos.compare')}</h2><CloseButton onClick={onClose} /></div>
      <div className="fit-cmp">
        <Side label={t('fit.photos.before')} photos={photos} value={before} onChange={setBefore} testId="fit-compare-before" />
        <Side label={t('fit.photos.after')} photos={photos} value={after} onChange={setAfter} testId="fit-compare-after" />
      </div>
    </div>
  );
}

/** Body photos only: kind 'progress' without an area tag (hair length photos made before they got their own kind carry `area:hair-length`). */
export const isBodyPhoto = (p: Photo) => p.kind === 'progress' && !p.tags.some((x) => x.startsWith('area:'));

/** Progress photos, newest first: a card inside Body. One-tap add, tap a photo to open or delete, Compare puts two side by side. */
export function PhotosCard({ day }: { day?: string } = {}) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const log = useLog('photos');
  const hidden = useHiddenPhotos((s) => s.ids);
  const photos = useMemo(() => log.items.filter((p) => isBodyPhoto(p) && !hidden.has(p.id)).sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1)), [log.items, hidden]);
  const dates = useMemo(() => photos.map((p) => p.date), [photos]);
  const rem = usePhotoReminder('body', dates);
  const [all, setAll] = useState(false);
  const [view, setView] = useState<Photo | null>(null);
  const [cmp, setCmp] = useState(false);
  if (log.loading) return null;
  const shown = all ? photos : photos.slice(0, 6);
  return (
    <>
      <Card className="ui-stack fit-card" data-testid="fit-photo-card">
        <h2 className="fit-title">{t('fit.photos.title')}</h2>
        <PhotoReminderToggle area="body" state={rem} dates={dates} />
        {photos.length > 0 && <div className="fit-photos__grid">{shown.map((p) => <Thumb key={p.id} p={p} onOpen={() => setView(p)} />)}</div>}
        <Button onClick={() => fileRef.current?.click()} data-testid="fit-photo-add"><Camera className="nav-icon" aria-hidden="true" />{t('fit.photos.add')}</Button>
        {photos.length >= 2 && <Button onClick={() => setCmp(true)} data-testid="fit-photo-compare"><Columns2 className="nav-icon" aria-hidden="true" />{t('fit.photos.compare')}</Button>}
        {photos.length > 6 && <Disclosure open={all} onToggle={() => setAll(!all)} testId="fit-photos-all">{all ? t('log.less') : t('log.more')}</Disclosure>}
      </Card>
      <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" data-testid="fit-photo-file"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void addBodyPhoto(f, day ?? dayKey()); }} />
      <Sheet open={!!view} onClose={() => setView(null)} labelledBy="fit-photo-title">{view && <Viewer photo={view} onClose={() => setView(null)} />}</Sheet>
      <Sheet open={cmp} onClose={() => setCmp(false)} labelledBy="fit-cmp-title">{cmp && <Compare photos={photos} onClose={() => setCmp(false)} />}</Sheet>
    </>
  );
}
