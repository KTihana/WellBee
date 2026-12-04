/**
 * Fonts for the PDF: Noto Sans (SIL OFL), bundled, two files per weight (the "latin" and "latin-ext" subsets, the latter has č ć š đ ž).
 * Nothing is fetched from the internet: the files are served by the app itself and cached by the browser. Text is split into runs by subset.
 */
import { PDFDocument, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { Measure } from './model.ts';

/** 'arrow' = ↑ ↓, which Noto Sans does not have: they are drawn as small vector arrows. */
export type Face = 'latin' | 'ext' | 'arrow';
export type FontKey = `${'latin' | 'ext'}-${'r' | 'b'}`;
export type FontBytes = Record<FontKey, Uint8Array | ArrayBuffer>;
export const FONT_KEYS: FontKey[] = ['latin-r', 'latin-b', 'ext-r', 'ext-b'];

/** Code points the "latin" subset covers (see @fontsource/noto-sans unicode-range); everything else is taken from "latin-ext". */
export function faceOf(cp: number): Face {
  if (cp === 0x2191 || cp === 0x2193 || cp === 0x2192) return 'arrow';
  if (cp < 0x100 || cp === 0x131 || cp === 0x152 || cp === 0x153 || cp === 0x2bb || cp === 0x2bc || cp === 0x2c6 || cp === 0x2da || cp === 0x2dc
    || (cp >= 0x2000 && cp <= 0x206f) || cp === 0x20ac || cp === 0x2122 || cp === 0x2212 || cp === 0x2215) return 'latin';
  return 'ext';
}
/** An arrow as a polygon in a box `ARROW_W` x `ARROW_H` (times the font size) standing on the baseline. */
export const ARROW_W = 0.55, ARROW_H = 0.7;
/** Advance width of one arrow character (→ is wider than ↑ ↓). */
export const arrowAdvance = (ch: string, size: number): number => ((ch === '→' ? 0.7 : ARROW_W) + 0.2) * size;
export function arrowPoints(ch: string, x: number, baseline: number, size: number): [number, number][] {
  const u: [number, number][] = [[0.5, 0], [1, 0.45], [0.68, 0.45], [0.68, 1], [0.32, 1], [0.32, 0.45], [0, 0.45]];
  if (ch === '→') { const w = 0.7 * size, h = 0.55 * size, top = baseline - 0.62 * size; return u.map(([a, b]) => [x + (1 - b) * w, top + a * h]); }
  const w = ARROW_W * size, h = ARROW_H * size, top = baseline - h;
  return u.map(([a, b]) => [x + a * w, top + (ch === '↑' ? b : 1 - b) * h]);
}
export interface Run { face: Face; text: string }
export function runsOf(text: string): Run[] {
  const runs: Run[] = [];
  for (const ch of text) {
    const face = faceOf(ch.codePointAt(0)!);
    const last = runs[runs.length - 1];
    if (last && last.face === face) last.text += ch; else runs.push({ face, text: ch });
  }
  return runs;
}

/** Default loader (browser): the font files as URLs from the bundle. Loaded on first use only. */
export async function loadFontBytes(): Promise<FontBytes> {
  const urls = await import('./fontUrls.ts');
  const out = {} as FontBytes;
  await Promise.all(FONT_KEYS.map(async (k) => { const r = await fetch(urls.default[k]); if (!r.ok) throw new Error(`font ${k}`); out[k] = await r.arrayBuffer(); }));
  return out;
}

export interface FontSet { measure: Measure; bytes: FontBytes }
/** Measuring set: a throw-away document with the four fonts embedded (widths come from the real glyphs). */
export async function makeFontSet(bytes: FontBytes): Promise<FontSet> {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const f = {} as Record<FontKey, PDFFont>;
  for (const k of FONT_KEYS) f[k] = await doc.embedFont(bytes[k], { subset: false });
  const cache = new Map<string, number>();
  const measure: Measure = (text, size, bold) => {
    const key = `${bold ? 'b' : 'r'}${size}|${text}`;
    let w = cache.get(key);
    if (w === undefined) { w = runsOf(text).reduce((a, r) => a + (r.face === 'arrow' ? [...r.text].reduce((s, ch) => s + arrowAdvance(ch, size), 0) : f[`${r.face}-${bold ? 'b' : 'r'}` as FontKey].widthOfTextAtSize(r.text, size)), 0); cache.set(key, w); }
    return w;
  };
  return { measure, bytes };
}
