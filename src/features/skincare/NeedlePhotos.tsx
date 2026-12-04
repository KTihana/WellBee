import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card, Disclosure } from '../../components/ui';
import type { Photo } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import type { Skin } from './hooks.ts';
import { addPhoto } from './moreActions.ts';
import { Viewer, usePhotoUrl } from './PhotosCard.tsx';
import { useDateText } from './TreatmentsCard.tsx';
import './moreStrings.ts';

const DEFAULT_AREAS = ['wrinkles', 'eyebags'] as const;
const areaOf = (p: Photo): string | undefined => p.tags.find((x) => x.startsWith('area:'))?.slice(5);

function Frame({ photo, label, onOpen }: { photo?: Photo; label: string; onOpen?: () => void }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const url = usePhotoUrl(photo?.blobId, photo?.mime);
  return (
    <figure className="rt-frame">
      {photo && onOpen ? (
        <button type="button" className="skin-photo" onClick={onOpen} aria-label={t('skin.photos.open', { date: dateText(photo.date) })} data-testid="skin-needle-photo">
          {url && <img src={url} alt="" className="skin-frame__img" />}
        </button>
      ) : (
        <div className="skin-frame">{url && <img src={url} alt="" className="skin-frame__img" />}</div>
      )}
      <figcaption className="rt-frame__cap"><b>{label}</b>{photo ? ` · ${dateText(photo.date)}` : ''}</figcaption>
    </figure>
  );
}

/**
 * Photos to compare (Microneedling tab): close-ups per area (Wrinkles, Eye bags, or an area she names), kept with the encrypted progress photos (tag `area:<name>`).
 * Each area shows Before (the first photo, at or before the first session) next to the latest. One tap adds a photo to an area.
 */
export function NeedlePhotos({ skin, selectedDate, onDateChange }: { skin: Skin; selectedDate?: Skin['today']; onDateChange?: (d: Skin['today']) => void }) {
  const { t } = useTranslation();
  const log = useLog('photos');
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<string>('');
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [viewId, setViewId] = useState<string | null>(null);
  const [date, setDate] = useState(selectedDate ?? skin.today);
  const [moreOpts, setMoreOpts] = useState(false);
  const prevSelected = useRef(selectedDate);
  useEffect(() => {
    if (selectedDate && selectedDate !== prevSelected.current) {
      setDate(selectedDate <= skin.today ? selectedDate : skin.today);
      prevSelected.current = selectedDate;
    }
  }, [selectedDate, skin.today]);
  const prevToday = useRef(skin.today);
  useEffect(() => {
    if (prevToday.current !== skin.today) {
      if (date === prevToday.current || date > skin.today) setDate(skin.today);
      prevToday.current = skin.today;
    }
  }, [skin.today, date]);
  const byArea = useMemo(() => {
    const m = new Map<string, Photo[]>();
    for (const a of DEFAULT_AREAS) m.set(a, []);
    for (const p of log.items.filter((x) => x.kind === 'skin')) { const a = areaOf(p); if (a) m.set(a, [...(m.get(a) ?? []), p]); }
    for (const [, v] of m) v.sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1));
    return m;
  }, [log.items]);
  const pick = (area: string) => { target.current = area; fileRef.current?.click(); };
  const label = (a: string) => ((DEFAULT_AREAS as readonly string[]).includes(a) ? t(`skin.treat.area.${a}`) : a);
  const firstSession = [...skin.treatments].reverse().find((e) => e.kind === 'microneedling')?.date;
  const viewing = viewId ? log.items.find((p) => p.id === viewId) ?? null : null;
  return (
    <Card className="skin-needlephotos ui-stack" data-testid="skin-needlephotos">
      <div className="ui-card__title">{t('skin.treat.photos')}</div>
      <Disclosure open={moreOpts} onToggle={() => setMoreOpts(!moreOpts)} testId="skin-needle-photo-more-opts">{moreOpts ? t('skin.treat.lessOpts') : t('skin.treat.moreOpts')}</Disclosure>
      {(moreOpts || date < skin.today) && (
        <label className="field">
          <span className="field__label">{t('skin.treat.date')}</span>
          <input className="ui-input field__input" type="date" value={date} max={skin.today} onChange={(e) => { if (!e.target.value) return; setDate(e.target.value); onDateChange?.(e.target.value); }} data-testid="skin-needle-photo-date" />
        </label>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="skin-sr" tabIndex={-1} aria-hidden="true" data-testid="skin-needle-file"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && target.current) void addPhoto(f, date, target.current); }} />
      {[...byArea.entries()].map(([a, list]) => {
        const before = (firstSession ? list.find((p) => p.date <= firstSession) : undefined) ?? list[0];
        const latest = list.length > 1 ? list[list.length - 1] : undefined;
        return (
          <section key={a} className="rt-area" data-testid={`skin-area-${a}`}>
            <div className="rt-head"><h3 className="rt-edit__h">{label(a)}</h3><Button size="sm" onClick={() => pick(a)} data-testid={`skin-area-add-${a}`}><Plus className="nav-icon" aria-hidden="true" />{t('skin.treat.addPhoto')}</Button></div>
            {list.length > 0 && <div className="rt-compare"><Frame photo={before} label={t('skin.treat.before')} onOpen={before ? () => setViewId(before.id) : undefined} /><Frame photo={latest} label={t('skin.treat.latest')} onOpen={latest ? () => setViewId(latest.id) : undefined} /></div>}
          </section>
        );
      })}
      {adding ? (
        <form className="rt-newarea" onSubmit={(e) => { e.preventDefault(); const n = name.trim(); if (n) { setName(''); setAdding(false); pick(n); } }}>
          <input className="ui-input" value={name} maxLength={24} placeholder={t('skin.treat.areaPh')} aria-label={t('skin.treat.areaPh')} autoFocus onChange={(e) => setName(e.target.value)} data-testid="skin-area-name" />
          <Button type="submit" disabled={!name.trim()} data-testid="skin-area-new"><Plus className="nav-icon" aria-hidden="true" />{t('skin.treat.addPhoto')}</Button>
        </form>
      ) : (
        <Button onClick={() => setAdding(true)} data-testid="skin-area-reveal"><Plus className="nav-icon" aria-hidden="true" />{t('skin.treat.addArea')}</Button>
      )}
      {viewing && <Viewer photo={viewing} today={skin.today} onClose={() => setViewId(null)} />}
    </Card>
  );
}
