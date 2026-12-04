import { useState } from 'react';
import type { Photo } from '../../lib/db/entities.ts';

export type BoardBg = 'dots' | 'grid' | 'solid' | 'gradient';
export type BoardAspect = 'free' | 'wallpaper' | 'square';
export type CropRatio = 'free' | '1:1' | '4:5' | '3:4' | '16:9';
export type AlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom' | 'same-width';

export interface VisionBoardMeta {
  id: string;
  name: string;
  bg?: BoardBg;
  bgColor?: string;
  aspect?: BoardAspect;
}

export const BOARD_BG_SWATCHES = [
  { id: 'cream', color: '#faf6f0', label: 'Cream' },
  { id: 'blush', color: '#fcebf1', label: 'Blush' },
  { id: 'butter', color: '#fef7df', label: 'Butter' },
  { id: 'sage', color: '#ebf4ee', label: 'Sage' },
  { id: 'lavender', color: '#f1ecfa', label: 'Lavender' },
  { id: 'charcoal', color: '#1e1d22', label: 'Charcoal' },
] as const;

export const CARD_COLOR_SWATCHES = [
  { id: 'transparent', color: 'transparent', label: 'Transparent' },
  { id: 'white', color: '#ffffff', label: 'White' },
  { id: 'butter', color: '#fff4c7', label: 'Butter' },
  { id: 'blush', color: '#fde4ec', label: 'Blush' },
  { id: 'sage', color: '#e4f3e8', label: 'Sage' },
  { id: 'lavender', color: '#ede7fb', label: 'Lavender' },
  { id: 'ink', color: '#1a181f', label: 'Ink' },
] as const;

export const DEFAULT_W = 36;
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const round1 = (n: number) => Math.round(n * 10) / 10;

export const defaultPos = (idx: number): { x: number; y: number } => ({
  x: 6 + (idx % 3) * 28,
  y: 6 + (Math.floor(idx / 3) % 3) * 22,
});

export const sortVision = (items: readonly Photo[], boardId: string, kind: 'vision' | 'memories' = 'vision'): Photo[] =>
  items
    .filter((p) => p.kind === kind && (p.boardId ?? 'default') === boardId)
    .sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || a.createdAt.localeCompare(b.createdAt));

/** Compute a neat magazine-style tidy layout for all unlocked items on the board. */
export function tidyPositions(items: readonly Photo[]): { id: string; boardX: number; boardY: number; boardW: number; boardRot: number }[] {
  const unlocked = items.filter((p) => !p.locked);
  if (!unlocked.length) return [];
  const cols = unlocked.length <= 2 ? unlocked.length : unlocked.length <= 6 ? 3 : 4;
  const pad = 4;
  const gap = 3;
  const w = round1((100 - pad * 2 - gap * (cols - 1)) / cols);
  const rows = Math.ceil(unlocked.length / cols);
  const rowStep = round1(Math.min(34, (92 - pad * 2) / Math.max(1, rows)));
  return unlocked.map((p, i) => ({
    id: p.id,
    boardX: round1(pad + (i % cols) * (w + gap)),
    boardY: round1(pad + Math.floor(i / cols) * rowStep),
    boardW: w,
    boardRot: 0,
  }));
}

/** Snap candidate x/y against board center (50%) and other items' edges/centers. */
export function snapPosition(
  x: number,
  y: number,
  w: number,
  h: number,
  others: readonly { x: number; y: number; w: number; h: number }[],
  threshold = 1.6,
): { x: number; y: number; guideX?: number; guideY?: number } {
  const xTargets = [50, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
  const yTargets = [50, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
  let bestX = x;
  let guideX: number | undefined;
  let minDx = threshold;
  for (const t of xTargets) {
    for (const [edge, offset] of [[x, 0], [x + w / 2, w / 2], [x + w, w]] as const) {
      const d = Math.abs(edge - t);
      if (d < minDx) { minDx = d; bestX = t - offset; guideX = t; }
    }
  }
  let bestY = y;
  let guideY: number | undefined;
  let minDy = threshold;
  for (const t of yTargets) {
    for (const [edge, offset] of [[y, 0], [y + h / 2, h / 2], [y + h, h]] as const) {
      const d = Math.abs(edge - t);
      if (d < minDy) { minDy = d; bestY = t - offset; guideY = t; }
    }
  }
  return { x: round1(bestX), y: round1(bestY), guideX, guideY };
}

/** Compute boardH (%) for a photo width (%) and desired aspect ratio given the canvas width/height ratio. */
export function cropHeightPct(boardW: number, ratio: Exclude<CropRatio, 'free'>, boardRatio: number): number {
  const target = ratio === '1:1' ? 1 : ratio === '4:5' ? 4 / 5 : ratio === '3:4' ? 3 / 4 : 16 / 9;
  return round1(clamp((boardW * boardRatio) / target, 6, 92));
}

/** Align or match widths of 2+ unlocked selected items. */
export function alignItems(
  selected: readonly Photo[],
  mode: AlignMode,
  heights?: Readonly<Record<string, number>>,
): { id: string; patch: Partial<Photo> }[] {
  const targets = selected.filter((p) => !p.locked);
  if (targets.length < 2) return [];
  const box = (p: Photo) => ({
    x: p.boardX ?? 8,
    y: p.boardY ?? 8,
    w: p.boardW ?? DEFAULT_W,
    h: heights?.[p.id] ?? p.boardH ?? 24,
  });
  const boxes = targets.map((p) => ({ p, ...box(p) }));
  if (mode === 'left') {
    const minX = Math.min(...boxes.map((b) => b.x));
    return boxes.map((b) => ({ id: b.p.id, patch: { boardX: round1(minX) } }));
  }
  if (mode === 'right') {
    const maxR = Math.max(...boxes.map((b) => b.x + b.w));
    return boxes.map((b) => ({ id: b.p.id, patch: { boardX: round1(clamp(maxR - b.w, 0, 96)) } }));
  }
  if (mode === 'center') {
    const minX = Math.min(...boxes.map((b) => b.x));
    const maxR = Math.max(...boxes.map((b) => b.x + b.w));
    const mid = (minX + maxR) / 2;
    return boxes.map((b) => ({ id: b.p.id, patch: { boardX: round1(clamp(mid - b.w / 2, 0, 96)) } }));
  }
  if (mode === 'top') {
    const minY = Math.min(...boxes.map((b) => b.y));
    return boxes.map((b) => ({ id: b.p.id, patch: { boardY: round1(minY) } }));
  }
  if (mode === 'bottom') {
    const maxB = Math.max(...boxes.map((b) => b.y + b.h));
    return boxes.map((b) => ({ id: b.p.id, patch: { boardY: round1(clamp(maxB - b.h, 0, 94)) } }));
  }
  if (mode === 'middle') {
    const minY = Math.min(...boxes.map((b) => b.y));
    const maxB = Math.max(...boxes.map((b) => b.y + b.h));
    const mid = (minY + maxB) / 2;
    return boxes.map((b) => ({ id: b.p.id, patch: { boardY: round1(clamp(mid - b.h / 2, 0, 94)) } }));
  }
  // same-width: match width to average of selected items
  const avgW = round1(clamp(boxes.reduce((s, b) => s + b.w, 0) / boxes.length, 8, 90));
  return boxes.map((b) => ({
    id: b.p.id,
    patch: {
      boardW: avgW,
      ...(b.p.boardH != null ? { boardH: round1(clamp(b.p.boardH * (avgW / Math.max(1, b.w)), 6, 92)) } : {}),
    },
  }));
}

const BOARDS_KEY = 'wellbee:vision-boards';

export function useVisionBoards(defaultName: string, storageKey = BOARDS_KEY) {
  const [boards, setBoards] = useState<VisionBoardMeta[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? (JSON.parse(raw) as VisionBoardMeta[]) : null;
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch { /* ignore */ }
    return [{ id: 'default', name: defaultName }];
  });

  const persist = (next: VisionBoardMeta[]) => {
    setBoards(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* ignore */ }
  };

  const addBoard = (name: string): string => {
    const id = `board-${Date.now()}`;
    persist([...boards, { id, name: name.trim() }]);
    return id;
  };

  const renameBoard = (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    persist(boards.map((b) => (b.id === id ? { ...b, name: trimmed } : b)));
  };

  const updateBoard = (id: string, patch: Partial<Omit<VisionBoardMeta, 'id'>>) => {
    persist(boards.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const deleteBoard = (id: string) => {
    if (id === 'default') return;
    persist(boards.filter((b) => b.id !== id));
  };

  return { boards, addBoard, renameBoard, updateBoard, deleteBoard };
}
