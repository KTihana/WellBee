import { useCallback, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FileDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, Segmented } from '../../components/ui';
import type { PdfLang } from './lang.ts';
import { emitPdf } from '../../lib/pdf/emit.ts';
import type { Laid, PdfDoc } from '../../lib/pdf/model.ts';
import { savePdf } from '../../lib/pdf/save.ts';
import { useToast } from '../../lib/log';
import { Sheet } from '../calendar/Sheet.tsx';
import { loadFonts } from './engine.ts';
import { PdfPreview } from './PdfPreview.tsx';
import './strings.ts';
import '../report/strings.ts';

interface Props { open: boolean; onClose: () => void; title: string; fileName: string; doc: PdfDoc; /** choices that change the document (period, what to include): the preview follows them live */ controls?: ReactNode; /** nothing to put in the file */ empty?: boolean; /** language of the file (Hrvatski | English) and its setter */ lang: PdfLang; onLang: (l: PdfLang) => void; /** optional Full | Short switch (the report) */ detail?: 'full' | 'short'; onDetail?: (d: 'full' | 'short') => void }

/**
 * Preview of a PDF made on this device, with one Download button. If making the file fails, the preview pages are printed instead
 * (the browser's print sheet can save them as a PDF). Nothing is uploaded anywhere.
 */
export function PdfSheet({ open, onClose, title, fileName, doc, controls, empty, lang, onLang, detail, onDetail }: Props) {
  const { t } = useTranslation();
  const [laid, setLaid] = useState<Laid | null>(null);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState<string[] | null>(null);
  const onLaid = useCallback((l: Laid | null) => setLaid(l), []);

  const download = async () => {
    if (!laid || busy) return;
    setBusy(true);
    try {
      const fonts = await loadFonts();
      await savePdf(await emitPdf(laid, fonts, { title: doc.title, lang: doc.lang }), fileName);
    } catch {
      useToast.getState().show(t('pdf.failed'));
      const imgs = [...document.querySelectorAll<HTMLCanvasElement>('.pdfprev__page')].map((c) => c.toDataURL('image/png'));
      setPrinting(imgs);
      setTimeout(() => { window.print(); setPrinting(null); }, 150);
    } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={onClose} labelledBy="pdf-sheet-title">
      <div className="sheet__body pdfsheet" data-testid="pdf-sheet">
        <div className="sheet__head">
          <h2 id="pdf-sheet-title" className="ui-card__title">{title}</h2>
          <CloseButton onClick={onClose} />
        </div>
        {controls}
        <div className="sheet__actions pdfsheet__actions">
          {detail && onDetail && <Segmented<'full' | 'short'> className="pdfsheet__lang" label={t('report.detail')} value={detail} onChange={onDetail} options={[{ value: 'full', label: t('report.full'), testId: 'pdf-detail-full' }, { value: 'short', label: t('report.short'), testId: 'pdf-detail-short' }]} />}
          <Segmented<PdfLang> className="pdfsheet__lang" label={t('report.language')} value={lang} onChange={onLang} options={[{ value: 'hr', label: 'Hrvatski', testId: 'pdf-lang-hr' }, { value: 'en', label: 'English', testId: 'pdf-lang-en' }]} />
          <Button type="button" variant="primary" className="sheet__save" disabled={!laid || busy || empty} onClick={() => { void download(); }} data-testid="pdf-download"><FileDown className="nav-icon" aria-hidden="true" />{t('pdf.download')}</Button>
        </div>
        {!empty && <PdfPreview doc={doc} onLaid={onLaid} />}
      </div>
      {printing && createPortal(<div className="pdf-print-root">{printing.map((src, i) => <img key={i} src={src} alt="" />)}</div>, document.body)}
    </Sheet>
  );
}
