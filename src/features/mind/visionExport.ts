import { blobs } from '../../lib/db/blobs.ts';
import type { Photo } from '../../lib/db/entities.ts';
import { DEFAULT_W, type VisionBoardMeta } from './visionModel.ts';

const loadImg = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });

const filterOf = (f?: Photo['filter']) =>
  f === 'warm' ? 'sepia(0.24) saturate(1.18) contrast(1.03)'
    : f === 'bw' ? 'grayscale(1) contrast(1.08)'
      : f === 'fade' ? 'contrast(0.88) brightness(1.06) saturate(0.82)'
        : 'none';

const fontOf = (f?: Photo['font']) =>
  f === 'serif' ? 'Georgia, "Times New Roman", serif'
    : f === 'sans' ? 'system-ui, -apple-system, sans-serif'
      : f === 'mono' ? 'ui-monospace, Menlo, monospace'
        : 'Caveat, cursive, sans-serif';

/** Export the current Vision Board as a crisp PNG wallpaper download. */
export async function exportBoardPng(board: VisionBoardMeta, items: readonly Photo[]) {
  const aspect = board.aspect ?? 'free';
  const W = aspect === 'wallpaper' ? 1080 : aspect === 'square' ? 1400 : 1600;
  const H = aspect === 'wallpaper' ? 1920 : aspect === 'square' ? 1400 : 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const baseBg = board.bgColor || '#faf6f0';
  if (board.bg === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, baseBg);
    g.addColorStop(1, '#f8dce8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = baseBg;
    ctx.fillRect(0, 0, W, H);
  }

  if (!board.bg || board.bg === 'dots') {
    ctx.fillStyle = baseBg === '#1e1d22' ? 'rgba(255,255,255,0.16)' : 'rgba(21,18,24,0.14)';
    const step = 32;
    for (let y = step; y < H; y += step) {
      for (let x = step; x < W; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (board.bg === 'grid') {
    ctx.strokeStyle = baseBg === '#1e1d22' ? 'rgba(255,255,255,0.1)' : 'rgba(21,18,24,0.08)';
    ctx.lineWidth = 1;
    const step = 44;
    for (let x = step; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = step; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  for (const p of items) {
    const x = ((p.boardX ?? 8) / 100) * W;
    const y = ((p.boardY ?? 8) / 100) * H;
    const w = ((p.boardW ?? DEFAULT_W) / 100) * W;
    const h = p.boardH != null ? (p.boardH / 100) * H : w * 0.85;
    ctx.save();
    ctx.globalAlpha = p.opacity ?? 1;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(((p.boardRot ?? 0) * Math.PI) / 180);

    if (p.itemKind && p.itemKind !== 'photo') {
      const fill = p.bgColor ?? (p.itemKind === 'note' ? '#fff4c7' : '#ffffff');
      if (fill !== 'transparent') {
        ctx.fillStyle = fill;
        ctx.strokeStyle = '#1a181f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 14);
        ctx.fill();
        ctx.stroke();
      }
      const isDark = fill === '#1a181f';
      ctx.fillStyle = isDark ? '#ffffff' : '#1a181f';
      const px = p.textSize === 'lg' ? 42 : p.textSize === 'sm' ? 24 : 32;
      ctx.font = `600 ${px}px ${fontOf(p.font)}`;
      ctx.textAlign = p.textAlign ?? 'left';
      ctx.textBaseline = 'top';
      const pad = 20;
      const tx = p.textAlign === 'center' ? 0 : p.textAlign === 'right' ? w / 2 - pad : -w / 2 + pad;
      const rawText = p.itemKind === 'quote' && p.note ? `“${p.note}”` : (p.note || '');
      const words = rawText.split(/\s+/);
      let line = '';
      let ly = -h / 2 + pad;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > w - pad * 2 && line) {
          ctx.fillText(line, tx, ly);
          line = word;
          ly += px * 1.25;
        } else {
          line = test;
        }
      }
      if (line) {
        ctx.fillText(line, tx, ly);
        ly += px * 1.35;
      }
      if (p.itemKind === 'quote' && p.quoteAuthor) {
        ctx.font = `500 ${Math.round(px * 0.65)}px ${fontOf('sans')}`;
        ctx.fillText(`— ${p.quoteAuthor}`, tx, ly);
      }
    } else if (p.blobId) {
      const rec = await blobs.get(p.blobId);
      if (rec) {
        const url = URL.createObjectURL(new Blob([rec.slice().buffer], { type: p.mime || 'image/jpeg' }));
        try {
          const img = await loadImg(url);
          const ih = p.boardH != null ? h : w * (img.naturalHeight / Math.max(1, img.naturalWidth));
          const frame = p.frame ?? 'white';
          const pad = frame === 'none' || frame === 'shadow' ? 0 : p.frameThickness === 'thick' ? 20 : p.frameThickness === 'thin' ? 6 : 12;
          const bottomExtra = frame === 'polaroid' ? 54 : 0;
          if (frame === 'shadow') {
            ctx.shadowColor = 'rgba(21,18,24,0.22)';
            ctx.shadowBlur = 24;
            ctx.shadowOffsetY = 10;
          }
          if (frame === 'white' || frame === 'polaroid') {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#1a181f';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-w / 2, -ih / 2, w, ih + bottomExtra, 8);
            ctx.fill();
            ctx.stroke();
          }
          ctx.save();
          const ix = -w / 2 + pad;
          const iy = -ih / 2 + pad;
          const iw = w - pad * 2;
          const iih = ih - pad * 2;
          ctx.beginPath();
          if (p.shape === 'circle') ctx.arc(0, 0, Math.min(iw, iih) / 2, 0, Math.PI * 2);
          else if (p.shape === 'rounded') ctx.roundRect(ix, iy, iw, iih, 24);
          else if (p.shape === 'arch') {
            const r = iw / 2;
            ctx.moveTo(ix, iy + iih);
            ctx.lineTo(ix, iy + r);
            ctx.arc(ix + r, iy + r, r, Math.PI, 0);
            ctx.lineTo(ix + iw, iy + iih);
            ctx.closePath();
          } else ctx.rect(ix, iy, iw, iih);
          ctx.clip();
          ctx.filter = filterOf(p.filter);
          if (p.flipX) ctx.scale(-1, 1);
          const zoom = p.imgZoom ?? 1;
          const scale = Math.max(iw / img.naturalWidth, iih / img.naturalHeight) * zoom;
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          const ox = ((p.imgX ?? 50) / 100) * (iw - dw);
          const oy = ((p.imgY ?? 50) / 100) * (iih - dh);
          ctx.drawImage(img, ix + ox, iy + oy, dw, dh);
          ctx.restore();
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    }
    ctx.restore();
  }

  const a = document.createElement('a');
  a.download = `${board.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'vision-board'}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}
