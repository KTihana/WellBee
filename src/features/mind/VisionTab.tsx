import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal, AlignStartVertical, CheckSquare, Copy, Download, FlipHorizontal2, Frame, Image as ImageIcon, Layers, LayoutGrid, Lock, Move, Palette, Plus, RotateCw, Shapes, SlidersHorizontal, Trash2, Type, Undo2, Unlock, Upload, X } from 'lucide-react';
import { Button, Card, CloseButton, SortableStack } from '../../components/ui';
import { blobs } from '../../lib/db/blobs.ts';
import type { Photo } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { emitLogChange, logUpdate, useLog, useToast } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { prepareImage, removePhoto } from '../skincare/moreActions.ts';
import { usePhotoUrl } from '../skincare/PhotosCard.tsx';
import { dayKey } from '../water/water.ts';
import { BOARD_BG_SWATCHES, CARD_COLOR_SWATCHES, DEFAULT_W, alignItems, clamp, cropHeightPct, defaultPos, round1, snapPosition, sortVision, tidyPositions, useVisionBoards, type AlignMode, type BoardAspect, type BoardBg, type CropRatio } from './visionModel.ts';
import { exportBoardPng } from './visionExport.ts';
import './strings.ts';
import './mind.css';

type UndoEntry =
  | { kind: 'update'; patches: { id: string; before: Partial<Photo> }[] }
  | { kind: 'add'; ids: string[] }
  | { kind: 'delete'; items: Photo[] };

function VisionItem({
  p,
  index,
  selected,
  multiSelected,
  groupOffset,
  layerPeek,
  panMode,
  boardRef,
  snapTargets,
  onGuide,
  onSelect,
  onGroupDrag,
  onGroupEnd,
  onCommitTransform,
  onOpen,
  onEnterPan,
  onBringFront,
  onSendBack,
  onCopy,
  onDelete,
  onContextMenu,
}: {
  p: Photo;
  index: number;
  selected: boolean;
  multiSelected?: boolean;
  groupOffset?: { dx: number; dy: number } | null;
  layerPeek?: boolean;
  panMode?: boolean;
  boardRef: React.RefObject<HTMLDivElement | null>;
  snapTargets: readonly { x: number; y: number; w: number; h: number }[];
  onGuide: (g: { x?: number; y?: number } | null) => void;
  onSelect: (e?: { shiftKey?: boolean }) => void;
  onGroupDrag?: (offset: { dx: number; dy: number } | null) => void;
  onGroupEnd?: (offset: { dx: number; dy: number }) => void;
  onCommitTransform: (before: Partial<Photo>, patch: Partial<Photo>) => void;
  onOpen: () => void;
  onEnterPan?: () => void;
  onBringFront: () => void;
  onSendBack: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
}) {
  const { t } = useTranslation();
  const isWord = p.itemKind && p.itemKind !== 'photo';
  const url = usePhotoUrl(!isWord ? p.blobId : undefined, p.mime);
  const fallback = defaultPos(index);
  const saved = {
    x: p.boardX ?? fallback.x,
    y: p.boardY ?? fallback.y,
    w: p.boardW ?? (isWord ? 46 : DEFAULT_W),
    h: p.boardH as number | undefined,
    rot: p.boardRot ?? ((index % 3) - 1) * 2,
    ix: p.imgX ?? 50,
    iy: p.imgY ?? 50,
  };

  const [live, setLive] = useState<typeof saved | null>(null);
  const [editingText, setEditingText] = useState(false);
  const lastTapRef = useRef<number>(0);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const modeRef = useRef<{
    kind: 'move' | 'pan' | 'pinch' | 'resize' | 'resize-t' | 'resize-b' | 'resize-l' | 'resize-r' | 'rotate';
    pid: number;
    sx: number;
    sy: number;
    cx: number;
    cy: number;
    dist0?: number;
    angle0?: number;
    midX0?: number;
    midY0?: number;
    start: typeof saved;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (!selected) setEditingText(false);
  }, [selected]);

  const cur = live ?? saved;
  const pinRef = useRef<HTMLDivElement>(null);
  const longPressRef = useRef<number | null>(null);
  const clearLongPress = () => {
    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const startDrag = (kind: 'move' | 'pan' | 'resize' | 'resize-t' | 'resize-b' | 'resize-l' | 'resize-r' | 'rotate', e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    clearLongPress();
    if (p.locked) {
      onSelect({ shiftKey: e.shiftKey });
      return;
    }
    const effKind = kind === 'move' && selected && !multiSelected && (panMode || e.altKey) && !isWord ? 'pan' : kind;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (kind === 'move') {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size === 2) {
        const pts = [...pointersRef.current.values()];
        const dist0 = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const angle0 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        const midX0 = (pts[0].x + pts[1].x) / 2;
        const midY0 = (pts[0].y + pts[1].y) / 2;
        const base = live ?? saved;
        modeRef.current = {
          kind: 'pinch',
          pid: e.pointerId,
          sx: midX0,
          sy: midY0,
          cx: midX0,
          cy: midY0,
          dist0,
          angle0,
          midX0,
          midY0,
          start: { ...base },
          moved: true,
        };
        if (!(multiSelected && selected && !e.shiftKey)) onSelect({ shiftKey: e.shiftKey });
        return;
      }
    }
    const pinRect = pinRef.current?.getBoundingClientRect();
    const bRect = boardRef.current?.getBoundingClientRect();
    const initH = (effKind === 'resize-t' || effKind === 'resize-b')
      ? (saved.h ?? (pinRect && bRect ? round1((pinRect.height / Math.max(1, bRect.height)) * 100) : undefined))
      : saved.h;
    modeRef.current = {
      kind: effKind,
      pid: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      cx: pinRect ? pinRect.left + pinRect.width / 2 : e.clientX,
      cy: pinRect ? pinRect.top + pinRect.height / 2 : e.clientY,
      start: { ...saved, h: initH },
      moved: false,
    };
    if (effKind === 'move' && !multiSelected && !isWord && onEnterPan) {
      longPressRef.current = window.setTimeout(() => {
        longPressRef.current = null;
        if (modeRef.current && !modeRef.current.moved) {
          modeRef.current.kind = 'pan';
          onEnterPan();
        }
      }, 340);
    }
    if (!(multiSelected && selected && !e.shiftKey)) onSelect({ shiftKey: e.shiftKey });
  };

  const onMove = (e: React.PointerEvent) => {
    const m = modeRef.current;
    const board = boardRef.current;
    const pin = pinRef.current;
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (!m || !board || !pin) return;
    if (m.kind === 'pinch') {
      if (pointersRef.current.size < 2) return;
      const pts = [...pointersRef.current.values()];
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const rect = board.getBoundingClientRect();
      const rw = Math.max(1, rect.width);
      const rh = Math.max(1, rect.height);
      const scale = dist / Math.max(10, m.dist0 ?? dist);
      const nextW = round1(clamp(m.start.w * scale, 10, 94));
      const nextH = m.start.h !== undefined ? round1(clamp(m.start.h * scale, 8, 94)) : undefined;
      const dRot = ((angle - (m.angle0 ?? angle)) * 180) / Math.PI;
      const dx = midX - (m.midX0 ?? midX);
      const dy = midY - (m.midY0 ?? midY);
      setLive({
        ...m.start,
        x: round1(clamp(m.start.x + (dx / rw) * 100 - (nextW - m.start.w) / 2, 0, Math.max(0, 100 - nextW))),
        y: round1(clamp(m.start.y + (dy / rh) * 100, 0, 92)),
        w: nextW,
        h: nextH,
        rot: Math.round(m.start.rot + dRot),
      });
      return;
    }
    if (m.pid !== e.pointerId) return;
    const dx = e.clientX - m.sx;
    const dy = e.clientY - m.sy;
    if (!m.moved && Math.hypot(dx, dy) < 4) return;
    clearLongPress();
    m.moved = true;
    const rect = board.getBoundingClientRect();
    const rw = Math.max(1, rect.width);
    const rh = Math.max(1, rect.height);
    if (m.kind === 'move' && multiSelected && selected && onGroupDrag) {
      onGroupDrag({ dx: round1((dx / rw) * 100), dy: round1((dy / rh) * 100) });
      return;
    }
    if (m.kind === 'pan') {
      const pinRect = pin.getBoundingClientRect();
      setLive({
        ...m.start,
        ix: round1(clamp(m.start.ix - (dx / Math.max(1, pinRect.width)) * 100, 0, 100)),
        iy: round1(clamp(m.start.iy - (dy / Math.max(1, pinRect.height)) * 100, 0, 100)),
      });
    } else if (m.kind === 'move') {
      const pinRect = pin.getBoundingClientRect();
      const pw = (pinRect.width / rw) * 100;
      const ph = (pinRect.height / rh) * 100;
      const maxX = Math.max(0, 100 - pw);
      const maxY = Math.max(0, 100 - ph);
      const rawX = clamp(m.start.x + (dx / rw) * 100, 0, maxX);
      const rawY = clamp(m.start.y + (dy / rh) * 100, 0, maxY);
      const snapped = snapPosition(rawX, rawY, pw, ph, snapTargets);
      onGuide(snapped.guideX != null || snapped.guideY != null ? { x: snapped.guideX, y: snapped.guideY } : null);
      setLive({
        ...m.start,
        x: clamp(snapped.x, 0, maxX),
        y: clamp(snapped.y, 0, maxY),
      });
    } else if (m.kind === 'resize' || m.kind === 'resize-r') {
      const nextW = round1(clamp(m.start.w + (dx / rw) * 100, 6, 92));
      const nextH = m.start.h !== undefined ? round1(clamp(m.start.h * (nextW / Math.max(1, m.start.w)), 6, 92)) : undefined;
      setLive({ ...m.start, w: nextW, h: nextH });
    } else if (m.kind === 'resize-l') {
      const nextW = round1(clamp(m.start.w - (dx / rw) * 100, 6, 92));
      const nextH = m.start.h !== undefined ? round1(clamp(m.start.h * (nextW / Math.max(1, m.start.w)), 6, 92)) : undefined;
      setLive({ ...m.start, w: nextW, h: nextH, x: round1(clamp(m.start.x + (m.start.w - nextW), 0, 92)) });
    } else if (m.kind === 'resize-b') {
      setLive({ ...m.start, h: round1(clamp((m.start.h ?? 25) + (dy / rh) * 100, 6, 92)) });
    } else if (m.kind === 'resize-t') {
      const baseH = m.start.h ?? 25;
      const nextH = round1(clamp(baseH - (dy / rh) * 100, 6, 92));
      setLive({ ...m.start, h: nextH, y: round1(clamp(m.start.y + (baseH - nextH), 0, 92)) });
    } else if (m.kind === 'rotate') {
      const a0 = Math.atan2(m.sy - m.cy, m.sx - m.cx);
      const a1 = Math.atan2(e.clientY - m.cy, e.clientX - m.cx);
      setLive({ ...m.start, rot: Math.round(m.start.rot + ((a1 - a0) * 180) / Math.PI) });
    }
  };

  const onEnd = (e: React.PointerEvent) => {
    clearLongPress();
    onGuide(null);
    pointersRef.current.delete(e.pointerId);
    const m = modeRef.current;
    if (!m || (m.kind !== 'pinch' && m.pid !== e.pointerId)) return;
    if (m.kind === 'pinch' && pointersRef.current.size >= 2) return;
    modeRef.current = null;
    if (!m.moved && isWord) {
      const now = Date.now();
      if (now - lastTapRef.current < 320) {
        setEditingText(true);
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
      }
    }
    if (m.kind === 'move' && multiSelected && selected && onGroupDrag && onGroupEnd) {
      const rect = boardRef.current?.getBoundingClientRect();
      onGroupDrag(null);
      if (m.moved && rect) {
        onGroupEnd({ dx: round1(((e.clientX - m.sx) / Math.max(1, rect.width)) * 100), dy: round1(((e.clientY - m.sy) / Math.max(1, rect.height)) * 100) });
      }
      return;
    }
    if (m.moved && live) {
      const before: Partial<Photo> = {
        boardX: p.boardX,
        boardY: p.boardY,
        boardW: p.boardW,
        boardRot: p.boardRot,
        ...(live.h !== undefined ? { boardH: p.boardH } : {}),
        ...(m.kind === 'pan' ? { imgX: p.imgX, imgY: p.imgY } : {}),
      };
      const patch: Partial<Photo> = {
        boardX: live.x,
        boardY: live.y,
        boardW: live.w,
        boardRot: live.rot,
        ...(live.h !== undefined ? { boardH: live.h } : {}),
        ...(m.kind === 'pan' ? { imgX: live.ix, imgY: live.iy } : {}),
      };
      setLive(null);
      onCommitTransform(before, patch);
    } else {
      setLive(null);
    }
  };

  const frameKind = p.frame ?? 'white';
  const shapeKind = p.shape ?? 'rect';
  const filterKind = p.filter ?? 'none';
  const thickCls = !isWord && frameKind === 'white' ? ` vision-item--${p.frameThickness ?? 'medium'}` : '';
  const wordPlaceholder = p.itemKind === 'quote'
    ? t('mind.vision.quote')
    : p.itemKind === 'date'
      ? t('mind.vision.goalDate')
      : p.itemKind === 'label'
        ? t('mind.vision.label')
        : t('mind.vision.stickyNote');
  const wordBg = p.bgColor;
  const isTransparentWord = isWord && wordBg === 'transparent';
  const isDarkWord = isWord && wordBg === '#1a181f';
  const gx = groupOffset && !p.locked ? clamp(cur.x + groupOffset.dx, 0, 94) : cur.x;
  const gy = groupOffset && !p.locked ? clamp(cur.y + groupOffset.dy, 0, 94) : cur.y;
  const imgZoom = p.imgZoom ?? ((live && modeRef.current?.kind === 'pan') || p.imgX !== undefined || p.imgY !== undefined ? 1.25 : 1);
  return (
    <div
      ref={pinRef}
      className={`vision-item${isWord ? ` vision-item--word vision-item--${p.itemKind}${isTransparentWord ? ' is-transparent' : ''}${isDarkWord ? ' is-dark' : ''}` : ` vision-item--${frameKind}${thickCls} vision-shape--${shapeKind}`}${cur.h !== undefined ? ' has-height' : ''}${selected ? ' is-selected' : ''}${live || groupOffset ? ' is-dragging' : ''}`}
      style={{
        left: `${gx}%`,
        top: `${gy}%`,
        width: `${cur.w}%`,
        ...(cur.h !== undefined ? { height: `${cur.h}%` } : {}),
        ...(isWord && wordBg && wordBg !== 'transparent' ? { background: wordBg } : {}),
        zIndex: live ? 999 : (selected && !layerPeek) ? 500 + index : index + 1,
        opacity: p.opacity ?? 1,
        transform: `rotate(${cur.rot}deg)`,
      }}
      onPointerDown={(e) => startDrag('move', e)}
      onPointerMove={onMove}
      onPointerUp={onEnd}
      onPointerCancel={(e) => { pointersRef.current.delete(e.pointerId); clearLongPress(); onGuide(null); onGroupDrag?.(null); modeRef.current = null; setLive(null); }}
      onDoubleClick={(e) => { e.stopPropagation(); if (isWord) { setEditingText(true); return; } if (!p.locked && onEnterPan) onEnterPan(); else onOpen(); }}
      onContextMenu={(e) => onContextMenu?.(e)}
      data-testid="vision-tile"
      data-item-id={p.id}
    >
      {isWord ? (
        p.itemKind === 'quote' ? (
          <div className="vision-quote-wrap">
            <span className="vision-quote-mark" aria-hidden="true">“</span>
            <textarea
              className={`vision-word vision-word-input vision-font--${p.font ?? 'serif'} vision-tsize--${p.textSize ?? 'md'}${editingText ? '' : ' is-drag-body'}`}
              style={{ textAlign: p.textAlign ?? 'center' }}
              value={p.note ?? ''}
              rows={3}
              maxLength={240}
              readOnly={!editingText}
              placeholder={wordPlaceholder}
              aria-label={wordPlaceholder}
              autoFocus={editingText}
              onPointerDown={(e) => { if (editingText) e.stopPropagation(); }}
              onBlur={() => setEditingText(false)}
              onChange={(e) => void logUpdate('photos', p.id, { note: e.target.value })}
              data-testid="vision-word-input"
            />
            <div className="vision-quote-author-row" style={{ justifyContent: p.textAlign === 'left' ? 'flex-start' : p.textAlign === 'right' ? 'flex-end' : 'center' }}>
              <span className="vision-quote-dash" aria-hidden="true">—</span>
              <input
                type="text"
                className={`vision-quote-author${editingText ? '' : ' is-drag-body'}`}
                value={p.quoteAuthor ?? ''}
                maxLength={60}
                readOnly={!editingText}
                placeholder={t('mind.vision.authorPh')}
                aria-label={t('mind.vision.authorPh')}
                onPointerDown={(e) => { if (editingText) e.stopPropagation(); }}
                onChange={(e) => void logUpdate('photos', p.id, { quoteAuthor: e.target.value })}
                data-testid="vision-quote-author"
              />
            </div>
          </div>
        ) : (
          <textarea
            className={`vision-word vision-word-input vision-font--${p.font ?? 'hand'} vision-tsize--${p.textSize ?? 'md'}${editingText ? '' : ' is-drag-body'}`}
            style={{ textAlign: p.textAlign ?? 'left' }}
            value={p.note ?? ''}
            rows={p.itemKind === 'note' ? 3 : 1}
            maxLength={240}
            readOnly={!editingText}
            placeholder={wordPlaceholder}
            aria-label={wordPlaceholder}
            autoFocus={editingText}
            onPointerDown={(e) => { if (editingText) e.stopPropagation(); }}
            onBlur={() => setEditingText(false)}
            onChange={(e) => void logUpdate('photos', p.id, { note: e.target.value })}
            data-testid="vision-word-input"
          />
        )
      ) : (
        <>
          <div className={`vision-photo-frame vision-photo-frame--${shapeKind}`}>
            {url ? (
              <img
                src={url}
                alt={p.note || ''}
                className={`vision-pin__img vision-filter--${filterKind}`}
                style={{
                  objectPosition: `${cur.ix}% ${cur.iy}%`,
                  transformOrigin: `${cur.ix}% ${cur.iy}%`,
                  transform: `${p.flipX ? 'scaleX(-1) ' : ''}${imgZoom > 1 ? `scale(${imgZoom})` : ''}`.trim() || undefined,
                }}
                draggable={false}
              />
            ) : <div className="vision-photo-ph" />}
          </div>
          {frameKind === 'polaroid' ? (
            <input
              type="text"
              className="vision-pin__cap-input"
              value={p.note ?? ''}
              maxLength={80}
              placeholder={t('mind.vision.capPh')}
              aria-label={t('mind.vision.noteLabel')}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onSelect(); }}
              onChange={(e) => void logUpdate('photos', p.id, { note: e.target.value })}
              data-testid="vision-polaroid-cap"
            />
          ) : (
            p.note && <span className="vision-pin__cap">{p.note}</span>
          )}
        </>
      )}
      {selected && !multiSelected && (
        <>
          <button
            type="button"
            className="vision-handle-x"
            aria-label={t('mind.vision.delete')}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            data-testid="vision-erase"
          >
            <X className="vision-pin__icon" aria-hidden="true" />
          </button>
          {!p.locked && (
            <>
              <button
                type="button"
                className="vision-handle-rot"
                aria-label="Rotate"
                onPointerDown={(e) => startDrag('rotate', e)}
                onPointerMove={onMove}
                onPointerUp={onEnd}
                onPointerCancel={() => { modeRef.current = null; setLive(null); }}
                data-testid="vision-rotate"
              >
                <RotateCw className="vision-pin__icon" aria-hidden="true" />
              </button>
              <div className="vision-handle-edge vision-handle-edge--t" onPointerDown={(e) => startDrag('resize-t', e)} onPointerMove={onMove} onPointerUp={onEnd} data-testid="vision-edge-t" />
              <div className="vision-handle-edge vision-handle-edge--b" onPointerDown={(e) => startDrag('resize-b', e)} onPointerMove={onMove} onPointerUp={onEnd} data-testid="vision-edge-b" />
              <div className="vision-handle-edge vision-handle-edge--l" onPointerDown={(e) => startDrag('resize-l', e)} onPointerMove={onMove} onPointerUp={onEnd} data-testid="vision-edge-l" />
              <div className="vision-handle-edge vision-handle-edge--r" onPointerDown={(e) => startDrag('resize-r', e)} onPointerMove={onMove} onPointerUp={onEnd} data-testid="vision-edge-r" />
              <div className="vision-handle-corner vision-handle-corner--tl" onPointerDown={(e) => startDrag('resize', e)} onPointerMove={onMove} onPointerUp={onEnd} />
              <div className="vision-handle-corner vision-handle-corner--tr" onPointerDown={(e) => startDrag('resize', e)} onPointerMove={onMove} onPointerUp={onEnd} />
              <div className="vision-handle-corner vision-handle-corner--bl" onPointerDown={(e) => startDrag('resize', e)} onPointerMove={onMove} onPointerUp={onEnd} />
              <div
                role="slider"
                tabIndex={0}
                aria-label={t('mind.vision.size')}
                aria-valuemin={6}
                aria-valuemax={85}
                aria-valuenow={Math.round(cur.w)}
                className="vision-handle-corner vision-handle-corner--br"
                onPointerDown={(e) => startDrag('resize', e)}
                onPointerMove={onMove}
                onPointerUp={onEnd}
                data-testid="vision-resize"
              />
            </>
          )}
          <div className="vision-float-bar" onPointerDown={(e) => e.stopPropagation()}>
            {isWord && (
              <>
                <button type="button" onClick={() => setEditingText((v) => !v)} data-testid="vision-edit-text">{editingText ? t('common.done') : t('prod.edit')}</button>
                <span aria-hidden="true">·</span>
              </>
            )}
            <button type="button" onClick={onBringFront} data-testid="vision-forward">{t('mind.vision.forward')}</button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={onSendBack} data-testid="vision-backward">{t('mind.vision.backward')}</button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={onCopy} data-testid="vision-duplicate">{t('mind.vision.copy')}</button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={onDelete}>{t('mind.vision.delete')}</button>
          </div>
        </>
      )}
    </div>
  );
}

function AddSheet({
  open,
  onClose,
  onUpload,
  onDropFiles,
  onDropData,
  onAddWord,
}: {
  open: boolean;
  onClose: () => void;
  onUpload: () => void;
  onDropFiles: (files: FileList) => void;
  onDropData: (dt: DataTransfer) => void;
  onAddWord: (kind: 'note' | 'quote' | 'date' | 'label') => void;
}) {
  const { t } = useTranslation();
  const [dragOver, setDragOver] = useState(false);

  return (
    <Sheet open={open} onClose={onClose} labelledBy="vision-add-title">
      <div className="sheet__body ui-stack" data-testid="vision-add-sheet">
        <div className="sheet__head">
          <h2 id="vision-add-title" className="ui-card__title">{t('mind.vision.addTitle')}</h2>
          <CloseButton onClick={onClose} />
        </div>
        <div className="field">
          <span className="field__label">{t('mind.vision.photosSection')}</span>
          <button
            type="button"
            className={`vision-dropzone${dragOver ? ' is-drag-over' : ''}`}
            onClick={() => { onClose(); onUpload(); }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!dragOver) setDragOver(true);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node)) return;
              setDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDragOver(false);
              if (e.dataTransfer?.files?.length) onDropFiles(e.dataTransfer.files);
              else if (e.dataTransfer) onDropData(e.dataTransfer);
              onClose();
            }}
            data-testid="vision-add-dropzone"
          >
            <span className="vision-dropzone__ico" aria-hidden="true">
              <Upload className="nav-icon" />
            </span>
            <span className="vision-dropzone__title">
              {dragOver ? t('mind.vision.dropzoneActive') : t('mind.vision.dropzoneTitle')}
            </span>
            <span className="vision-dropzone__sub">{t('mind.vision.dropzoneSub')}</span>
          </button>
        </div>
        <div className="field">
          <span className="field__label">{t('mind.vision.wordsSection')}</span>
          <div className="ui-chips">
            <button type="button" className="ui-chip" onClick={() => { onAddWord('note'); onClose(); }} data-testid="vision-word-note">{t('mind.vision.stickyNote')}</button>
            <button type="button" className="ui-chip" onClick={() => { onAddWord('quote'); onClose(); }} data-testid="vision-word-quote">{t('mind.vision.quote')}</button>
            <button type="button" className="ui-chip" onClick={() => { onAddWord('label'); onClose(); }} data-testid="vision-word-label">{t('mind.vision.label')}</button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

function EditSheet({ photo, onClose }: { photo?: Photo; onClose: () => void }) {
  const { t } = useTranslation();
  const [note, setNote] = useState(photo?.note ?? '');
  const saveNote = async () => {
    if (!photo) return;
    const trimmed = note.trim() || undefined;
    if (trimmed === photo.note) return;
    await logUpdate('photos', photo.id, { note: trimmed }, t('mind.vision.saved'));
  };
  return (
    <Sheet open={!!photo} onClose={onClose} labelledBy="vision-edit-title" className="sheet--center">
      {photo && (
        <div className="sheet__body ui-stack" data-testid="vision-sheet">
          <div className="sheet__head">
            <h2 id="vision-edit-title" className="ui-card__title">{t('mind.vision.noteLabel')}</h2>
            <CloseButton onClick={onClose} />
          </div>
          <div className="field">
            <input
              className="ui-input field__input"
              value={note}
              maxLength={80}
              placeholder={t('mind.vision.notePh')}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => void saveNote()}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void saveNote(); onClose(); } }}
              data-autofocus
              data-testid="vision-note"
            />
          </div>
          <div className="sheet__actions">
            <Button type="button" variant="primary" className="sheet__save" onClick={() => { void saveNote(); onClose(); }} data-testid="vision-done">
              {t('mind.vision.saved')}
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** Mind > Vision board / Memories: matches the Vision board HTML mockups inside Mind. */
function MindBoard({ kind = 'vision' }: { kind?: 'vision' | 'memories' }) {
  const { t } = useTranslation();
  const isMem = kind === 'memories';
  const fileRef = useRef<HTMLInputElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const log = useLog('photos');
  const { boards, addBoard, renameBoard, updateBoard, deleteBoard } = useVisionBoards(
    t(isMem ? 'mind.memories.defaultBoard' : 'mind.vision.defaultBoard'),
    isMem ? 'wellbee:memories-boards' : 'wellbee:vision-boards',
  );
  const [boardId, setBoardId] = useState('default');
  const activeBoard = boards.find((b) => b.id === boardId) ?? boards[0];
  const [boardStyleOpen, setBoardStyleOpen] = useState(false);
  const [guides, setGuides] = useState<{ x?: number; y?: number } | null>(null);
  const [newBoardOpen, setNewBoardOpen] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [renamingBoardId, setRenamingBoardId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [boardMenu, setBoardMenu] = useState<{ id: string; name: string; x: number; y: number } | null>(null);

  const items = useMemo(() => sortVision(log.items, boardId, kind), [log.items, boardId, kind]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [groupDrag, setGroupDrag] = useState<{ dx: number; dy: number } | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [panMode, setPanMode] = useState(false);
  const [toolTab, setToolTab] = useState<'frame' | 'shape' | 'style' | 'layer' | 'adjust' | null>(null);
  const [layerPeek, setLayerPeek] = useState(false);
  const [copiedItem, setCopiedItem] = useState<Photo | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; boardX: number; boardY: number; item?: Photo } | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [fileDrop, setFileDrop] = useState(false);

  const selectedItems = useMemo(() => items.filter((p) => selectedIds.includes(p.id)), [items, selectedIds]);
  const selected = selectedItems.length === 1 ? selectedItems[0] : undefined;
  const multiSelected = selectedItems.length >= 2;
  const editItem = editId ? items.find((p) => p.id === editId) : undefined;

  const setSelectedId = useCallback((id: string | null) => {
    setSelectedIds(id ? [id] : []);
  }, []);

  const pushUndo = useCallback((entry: UndoEntry) => {
    setUndoStack((prev) => [...prev.slice(-29), entry]);
  }, []);

  const selectItem = useCallback((id: string, opts?: { shiftKey?: boolean }) => {
    setCtxMenu(null);
    setLayerPeek(false);
    if (selectMode || opts?.shiftKey) {
      setPanMode(false);
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
      return;
    }
    setSelectedIds((prev) => {
      if (prev.length !== 1 || prev[0] !== id) setPanMode(false);
      return [id];
    });
  }, [selectMode]);

  const deleteItems = useCallback(async (targets: readonly Photo[]) => {
    if (!targets.length) return;
    pushUndo({ kind: 'delete', items: targets.map((p) => ({ ...p })) });
    setSelectedIds([]);
    setSelectMode(false);
    await Promise.all(targets.map((p) => repos.photos.remove(p.id)));
    emitLogChange('photos');
    useToast.getState().show(t('mind.vision.removed'));
  }, [pushUndo, t]);

  const handleUndo = useCallback(async () => {
    const entry = undoStack[undoStack.length - 1];
    if (!entry) return;
    setUndoStack((prev) => prev.slice(0, -1));
    if (entry.kind === 'update') {
      await Promise.all(entry.patches.map(({ id, before }) => logUpdate('photos', id, before)));
      emitLogChange('photos');
    } else if (entry.kind === 'add') {
      await Promise.all(entry.ids.map((id) => repos.photos.remove(id)));
      setSelectedIds((prev) => prev.filter((id) => !entry.ids.includes(id)));
      emitLogChange('photos');
    } else if (entry.kind === 'delete') {
      const restoredIds: string[] = [];
      for (const item of entry.items) {
        const { id: _oldId, createdAt: _c, updatedAt: _u, deletedAt: _d, ...rest } = item as Photo & { deletedAt?: string };
        const saved = await repos.photos.put(rest as never);
        restoredIds.push(saved.id);
      }
      emitLogChange('photos');
      setSelectedIds(restoredIds);
    }
    useToast.getState().show(t('mind.vision.undone'));
  }, [t, undoStack]);

  const commitItemTransform = useCallback((p: Photo, before: Partial<Photo>, patch: Partial<Photo>) => {
    pushUndo({ kind: 'update', patches: [{ id: p.id, before }] });
    void logUpdate('photos', p.id, patch).then(() => emitLogChange('photos'));
  }, [pushUndo]);

  const commitGroupMove = useCallback((offset: { dx: number; dy: number }) => {
    const unlocked = selectedItems.filter((p) => !p.locked);
    if (!unlocked.length) return;
    pushUndo({
      kind: 'update',
      patches: unlocked.map((p) => ({ id: p.id, before: { boardX: p.boardX, boardY: p.boardY } })),
    });
    void Promise.all(
      unlocked.map((p, idx) => {
        const fb = defaultPos(idx);
        return logUpdate('photos', p.id, {
          boardX: round1(clamp((p.boardX ?? fb.x) + offset.dx, 0, 94)),
          boardY: round1(clamp((p.boardY ?? fb.y) + offset.dy, 0, 94)),
        });
      }),
    ).then(() => emitLogChange('photos'));
  }, [pushUndo, selectedItems]);

  const runAlign = useCallback(async (mode: AlignMode) => {
    const rect = boardRef.current?.getBoundingClientRect();
    const heights: Record<string, number> = {};
    if (rect && rect.height > 0) {
      for (const p of selectedItems) {
        const el = boardRef.current?.querySelector(`[data-item-id="${p.id}"]`);
        if (el) heights[p.id] = round1((el.getBoundingClientRect().height / rect.height) * 100);
      }
    }
    const updates = alignItems(selectedItems, mode, heights);
    if (!updates.length) return;
    pushUndo({
      kind: 'update',
      patches: updates.map((u) => {
        const cur = selectedItems.find((p) => p.id === u.id)!;
        return { id: u.id, before: { boardX: cur.boardX, boardY: cur.boardY, boardW: cur.boardW, boardH: cur.boardH } };
      }),
    });
    await Promise.all(updates.map((u) => logUpdate('photos', u.id, u.patch)));
    emitLogChange('photos');
  }, [pushUndo, selectedItems]);

  const applyCrop = useCallback((ratio: CropRatio) => {
    if (!selected) return;
    const before: Partial<Photo> = { cropRatio: selected.cropRatio, boardH: selected.boardH };
    if (ratio === 'free') {
      pushUndo({ kind: 'update', patches: [{ id: selected.id, before }] });
      void logUpdate('photos', selected.id, { cropRatio: 'free', boardH: undefined }).then(() => emitLogChange('photos'));
      return;
    }
    const rect = boardRef.current?.getBoundingClientRect();
    const boardRatio = rect && rect.height > 0 ? rect.width / rect.height : 1.3;
    const nextH = cropHeightPct(selected.boardW ?? DEFAULT_W, ratio, boardRatio);
    pushUndo({ kind: 'update', patches: [{ id: selected.id, before }] });
    void logUpdate('photos', selected.id, { cropRatio: ratio, boardH: nextH }).then(() => emitLogChange('photos'));
  }, [pushUndo, selected]);

  const onFiles = useCallback(async (files: FileList | readonly Blob[] | null, dropAt?: { x: number; y: number }) => {
    const list = files ? Array.from(files).filter((f) => !f.type || f.type.startsWith('image/')) : [];
    if (!list.length) return;
    let nextOrder = items.reduce((m, p, idx) => Math.max(m, (p.order ?? idx) + 1), 0);
    const today = dayKey();
    const addedIds: string[] = [];
    for (let i = 0; i < list.length; i++) {
      const file = list[i]!;
      let bytes: Uint8Array;
      let width = 800;
      let height = 800;
      let mime = 'image/jpeg';
      try {
        const img = await prepareImage(file);
        bytes = img.bytes;
        width = img.width;
        height = img.height;
      } catch {
        bytes = new Uint8Array(await file.arrayBuffer());
        mime = file.type || 'image/png';
      }
      const blobId = await blobs.put(bytes);
      const pos = dropAt
        ? { x: round1(clamp(dropAt.x + i * 4, 2, 64)), y: round1(clamp(dropAt.y + i * 4, 2, 64)) }
        : defaultPos(items.length + i);
      const saved = await repos.photos.put({
        date: today,
        kind,
        boardId,
        itemKind: 'photo',
        blobId,
        mime,
        width,
        height,
        tags: [],
        order: nextOrder++,
        boardX: pos.x,
        boardY: pos.y,
        boardW: DEFAULT_W,
        frame: 'white',
      } as never);
      addedIds.push(saved.id);
    }
    if (addedIds.length) pushUndo({ kind: 'add', ids: addedIds });
    emitLogChange('photos');
    if (addedIds.length) setSelectedId(addedIds[addedIds.length - 1]!);
    useToast.getState().show(t('mind.vision.added'));
  }, [boardId, items, kind, pushUndo, setSelectedId, t]);

  const addWord = async (wordKind: 'note' | 'quote' | 'date' | 'label') => {
    const nextOrder = items.reduce((m, p, idx) => Math.max(m, (p.order ?? idx) + 1), 0);
    const pos = defaultPos(items.length);
    const saved = await repos.photos.put({
      date: dayKey(),
      kind,
      boardId,
      itemKind: wordKind,
      blobId: '',
      mime: 'text/plain',
      tags: [],
      note: '',
      order: nextOrder,
      boardX: pos.x,
      boardY: pos.y,
      boardW: wordKind === 'date' || wordKind === 'label' ? 26 : 36,
    } as never);
    pushUndo({ kind: 'add', ids: [saved.id] });
    emitLogChange('photos');
    setSelectedId(saved.id);
  };

  const tidyBoard = async () => {
    const updates = tidyPositions(items);
    if (!updates.length) return;
    pushUndo({
      kind: 'update',
      patches: updates.map((u) => {
        const cur = items.find((p) => p.id === u.id)!;
        return { id: u.id, before: { boardX: cur.boardX, boardY: cur.boardY, boardW: cur.boardW, boardRot: cur.boardRot } };
      }),
    });
    for (const u of updates) {
      await logUpdate('photos', u.id, { boardX: u.boardX, boardY: u.boardY, boardW: u.boardW, boardRot: u.boardRot });
    }
    useToast.getState().show(t('mind.vision.tidied'));
  };

  const pickProgress = async (src: Photo) => {
    const nextOrder = items.reduce((m, p, idx) => Math.max(m, (p.order ?? idx) + 1), 0);
    const pos = defaultPos(items.length);
    const saved = await repos.photos.put({
      date: dayKey(),
      kind,
      boardId,
      itemKind: 'photo',
      blobId: src.blobId,
      mime: src.mime,
      width: src.width,
      height: src.height,
      tags: [],
      order: nextOrder,
      boardX: pos.x,
      boardY: pos.y,
      boardW: DEFAULT_W,
      frame: 'white',
    } as never);
    emitLogChange('photos');
    setSelectedId(saved.id);
  };

  const internalClipRef = useRef(false);
  const copyItem = useCallback((src: Photo) => {
    internalClipRef.current = true;
    setCopiedItem(src);
    useToast.getState().show(t('mind.vision.copied'));
  }, [t]);

  const pasteItem = useCallback(async (src: Photo, at?: { x: number; y: number }) => {
    const nextOrder = items.reduce((m, p, idx) => Math.max(m, (p.order ?? idx) + 1), 0);
    const sameBoard = src.boardId === boardId;
    const w = src.boardW ?? DEFAULT_W;
    const maxX = Math.max(4, 92 - w);
    const saved = await repos.photos.put({
      date: dayKey(),
      kind,
      boardId,
      itemKind: src.itemKind ?? 'photo',
      blobId: src.blobId,
      mime: src.mime,
      width: src.width,
      height: src.height,
      tags: [],
      note: src.note,
      order: nextOrder,
      boardX: clamp(at ? at.x : sameBoard ? (src.boardX ?? 10) + 5 : (src.boardX ?? 10), 4, maxX),
      boardY: clamp(at ? at.y : sameBoard ? (src.boardY ?? 10) + 5 : (src.boardY ?? 10), 4, 62),
      boardW: w,
      boardH: src.boardH,
      boardRot: src.boardRot ?? 0,
      pin: src.pin,
      tape: src.tape,
      frame: src.frame,
      frameThickness: src.frameThickness,
      opacity: src.opacity,
      flipX: src.flipX,
    } as never);
    emitLogChange('photos');
    setSelectedId(saved.id);
    useToast.getState().show(t('mind.vision.added'));
  }, [boardId, items, t]);

  const openCtxMenu = (e: React.MouseEvent, item?: Photo) => {
    e.preventDefault();
    e.stopPropagation();
    const r = boardRef.current?.getBoundingClientRect();
    if (!r) return;
    if (item) setSelectedId(item.id);
    const rx = e.clientX - r.left;
    const ry = e.clientY - r.top;
    setCtxMenu({
      x: clamp(rx, 8, Math.max(8, r.width - 160)),
      y: clamp(ry, 8, Math.max(8, r.height - 160)),
      boardX: clamp((rx / r.width) * 100 - 14, 0, 75),
      boardY: clamp((ry / r.height) * 100 - 14, 0, 75),
      item,
    });
  };

  const applyDecor = (patch: Partial<Photo>) => {
    const target = selected ?? items[items.length - 1];
    if (!target) return;
    const before: Partial<Photo> = {};
    for (const k of Object.keys(patch) as (keyof Photo)[]) {
      (before as Record<string, unknown>)[k] = target[k];
    }
    pushUndo({ kind: 'update', patches: [{ id: target.id, before }] });
    void logUpdate('photos', target.id, patch).then(() => emitLogChange('photos'));
  };

  const reorderItems = (orderedIds: string[]) => {
    const updates = orderedIds
      .map((itemId, orderIdx) => {
        const cur = items.find((x) => x.id === itemId);
        return cur && cur.order !== orderIdx ? logUpdate('photos', itemId, { order: orderIdx }) : null;
      })
      .filter(Boolean);
    if (updates.length) void Promise.all(updates).then(() => emitLogChange('photos'));
  };

  const bringToFront = (id: string) => {
    setLayerPeek(false);
    const ids = items.map((p) => p.id).filter((x) => x !== id);
    ids.push(id);
    reorderItems(ids);
  };

  const sendToBack = (id: string) => {
    setLayerPeek(true);
    const ids = items.map((p) => p.id).filter((x) => x !== id);
    ids.unshift(id);
    reorderItems(ids);
  };

  const stepForward = (id: string) => {
    setLayerPeek(false);
    const ids = items.map((p) => p.id);
    const idx = ids.indexOf(id);
    if (idx < 0 || idx >= ids.length - 1) return;
    [ids[idx], ids[idx + 1]] = [ids[idx + 1]!, ids[idx]!];
    reorderItems(ids);
  };

  const stepBackward = (id: string) => {
    setLayerPeek(true);
    const ids = items.map((p) => p.id);
    const idx = ids.indexOf(id);
    if (idx <= 0) return;
    [ids[idx - 1], ids[idx]] = [ids[idx]!, ids[idx - 1]!];
    reorderItems(ids);
  };

  const extractImageUrls = (html: string, text: string): string[] => {
    const out: string[] = [];
    const imgRe = /<img[^>]+src=["']([^"']+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = imgRe.exec(html)) !== null) {
      if (m[1] && !out.includes(m[1])) out.push(m[1]);
    }
    const trimmed = text.trim();
    if (/^(https?:\/\/\S+|data:image\/\S+)$/i.test(trimmed) && !out.includes(trimmed)) {
      out.push(trimmed);
    }
    return out;
  };

  const fetchImageBlobs = useCallback(async (urls: string[]): Promise<Blob[]> => {
    const out: Blob[] = [];
    for (const u of urls.slice(0, 6)) {
      try {
        const res = await fetch(u);
        if (!res.ok) continue;
        const b = await res.blob();
        if (!b.type || b.type.startsWith('image/')) out.push(b);
      } catch { /* cross-origin or blocked */ }
    }
    return out;
  }, []);

  const handlePasteData = useCallback((dt: DataTransfer | null) => {
    if (!dt) return false;
    const imgs: Blob[] = [];
    for (const item of Array.from(dt.items ?? [])) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imgs.push(f);
      }
    }
    if (!imgs.length && dt.files?.length) {
      for (const f of Array.from(dt.files)) if (f.type.startsWith('image/')) imgs.push(f);
    }
    if (imgs.length) {
      void onFiles(imgs);
      return true;
    }
    const html = dt.getData?.('text/html') ?? '';
    const text = dt.getData?.('text/plain') || dt.getData?.('text/uri-list') || '';
    const urls = extractImageUrls(html, text);
    if (urls.length) {
      void fetchImageBlobs(urls).then((blobsFound) => {
        if (blobsFound.length) void onFiles(blobsFound);
      });
      return true;
    }
    return false;
  }, [fetchImageBlobs, onFiles]);

  const pasteClipRef = useRef<() => Promise<void>>(null);
  const justPastedRef = useRef(0);
  useEffect(() => {
    const isMac = /Mac|iPhone|iPad/i.test(navigator.platform);
    const onWinBlur = () => { internalClipRef.current = false; };
    const onWinCopy = (e: ClipboardEvent) => {
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA)$/.test(active.tagName)) return;
      if (selected) {
        e.preventDefault();
        copyItem(selected);
      }
    };
    const onWinPaste = (e: ClipboardEvent) => {
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA)$/.test(active.tagName)) return;
      if (Date.now() - justPastedRef.current < 200) {
        e.preventDefault();
        return;
      }
      if (internalClipRef.current && copiedItem) {
        e.preventDefault();
        void pasteItem(copiedItem);
      } else if (handlePasteData(e.clipboardData)) {
        e.preventDefault();
      } else if (copiedItem) {
        e.preventDefault();
        void pasteItem(copiedItem);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setCtxMenu(null); setBoardMenu(null); setSelectedIds([]); setSelectMode(false); return; }
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA)$/.test(active.tagName)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
        e.preventDefault();
        void handleUndo();
        return;
      }
      if ((e.key === 'Backspace' || e.key === 'Delete') && selectedItems.length) {
        e.preventDefault();
        void deleteItems(selectedItems);
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'c' || e.code === 'KeyC') && selected) {
        e.preventDefault();
        copyItem(selected);
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === 'v' || e.code === 'KeyV')) {
        if (internalClipRef.current && copiedItem) {
          e.preventDefault();
          justPastedRef.current = Date.now();
          void pasteItem(copiedItem);
          return;
        }
        if (isMac && e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          void pasteClipRef.current?.();
        }
      }
    };
    const onWinPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target) return;
      if (target.closest('.vision-item, .vision-sidebar, .vision-ctx, .vision-top-actions, .sheet, [role="dialog"]')) return;
      if (!selectMode) setSelectedIds([]);
      setCtxMenu(null);
    };
    window.addEventListener('blur', onWinBlur);
    window.addEventListener('copy', onWinCopy);
    window.addEventListener('paste', onWinPaste);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onWinPointerDown);
    return () => {
      window.removeEventListener('blur', onWinBlur);
      window.removeEventListener('copy', onWinCopy);
      window.removeEventListener('paste', onWinPaste);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onWinPointerDown);
    };
  }, [copiedItem, copyItem, deleteItems, handlePasteData, handleUndo, pasteItem, selectMode, selected, selectedItems]);

  const pasteFromClipboard = async (at?: { x: number; y: number }) => {
    if (internalClipRef.current && copiedItem) {
      await pasteItem(copiedItem, at);
      return;
    }
    try {
      if (navigator.clipboard?.read) {
        const cItems = await navigator.clipboard.read();
        const blobsFound: Blob[] = [];
        const urls: string[] = [];
        for (const item of cItems) {
          const imgType = item.types.find((tp) => tp.startsWith('image/'));
          if (imgType) {
            blobsFound.push(await item.getType(imgType));
            continue;
          }
          const html = item.types.includes('text/html') ? await (await item.getType('text/html')).text() : '';
          const text = item.types.includes('text/plain') ? await (await item.getType('text/plain')).text() : '';
          urls.push(...extractImageUrls(html, text));
        }
        if (blobsFound.length) {
          await onFiles(blobsFound);
          return;
        }
        if (urls.length) {
          const fetched = await fetchImageBlobs(urls);
          if (fetched.length) {
            await onFiles(fetched);
            return;
          }
        }
      } else if (navigator.clipboard?.readText) {
        const txt = await navigator.clipboard.readText();
        const urls = extractImageUrls('', txt);
        if (urls.length) {
          const fetched = await fetchImageBlobs(urls);
          if (fetched.length) {
            await onFiles(fetched);
            return;
          }
        }
      }
    } catch { /* fall through */ }
    if (copiedItem) {
      await pasteItem(copiedItem, at);
      return;
    }
    useToast.getState().show(t('mind.vision.pasteEmpty'));
  };
  pasteClipRef.current = pasteFromClipboard;

  const boardCard = (
    <div
      className={`ui-stack vision-page${fileDrop ? ' is-file-drop' : ''}`}
      onPointerDown={() => setBoardMenu(null)}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.some((tp) => tp === 'Files' || tp === 'text/html' || tp === 'text/uri-list')) { e.preventDefault(); if (!fileDrop) setFileDrop(true); }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setFileDrop(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setFileDrop(false);
        const r = boardRef.current?.getBoundingClientRect();
        const dropAt = r && r.width > 0 && r.height > 0
          ? { x: clamp(((e.clientX - r.left) / r.width) * 100 - DEFAULT_W / 2, 2, 64), y: clamp(((e.clientY - r.top) / r.height) * 100 - 14, 2, 64) }
          : undefined;
        if (e.dataTransfer?.files?.length) void onFiles(e.dataTransfer.files, dropAt);
        else handlePasteData(e.dataTransfer);
      }}
      data-testid="vision-card"
    >
      <div className="vision-boards-row">
        <div className="vision-boards-pills">
          {boards.map((b) => (
            renamingBoardId === b.id ? (
              <input
                key={b.id}
                type="text"
                className="ui-chip ui-input"
                value={renameDraft}
                autoFocus
                maxLength={40}
                onChange={(e) => setRenameDraft(e.target.value)}
                onBlur={() => { renameBoard(b.id, renameDraft); setRenamingBoardId(null); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); renameBoard(b.id, renameDraft); setRenamingBoardId(null); }
                  else if (e.key === 'Escape') { e.preventDefault(); setRenamingBoardId(null); }
                }}
                data-testid={`vision-board-rename-${b.id}`}
              />
            ) : (
              <button
                key={b.id}
                type="button"
                className={`ui-chip${boardId === b.id ? ' ui-chip--active' : ''}`}
                onClick={() => { setBoardId(b.id); setSelectedId(null); setBoardMenu(null); }}
                onDoubleClick={() => { setRenamingBoardId(b.id); setRenameDraft(b.name); setBoardMenu(null); }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setCtxMenu(null);
                  setBoardMenu({ id: b.id, name: b.name, x: e.clientX, y: e.clientY });
                }}
                data-testid={`vision-board-${b.id}`}
              >
                {b.name}
              </button>
            )
          ))}
          {boardMenu && (
            <div
              className="vision-ctx"
              style={{ position: 'fixed', left: boardMenu.x, top: boardMenu.y }}
              role="menu"
              data-testid="vision-board-menu"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="vision-ctx__btn"
                role="menuitem"
                onClick={() => {
                  setRenamingBoardId(boardMenu.id);
                  setRenameDraft(boardMenu.name);
                  setBoardMenu(null);
                }}
                data-testid="vision-board-menu-rename"
              >
                {t('mind.vision.rename')}
              </button>
              {boardMenu.id !== 'default' && (
                <button
                  type="button"
                  className="vision-ctx__btn"
                  role="menuitem"
                  onClick={() => {
                    const targetId = boardMenu.id;
                    const boardItems = log.items.filter((p) => p.kind === kind && p.boardId === targetId);
                    void Promise.all(boardItems.map((p) => removePhoto(p)));
                    deleteBoard(targetId);
                    if (boardId === targetId) { setBoardId('default'); setSelectedId(null); }
                    setBoardMenu(null);
                    useToast.getState().show(t('mind.vision.removed'));
                  }}
                  data-testid={`vision-board-delete-${boardMenu.id}`}
                >
                  {t('mind.vision.delete')}
                </button>
              )}
            </div>
          )}
          <button type="button" className="ui-chip" onClick={() => setNewBoardOpen((o) => !o)} data-testid="vision-new-board">
            {t('mind.vision.newBoard')}
          </button>
        </div>
        <div className="vision-top-actions">
          <button type="button" className="ui-chip" onClick={() => setAddOpen(true)} data-testid="vision-add">
            <Plus className="nav-icon" aria-hidden="true" />
            {t('mind.vision.add')}
          </button>
          <button type="button" className="ui-chip" onClick={() => void handleUndo()} disabled={undoStack.length === 0} data-testid="vision-undo">
            <Undo2 className="nav-icon" aria-hidden="true" />
            {t('mind.vision.undo')}
          </button>
          <button
            type="button"
            className={`ui-chip${selectMode || multiSelected ? ' ui-chip--active' : ''}`}
            onClick={() => {
              if (selectMode || multiSelected) { setSelectMode(false); setSelectedIds([]); }
              else setSelectMode(true);
            }}
            data-testid="vision-select-mode"
          >
            <CheckSquare className="nav-icon" aria-hidden="true" />
            {selectMode || multiSelected ? t('mind.vision.done') : t('mind.vision.select')}
          </button>
          <button type="button" className={`ui-chip${boardStyleOpen ? ' ui-chip--active' : ''}`} onClick={() => setBoardStyleOpen((o) => !o)} data-testid="vision-board-style-btn">
            <Palette className="nav-icon" aria-hidden="true" />
            {t('mind.vision.boardStyle')}
          </button>
        </div>
      </div>
      {boardStyleOpen && activeBoard && (
        <Card className="vision-board-style" data-testid="vision-board-style">
          <div className="vision-canva-sub">
            <div className="ui-chips">
              {(['dots', 'grid', 'solid', 'gradient'] as BoardBg[]).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  className={`ui-chip${(activeBoard.bg ?? 'dots') === bg ? ' ui-chip--active' : ''}`}
                  onClick={() => updateBoard(activeBoard.id, { bg })}
                  data-testid={`vision-bg-${bg}`}
                >
                  {t(`mind.vision.bg.${bg}`)}
                </button>
              ))}
            </div>
            <div className="vision-swatches">
              {BOARD_BG_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  className={`vision-pin-swatch${(activeBoard.bgColor ?? '#faf6f0') === sw.color ? ' is-on' : ''}`}
                  style={{ background: sw.color }}
                  aria-label={sw.label}
                  onClick={() => updateBoard(activeBoard.id, { bgColor: sw.color })}
                />
              ))}
              <input
                type="color"
                className="vision-color-input"
                aria-label={t('mind.vision.customColor')}
                value={activeBoard.bgColor || '#faf6f0'}
                onChange={(e) => updateBoard(activeBoard.id, { bgColor: e.target.value })}
              />
            </div>
            <div className="ui-chips">
              {(['free', 'wallpaper', 'square'] as BoardAspect[]).map((asp) => (
                <button
                  key={asp}
                  type="button"
                  className={`ui-chip${(activeBoard.aspect ?? 'free') === asp ? ' ui-chip--active' : ''}`}
                  onClick={() => updateBoard(activeBoard.id, { aspect: asp })}
                  data-testid={`vision-aspect-${asp}`}
                >
                  {t(`mind.vision.aspect.${asp}`)}
                </button>
              ))}
              <button type="button" className="ui-chip" onClick={() => void tidyBoard()} disabled={items.length < 2} data-testid="vision-tidy">
                <LayoutGrid className="nav-icon" aria-hidden="true" />
                {t('mind.vision.tidy')}
              </button>
              <button type="button" className="ui-chip" onClick={() => activeBoard && void exportBoardPng(activeBoard, items)} data-testid="vision-export">
                <Download className="nav-icon" aria-hidden="true" />
                {t('mind.vision.exportPng')}
              </button>
            </div>
          </div>
        </Card>
      )}
      {newBoardOpen && (
        <form
          className="vision-new-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newBoardName.trim()) return;
            const id = addBoard(newBoardName);
            setBoardId(id);
            setNewBoardName('');
            setNewBoardOpen(false);
          }}
        >
          <input className="ui-input field__input" value={newBoardName} onChange={(e) => setNewBoardName(e.target.value)} placeholder={t('mind.vision.newBoardPh')} />
          <Button type="submit" size="sm" variant="primary">{t('mind.vision.saved')}</Button>
        </form>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }}
        data-testid="vision-file"
      />
      <div className="vision-workspace">
        <div className="vision-board-col">
          <div
            ref={boardRef}
            className={`vision-board vision-board--${activeBoard?.bg ?? 'dots'} vision-board--aspect-${activeBoard?.aspect ?? 'free'}${activeBoard?.bgColor === '#1e1d22' ? ' is-dark-bg' : ''}${fileDrop ? ' is-file-drop' : ''}${selectMode ? ' is-select-mode' : ''}`}
            style={activeBoard?.bgColor ? ({ '--vb-bg': activeBoard.bgColor } as React.CSSProperties) : undefined}
            data-no-drag
            onPointerDown={(e) => {
              setCtxMenu(null);
              if (e.target === boardRef.current) {
                (boardRef.current as HTMLElement & { __tapStart?: { x: number; y: number } }).__tapStart = { x: e.clientX, y: e.clientY };
              }
            }}
            onPointerUp={(e) => {
              const el = boardRef.current as (HTMLElement & { __tapStart?: { x: number; y: number } }) | null;
              const start = el?.__tapStart;
              if (el) el.__tapStart = undefined;
              if (start && e.target === boardRef.current && !selectMode && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) {
                setSelectedIds([]);
              }
            }}
            onContextMenu={(e) => openCtxMenu(e)}
            data-testid="vision-grid"
          >
            {fileDrop && (
              <div className="vision-drop-overlay" aria-hidden="true" data-testid="vision-drop-overlay">
                <ImageIcon className="nav-icon" aria-hidden="true" />
                <span>{t('mind.vision.dropHere')}</span>
              </div>
            )}
            {guides?.x != null && <span className="vision-guide vision-guide--x" style={{ left: `${guides.x}%` }} aria-hidden="true" />}
            {guides?.y != null && <span className="vision-guide vision-guide--y" style={{ top: `${guides.y}%` }} aria-hidden="true" />}
            {items.length === 0 && !fileDrop && <p className="ui-muted vision-board__empty">{t(isMem ? 'mind.memories.empty' : 'mind.vision.emptyHint')}</p>}
            {items.map((p, idx) => {
              const isSel = selectedIds.includes(p.id);
              return (
              <VisionItem
                key={p.id}
                p={p}
                index={idx}
                selected={isSel}
                multiSelected={multiSelected}
                groupOffset={isSel && multiSelected ? groupDrag : null}
                layerPeek={layerPeek}
                panMode={panMode}
                boardRef={boardRef}
                snapTargets={items.filter((o) => o.id !== p.id).map((o) => ({ x: o.boardX ?? 0, y: o.boardY ?? 0, w: o.boardW ?? DEFAULT_W, h: o.boardH ?? 24 }))}
                onGuide={setGuides}
                onSelect={(opts) => selectItem(p.id, opts)}
                onGroupDrag={setGroupDrag}
                onGroupEnd={commitGroupMove}
                onCommitTransform={(before, patch) => commitItemTransform(p, before, patch)}
                onOpen={() => setEditId(p.id)}
                onEnterPan={() => { setSelectedIds([p.id]); setPanMode(true); }}
                onBringFront={() => stepForward(p.id)}
                onSendBack={() => stepBackward(p.id)}
                onCopy={() => copyItem(p)}
                onDelete={() => void deleteItems([p])}
                onContextMenu={(e) => openCtxMenu(e, p)}
              />
              );
            })}
            {ctxMenu && (
              <div
                className="vision-ctx"
                style={{ left: ctxMenu.x, top: ctxMenu.y }}
                role="menu"
                data-testid="vision-ctx-menu"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {ctxMenu.item && (
                  <button
                    type="button"
                    className="vision-ctx__btn"
                    role="menuitem"
                    onClick={() => { copyItem(ctxMenu.item!); setCtxMenu(null); }}
                    data-testid="vision-ctx-copy"
                  >
                    {t('mind.vision.copy')}
                  </button>
                )}
                <button
                  type="button"
                  className="vision-ctx__btn"
                  role="menuitem"
                  onClick={() => {
                    const pos = { x: ctxMenu.boardX, y: ctxMenu.boardY };
                    setCtxMenu(null);
                    void pasteFromClipboard(pos);
                  }}
                  data-testid="vision-ctx-paste"
                >
                  {t('mind.vision.paste')}
                </button>
                {ctxMenu.item && (
                  <>
                    <button
                      type="button"
                      className="vision-ctx__btn"
                      role="menuitem"
                      onClick={() => { stepForward(ctxMenu.item!.id); setCtxMenu(null); }}
                    >
                      {t('mind.vision.forward')}
                    </button>
                    <button
                      type="button"
                      className="vision-ctx__btn"
                      role="menuitem"
                      onClick={() => { stepBackward(ctxMenu.item!.id); setCtxMenu(null); }}
                    >
                      {t('mind.vision.backward')}
                    </button>
                    <button
                      type="button"
                      className="vision-ctx__btn"
                      role="menuitem"
                      onClick={() => { bringToFront(ctxMenu.item!.id); setCtxMenu(null); }}
                    >
                      {t('mind.vision.front')}
                    </button>
                    <button
                      type="button"
                      className="vision-ctx__btn"
                      role="menuitem"
                      onClick={() => { sendToBack(ctxMenu.item!.id); setCtxMenu(null); }}
                    >
                      {t('mind.vision.back')}
                    </button>
                    <button
                      type="button"
                      className="vision-ctx__btn"
                      role="menuitem"
                      onClick={() => { void deleteItems([ctxMenu.item!]); setCtxMenu(null); }}
                    >
                      {t('mind.vision.delete')}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        {(selected || multiSelected) && <aside className="vision-sidebar" data-no-drag>
          <SortableStack pageId="mind.vision.side" className="ui-stack" items={[
            {
              id: 'inspector',
              node: multiSelected ? (
                <Card className="vision-canva-bar ui-stack" data-testid="vision-multi-bar">
                  <div className="vision-canva-row">
                    <span className="ui-chip ui-chip--active">{t('mind.vision.selectedCount', { count: selectedItems.length })}</span>
                    <button type="button" className="ui-chip" onClick={() => void runAlign('left')} data-testid="vision-align-left">
                      <AlignStartVertical className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.alignLeft')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => void runAlign('center')} data-testid="vision-align-center">
                      <AlignCenterVertical className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.alignCenter')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => void runAlign('right')} data-testid="vision-align-right">
                      <AlignEndVertical className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.alignRight')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => void runAlign('top')} data-testid="vision-align-top">
                      <AlignStartHorizontal className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.alignTop')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => void runAlign('middle')} data-testid="vision-align-middle">
                      <AlignCenterHorizontal className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.alignMiddle')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => void runAlign('bottom')} data-testid="vision-align-bottom">
                      <AlignEndHorizontal className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.alignBottom')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => void runAlign('same-width')} data-testid="vision-align-width">
                      {t('mind.vision.sameWidth')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => void deleteItems(selectedItems)} data-testid="vision-multi-delete">
                      <Trash2 className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.delete')}
                    </button>
                  </div>
                </Card>
              ) : selected ? (
                <Card className="vision-canva-bar ui-stack" data-testid="vision-inspector">
                  <div className="vision-canva-row">
                    <input
                      className="ui-input vision-canva-cap"
                      value={selected.note ?? ''}
                      maxLength={80}
                      placeholder={t('mind.vision.capPh')}
                      aria-label={t('mind.vision.noteLabel')}
                      onChange={(e) => void logUpdate('photos', selected.id, { note: e.target.value })}
                    />
                    {(!selected.itemKind || selected.itemKind === 'photo') && (
                      <>
                        <button
                          type="button"
                          className={`ui-chip${toolTab === 'frame' ? ' ui-chip--active' : ''}`}
                          onClick={() => setToolTab((c) => (c === 'frame' ? null : 'frame'))}
                          data-testid="vision-tab-frame"
                        >
                          <Frame className="nav-icon" aria-hidden="true" />
                          {t('mind.vision.frame')}
                        </button>
                        <button
                          type="button"
                          className={`ui-chip${toolTab === 'shape' ? ' ui-chip--active' : ''}`}
                          onClick={() => setToolTab((c) => (c === 'shape' ? null : 'shape'))}
                          data-testid="vision-tab-shape"
                        >
                          <Shapes className="nav-icon" aria-hidden="true" />
                          {t('mind.vision.shapeFilter')}
                        </button>
                      </>
                    )}
                    {selected.itemKind && selected.itemKind !== 'photo' && (
                      <button
                        type="button"
                        className={`ui-chip${toolTab === 'style' ? ' ui-chip--active' : ''}`}
                        onClick={() => setToolTab((c) => (c === 'style' ? null : 'style'))}
                        data-testid="vision-tab-style"
                      >
                        <Type className="nav-icon" aria-hidden="true" />
                        {t('mind.vision.textStyle')}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`ui-chip${toolTab === 'layer' ? ' ui-chip--active' : ''}`}
                      onClick={() => setToolTab((c) => (c === 'layer' ? null : 'layer'))}
                      data-testid="vision-tab-layer"
                    >
                      <Layers className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.layer')}
                    </button>
                    <button
                      type="button"
                      className={`ui-chip${toolTab === 'adjust' ? ' ui-chip--active' : ''}`}
                      onClick={() => setToolTab((c) => (c === 'adjust' ? null : 'adjust'))}
                      data-testid="vision-tab-adjust"
                    >
                      <SlidersHorizontal className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.adjust')}
                    </button>
                    <span className="vision-canva-sep" aria-hidden="true" />
                    {(!selected.itemKind || selected.itemKind === 'photo') && (
                      <>
                        <button type="button" className={`ui-chip${panMode ? ' ui-chip--active' : ''}`} onClick={() => setPanMode((v) => !v)} data-testid="vision-pan">
                          <Move className="nav-icon" aria-hidden="true" />
                          {t('mind.vision.panPhoto')}
                        </button>
                        <button type="button" className="ui-chip" onClick={() => applyDecor({ flipX: !selected.flipX })} data-testid="vision-flip">
                          <FlipHorizontal2 className="nav-icon" aria-hidden="true" />
                          {t('mind.vision.flip')}
                        </button>
                      </>
                    )}
                    <button type="button" className={`ui-chip${selected.locked ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ locked: !selected.locked })} data-testid="vision-lock">
                      {selected.locked ? <Unlock className="nav-icon" aria-hidden="true" /> : <Lock className="nav-icon" aria-hidden="true" />}
                      {selected.locked ? t('mind.vision.unlock') : t('mind.vision.lock')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => copyItem(selected)}>
                      <Copy className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.copy')}
                    </button>
                    <button type="button" className="ui-chip" onClick={() => void deleteItems([selected])}>
                      <Trash2 className="nav-icon" aria-hidden="true" />
                      {t('mind.vision.delete')}
                    </button>
                  </div>
                  {toolTab === 'frame' && (
                    <div className="vision-canva-sub" data-testid="vision-sub-frame">
                      <div className="ui-chips">
                        <button type="button" className={`ui-chip${selected.frame === 'none' ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ frame: 'none' })}>{t('mind.vision.frameNone')}</button>
                        <button type="button" className={`ui-chip${(selected.frame ?? 'white') === 'white' ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ frame: 'white' })}>{t('mind.vision.frameWhite')}</button>
                        <button type="button" className={`ui-chip${selected.frame === 'polaroid' ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ frame: 'polaroid' })}>{t('mind.vision.framePolaroid')}</button>
                        <button type="button" className={`ui-chip${selected.frame === 'shadow' ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ frame: 'shadow' })}>{t('mind.vision.frameShadow')}</button>
                      </div>
                      {(selected.frame ?? 'white') === 'white' && (
                        <div className="ui-chips">
                          {(['thin', 'medium', 'thick'] as const).map((th) => (
                            <button key={th} type="button" className={`ui-chip${(selected.frameThickness ?? 'medium') === th ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ frameThickness: th })} data-testid={`vision-thick-${th}`}>
                              {t(`mind.vision.${th}`)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {toolTab === 'shape' && (
                    <div className="vision-canva-sub" data-testid="vision-sub-shape">
                      <div className="ui-chips">
                        {(['free', '1:1', '4:5', '3:4', '16:9'] as const).map((cr) => (
                          <button key={cr} type="button" className={`ui-chip${(selected.cropRatio ?? 'free') === cr ? ' ui-chip--active' : ''}`} onClick={() => applyCrop(cr)} data-testid={`vision-crop-${cr}`}>
                            {cr === 'free' ? t('mind.vision.cropFree') : cr}
                          </button>
                        ))}
                      </div>
                      <div className="ui-chips">
                        {(['rect', 'rounded', 'arch', 'circle'] as const).map((sh) => (
                          <button key={sh} type="button" className={`ui-chip${(selected.shape ?? 'rect') === sh ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ shape: sh })} data-testid={`vision-shape-${sh}`}>
                            {t(`mind.vision.shape.${sh}`)}
                          </button>
                        ))}
                      </div>
                      <div className="ui-chips">
                        {(['none', 'warm', 'bw', 'fade'] as const).map((fl) => (
                          <button key={fl} type="button" className={`ui-chip${(selected.filter ?? 'none') === fl ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ filter: fl })} data-testid={`vision-filter-${fl}`}>
                            {t(`mind.vision.filter.${fl}`)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {toolTab === 'style' && (
                    <div className="vision-canva-sub" data-testid="vision-sub-style">
                      <div className="ui-chips">
                        {(['hand', 'serif', 'sans', 'mono'] as const).map((fn) => (
                          <button key={fn} type="button" className={`ui-chip${(selected.font ?? 'hand') === fn ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ font: fn })}>
                            {t(`mind.vision.font.${fn}`)}
                          </button>
                        ))}
                        {(['sm', 'md', 'lg'] as const).map((sz) => (
                          <button key={sz} type="button" className={`ui-chip${(selected.textSize ?? 'md') === sz ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ textSize: sz })}>
                            {sz.toUpperCase()}
                          </button>
                        ))}
                        {(['left', 'center', 'right'] as const).map((al) => (
                          <button key={al} type="button" className={`ui-chip${(selected.textAlign ?? 'left') === al ? ' ui-chip--active' : ''}`} onClick={() => applyDecor({ textAlign: al })}>
                            {al[0].toUpperCase()}
                          </button>
                        ))}
                      </div>
                      <div className="vision-swatches">
                        {CARD_COLOR_SWATCHES.map((sw) => (
                          <button
                            key={sw.id}
                            type="button"
                            className={`vision-pin-swatch${selected.bgColor === sw.color ? ' is-on' : ''}${sw.id === 'transparent' ? ' vision-swatch--transparent' : ''}`}
                            style={sw.id === 'transparent' ? undefined : { background: sw.color }}
                            aria-label={sw.label}
                            title={sw.label}
                            onClick={() => applyDecor({ bgColor: sw.color })}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  {toolTab === 'layer' && (
                    <div className="vision-canva-sub" data-testid="vision-sub-layer">
                      <div className="ui-chips">
                        <button type="button" className="ui-chip" onClick={() => bringToFront(selected.id)} data-testid="vision-layer-front">{t('mind.vision.front')}</button>
                        <button type="button" className="ui-chip" onClick={() => stepForward(selected.id)} data-testid="vision-layer-forward">{t('mind.vision.forward')}</button>
                        <button type="button" className="ui-chip" onClick={() => stepBackward(selected.id)} data-testid="vision-layer-backward">{t('mind.vision.backward')}</button>
                        <button type="button" className="ui-chip" onClick={() => sendToBack(selected.id)} data-testid="vision-layer-back">{t('mind.vision.back')}</button>
                      </div>
                    </div>
                  )}
                  {toolTab === 'adjust' && (
                    <div className="vision-canva-sub" data-testid="vision-sub-adjust">
                      <div className="vision-canva-sliders">
                        <div className="field">
                          <label className="field__label">{t('mind.vision.size')}</label>
                          <input type="range" min={6} max={85} value={Math.round(selected.boardW ?? DEFAULT_W)} onChange={(e) => applyDecor({ boardW: Number(e.target.value) })} />
                        </div>
                        <div className="field">
                          <label className="field__label">{t('mind.vision.rotation', { deg: selected.boardRot ?? 0 })}</label>
                          <input type="range" min={-45} max={45} value={selected.boardRot ?? 0} onChange={(e) => applyDecor({ boardRot: Number(e.target.value) })} />
                        </div>
                        <div className="field">
                          <label className="field__label">{t('mind.vision.opacity', { pct: Math.round((selected.opacity ?? 1) * 100) })}</label>
                          <input type="range" min={20} max={100} value={Math.round((selected.opacity ?? 1) * 100)} onChange={(e) => applyDecor({ opacity: Number(e.target.value) / 100 })} data-testid="vision-opacity" />
                        </div>
                        {(!selected.itemKind || selected.itemKind === 'photo') && (
                          <div className="field">
                            <label className="field__label">{t('mind.vision.zoom', { pct: Math.round((selected.imgZoom ?? 1) * 100) })}</label>
                            <input type="range" min={100} max={250} step={5} value={Math.round((selected.imgZoom ?? 1) * 100)} onChange={(e) => applyDecor({ imgZoom: Number(e.target.value) / 100 })} data-testid="vision-zoom" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              ) : null,
            },
          ]} />
        </aside>}
      </div>
      <AddSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onUpload={() => fileRef.current?.click()}
        onDropFiles={(files) => void onFiles(files)}
        onDropData={(dt) => handlePasteData(dt)}
        onAddWord={(k) => void addWord(k)}
      />
      <EditSheet key={editItem?.id ?? 'closed'} photo={editItem} onClose={() => setEditId(null)} />
    </div>
  );

  return boardCard;
}

export function MindVision() {
  return <MindBoard key="vision" kind="vision" />;
}

export function MindMemories() {
  return <MindBoard key="memories" kind="memories" />;
}
