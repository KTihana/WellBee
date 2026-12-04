import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { FONT_KEYS, arrowAdvance, arrowPoints, runsOf, type FontBytes, type FontKey, type FontSet } from './fonts.ts';
import type { Laid } from './model.ts';

/** The pages as a real PDF (A4, text stays text, fonts embedded and subset). Made on the device; nothing leaves it. */
export async function emitPdf(laid: Laid, fonts: FontSet, meta: { title: string; lang: string }): Promise<Uint8Array> {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  doc.setTitle(meta.title); doc.setProducer('WellBee'); doc.setCreator('WellBee'); doc.setLanguage(meta.lang); doc.setCreationDate(new Date()); doc.setModificationDate(new Date());
  const f = {} as Record<FontKey, PDFFont>;
  for (const k of FONT_KEYS) f[k] = await doc.embedFont((fonts.bytes as FontBytes)[k], { subset: true });
  for (const p of laid.pages) {
    const page = doc.addPage([laid.w, laid.h]);
    for (const op of p.ops) {
      const g = 'gray' in op ? op.gray : 0, c = rgb(g, g, g);
      if (op.k === 'rect') page.drawRectangle({ x: op.x, y: laid.h - op.y - op.h, width: op.w, height: op.h, color: c });
      else if (op.k === 'line') page.drawLine({ start: { x: op.x1, y: laid.h - op.y1 }, end: { x: op.x2, y: laid.h - op.y2 }, thickness: op.w, color: c, ...(op.dash ? { dashArray: [op.dash, op.dash] } : {}) });
      else {
        let x = op.x;
        for (const r of runsOf(op.text)) {
          if (r.face === 'arrow') {
            for (const ch of r.text) { const pts = arrowPoints(ch, x, op.y, op.size); const top = Math.min(...pts.map((p) => p[1])); page.drawSvgPath(`M ${pts.map(([a, b]) => `${(a - x).toFixed(2)} ${(b - top).toFixed(2)}`).join(' L ')} Z`, { x, y: laid.h - top, color: c, borderWidth: 0 }); x += arrowAdvance(ch, op.size); }
            continue;
          }
          const font = f[`${r.face}-${op.bold ? 'b' : 'r'}` as FontKey]; page.drawText(r.text, { x, y: laid.h - op.y, size: op.size, font, color: c }); x += font.widthOfTextAtSize(r.text, op.size); }
      }
    }
  }
  return doc.save();
}
