import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Music, Palette, Pause, Pipette, Play, Plus, SkipBack, SkipForward, Trash2, Upload, X } from 'lucide-react';
import { Button, Card, SortableStack } from '../../components/ui';
import { blobs } from '../../lib/db/blobs.ts';
import { useToast } from '../../lib/log';
import { prepareImage } from '../skincare/moreActions.ts';
import { usePhotoUrl } from '../skincare/PhotosCard.tsx';
import './strings.ts';
import './moodboard.css';

interface Track {
  id: string;
  title: string;
  ytId?: string;
  blobId?: string;
  mime?: string;
}

interface MoodCell {
  prompt: string;
  blobId?: string;
  mime?: string;
  posX?: number;
  posY?: number;
  zoom?: number;
}

interface MoodBoardData {
  id: string;
  name: string;
  quote: string;
  palette: string[];
  cells: MoodCell[];
  tracks: Track[];
}

const STORAGE_KEY = 'wellbee:mood-boards';
const DEFAULT_PALETTE = ['#f5d0c5', '#e8b4bc', '#d4e2d4', '#f6e7cb', '#2a2a2a'];

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { h: 0, s: 50, l: 75 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100, ln = l / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function rgbToHex(css: string): string | null {
  const m = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return null;
  if (m[4] !== undefined && Number(m[4]) === 0) return null;
  const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
  return `#${toHex(m[1]!)}${toHex(m[2]!)}${toHex(m[3]!)}`;
}

function sampleColorFromPoint(clientX: number, clientY: number): string | null {
  const els = document.elementsFromPoint(clientX, clientY);
  for (const el of els) {
    if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0) {
      try {
        const r = el.getBoundingClientRect();
        const rx = (clientX - r.left) / Math.max(1, r.width);
        const ry = (clientY - r.top) / Math.max(1, r.height);
        const sx = Math.max(0, Math.min(el.naturalWidth - 1, Math.floor(rx * el.naturalWidth)));
        const sy = Math.max(0, Math.min(el.naturalHeight - 1, Math.floor(ry * el.naturalHeight)));
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 1;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(el, sx, sy, 1, 1, 0, 0, 1, 1);
          const [pr, pg, pb] = ctx.getImageData(0, 0, 1, 1).data;
          const h = (n: number) => n.toString(16).padStart(2, '0');
          return `#${h(pr!)}${h(pg!)}${h(pb!)}`;
        }
      } catch { /* tainted canvas fallback */ }
    }
    const bg = rgbToHex(getComputedStyle(el).backgroundColor);
    if (bg) return bg;
  }
  return null;
}

function ColorWheelPopover({ color, onChange, onStartPagePick, onClose }: { color: string; onChange: (hex: string) => void; onStartPagePick: () => void; onClose: () => void }) {
  const { h, s, l } = hexToHsl(color);
  const wheelRef = useRef<HTMLDivElement>(null);
  const nativeRef = useRef<HTMLInputElement>(null);
  const draggingRef = useRef(false);
  const [hexDraft, setHexDraft] = useState(color);

  useEffect(() => { setHexDraft(color); }, [color]);

  const pickAt = (clientX: number, clientY: number) => {
    const rect = wheelRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const r = rect.width / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    const nextH = Math.round((angle + 360) % 360);
    const nextS = Math.round(Math.min(1, Math.hypot(dx, dy) / Math.max(1, r)) * 100);
    onChange(hslToHex(nextH, nextS, l === 0 || l === 100 ? 60 : l));
  };

  const rad = ((h - 90) * Math.PI) / 180;
  const dist = (s / 100) * 50;
  const dotX = 50 + Math.cos(rad) * dist;
  const dotY = 50 + Math.sin(rad) * dist;
  const hasEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;

  const openEyeDropper = async () => {
    if (hasEyeDropper) {
      try {
        const ED = (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
        const res = await new ED().open();
        if (res?.sRGBHex) { onChange(res.sRGBHex); return; }
      } catch { /* fallback to in-page picker */ }
    }
    onStartPagePick();
  };

  return (
    <div className="mb-color-pop" data-testid="mb-color-popover" onPointerDown={(e) => e.stopPropagation()}>
      <div
        ref={wheelRef}
        className="mb-wheel"
        onPointerDown={(e) => { draggingRef.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); pickAt(e.clientX, e.clientY); }}
        onPointerMove={(e) => { if (draggingRef.current) pickAt(e.clientX, e.clientY); }}
        onPointerUp={() => { draggingRef.current = false; }}
        data-testid="mb-color-wheel"
      >
        <span className="mb-wheel__dot" style={{ left: `${dotX}%`, top: `${dotY}%` }} />
      </div>
      <input
        type="range"
        min={8}
        max={95}
        value={l}
        aria-label="Lightness"
        onChange={(e) => onChange(hslToHex(h, s, Number(e.target.value)))}
        data-testid="mb-color-lightness"
      />
      <div className="mb-color-row">
        <input
          type="text"
          className="ui-input mb-color-hex"
          value={hexDraft}
          maxLength={7}
          onChange={(e) => {
            const v = e.target.value;
            setHexDraft(v);
            if (/^#[0-9a-fA-F]{6}$/.test(v)) onChange(v);
          }}
          data-testid="mb-color-hex"
        />
        <button type="button" className="icon-btn" aria-label="Eyedropper" onClick={() => void openEyeDropper()} title="Eyedropper" data-testid="mb-eyedropper">
          <Pipette className="nav-icon" aria-hidden="true" />
        </button>
        <button type="button" className="ui-chip mb-color-pick-btn" onClick={() => nativeRef.current?.click()} data-testid="mb-color-native-btn">
          <Palette className="nav-icon" aria-hidden="true" />
          <input ref={nativeRef} type="color" className="mb-color-hidden-in" value={color} onChange={(e) => onChange(e.target.value)} aria-label="Color picker" />
        </button>
        <Button type="button" size="sm" variant="primary" onClick={onClose}>OK</Button>
      </div>
    </div>
  );
}

function extractYtId(raw: string): string | null {
  const s = raw.trim();
  const m = s.match(/(?:youtu\.be\/|(?:music\.)?youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
  if (m) return m[1]!;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  return null;
}

function makeBoard(id: string, name: string, prompts: string[]): MoodBoardData {
  return {
    id,
    name,
    quote: '',
    palette: [...DEFAULT_PALETTE],
    cells: Array.from({ length: 9 }, (_, i) => ({ prompt: prompts[i] ?? '' })),
    tracks: [],
  };
}

function extractDroppedUrls(dt: DataTransfer | null): string[] {
  if (!dt) return [];
  const out: string[] = [];
  const html = dt.getData?.('text/html') ?? '';
  const imgRe = /<img[^>]+src=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRe.exec(html)) !== null) {
    if (m[1] && !out.includes(m[1])) out.push(m[1]);
  }
  const text = (dt.getData?.('text/plain') || dt.getData?.('text/uri-list') || '').trim();
  if (/^(https?:\/\/\S+|data:image\/\S+)$/i.test(text) && !out.includes(text)) out.push(text);
  return out;
}

async function blobFromTransfer(dt: DataTransfer | null): Promise<Blob | null> {
  if (!dt) return null;
  for (const item of Array.from(dt.items ?? [])) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) return f;
    }
  }
  for (const f of Array.from(dt.files ?? [])) {
    if (!f.type || f.type.startsWith('image/')) return f;
  }
  for (const u of extractDroppedUrls(dt)) {
    try {
      const res = await fetch(u);
      if (!res.ok) continue;
      const b = await res.blob();
      if (!b.type || b.type.startsWith('image/')) return b;
    } catch { /* ignore cross-origin failure */ }
  }
  return null;
}

function SquarePhoto({
  cell,
  index,
  selected,
  onSelect,
  onPick,
  onClear,
  onPrompt,
  onPan,
  onDropTransfer,
  onContextMenu,
}: {
  cell: MoodCell;
  index: number;
  selected: boolean;
  onSelect: () => void;
  onPick: () => void;
  onClear: () => void;
  onPrompt: (val: string) => void;
  onPan: (x: number, y: number) => void;
  onDropTransfer: (dt: DataTransfer | null) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  const { t } = useTranslation();
  const url = usePhotoUrl(cell.blobId, cell.mime);
  const [peek, setPeek] = useState(false);
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null);
  const holdRef = useRef<number | null>(null);
  const heldRef = useRef(false);
  const panRef = useRef<{ pid: number; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);

  const curX = livePos?.x ?? cell.posX ?? 50;
  const curY = livePos?.y ?? cell.posY ?? 50;
  const curZoom = livePos ? (cell.zoom ?? 1.25) : (cell.zoom ?? 1);

  const startHold = () => {
    heldRef.current = false;
    if (holdRef.current) window.clearTimeout(holdRef.current);
    holdRef.current = window.setTimeout(() => {
      heldRef.current = true;
      setPeek(true);
    }, 280);
  };
  const endHold = () => {
    if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; }
    if (peek) setPeek(false);
  };

  const onPhotoDown = (e: React.PointerEvent) => {
    if (!cell.blobId || (e.button !== 0 && e.pointerType === 'mouse')) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    panRef.current = {
      pid: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      ox: cell.posX ?? 50,
      oy: cell.posY ?? 50,
      moved: false,
    };
  };
  const onPhotoMove = (e: React.PointerEvent) => {
    const p = panRef.current;
    if (!p || p.pid !== e.pointerId) return;
    const dx = e.clientX - p.sx;
    const dy = e.clientY - p.sy;
    if (!p.moved && Math.hypot(dx, dy) < 5) return;
    p.moved = true;
    if (holdRef.current) { window.clearTimeout(holdRef.current); holdRef.current = null; }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const nx = Math.round(Math.max(0, Math.min(100, p.ox - (dx / Math.max(1, rect.width)) * 100)));
    const ny = Math.round(Math.max(0, Math.min(100, p.oy - (dy / Math.max(1, rect.height)) * 100)));
    setLivePos({ x: nx, y: ny });
  };
  const onPhotoUp = (e: React.PointerEvent) => {
    const p = panRef.current;
    if (!p || p.pid !== e.pointerId) return;
    panRef.current = null;
    if (p.moved && livePos) {
      heldRef.current = true;
      onPan(livePos.x, livePos.y);
    }
    setLivePos(null);
  };

  return (
    <div
      className={`mb-cell${cell.blobId ? ' has-photo' : ''}${selected ? ' is-selected' : ''}${peek ? ' is-peek' : ''}`}
      data-no-drag
      onPointerEnter={() => onSelect()}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.some((tp) => tp === 'Files' || tp === 'text/html' || tp === 'text/uri-list')) {
          e.preventDefault();
          onSelect();
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDropTransfer(e.dataTransfer);
      }}
      onContextMenu={onContextMenu}
      data-testid={`mb-cell-${index}`}
    >
      <div
        role="button"
        tabIndex={0}
        className="mb-cell__photo"
        onTouchStart={startHold}
        onTouchEnd={endHold}
        onTouchCancel={endHold}
        onPointerDown={onPhotoDown}
        onPointerMove={onPhotoMove}
        onPointerUp={onPhotoUp}
        onPointerCancel={() => { panRef.current = null; setLivePos(null); }}
        onClick={() => {
          if (heldRef.current) { heldRef.current = false; return; }
          onSelect();
          if (!cell.blobId) onPick();
        }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !cell.blobId) { e.preventDefault(); onPick(); }
        }}
        aria-label={cell.prompt || t('mind.moodboard.tapPhoto')}
      >
        {url ? (
          <img
            src={url}
            alt={cell.prompt}
            style={{
              objectPosition: `${curX}% ${curY}%`,
              transformOrigin: `${curX}% ${curY}%`,
              ...(curZoom !== 1 ? { transform: `scale(${curZoom})` } : {}),
            }}
            draggable={false}
          />
        ) : <Plus className="nav-icon" aria-hidden="true" />}
      </div>
      {cell.blobId && (
        <button
          type="button"
          className="mb-cell__clear"
          onClick={onClear}
          aria-label={t('mind.moodboard.clearPhoto')}
          data-testid={`mb-clear-${index}`}
        >
          <X className="vision-pin__icon" aria-hidden="true" />
        </button>
      )}
      <textarea
        rows={2}
        className="mb-cell__prompt"
        value={cell.prompt}
        maxLength={70}
        aria-label={t('mind.moodboard.editPrompt')}
        onChange={(e) => onPrompt(e.target.value)}
        data-testid={`mb-prompt-${index}`}
      />
    </div>
  );
}

function LocalAudioPlayer({ track, playing }: { track: Track; playing: boolean }) {
  const url = usePhotoUrl(track.blobId, track.mime ?? 'audio/mpeg');
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !url) return;
    if (playing) void el.play().catch(() => undefined);
    else el.pause();
  }, [playing, url]);
  if (!url) return null;
  return <audio ref={ref} className="mb-player__audio" controls src={url} />;
}

/** Mind > Mood board: 3x3 even-square prompt collage, quote of the day, colour palette, and on-site soundtrack player. */
export function MindMoodBoard() {
  const { t } = useTranslation();
  const prompts = t('mind.moodboard.q', { returnObjects: true }) as string[];
  const [boards, setBoards] = useState<MoodBoardData[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as MoodBoardData[]) : null;
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch { /* ignore */ }
    return [makeBoard('default', t('mind.moodboard.defaultBoard'), Array.isArray(prompts) ? prompts : [])];
  });
  const [boardId, setBoardId] = useState(() => boards[0]?.id ?? 'default');
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [boardMenu, setBoardMenu] = useState<{ id: string; name: string; x: number; y: number } | null>(null);
  const [cellMenu, setCellMenu] = useState<{ idx: number; x: number; y: number } | null>(null);
  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [editingSwatch, setEditingSwatch] = useState<number | null>(null);
  const [pickingSwatch, setPickingSwatch] = useState<number | null>(null);

  const [songUrl, setSongUrl] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [activeTrackIdx, setActiveTrackIdx] = useState<number>(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [playing, setPlaying] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const ytRef = useRef<HTMLIFrameElement>(null);
  const pickCellRef = useRef<number>(0);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(boards)); } catch { /* ignore */ }
  }, [boards]);

  const board = boards.find((b) => b.id === boardId) ?? boards[0]!;
  const patchBoard = (fn: (cur: MoodBoardData) => MoodBoardData) => {
    setBoards((prev) => prev.map((b) => (b.id === board.id ? fn(b) : b)));
  };

  const setCellPhoto = async (idx: number, file: Blob) => {
    let bytes: Uint8Array;
    let mime = 'image/jpeg';
    try {
      const img = await prepareImage(file);
      bytes = img.bytes;
    } catch {
      bytes = new Uint8Array(await file.arrayBuffer());
      mime = file.type || 'image/png';
    }
    const blobId = await blobs.put(bytes);
    patchBoard((b) => ({
      ...b,
      cells: b.cells.map((c, i) => (i === idx ? { ...c, blobId, mime } : c)),
    }));
  };

  const addYoutubeTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const ytId = extractYtId(songUrl);
    if (!ytId) return;
    const customTitle = songTitle.trim();
    const trId = `tr-${Date.now()}`;
    const targetBoardId = board.id;
    const track: Track = { id: trId, title: customTitle || `YouTube (${ytId})`, ytId };
    patchBoard((b) => ({ ...b, tracks: [...b.tracks, track] }));
    if (board.tracks.length === 0) setActiveTrackIdx(0);
    setSongUrl('');
    setSongTitle('');
    if (!customTitle) {
      const watchUrl = encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`);
      void fetch(`https://www.youtube.com/oembed?url=${watchUrl}&format=json`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .catch(() => fetch(`https://noembed.com/embed?url=${watchUrl}`).then((r) => (r.ok ? r.json() : null)))
        .then((data: { title?: string } | null) => {
          const fetched = data?.title?.trim();
          if (!fetched) return;
          setBoards((prev) => prev.map((b) => (b.id === targetBoardId
            ? { ...b, tracks: b.tracks.map((tr) => (tr.id === trId ? { ...tr, title: fetched } : tr)) }
            : b)));
        })
        .catch(() => undefined);
    }
  };

  const addAudioFile = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const blobId = await blobs.put(bytes);
    const title = songTitle.trim() || file.name.replace(/\.[^.]+$/, '');
    const track: Track = { id: `tr-${Date.now()}`, title, blobId, mime: file.type || 'audio/mpeg' };
    patchBoard((b) => ({ ...b, tracks: [...b.tracks, track] }));
    if (board.tracks.length === 0) setActiveTrackIdx(0);
    setSongTitle('');
  };

  const pasteFromMenu = async (idx: number) => {
    try {
      if (navigator.clipboard?.read) {
        const cItems = await navigator.clipboard.read();
        for (const item of cItems) {
          const imgType = item.types.find((tp) => tp.startsWith('image/'));
          if (imgType) {
            await setCellPhoto(idx, await item.getType(imgType));
            return;
          }
          const html = item.types.includes('text/html') ? await (await item.getType('text/html')).text() : '';
          const text = item.types.includes('text/plain') ? await (await item.getType('text/plain')).text() : '';
          for (const u of extractDroppedUrls({ getData: (tp: string) => (tp === 'text/html' ? html : text) } as unknown as DataTransfer)) {
            const res = await fetch(u).catch(() => null);
            if (res?.ok) {
              const b = await res.blob();
              if (!b.type || b.type.startsWith('image/')) { await setCellPhoto(idx, b); return; }
            }
          }
        }
      }
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (pickingSwatch === null) return;
    document.body.style.cursor = 'crosshair';
    const onPickClick = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const sampled = sampleColorFromPoint(e.clientX, e.clientY);
      if (sampled) {
        patchBoard((b) => ({
          ...b,
          palette: b.palette.map((c, i) => (i === pickingSwatch ? sampled : c)),
        }));
      }
      setEditingSwatch(pickingSwatch);
      setPickingSwatch(null);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickingSwatch(null);
    };
    window.addEventListener('click', onPickClick, true);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.cursor = '';
      window.removeEventListener('click', onPickClick, true);
      window.removeEventListener('keydown', onEsc);
    };
  }, [pickingSwatch]);

  useEffect(() => {
    const onWinPaste = (e: ClipboardEvent) => {
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA)$/.test(active.tagName)) return;
      const idx = activeCell ?? 0;
      void blobFromTransfer(e.clipboardData).then((b) => {
        if (b) void setCellPhoto(idx, b);
      });
    };
    const onWinPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest('.mb-cell, .vision-ctx')) setActiveCell(null);
      if (!target?.closest('.mb-color-pop, .mb-swatch')) setEditingSwatch(null);
      setCellMenu(null);
      setBoardMenu(null);
    };
    window.addEventListener('paste', onWinPaste);
    window.addEventListener('pointerdown', onWinPointerDown);
    return () => {
      window.removeEventListener('paste', onWinPaste);
      window.removeEventListener('pointerdown', onWinPointerDown);
    };
  });

  const curTrack = board.tracks[activeTrackIdx] ?? board.tracks[0];

  return (
    <div className="mb-page" data-testid="moodboard-page">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void setCellPhoto(pickCellRef.current, f);
          e.target.value = '';
        }}
      />
      <input
        ref={audioRef}
        type="file"
        accept="audio/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void addAudioFile(f);
          e.target.value = '';
        }}
      />

      <div className="mb-top">
        <div className="vision-boards-pills">
          {boards.map((b) => (
            renamingId === b.id ? (
              <input
                key={b.id}
                type="text"
                className="ui-chip ui-input"
                value={renameDraft}
                autoFocus
                maxLength={40}
                onChange={(e) => setRenameDraft(e.target.value)}
                onBlur={() => {
                  if (renameDraft.trim()) setBoards((p) => p.map((x) => (x.id === b.id ? { ...x, name: renameDraft.trim() } : x)));
                  setRenamingId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (renameDraft.trim()) setBoards((p) => p.map((x) => (x.id === b.id ? { ...x, name: renameDraft.trim() } : x)));
                    setRenamingId(null);
                  } else if (e.key === 'Escape') {
                    setRenamingId(null);
                  }
                }}
              />
            ) : (
              <button
                key={b.id}
                type="button"
                className={`ui-chip${board.id === b.id ? ' ui-chip--active' : ''}`}
                onClick={() => { setBoardId(b.id); setActiveTrackIdx(0); setBoardMenu(null); }}
                onDoubleClick={() => { setRenamingId(b.id); setRenameDraft(b.name); setBoardMenu(null); }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setBoardMenu({ id: b.id, name: b.name, x: e.clientX, y: e.clientY });
                }}
                data-testid={`mb-board-${b.id}`}
              >
                {b.name}
              </button>
            )
          ))}
          <button type="button" className="ui-chip" onClick={() => setNewOpen((o) => !o)} data-testid="mb-new-board">
            {t('mind.vision.newBoard')}
          </button>
        </div>
      </div>

      {boardMenu && (
        <div
          className="vision-ctx"
          style={{ position: 'fixed', left: boardMenu.x, top: boardMenu.y }}
          role="menu"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="vision-ctx__btn"
            role="menuitem"
            onClick={() => { setRenamingId(boardMenu.id); setRenameDraft(boardMenu.name); setBoardMenu(null); }}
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
                setBoards((p) => p.filter((x) => x.id !== targetId));
                if (boardId === targetId) setBoardId('default');
                setBoardMenu(null);
              }}
            >
              {t('mind.vision.delete')}
            </button>
          )}
        </div>
      )}

      {newOpen && (
        <form
          className="vision-new-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            const id = `mb-${Date.now()}`;
            const created = makeBoard(id, newName.trim(), Array.isArray(prompts) ? prompts : []);
            setBoards((p) => [...p, created]);
            setBoardId(id);
            setNewName('');
            setNewOpen(false);
          }}
        >
          <input className="ui-input field__input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('mind.vision.newBoardPh')} />
          <Button type="submit" size="sm" variant="primary">{t('mind.vision.saved')}</Button>
        </form>
      )}

      <div className="mb-layout">
        <SortableStack
          pageId="mind.moodboard"
          className="ui-stack"
          items={[
            {
              id: 'quote',
              node: (
                <Card className="mb-quote" data-testid="mb-quote-card" data-no-drag>
                  <label className="field__label" htmlFor="mb-quote-in">{t('mind.moodboard.quoteLabel')}</label>
                  <input
                    id="mb-quote-in"
                    className="ui-input mb-quote__input"
                    value={board.quote}
                    maxLength={140}
                    placeholder={t('mind.moodboard.quotePh')}
                    onChange={(e) => patchBoard((b) => ({ ...b, quote: e.target.value }))}
                    data-testid="mb-quote-input"
                  />
                </Card>
              ),
            },
            {
              id: 'collage',
              node: (
                <Card className="ui-stack" data-testid="mb-collage-card" data-no-drag>
                  <div className="mb-grid">
                    {board.cells.map((cell, i) => (
                      <SquarePhoto
                        key={i}
                        cell={cell}
                        index={i}
                        selected={activeCell === i}
                        onSelect={() => setActiveCell(i)}
                        onPick={() => { pickCellRef.current = i; fileRef.current?.click(); }}
                        onClear={() => patchBoard((b) => ({
                          ...b,
                          cells: b.cells.map((c, idx) => (idx === i ? { ...c, blobId: undefined, mime: undefined } : c)),
                        }))}
                        onPrompt={(val) => patchBoard((b) => ({
                          ...b,
                          cells: b.cells.map((c, idx) => (idx === i ? { ...c, prompt: val } : c)),
                        }))}
                        onPan={(x, y) => patchBoard((b) => ({
                          ...b,
                          cells: b.cells.map((c, idx) => (idx === i ? { ...c, posX: x, posY: y, zoom: c.zoom ?? 1.25 } : c)),
                        }))}
                        onDropTransfer={(dt) => { void blobFromTransfer(dt).then((b) => { if (b) void setCellPhoto(i, b); }); }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setActiveCell(i);
                          setCellMenu({ idx: i, x: e.clientX, y: e.clientY });
                        }}
                      />
                    ))}
                  </div>
                  {cellMenu && (
                    <div
                      className="vision-ctx"
                      style={{ position: 'fixed', left: cellMenu.x, top: cellMenu.y }}
                      role="menu"
                      data-testid="mb-cell-menu"
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="vision-ctx__btn"
                        role="menuitem"
                        onClick={() => { const idx = cellMenu.idx; setCellMenu(null); void pasteFromMenu(idx); }}
                        data-testid="mb-cell-paste"
                      >
                        {t('mind.vision.paste')}
                      </button>
                      {board.cells[cellMenu.idx]?.blobId && (
                        <button
                          type="button"
                          className="vision-ctx__btn"
                          role="menuitem"
                          onClick={() => {
                            const idx = cellMenu.idx;
                            setCellMenu(null);
                            patchBoard((b) => ({
                              ...b,
                              cells: b.cells.map((c, j) => (j === idx ? { ...c, blobId: undefined, mime: undefined } : c)),
                            }));
                          }}
                        >
                          {t('mind.moodboard.clearPhoto')}
                        </button>
                      )}
                    </div>
                  )}
                  <div className="mb-palette">
                    <span className="field__label">{t('mind.moodboard.paletteLabel')}</span>
                    <div className="mb-swatches">
                      {board.palette.map((col, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className={`mb-swatch${editingSwatch === idx ? ' is-open' : ''}`}
                          style={{ background: col }}
                          aria-label={`${t('mind.moodboard.paletteLabel')} ${idx + 1}`}
                          onClick={() => setEditingSwatch((cur) => (cur === idx ? null : idx))}
                          data-testid={`mb-swatch-${idx}`}
                        />
                      ))}
                    </div>
                    {editingSwatch !== null && board.palette[editingSwatch] && (
                      <ColorWheelPopover
                        color={board.palette[editingSwatch]!}
                        onChange={(hex) => patchBoard((b) => ({
                          ...b,
                          palette: b.palette.map((c, i) => (i === editingSwatch ? hex : c)),
                        }))}
                        onStartPagePick={() => {
                          const idx = editingSwatch;
                          setEditingSwatch(null);
                          setPickingSwatch(idx);
                          useToast.getState().show(t('mind.moodboard.pickColor'));
                        }}
                        onClose={() => setEditingSwatch(null)}
                      />
                    )}
                  </div>
                </Card>
              ),
            },
          ]}
        />
        <SortableStack
          pageId="mind.moodboard.side"
          className="ui-stack"
          items={[
            {
              id: 'soundtrack',
            node: (
              <Card className="ui-stack" data-testid="mb-soundtrack-card" data-no-drag>
                <div className="ui-card__title">{t('mind.moodboard.soundtrack')}</div>
                <form className="mb-sound__form" onSubmit={addYoutubeTrack}>
                  <input
                    className="ui-input mb-sound__url"
                    value={songUrl}
                    onChange={(e) => setSongUrl(e.target.value)}
                    placeholder={t('mind.moodboard.ytUrlPh')}
                    data-testid="mb-yt-url"
                  />
                  <input
                    className="ui-input mb-sound__title"
                    value={songTitle}
                    onChange={(e) => setSongTitle(e.target.value)}
                    placeholder={t('mind.moodboard.songTitlePh')}
                    data-testid="mb-yt-title"
                  />
                  <Button type="submit" size="sm" variant="primary" data-testid="mb-add-song">
                    {t('mind.moodboard.addSong')}
                  </Button>
                  <Button type="button" size="sm" onClick={() => audioRef.current?.click()} data-testid="mb-add-mp3">
                    <Upload className="nav-icon" aria-hidden="true" />
                    {t('mind.moodboard.addAudio')}
                  </Button>
                </form>

                {curTrack ? (
                  <div className="mb-player" data-testid="mb-player">
                    <div className="mb-player__bar">
                      <span className="mb-player__now"><Music className="nav-icon" aria-hidden="true" /> {curTrack.title}</span>
                      <div className="mb-player__btns">
                        <Button
                          type="button"
                          size="sm"
                          disabled={board.tracks.length < 2}
                          onClick={() => { setAutoPlay(true); setPlaying(true); setActiveTrackIdx((i) => (i - 1 + board.tracks.length) % board.tracks.length); }}
                          aria-label="Previous"
                        >
                          <SkipBack className="nav-icon" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            const next = !playing;
                            setPlaying(next);
                            if (next && !autoPlay) setAutoPlay(true);
                            if (curTrack.ytId && ytRef.current?.contentWindow) {
                              ytRef.current.contentWindow.postMessage(
                                JSON.stringify({ event: 'command', func: next ? 'playVideo' : 'pauseVideo', args: [] }),
                                '*',
                              );
                            }
                          }}
                          aria-label={playing ? 'Pause' : 'Play'}
                          data-testid="mb-play-btn"
                        >
                          {playing ? <Pause className="nav-icon" aria-hidden="true" /> : <Play className="nav-icon" aria-hidden="true" />}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={board.tracks.length < 2}
                          onClick={() => { setAutoPlay(true); setPlaying(true); setActiveTrackIdx((i) => (i + 1) % board.tracks.length); }}
                          aria-label="Next"
                        >
                          <SkipForward className="nav-icon" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    {curTrack.ytId ? (
                      <iframe
                        ref={ytRef}
                        key={curTrack.id}
                        className="mb-player__frame"
                        src={`https://www.youtube.com/embed/${curTrack.ytId}?enablejsapi=1&playsinline=1&rel=0&origin=${encodeURIComponent(window.location.origin)}&autoplay=${autoPlay ? 1 : 0}`}
                        title={curTrack.title}
                        referrerPolicy="strict-origin-when-cross-origin"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        data-testid="mb-yt-embed"
                      />
                    ) : (
                      <LocalAudioPlayer key={curTrack.id} track={curTrack} playing={playing} />
                    )}
                  </div>
                ) : (
                  <p className="ui-muted">{t('mind.moodboard.noSongs')}</p>
                )}

                {board.tracks.length > 0 && (
                  <div className="mb-tracks">
                    {board.tracks.map((tr, i) => (
                      <div key={tr.id} className={`mb-track${curTrack?.id === tr.id ? ' is-active' : ''}`}>
                        <button type="button" className="mb-track__meta" onClick={() => { setAutoPlay(true); setPlaying(true); setActiveTrackIdx(i); }}>
                          <span className="mb-track__num">{String(i + 1).padStart(2, '0')}</span>
                          <span className="mb-track__name">{tr.title}</span>
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={t('mind.vision.delete')}
                          onClick={() => patchBoard((b) => ({ ...b, tracks: b.tracks.filter((x) => x.id !== tr.id) }))}
                        >
                          <Trash2 className="nav-icon" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ),
          },
        ]}
      />
      </div>
    </div>
  );
}
