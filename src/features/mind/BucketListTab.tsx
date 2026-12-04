import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Check, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { Button, Card, CloseButton, Segmented, SortableStack, Tick } from '../../components/ui';
import { blobs } from '../../lib/db/blobs.ts';
import type { Photo } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { emitLogChange, logRemove, logService, logUpdate, useLog, useToast } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { prepareImage, removePhoto } from '../skincare/moreActions.ts';
import { usePhotoUrl } from '../skincare/PhotosCard.tsx';
import { dayKey } from '../water/water.ts';
import './strings.ts';
import './bucket.css';

type BucketFilter = 'all' | 'todo' | 'done';

function formatShortDate(d: string, lang: string): string {
  return new Date(`${d}T12:00:00`).toLocaleDateString(lang === 'hr' ? 'hr-HR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

async function cleanupBlobIfUnused(blobId: string | undefined) {
  if (!blobId) return;
  try {
    const all = await logService('photos').list();
    if (!all.some((x) => !x.deletedAt && x.blobId === blobId)) {
      await blobs.remove(blobId);
    }
  } catch {
    // ignore background cleanup error
  }
}

function BucketRow({
  item,
  lang,
  onToggle,
  onOpen,
  onPickPhoto,
}: {
  item: Photo;
  lang: string;
  onToggle: () => void;
  onOpen: () => void;
  onPickPhoto: (file: File) => void;
}) {
  const { t } = useTranslation();
  const url = usePhotoUrl(item.blobId || undefined, item.mime || 'image/jpeg');
  const fileRef = useRef<HTMLInputElement>(null);
  const done = !!item.achieved;
  const title = item.note?.trim() || '—';

  return (
    <li className={`bucket-row${done ? ' is-done' : ''}`} data-testid="bucket-row">
      <Tick
        label={title}
        checked={done}
        onChange={onToggle}
        data-testid="bucket-tick"
      />

      <button
        type="button"
        className="bucket-row__main"
        onClick={onOpen}
        aria-label={t('mind.bucket.openItem', { name: title })}
        data-testid="bucket-open"
      >
        <span className="bucket-row__title">{title}</span>
        {item.details && <span className="bucket-row__note">{item.details}</span>}
        {done && item.completedDate && (
          <span className="bucket-row__date">
            {t('mind.bucket.doneOn', { date: formatShortDate(item.completedDate, lang) })}
          </span>
        )}
      </button>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onPickPhoto(f);
        }}
      />

      {item.blobId ? (
        <button
          type="button"
          className="bucket-row__thumb"
          onClick={onOpen}
          aria-label={t('mind.bucket.openItem', { name: title })}
          data-testid="bucket-thumb"
        >
          {url ? (
            <img src={url} alt={title} className="bucket-row__img" loading="lazy" />
          ) : (
            <span className="bucket-row__img-ph" />
          )}
        </button>
      ) : (
        <button
          type="button"
          className="bucket-row__add-photo"
          onClick={() => fileRef.current?.click()}
          aria-label={t('mind.bucket.addPhoto')}
          title={t('mind.bucket.addPhoto')}
          data-testid="bucket-row-photo-btn"
        >
          <Camera className="nav-icon" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

function BucketDetailSheet({
  item,
  onClose,
  onToggle,
  onUploadPhoto,
  onRemovePhoto,
  onDelete,
}: {
  item?: Photo;
  onClose: () => void;
  onToggle: (item: Photo) => void;
  onUploadPhoto: (item: Photo, file: File) => void;
  onRemovePhoto: (item: Photo) => void;
  onDelete: (item: Photo) => void;
}) {
  const { t } = useTranslation();
  const url = usePhotoUrl(item?.blobId || undefined, item?.mime || 'image/jpeg');
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <Sheet open={!!item} onClose={onClose} labelledBy="bucket-sheet-title" className="bucket-sheet">
      {item && (
        <div className="sheet__body ui-stack" data-testid="bucket-sheet">
          <div className="sheet__head">
            <h2 id="bucket-sheet-title" className="ui-card__title">
              {t('mind.bucket.title')}
            </h2>
            <CloseButton onClick={onClose} />
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onUploadPhoto(item, f);
            }}
          />

          {item.blobId ? (
            <div className="bucket-sheet__stage">
              {url ? (
                <img src={url} alt={item.note ?? ''} className="bucket-sheet__img" />
              ) : (
                <div className="bucket-sheet__ph" />
              )}
              <div className="bucket-sheet__photo-bar">
                <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()} data-testid="bucket-sheet-change-photo">
                  <Camera className="nav-icon" aria-hidden="true" />
                  {t('mind.bucket.changePhoto')}
                </Button>
                <Button type="button" variant="light" size="sm" onClick={() => onRemovePhoto(item)} data-testid="bucket-sheet-remove-photo">
                  <X className="nav-icon" aria-hidden="true" />
                  {t('mind.bucket.removePhoto')}
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="bucket-sheet__drop"
              onClick={() => fileRef.current?.click()}
              data-testid="bucket-sheet-add-photo"
            >
              <ImagePlus className="nav-icon" aria-hidden="true" />
              <span>{t('mind.bucket.addPhoto')}</span>
            </button>
          )}

          <div className="bucket-sheet__fields">
            <label className="field">
              <span className="field__label">{t('mind.bucket.itemTitle')}</span>
              <input
                type="text"
                className="ui-input field__input"
                value={item.note ?? ''}
                maxLength={140}
                onChange={(e) => void logUpdate('photos', item.id, { note: e.target.value })}
                data-testid="bucket-sheet-title-input"
              />
            </label>

            <label className="field">
              <span className="field__label">{t('mind.bucket.noteLabel')}</span>
              <textarea
                className="ui-input field__input bucket-sheet__textarea"
                rows={2}
                value={item.details ?? ''}
                placeholder={t('mind.bucket.notePh')}
                maxLength={400}
                onChange={(e) => void logUpdate('photos', item.id, { details: e.target.value })}
                data-testid="bucket-sheet-note"
              />
            </label>

            <div className="bucket-sheet__done-row">
              <button
                type="button"
                className={`ui-chip${item.achieved ? ' ui-chip--active' : ''}`}
                aria-pressed={!!item.achieved}
                onClick={() => onToggle(item)}
                data-testid="bucket-sheet-done"
              >
                <Check className="nav-icon" aria-hidden="true" />
                {t('mind.bucket.doneLabel')}
              </button>

              {item.achieved && (
                <label className="field bucket-sheet__date">
                  <span className="field__label">{t('mind.bucket.doneDate')}</span>
                  <input
                    type="date"
                    className="ui-input field__input"
                    value={item.completedDate ?? item.date}
                    onChange={(e) =>
                      e.target.value &&
                      void logUpdate('photos', item.id, { completedDate: e.target.value })
                    }
                    data-testid="bucket-sheet-date"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="sheet__actions">
            <Button type="button" variant="secondary" size="sm" onClick={() => onDelete(item)} data-testid="bucket-sheet-delete">
              <Trash2 className="nav-icon" aria-hidden="true" />
              {t('mind.bucket.delete')}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** Mind > Bucket list: things you want to do, one-tap check off, and an optional photo right next to each item. */
export function MindBucket() {
  const { t, i18n } = useTranslation();
  const { items: allPhotos } = useLog('photos');
  const [draft, setDraft] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [filter, setFilter] = useState<BucketFilter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const addFileRef = useRef<HTMLInputElement>(null);

  const items = useMemo(
    () =>
      allPhotos
        .filter((p) => !p.deletedAt && p.kind === 'bucket')
        .sort((a, b) => {
          const ad = a.achieved ? 1 : 0;
          const bd = b.achieved ? 1 : 0;
          if (ad !== bd) return ad - bd;
          return a.createdAt < b.createdAt ? 1 : -1;
        }),
    [allPhotos],
  );

  const doneCount = useMemo(() => items.filter((p) => p.achieved).length, [items]);
  const visible = useMemo(() => {
    if (filter === 'todo') return items.filter((p) => !p.achieved);
    if (filter === 'done') return items.filter((p) => !!p.achieved);
    return items;
  }, [items, filter]);

  const openItem = useMemo(() => items.find((p) => p.id === openId), [items, openId]);

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = draft.trim();
    if (!title || busy) return;
    setBusy(true);
    try {
      let blobId = '';
      let mime = '';
      let width: number | undefined;
      let height: number | undefined;
      if (pendingFile) {
        const img = await prepareImage(pendingFile);
        blobId = await blobs.put(img.bytes);
        mime = 'image/jpeg';
        width = img.width;
        height = img.height;
      }
      const details = draftDesc.trim();
      await repos.photos.put({
        date: dayKey(),
        kind: 'bucket',
        blobId,
        mime,
        ...(width ? { width, height } : {}),
        tags: [],
        note: title,
        ...(details ? { details } : {}),
        achieved: false,
      } as never);
      emitLogChange('photos');
      setDraft('');
      setDraftDesc('');
      setPendingFile(null);
      useToast.getState().show(t('mind.bucket.added'));
    } catch {
      useToast.getState().show(t('log.error'));
    } finally {
      setBusy(false);
    }
  };

  const toggleItem = async (item: Photo) => {
    const next = !item.achieved;
    await logUpdate(
      'photos',
      item.id,
      {
        achieved: next,
        completedDate: next ? (item.completedDate || dayKey()) : undefined,
      },
      next ? t('mind.bucket.checked') : undefined,
    );
  };

  const uploadPhotoForItem = async (item: Photo, file: File) => {
    try {
      const img = await prepareImage(file);
      const nextBlobId = await blobs.put(img.bytes);
      const prevBlobId = item.blobId;
      await logUpdate(
        'photos',
        item.id,
        { blobId: nextBlobId, mime: 'image/jpeg', width: img.width, height: img.height },
        t('mind.bucket.photoSaved'),
      );
      if (prevBlobId && prevBlobId !== nextBlobId) {
        void cleanupBlobIfUnused(prevBlobId);
      }
    } catch {
      useToast.getState().show(t('log.error'));
    }
  };

  const detachPhoto = async (item: Photo) => {
    const prevBlobId = item.blobId;
    await logUpdate('photos', item.id, { blobId: '', mime: '', width: undefined, height: undefined });
    void cleanupBlobIfUnused(prevBlobId);
  };

  const deleteItem = async (item: Photo) => {
    setOpenId(null);
    if (item.blobId) {
      await removePhoto(item);
    } else {
      await logRemove('photos', item.id, t('mind.bucket.removed'));
    }
  };

  const emptyMessage =
    items.length === 0
      ? t('mind.bucket.empty')
      : filter === 'todo'
        ? t('mind.bucket.emptyTodo')
        : t('mind.bucket.emptyDone');

  return (
    <>
      <SortableStack
        pageId="mind.bucket"
        className="ui-stack"
        testId="mind-bucket"
        items={[
          {
            id: 'list',
            node: (
              <Card className="bucket-card" data-testid="bucket-card">
                <div className="bucket-head">
                  <div className="bucket-head__row">
                    <h2 className="ui-card__title">{t('mind.bucket.title')}</h2>
                    {items.length > 0 && (
                      <span className="bucket-count" data-testid="bucket-count">
                        {t('mind.bucket.progress', { done: doneCount, total: items.length })}
                      </span>
                    )}
                  </div>
                  {items.length > 0 && (
                    <div className="bucket-meter" aria-hidden="true">
                      <span className="bucket-meter__fill" style={{ width: `${Math.round((doneCount / items.length) * 100)}%` }} />
                    </div>
                  )}
                </div>

                <form className={`bucket-composer${draft.trim() || draftDesc.trim() || pendingFile ? ' is-expanded' : ''}`} onSubmit={(e) => void addItem(e)}>
                  <div className="bucket-add">
                    <input
                      type="text"
                      className="bucket-add__input"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={t('mind.bucket.addPh')}
                      maxLength={140}
                      aria-label={t('mind.bucket.itemTitle')}
                      data-testid="bucket-input"
                    />
                    <input
                      ref={addFileRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        e.target.value = '';
                        setPendingFile(f);
                      }}
                    />
                    <button
                      type="button"
                      className={`bucket-add__photo${pendingFile ? ' is-ready' : ''}`}
                      onClick={() => (pendingFile ? setPendingFile(null) : addFileRef.current?.click())}
                      aria-label={pendingFile ? t('mind.bucket.removePhoto') : t('mind.bucket.pickPhoto')}
                      title={pendingFile ? t('mind.bucket.photoReady') : t('mind.bucket.pickPhoto')}
                      data-testid="bucket-add-photo"
                    >
                      <Camera className="nav-icon" aria-hidden="true" />
                    </button>
                    <Button type="submit" size="sm" variant="primary" disabled={!draft.trim() || busy} data-testid="bucket-submit">
                      <Plus className="nav-icon" aria-hidden="true" />
                      {t('mind.bucket.addBtn')}
                    </Button>
                  </div>
                  {(draft.trim() || draftDesc.trim() || pendingFile) && (
                    <input
                      type="text"
                      className="bucket-add__desc"
                      value={draftDesc}
                      onChange={(e) => setDraftDesc(e.target.value)}
                      placeholder={t('mind.bucket.descPh')}
                      maxLength={240}
                      aria-label={t('mind.bucket.noteLabel')}
                      data-testid="bucket-desc-input"
                    />
                  )}
                </form>

                {items.length > 0 && doneCount > 0 && (
                  <Segmented
                    className="bucket-filter"
                    label={t('mind.bucket.filterLabel')}
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { value: 'all', label: t('mind.bucket.filterAll'), testId: 'bucket-filter-all' },
                      { value: 'todo', label: t('mind.bucket.filterTodo'), testId: 'bucket-filter-todo' },
                      { value: 'done', label: t('mind.bucket.filterDone'), testId: 'bucket-filter-done' },
                    ]}
                  />
                )}

                {visible.length === 0 ? (
                  <p className="ui-muted bucket-empty" data-testid="bucket-empty">
                    {emptyMessage}
                  </p>
                ) : (
                  <ul className="bucket-list" data-testid="bucket-list">
                    {visible.map((item) => (
                      <BucketRow
                        key={item.id}
                        item={item}
                        lang={i18n.language}
                        onToggle={() => void toggleItem(item)}
                        onOpen={() => setOpenId(item.id)}
                        onPickPhoto={(f) => void uploadPhotoForItem(item, f)}
                      />
                    ))}
                  </ul>
                )}
              </Card>
            ),
          },
        ]}
      />

      <BucketDetailSheet
        item={openItem}
        onClose={() => setOpenId(null)}
        onToggle={(it) => void toggleItem(it)}
        onUploadPhoto={(it, f) => void uploadPhotoForItem(it, f)}
        onRemovePhoto={(it) => void detachPhoto(it)}
        onDelete={(it) => void deleteItem(it)}
      />
    </>
  );
}
