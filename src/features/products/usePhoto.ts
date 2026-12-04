import { useCallback, useRef, useState } from 'react';
import { loadCatalog } from '../../lib/products/catalog.ts';
import { buildVocabulary, parseInciText } from '../../lib/products/inci.ts';
import type { CatalogKind } from '../../lib/products/types.ts';

export type PhotoState = 'idle' | 'reading' | 'fail-read' | 'fail-load' | 'empty';

/**
 * Photo of an ingredient list -> clean ingredient names, all on this device (tesseract.js is loaded the first time). `pick(file)` runs it;
 * the result goes to `onList`. The text is never shown as an editable box: it becomes the product's ingredient list.
 */
export function usePhoto(kind: CatalogKind, onList: (ingredients: string[]) => void) {
  const [state, setState] = useState<PhotoState>('idle');
  const [progress, setProgress] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const pick = useCallback(async (file: File) => {
    setState('reading'); setProgress(0);
    try {
      const { readText, OcrError } = await import('../../lib/products/ocr.ts').then((m) => ({ readText: m.readText, OcrError: m.OcrError }));
      const [text, cat] = await Promise.all([readText(file, setProgress).catch((e: unknown) => { throw e instanceof OcrError ? e : new OcrError('read'); }), loadCatalog(kind).catch(() => null)]);
      const vocab = cat ? buildVocabulary(cat.products.map((p) => p.inci)) : undefined;
      const names = parseInciText(text, vocab).map((x) => x.name);
      if (names.length < 3) { setState('empty'); return; }
      setState('idle'); onList(names);
    } catch (e) { setState((e as { reason?: string }).reason === 'load' ? 'fail-load' : 'fail-read'); }
  }, [kind, onList]);
  return { state, progress, input, pick, open: () => input.current?.click() };
}
