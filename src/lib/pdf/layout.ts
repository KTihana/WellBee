import type { Block, Cell, CellObj, Chart, Laid, Measure, Op, Page, PdfDoc } from './model.ts';

export const A4 = { w: 595.28, h: 841.89 } as const;
const M = { x: 40, top: 44, bottom: 44 };
const S = { title: 19, h2: 12.5, h3: 10, body: 9.5, table: 8.5, small: 8 };
const LH = 1.32; // line height factor
const GAP = { block: 9, section: 15 };

const flagMark = (f?: string) => (f === 'low' ? ' ↓' : f === 'high' ? ' ↑' : f === 'warn' ? ' !' : '');
const cellOf = (c: Cell): CellObj => (typeof c === 'string' ? { text: c } : c);
const clean = (s: string) => s.replace(/­/g, '').replace(/ /g, ' ');

/** Greedy word wrap to `width`; a word longer than the line is broken by letters. */
export function wrap(text: string, width: number, size: number, bold: boolean, measure: Measure): string[] {
  const out: string[] = [];
  for (const para of clean(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const trial = line ? `${line} ${word}` : word;
      if (measure(trial, size, bold) <= width) { line = trial; continue; }
      if (line) { out.push(line); line = ''; }
      if (measure(word, size, bold) <= width) { line = word; continue; }
      let chunk = '';
      for (const ch of word) { if (measure(chunk + ch, size, bold) > width && chunk) { out.push(chunk); chunk = ''; } chunk += ch; }
      line = chunk;
    }
    out.push(line);
  }
  return out;
}

/** Pages of drawing operations for a document. Pure given `measure` (the width of a text in points). */
export function layout(doc: PdfDoc, measure: Measure): Laid {
  const W = A4.w, H = A4.h, cw = W - 2 * M.x, limit = H - M.bottom - 16;
  const pages: Page[] = [{ ops: [] }];
  let y = M.top;
  const ops = (): Op[] => pages[pages.length - 1].ops;
  const newPage = () => { pages.push({ ops: [] }); y = M.top + 18; };
  const need = (h: number) => { if (y + h > limit) newPage(); };
  const text = (x: number, baseline: number, s: string, size: number, bold = false, gray = 0) => { ops().push({ k: 'text', x, y: baseline, text: clean(s), size, bold, gray }); };

  // title block
  text(M.x, y + S.title, doc.title, S.title, true); y += S.title * LH + 2;
  for (const l of doc.lines) for (const w of wrap(l, cw, S.body, false, measure)) { text(M.x, y + S.body, w, S.body, false, 0.3); y += S.body * LH; }
  y += 4; ops().push({ k: 'line', x1: M.x, y1: y, x2: W - M.x, y2: y, w: 1.2, gray: 0 }); y += GAP.section;

  const para = (s: string, size: number, bold: boolean, gray: number, x = M.x, width = cw) => {
    for (const w of wrap(s, width, size, bold, measure)) { need(size * LH); text(x, y + size, w, size, bold, gray); y += size * LH; }
  };

  const heading = (b: Extract<Block, { t: 'h2' | 'h3' }>, next?: Block) => {
    const size = b.t === 'h2' ? S.h2 : S.h3;
    need(size * LH + 78 + (b.t === 'h2' && next?.t === 'h3' ? S.h3 * LH + 8 : 0)); // keep a heading with the lines after it (a table header and its first rows; an h2 also with its first h3)
    if (b.t === 'h2') y += 4;
    text(M.x, y + size, b.text, size, true); y += size * LH;
    if (b.t === 'h2') { ops().push({ k: 'line', x1: M.x, y1: y + 1, x2: W - M.x, y2: y + 1, w: 0.6, gray: 0.55 }); y += 6; } else y += 1;
  };

  const table = (b0: Extract<Block, { t: 'table' }>) => {
    // a column with nothing in it for any row is left out (the first one always stays)
    const keep = b0.cols.map((_, i) => i === 0 || b0.rows.some((row) => { const c = row[i]; return !!c && (typeof c === 'string' ? c : c.text).trim() !== ''; }));
    const b = { ...b0, cols: b0.cols.filter((_, i) => keep[i]), rows: b0.rows.map((row) => row.filter((_, i) => keep[i])) };
    const total = b.cols.reduce((a, c) => a + c.w, 0), pad = 4;
    const widths = b.cols.map((c) => (c.w / total) * cw);
    const xs = widths.reduce<number[]>((a, w, i) => [...a, i ? a[i - 1] + widths[i - 1] : M.x], []);
    const header = (): void => {
      const lines = b.cols.map((c, i) => wrap(c.label, widths[i] - 2 * pad, S.table, true, measure));
      const h = Math.max(...lines.map((l) => l.length)) * S.table * LH + 2 * pad - 2;
      need(h + S.table * LH * 2 + 4);
      ops().push({ k: 'rect', x: M.x, y, w: cw, h, gray: 0.9 });
      lines.forEach((ls, i) => ls.forEach((l, n) => { const x = b.cols[i].align === 'r' ? xs[i] + widths[i] - pad - measure(l, S.table, true) : xs[i] + pad; text(x, y + pad - 1 + S.table * (n * LH + 1), l, S.table, true); }));
      y += h;
    };
    header();
    b.rows.forEach((row, ri) => {
      const cells = row.map(cellOf);
      const lines = cells.map((c, i) => wrap(c.text + flagMark(c.flag), widths[i] - 2 * pad, S.table, !!c.bold || !!c.flag, measure));
      const h = Math.max(...lines.map((l) => l.length)) * S.table * LH + 2 * pad - 2;
      if (y + h > limit) { newPage(); header(); }
      if (ri % 2) ops().push({ k: 'rect', x: M.x, y, w: cw, h, gray: 0.96 });
      lines.forEach((ls, i) => ls.forEach((l, n) => {
        const bold = !!cells[i].bold || !!cells[i].flag;
        const x = b.cols[i].align === 'r' ? xs[i] + widths[i] - pad - measure(l, S.table, bold) : xs[i] + pad;
        text(x, y + pad - 1 + S.table * (n * LH + 1), l, S.table, bold, cells[i].flag ? 0 : 0.1);
      }));
      y += h;
    });
    ops().push({ k: 'line', x1: M.x, y1: y, x2: W - M.x, y2: y, w: 0.5, gray: 0.55 });
    y += 4;
    if (b.note) para(b.note, S.small, false, 0.4);
  };

  const chart = (c: Chart) => {
    const H = c.h ?? 118, left = 38, right = 10, bottom = 14, loc = doc.lang === 'hr' ? 'hr-HR' : 'en-GB';
    need(H + 22);
    if (c.title) { text(M.x, y + S.h3, `${c.title} (${c.unit})`, S.h3, true); y += S.h3 * LH + 2; }
    const px = M.x + left, pw = cw - left - right, py = y + 2, ph = H - 6 - bottom;
    const pts = c.series.flatMap((s) => s.points);
    const xs = pts.map((p) => p.x), dv = pts.map((p) => p.y), dSpan = Math.max(...dv) - Math.min(...dv) || Math.abs(dv[0]) * 0.1 || 1;
    // the reference band widens the axis only when it is not far away from the data (otherwise the data would be a flat line)
    const bl = c.band?.low, bh = c.band?.high, near = (v?: number) => v != null && (v >= Math.min(...dv) - 2.5 * dSpan) && (v <= Math.max(...dv) + 2.5 * dSpan);
    const ys = [...dv, ...(near(bl) ? [bl!] : []), ...(near(bh) ? [bh!] : [])];
    const x0 = Math.min(...xs), x1 = Math.max(...xs) === x0 ? x0 + 1 : Math.max(...xs);
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const minSpan = Math.max(Math.abs(y1), Math.abs(y0), 1e-9) * 0.2; // a nearly flat series is not blown up to fill the plot
    if (y1 - y0 < minSpan) { const m = (y0 + y1) / 2; y0 = m - minSpan / 2; y1 = m + minSpan / 2; }
    const pad = (y1 - y0) * 0.12; y0 -= pad; y1 += pad;
    const dp = y1 - y0 < 1 ? 2 : y1 - y0 < 12 ? 1 : 0;
    const X = (v: number) => px + ((v - x0) / (x1 - x0)) * pw, Y = (v: number) => py + ph - ((v - y0) / (y1 - y0)) * ph;
    if (c.band) { const hi = Math.min(c.band.high ?? y1, y1), lo = Math.max(c.band.low ?? y0, y0); if (hi > lo) ops().push({ k: 'rect', x: px, y: Y(hi), w: pw, h: Y(lo) - Y(hi), gray: 0.88 }); }
    for (const e of [bl, bh]) if (e != null && e > y0 && e < y1) ops().push({ k: 'line', x1: px, y1: Y(e), x2: px + pw, y2: Y(e), w: 0.5, gray: 0.5, dash: 2 });
    for (const v of [y0 + pad, (y0 + y1) / 2, y1 - pad]) { ops().push({ k: 'line', x1: px, y1: Y(v), x2: px + pw, y2: Y(v), w: 0.3, gray: 0.8 }); const lab = v.toLocaleString(loc, { maximumFractionDigits: dp, minimumFractionDigits: dp }); text(px - 4 - measure(lab, 7, false), Y(v) + 2.5, lab, 7, false, 0.35); }
    ops().push({ k: 'line', x1: px, y1: py, x2: px, y2: py + ph, w: 0.6, gray: 0.4 }, { k: 'line', x1: px, y1: py + ph, x2: px + pw, y2: py + ph, w: 0.6, gray: 0.4 });
    for (const s of c.series) {
      const p = [...s.points].sort((a, b) => a.x - b.x);
      for (let i = 1; i < p.length; i++) ops().push({ k: 'line', x1: X(p[i - 1].x), y1: Y(p[i - 1].y), x2: X(p[i].x), y2: Y(p[i].y), w: 1.1, gray: s.dashed ? 0.35 : 0.05, ...(s.dashed ? { dash: 3 } : {}) });
      for (const q of p) ops().push({ k: 'rect', x: X(q.x) - 1.3, y: Y(q.y) - 1.3, w: 2.6, h: 2.6, gray: s.dashed ? 0.35 : 0.05 });
    }
    text(px, py + ph + 10, c.xFirst, 7, false, 0.35); text(px + pw - measure(c.xLast, 7, false), py + ph + 10, c.xLast, 7, false, 0.35);
    // legend: line samples (dashed = second series) and the reference band
    let lx = px + 6;
    if (c.series.length > 1 || c.band?.label) {
      for (const s of c.series.length > 1 ? c.series : []) { ops().push({ k: 'line', x1: lx, y1: py + 6, x2: lx + 12, y2: py + 6, w: 1.1, gray: s.dashed ? 0.35 : 0.05, ...(s.dashed ? { dash: 3 } : {}) }); text(lx + 15, py + 8.5, s.label, 7, false, 0.2); lx += 20 + measure(s.label, 7, false); }
      if (c.band?.label) { ops().push({ k: 'rect', x: lx, y: py + 2, w: 10, h: 7, gray: 0.88 }); text(lx + 13, py + 8.5, c.band.label, 7, false, 0.2); }
    }
    y += H + 4;
  };

  for (const [bi, b] of doc.blocks.entries()) {
    switch (b.t) {
      case 'chart': chart(b.chart); break;
      case 'pageBreak': newPage(); break;
      case 'h2': heading(b, doc.blocks[bi + 1]); break;
      case 'h3': heading(b); break;
      case 'p': para(b.text, S.body, false, b.muted ? 0.4 : 0.1); y += 2; break;
      case 'list': for (const it of b.items) { const lines = wrap(it, cw - 12, S.body, false, measure); need(S.body * LH); text(M.x + 2, y + S.body, '•', S.body); lines.forEach((l, n) => { need(S.body * LH); text(M.x + 12, y + S.body, l, S.body, false, 0.1); if (n < lines.length - 1) y += S.body * LH; }); y += S.body * LH + 1.5; } break;
      case 'kv': {
        const kw = Math.min(cw * 0.34, Math.max(...b.rows.map(([k]) => measure(k, S.body, true))) + 10);
        for (const [k, v] of b.rows) { const lines = wrap(v, cw - kw, S.body, false, measure); need(lines.length * S.body * LH); text(M.x, y + S.body, k, S.body, true, 0.3); lines.forEach((l, n) => text(M.x + kw, y + S.body + n * S.body * LH, l, S.body, false, 0.1)); y += lines.length * S.body * LH + 1; }
        break;
      }
      case 'table': table(b); break;
    }
    y += b.t === 'h2' || b.t === 'h3' ? 0 : GAP.block;
  }

  // running header, footer and page numbers (the total is known now)
  const total = pages.length;
  pages.forEach((p, i) => {
    if (i > 0) p.ops.push({ k: 'text', x: M.x, y: M.top - 8, text: clean(doc.runningTitle), size: S.small, bold: false, gray: 0.4 });
    p.ops.push({ k: 'line', x1: M.x, y1: H - M.bottom, x2: W - M.x, y2: H - M.bottom, w: 0.5, gray: 0.7 });
    p.ops.push({ k: 'text', x: M.x, y: H - M.bottom + 12, text: clean(doc.footer), size: S.small, bold: false, gray: 0.4 });
    const label = doc.pageLabel(i + 1, total);
    p.ops.push({ k: 'text', x: W - M.x - measure(label, S.small, false), y: H - M.bottom + 12, text: label, size: S.small, bold: false, gray: 0.4 });
  });
  return { w: W, h: H, pages };
}
