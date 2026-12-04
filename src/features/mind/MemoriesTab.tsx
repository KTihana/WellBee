import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Folder, FolderPlus, Heart, Image as ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, CloseButton, SortableStack } from '../../components/ui';
import { blobs } from '../../lib/db/blobs.ts';
import type { Photo } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { emitLogChange, logUpdate, useLog, useToast } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { prepareImage, removePhoto } from '../skincare/moreActions.ts';
import { usePhotoUrl } from '../skincare/PhotosCard.tsx';
import { dayKey } from '../water/water.ts';
import { useVisionBoards } from './visionModel.ts';
import './strings.ts';
import './memories.css';

const FAV_TAG = 'fav';
const isFav = (p: Photo) => p.tags?.includes(FAV_TAG) ?? false;

function AlbumCover({ photo }: { photo?: Photo }) {
  const url = usePhotoUrl(photo?.blobId, photo?.mime);
  if (!url) {
    return (
      <div className="mem-album__empty" aria-hidden="true">
        <Folder className="nav-icon" />
      </div>
    );
  }
  return <img src={url} alt="" className="mem-album__img" draggable={false} />;
}

function PhotoTile({ p, onOpen, onToggleFav }: { p: Photo; onOpen: () => void; onToggleFav: () => void }) {
  const url = usePhotoUrl(p.blobId, p.mime);
  const fav = isFav(p);
  return (
    <div className="mem-tile" data-testid="mem-tile">
      <button type="button" className="mem-tile__btn" onClick={onOpen} aria-label={p.note || p.date}>
        {url ? <img src={url} alt={p.note || ''} className="mem-tile__img" loading="lazy" /> : <div className="mem-tile__ph" />}
        {(p.note || p.date) && (
          <span className="mem-tile__cap">
            <span className="mem-tile__cap-text">{p.note || p.date}</span>
          </span>
        )}
      </button>
      <button
        type="button"
        className={`mem-tile__fav${fav ? ' is-fav' : ''}`}
        aria-label="Favorite"
        aria-pressed={fav}
        onClick={(e) => { e.stopPropagation(); onToggleFav(); }}
        data-testid="mem-fav-btn"
      >
        <Heart className="mem-tile__fav-ico" fill={fav ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
    </div>
  );
}

function Lightbox({
  photo,
  index,
  total,
  albums,
  onClose,
  onPrev,
  onNext,
  onToggleFav,
  onMove,
  onDelete,
}: {
  photo?: Photo;
  index: number;
  total: number;
  albums: readonly { id: string; name: string }[];
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFav: () => void;
  onMove: (albumId: string) => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const url = usePhotoUrl(photo?.blobId, photo?.mime);
  const fav = photo ? isFav(photo) : false;

  useEffect(() => {
    if (!photo) return;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowLeft') onPrev();
      else if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photo, onPrev, onNext]);

  return (
    <Sheet open={!!photo} onClose={onClose} labelledBy="mem-lb-title" className="mem-lb-sheet">
      {photo && (
        <div className="sheet__body ui-stack" data-testid="mem-lightbox">
          <div className="sheet__head">
            <h2 id="mem-lb-title" className="ui-card__title">
              {index + 1} / {total}
            </h2>
            <div className="ui-row">
              <button
                type="button"
                className={`ui-chip${fav ? ' ui-chip--active' : ''}`}
                onClick={onToggleFav}
                aria-pressed={fav}
                data-testid="mem-lb-fav"
              >
                <Heart className="nav-icon" fill={fav ? 'currentColor' : 'none'} aria-hidden="true" />
                {t('mind.memories.favorite')}
              </button>
              <CloseButton onClick={onClose} />
            </div>
          </div>

          <div className="mem-lb__stage">
            {total > 1 && (
              <button type="button" className="mem-lb__nav mem-lb__nav--prev" onClick={onPrev} aria-label="Previous">
                <ChevronLeft className="nav-icon" aria-hidden="true" />
              </button>
            )}
            {url ? <img src={url} alt={photo.note || ''} className="mem-lb__img" /> : <div className="mem-tile__ph" />}
            {total > 1 && (
              <button type="button" className="mem-lb__nav mem-lb__nav--next" onClick={onNext} aria-label="Next">
                <ChevronRight className="nav-icon" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="mem-lb__meta">
            <label className="field">
              <span className="field__label">{t('mind.memories.noteLabel')}</span>
              <input
                type="text"
                className="ui-input field__input"
                value={photo.note ?? ''}
                placeholder={t('mind.memories.notePh')}
                maxLength={160}
                onChange={(e) => void logUpdate('photos', photo.id, { note: e.target.value })}
                data-testid="mem-lb-note"
              />
            </label>
            <div className="mem-lb__row">
              <label className="field">
                <span className="field__label">{t('mind.memories.dateLabel')}</span>
                <input
                  type="date"
                  className="ui-input field__input"
                  value={photo.date}
                  onChange={(e) => e.target.value && void logUpdate('photos', photo.id, { date: e.target.value })}
                />
              </label>
              <label className="field">
                <span className="field__label">{t('mind.memories.albumLabel')}</span>
                <select
                  className="ui-input field__input"
                  value={photo.boardId ?? 'default'}
                  onChange={(e) => onMove(e.target.value)}
                  data-testid="mem-lb-album"
                >
                  <option value="favorites">{t('mind.memories.favorites')}</option>
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="sheet__actions">
            <Button type="button" variant="secondary" size="sm" onClick={onDelete} data-testid="mem-lb-delete">
              <Trash2 className="nav-icon" aria-hidden="true" />
              {t('mind.vision.delete')}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

export function MindMemories() {
  const { t } = useTranslation();
  const { items: allPhotos } = useLog('photos');
  const { boards: albums, addBoard: addAlbum, renameBoard: renameAlbum, deleteBoard: deleteAlbum } = useVisionBoards(
    t('mind.memories.defaultBoard'),
    'wellbee:memories-boards',
  );
  const [activeId, setActiveId] = useState<string>('all');
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const photos = useMemo(
    () =>
      allPhotos
        .filter((p) => !p.deletedAt && p.kind === 'memories' && p.blobId)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [allPhotos],
  );

  const visible = useMemo(() => {
    if (activeId === 'all') return photos;
    if (activeId === 'favorites') return photos.filter(isFav);
    return photos.filter((p) => (p.boardId ?? 'default') === activeId);
  }, [photos, activeId]);

  const targetAlbumId = activeId === 'all' || activeId === 'favorites' ? 'default' : activeId;
  const activeAlbum = albums.find((a) => a.id === activeId);

  const uploadFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(f.name));
    if (!list.length) return;
    for (const file of list) {
      let bytes: Uint8Array;
      let mime = file.type || 'image/jpeg';
      let width = 0;
      let height = 0;
      try {
        const prep = await prepareImage(file);
        bytes = prep.bytes;
        mime = 'image/jpeg';
        width = prep.width;
        height = prep.height;
      } catch {
        bytes = new Uint8Array(await file.arrayBuffer());
      }
      const blobId = await blobs.put(bytes);
      await repos.photos.put({
        date: dayKey(),
        kind: 'memories',
        boardId: activeId === 'favorites' ? 'favorites' : targetAlbumId,
        itemKind: 'photo',
        blobId,
        mime,
        width,
        height,
        tags: activeId === 'favorites' ? [FAV_TAG] : [],
      } as never);
    }
    emitLogChange('photos');
    useToast.getState().show(t('mind.memories.added', { count: list.length }));
  }, [targetAlbumId, activeId, t]);

  const toggleFav = (p: Photo) => {
    const cur = p.tags ?? [];
    const next = cur.includes(FAV_TAG) ? cur.filter((x) => x !== FAV_TAG) : [...cur, FAV_TAG];
    void logUpdate('photos', p.id, { tags: next });
  };

  const openIdx = openId ? visible.findIndex((p) => p.id === openId) : -1;
  const openPhoto = openIdx >= 0 ? visible[openIdx] : undefined;

  const commitRename = () => {
    if (renamingId && renameDraft.trim()) renameAlbum(renamingId, renameDraft.trim());
    setRenamingId(null);
  };

  return (
    <div className="mem-page" data-testid="mind-memories">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (picked.length) void uploadFiles(picked);
        }}
      />

      <SortableStack
        pageId="mind.memories"
        className="ui-stack"
        testId="memories-stack"
        items={[
          {
            id: 'albums',
            node: (
              <Card className="mem-albums-card ui-stack" data-testid="mem-albums">
                <div className="mem-head">
                  <h2 className="ui-card__title">{t('mind.memories.albums')}</h2>
                  <div className="ui-row">
                    <Button type="button" size="sm" variant="secondary" onClick={() => setNewOpen((o) => !o)} data-testid="mem-new-album">
                      <FolderPlus className="nav-icon" aria-hidden="true" />
                      {t('mind.memories.newAlbum')}
                    </Button>
                    <Button type="button" size="sm" variant="primary" onClick={() => fileRef.current?.click()} data-testid="mem-upload-btn">
                      <Plus className="nav-icon" aria-hidden="true" />
                      {t('mind.memories.addPhotos')}
                    </Button>
                  </div>
                </div>

                {newOpen && (
                  <form
                    className="mem-new-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newName.trim()) return;
                      const id = addAlbum(newName.trim());
                      setActiveId(id);
                      setNewName('');
                      setNewOpen(false);
                    }}
                  >
                    <input
                      className="ui-input field__input"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={t('mind.memories.newAlbumPh')}
                      autoFocus
                      data-testid="mem-new-album-input"
                    />
                    <Button type="submit" size="sm" variant="primary">{t('mind.vision.saved')}</Button>
                  </form>
                )}

                <div className="mem-albums-grid" role="tablist" aria-label={t('mind.memories.albums')}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeId === 'all'}
                    className={`mem-album${activeId === 'all' ? ' is-on' : ''}`}
                    onClick={() => setActiveId('all')}
                    data-testid="mem-album-all"
                  >
                    <div className="mem-album__thumb"><AlbumCover photo={photos[0]} /></div>
                    <span className="mem-album__name">{t('mind.memories.allPhotos')}</span>
                    <span className="mem-album__count">{photos.length}</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeId === 'favorites'}
                    className={`mem-album${activeId === 'favorites' ? ' is-on' : ''}`}
                    onClick={() => setActiveId('favorites')}
                    data-testid="mem-album-fav"
                  >
                    <div className="mem-album__thumb">
                      {photos.find(isFav) ? (
                        <AlbumCover photo={photos.find(isFav)} />
                      ) : (
                        <div className="mem-album__empty" aria-hidden="true"><Heart className="nav-icon" /></div>
                      )}
                    </div>
                    <span className="mem-album__name">{t('mind.memories.favorites')}</span>
                    <span className="mem-album__count">{photos.filter(isFav).length}</span>
                  </button>

                  {albums.map((a) => {
                    const albumPhotos = photos.filter((p) => (p.boardId ?? 'default') === a.id);
                    const isRenaming = renamingId === a.id;
                    return (
                      <div key={a.id} className={`mem-album${activeId === a.id ? ' is-on' : ''}`}>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={activeId === a.id}
                          className="mem-album__main"
                          onClick={() => setActiveId(a.id)}
                          onDoubleClick={() => { setRenamingId(a.id); setRenameDraft(a.name); }}
                          data-testid={`mem-album-${a.id}`}
                        >
                          <div className="mem-album__thumb"><AlbumCover photo={albumPhotos[0]} /></div>
                          {isRenaming ? (
                            <input
                              className="ui-input mem-album__rename"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={commitRename}
                              onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null); }}
                              onClick={(e) => e.stopPropagation()}
                              autoFocus
                            />
                          ) : (
                            <span className="mem-album__name">{a.name}</span>
                          )}
                          <span className="mem-album__count">{albumPhotos.length}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ),
          },
          {
            id: 'photos',
            node: (
              <Card
                className={`mem-grid-card ui-stack${dragOver ? ' is-drag' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  if (e.dataTransfer.files?.length) void uploadFiles(e.dataTransfer.files);
                }}
                data-testid="mem-grid-card"
              >
                <div className="mem-head">
                  <h2 className="ui-card__title">
                    {activeId === 'all'
                      ? t('mind.memories.allPhotos')
                      : activeId === 'favorites'
                        ? t('mind.memories.favorites')
                        : activeAlbum?.name ?? t('mind.memories.title')}
                  </h2>
                  {activeAlbum && (
                    <div className="ui-row">
                      <button
                        type="button"
                        className="ui-chip"
                        onClick={() => { setRenamingId(activeAlbum.id); setRenameDraft(activeAlbum.name); }}
                      >
                        <Pencil className="nav-icon" aria-hidden="true" />
                        {t('mind.vision.rename')}
                      </button>
                      {activeAlbum.id !== 'default' && (
                        <button
                          type="button"
                          className="ui-chip"
                          onClick={() => {
                            const toMove = photos.filter((p) => p.boardId === activeAlbum.id);
                            for (const p of toMove) void logUpdate('photos', p.id, { boardId: 'default' });
                            deleteAlbum(activeAlbum.id);
                            setActiveId('all');
                          }}
                        >
                          <Trash2 className="nav-icon" aria-hidden="true" />
                          {t('mind.vision.delete')}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {visible.length === 0 ? (
                  <button type="button" className="mem-drop-empty" onClick={() => fileRef.current?.click()} data-testid="mem-empty">
                    <ImageIcon className="nav-icon" aria-hidden="true" />
                    <span>{t('mind.memories.empty')}</span>
                  </button>
                ) : (
                  <div className="mem-grid" data-testid="mem-grid">
                    {visible.map((p) => (
                      <PhotoTile
                        key={p.id}
                        p={p}
                        onOpen={() => setOpenId(p.id)}
                        onToggleFav={() => toggleFav(p)}
                      />
                    ))}
                  </div>
                )}
              </Card>
            ),
          },
        ]}
      />

      <Lightbox
        photo={openPhoto}
        index={openIdx}
        total={visible.length}
        albums={albums}
        onClose={() => setOpenId(null)}
        onPrev={() => visible.length && setOpenId(visible[(openIdx - 1 + visible.length) % visible.length].id)}
        onNext={() => visible.length && setOpenId(visible[(openIdx + 1) % visible.length].id)}
        onToggleFav={() => openPhoto && toggleFav(openPhoto)}
        onMove={(albumId) => {
          if (!openPhoto) return;
          const cur = openPhoto.tags ?? [];
          const tags = albumId === 'favorites' && !cur.includes(FAV_TAG) ? [...cur, FAV_TAG] : cur;
          void logUpdate('photos', openPhoto.id, { boardId: albumId, tags });
        }}
        onDelete={() => {
          if (!openPhoto) return;
          const next = visible[openIdx + 1]?.id ?? visible[openIdx - 1]?.id ?? null;
          setOpenId(next);
          void removePhoto(openPhoto);
        }}
      />
    </div>
  );
}
