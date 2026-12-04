import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Plus } from 'lucide-react';
import { Button, Card, CloseButton, Disclosure, FaceRow, MOOD_ICONS, RemoveButton, SeeLink } from '../../components/ui';
import type { Photo } from '../../lib/db/entities.ts';
import { SHED, shedHigh, type Shed } from '../../lib/hair/learn.ts';
import { useLog } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { addPhoto, removePhoto, setPhotoDate } from '../skincare/moreActions.ts';
import { PhotoReminderToggle, usePhotoReminder } from '../calendar';
import { isHairPhoto, retagHairPhotos } from './hairPhotos.ts';
import { useDateText } from '../skincare/TreatmentsCard.tsx';
import { usePhotoUrl } from '../skincare/PhotosCard.tsx';
import { MOOD_SCALE } from '../today/scales.ts';
import { setShed } from './actions.ts';
import type { Hair } from './hooks.ts';
import './strings.ts';
import '../skincare/moreStrings.ts';

const FACE: Record<Shed, 'great' | 'good' | 'okay' | 'low' | 'rough'> = { none: 'great', little: 'good', usual: 'okay', more: 'low', lot: 'rough' };
const SCORE: Record<Shed, number> = { none: 1, little: 2, usual: 3, more: 4, lot: 5 };
const monthOf = (today: string, back: number): string => { const [y, m] = today.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 - back, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };

/** Monthly shedding check (None / A little / Usual / More than usual / A lot, the shared faces, selected = black), a six-month trend, and a calm sourced note after two heavy months. No diagnosis. */
export function ShedCard({ hair }: { hair: Hair }) {
  const { t } = useTranslation();
  const month = monthOf(hair.today, 0);
  const cur = hair.sheds[month];
  const series = Object.entries(hair.sheds)
    .filter(([m, v]) => m <= month && v)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([, v]) => v);
  const high = shedHigh([0, 1].map((i) => hair.sheds[monthOf(hair.today, i)]));
  return (
    <Card className="hair-shed ui-stack" data-testid="hair-shed" data-card="hair-shed">
      <div className="ui-card__title">{t('hair.shed.title')}</div>
      <FaceRow label={t('hair.shed.title')} selected={cur} onPick={(id) => void setShed(month, id === cur ? null : (id as Shed))}
        options={SHED.map((s) => { const m = MOOD_SCALE.find((x) => x.key === FACE[s])!; const Icon = MOOD_ICONS[m.key]; return { id: s, icon: <Icon />, label: t(`hair.shed.${s}`), colour: 'var(--color-black)', ink: 'var(--color-on-dark)', testId: `hair-shed-${s}` }; })} />
      {series.filter(Boolean).length >= 2 && (
        <div className="rt-trend" data-testid="hair-shed-trend" role="img" aria-label={t('hair.shed.trend')}>
          <div className="rt-trend__bars">{series.map((s, i) => <span key={i} className="rt-trend__bar" data-empty={!s || undefined} style={{ '--n': s ? SCORE[s] : 0 } as React.CSSProperties} />)}</div>
          <span className="rt-trend__label">{t('hair.shed.trend')}</span>
        </div>
      )}
      {high && (
        <div className="ui-stack" data-testid="hair-shed-note">
          <p className="hair-note">{t('hair.shed.note')}</p>
          <p className="ui-muted"><a href="https://www.nhs.uk/conditions/hair-loss/" target="_blank" rel="noreferrer noopener" lang="en" data-i18n-skip>{t('hair.shed.source')}</a></p>
          <SeeLink to="/health/labs">{t('hair.shed.labs')}</SeeLink>
        </div>
      )}
    </Card>
  );
}

const areaOf = isHairPhoto;
function Frame({ photo, label, onOpen }: { photo?: Photo; label: string; onOpen?: () => void }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const url = usePhotoUrl(photo?.blobId, photo?.mime);
  return (
    <figure className="rt-frame">
      {photo && onOpen ? (
        <button type="button" className="skin-photo" onClick={onOpen} aria-label={t('skin.photos.open', { date: dateText(photo.date) })} data-testid="hair-photo">
          {url && <img src={url} alt="" className="skin-frame__img" />}
        </button>
      ) : (
        <div className="skin-frame">{url && <img src={url} alt="" className="skin-frame__img" />}</div>
      )}
      <figcaption className="rt-frame__cap"><b>{label}</b>{photo ? ` · ${dateText(photo.date)}` : ''}</figcaption>
    </figure>
  );
}

/** Length and growth: a photo now and then (the encrypted photo store, tag `area:hair-length`), Before next to Latest. */
export function HairPhotos({ hair, selectedDate, onDateChange }: { hair: Hair; selectedDate?: Hair['today']; onDateChange?: (d: Hair['today']) => void }) {
  const { t } = useTranslation();
  const log = useLog('photos');
  const file = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState(selectedDate ?? hair.today);
  const [moreOpts, setMoreOpts] = useState(false);
  const prevSelected = useRef(selectedDate);
  useEffect(() => {
    if (selectedDate && selectedDate !== prevSelected.current) {
      setDate(selectedDate <= hair.today ? selectedDate : hair.today);
      prevSelected.current = selectedDate;
    }
  }, [selectedDate, hair.today]);
  const [viewId, setViewId] = useState<string | null>(null);
  const prevToday = useRef(hair.today);
  useEffect(() => {
    if (prevToday.current !== hair.today) {
      if (date === prevToday.current || date > hair.today) setDate(hair.today);
      prevToday.current = hair.today;
    }
  }, [hair.today, date]);
  useEffect(() => { void retagHairPhotos().catch(() => undefined); }, []);
  const list = useMemo(() => log.items.filter((p) => areaOf(p)).sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1)), [log.items]);
  const dates = useMemo(() => list.map((p) => p.date), [list]);
  const rem = usePhotoReminder('hair', dates);
  const thisMonth = list.some((p) => p.date.slice(0, 7) === hair.today.slice(0, 7));
  const before = list[0];
  const latest = list.length > 1 ? list[list.length - 1] : undefined;
  const viewing = viewId ? list.find((p) => p.id === viewId) ?? null : null;
  return (
    <Card className="hair-photos ui-stack" data-testid="hair-photos" data-card="hair-photos">
      <div className="rt-head">
        <div className="ui-card__title">{t('hair.photos.title')}</div>
        <Button size="sm" onClick={() => file.current?.click()} data-testid="hair-photo-add"><Plus className="nav-icon" aria-hidden="true" />{t('hair.photos.add')}</Button>
        <input ref={file} type="file" accept="image/*" className="skin-sr" tabIndex={-1} aria-hidden="true" data-testid="hair-photo-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void addPhoto(f, date, 'hair-length', 'hair'); }} />
      </div>
      <Disclosure open={moreOpts} onToggle={() => setMoreOpts(!moreOpts)} testId="hair-photo-more-opts">{moreOpts ? t('skin.treat.lessOpts') : t('skin.treat.moreOpts')}</Disclosure>
      {(moreOpts || date < hair.today) && (
        <label className="field">
          <span className="field__label">{t('skin.treat.date')}</span>
          <input className="ui-input field__input" type="date" value={date} max={hair.today} onChange={(e) => { if (!e.target.value) return; setDate(e.target.value); onDateChange?.(e.target.value); }} data-testid="hair-photo-date" />
        </label>
      )}
      {!thisMonth && <p className="ui-muted">{t('hair.photos.month')}</p>}
      {list.length > 0 && <PhotoReminderToggle area="hair" state={rem} dates={dates} />}
      {list.length > 0 && <div className="rt-compare"><Frame photo={before} label={t('hair.photos.before')} onOpen={before ? () => setViewId(before.id) : undefined} /><Frame photo={latest} label={t('hair.photos.latest')} onOpen={latest ? () => setViewId(latest.id) : undefined} /></div>}
      <Sheet open={!!viewing} onClose={() => setViewId(null)} labelledBy="hair-photo-title">{viewing && <HairPhotoViewer photo={viewing} today={hair.today} onClose={() => setViewId(null)} />}</Sheet>
    </Card>
  );
}

function HairPhotoViewer({ photo, today, onClose }: { photo: Photo; today: string; onClose: () => void }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const url = usePhotoUrl(photo.blobId, photo.mime);
  return (
    <div className="sheet__body" data-testid="hair-photo-view">
      <div className="sheet__head">
        <h2 id="hair-photo-title" className="ui-card__title">{dateText(photo.date)}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="skin-frame">{url && <img src={url} alt="" className="skin-frame__img" />}</div>
      <label className="field">
        <span className="field__label">{t('skin.treat.date')}</span>
        <input className="ui-input field__input" type="date" value={photo.date} max={today} onChange={(e) => { if (e.target.value && e.target.value <= today) void setPhotoDate(photo.id, e.target.value); }} data-testid="hair-photo-view-date" />
      </label>
      <div className="sheet__actions">
        <RemoveButton onClick={() => { onClose(); void removePhoto(photo); }} data-testid="hair-photo-delete" />
      </div>
    </div>
  );
}
