import { arrowAdvance, arrowPoints, runsOf } from './fonts.ts';
import type { Laid, Measure, Page } from './model.ts';

/** Paint one laid-out page on a canvas (the in-app preview): the same pages, fonts and positions as the PDF. `fam` = the CSS font families for the two subsets. */
export function drawPage(ctx: CanvasRenderingContext2D, page: Page, laid: Laid, scale: number, fam: { latin: string; ext: string }, measure: Measure): void {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, laid.w, laid.h);
  const col = (g: number) => { const v = Math.round(g * 255); return `rgb(${v},${v},${v})`; };
  for (const op of page.ops) {
    if (op.k === 'rect') { ctx.fillStyle = col(op.gray); ctx.fillRect(op.x, op.y, op.w, op.h); }
    else if (op.k === 'line') { ctx.strokeStyle = col(op.gray); ctx.lineWidth = op.w; ctx.setLineDash(op.dash ? [op.dash, op.dash] : []); ctx.beginPath(); ctx.moveTo(op.x1, op.y1); ctx.lineTo(op.x2, op.y2); ctx.stroke(); }
    else {
      ctx.fillStyle = col(op.gray); ctx.textBaseline = 'alphabetic';
      let x = op.x;
      for (const r of runsOf(op.text)) {
        if (r.face === 'arrow') { for (const ch of r.text) { const pts = arrowPoints(ch, x, op.y, op.size); ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill(); x += arrowAdvance(ch, op.size); } continue; }
        ctx.font = `${op.bold ? 700 : 400} ${op.size}px ${r.face === 'latin' ? fam.latin : fam.ext}`; ctx.fillText(r.text, x, op.y); x += measure(r.text, op.size, op.bold); }
    }
  }
  ctx.restore();
}
