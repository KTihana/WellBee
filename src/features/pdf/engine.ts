import { useEffect, useState } from 'react';
import { loadFontBytes, makeFontSet, type FontSet } from '../../lib/pdf/fonts.ts';

let fonts: Promise<FontSet> | null = null;
/** The fonts and widths, loaded once on first use (the PDF code and fonts are not part of the first page load). */
export const loadFonts = (): Promise<FontSet> => (fonts ??= loadFontBytes().then(makeFontSet).catch((e: unknown) => { fonts = null; throw e; }));

export function useFontSet(): { fonts: FontSet | null; failed: boolean } {
  const [f, setF] = useState<FontSet | null>(null); const [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; loadFonts().then((x) => { if (on) setF(x); }, () => { if (on) setFailed(true); }); return () => { on = false; }; }, []);
  return { fonts: f, failed };
}

/** CSS font families for the preview canvas (the same woff files the PDF embeds), registered once. */
let famP: Promise<{ latin: string; ext: string }> | null = null;
export function loadCanvasFonts(): Promise<{ latin: string; ext: string }> {
  famP ??= (async () => {
    const urls = (await import('../../lib/pdf/fontUrls.ts')).default;
    const defs: [string, string, string][] = [['WB PDF Latin', '400', urls['latin-r']], ['WB PDF Latin', '700', urls['latin-b']], ['WB PDF Ext', '400', urls['ext-r']], ['WB PDF Ext', '700', urls['ext-b']]];
    await Promise.all(defs.map(async ([family, weight, url]) => { const ff = new FontFace(family, `url(${url})`, { weight }); await ff.load(); document.fonts.add(ff); }));
    return { latin: '"WB PDF Latin"', ext: '"WB PDF Ext"' };
  })().catch((e: unknown) => { famP = null; throw e; });
  return famP;
}
