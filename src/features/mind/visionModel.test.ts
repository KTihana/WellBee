import { describe, expect, it } from 'vitest';
import type { Photo } from '../../lib/db/entities.ts';
import { alignItems, cropHeightPct, snapPosition, tidyPositions } from './visionModel.ts';

const mk = (id: string, x: number, y: number, w: number, h = 20, locked = false): Photo => ({
  id,
  createdAt: '2026-12-03T10:00:00Z',
  updatedAt: '2026-12-03T10:00:00Z',
  date: '2026-12-03',
  kind: 'vision',
  blobId: '',
  mime: 'image/jpeg',
  tags: [],
  boardX: x,
  boardY: y,
  boardW: w,
  boardH: h,
  locked,
});

describe('visionModel', () => {
  it('computes cropHeightPct for standard photo aspect ratios', () => {
    expect(cropHeightPct(30, '1:1', 1)).toBe(30);
    expect(cropHeightPct(30, '4:5', 1)).toBe(37.5);
    expect(cropHeightPct(30, '3:4', 1)).toBe(40);
    expect(cropHeightPct(36, '16:9', 1)).toBe(20.3);
  });

  it('aligns unlocked selected items and skips locked ones', () => {
    const a = mk('a', 10, 12, 20, 20);
    const b = mk('b', 40, 30, 30, 20);
    const c = mk('c', 70, 50, 20, 20, true);

    expect(alignItems([a, b, c], 'left')).toEqual([
      { id: 'a', patch: { boardX: 10 } },
      { id: 'b', patch: { boardX: 10 } },
    ]);
    expect(alignItems([a, b], 'right')).toEqual([
      { id: 'a', patch: { boardX: 50 } },
      { id: 'b', patch: { boardX: 40 } },
    ]);
    expect(alignItems([a, b], 'top')).toEqual([
      { id: 'a', patch: { boardY: 12 } },
      { id: 'b', patch: { boardY: 12 } },
    ]);
    expect(alignItems([a, b], 'same-width')).toEqual([
      { id: 'a', patch: { boardW: 25, boardH: 25 } },
      { id: 'b', patch: { boardW: 25, boardH: 16.7 } },
    ]);
  });

  it('snaps to board center and tidies unlocked items', () => {
    const snap = snapPosition(40.5, 20, 20, 20, []);
    expect(snap.guideX).toBe(50);
    expect(snap.x).toBe(40);

    const tidied = tidyPositions([mk('a', 5, 5, 30), mk('b', 40, 40, 30)]);
    expect(tidied).toHaveLength(2);
    expect(tidied[0]!.boardRot).toBe(0);
  });
});
