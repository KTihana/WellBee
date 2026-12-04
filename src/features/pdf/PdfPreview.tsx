import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { drawPage } from '../../lib/pdf/draw.ts';
import { layout } from '../../lib/pdf/layout.ts';
import type { Laid, PdfDoc } from '../../lib/pdf/model.ts';
import { loadCanvasFonts, useFontSet } from './engine.ts';
import './strings.ts';

const SCALE = 2;

/** The document as pages on screen: the same layout the PDF file is written from (so what you see is what you download). Redraws live when `doc` changes. */
export function PdfPreview({ doc, onLaid }: { doc: PdfDoc; onLaid?: (l: Laid | null) => void }) {
  const { t } = useTranslation();
  const { fonts } = useFontSet();
  const laid = useMemo(() => (fonts ? layout(doc, fonts.measure) : null), [doc, fonts]);
  const refs = useRef<(HTMLCanvasElement | null)[]>([]);
  useEffect(() => { onLaid?.(laid); }, [laid, onLaid]);
  useEffect(() => {
    if (!laid || !fonts) return;
    let on = true;
    void loadCanvasFonts().then((fam) => {
      if (!on) return;
      laid.pages.forEach((p, i) => { const c = refs.current[i], ctx = c?.getContext('2d'); if (c && ctx) drawPage(ctx, p, laid, SCALE, fam, fonts.measure); });
    });
    return () => { on = false; };
  }, [laid, fonts]);
  if (!laid) return <p className="ui-muted" role="status">{t('pdf.loading')}</p>;
  return (
    <div className="pdfprev" role="img" aria-label={t('pdf.previewOf')} data-testid="pdf-preview" data-pages={laid.pages.length}>
      {laid.pages.map((_, i) => (
        <canvas key={`${laid.pages.length}-${i}`} ref={(el) => { refs.current[i] = el; }} className="pdfprev__page" width={Math.round(laid.w * SCALE)} height={Math.round(laid.h * SCALE)} />
      ))}
    </div>
  );
}
