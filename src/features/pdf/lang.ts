import { useCallback, useMemo, useState } from 'react';
import i18n from '../../i18n';
import { useTranslation } from 'react-i18next';

export type PdfLang = 'hr' | 'en';
const KEY = 'wellbee.pdf.lang';

/** The language of the PDF file: Hrvatski or English. Defaults to the app language; her choice is remembered on this device. Applies to every PDF. */
export function usePdfLang(): { lang: PdfLang; setLang: (l: PdfLang) => void; t: ReturnType<typeof i18n.getFixedT> } {
  const { i18n: app } = useTranslation();
  const [chosen, setChosen] = useState<PdfLang | null>(() => { try { const v = localStorage.getItem(KEY); return v === 'hr' || v === 'en' ? v : null; } catch { return null; } });
  const lang: PdfLang = chosen ?? (app.language === 'hr' ? 'hr' : 'en');
  const setLang = useCallback((l: PdfLang) => { setChosen(l); try { localStorage.setItem(KEY, l); } catch { /* not remembered */ } }, []);
  const t = useMemo(() => i18n.getFixedT(lang), [lang]);
  return { lang, setLang, t };
}
