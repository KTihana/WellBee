import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclosure } from '../../components/ui';

/** A bilingual leaf of the guide files: `{ en, hr }` (or a plain string). */
export type L = string | { en: string; hr?: string };
export const loc = (x: L | undefined, lang: string): string => (x === undefined ? '' : typeof x === 'string' ? x : (lang === 'hr' ? x.hr : undefined) ?? x.en);
export interface Evidence { claim: L; strength?: string; source?: { title?: string; url?: string; year?: number } }

/** Numbered rows (compact). */
export function Steps({ items }: { items: L[] }) {
  const { i18n } = useTranslation();
  return <ol className="rt-guide__steps">{items.map((s, i) => <li key={i} className="rt-guide__step"><span className="rt-guide__n" aria-hidden="true">{i + 1}</span><span>{loc(s, i18n.language)}</span></li>)}</ol>;
}
/** A folded section: the title is the disclosure, the content shows when opened (one tap). */
export function Fold({ title, children, testId, open: start = false }: { title: string; children: ReactNode; testId?: string; open?: boolean }) {
  const [open, setOpen] = useState(start);
  return <section className="rt-guide__fold" data-testid={testId}><Disclosure open={open} onToggle={() => setOpen(!open)}>{title}</Disclosure>{open && <div className="rt-guide__safe">{children}</div>}</section>;
}
/** A titled bullet list, folded. */
export function Block({ title, items, testId }: { title: string; items: L[]; testId?: string }) {
  const { i18n } = useTranslation();
  if (!items.length) return null;
  return <Fold title={title} testId={testId}><ul className="rt-guide__list">{items.map((s, i) => <li key={i}>{loc(s, i18n.language)}</li>)}</ul></Fold>;
}
/** "Why?": the evidence claims with their sources, behind a disclosure. */
export function Why({ evidence, testId }: { evidence: Evidence[]; testId: string }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!evidence.length) return null;
  return (
    <section className="rt-guide__fold">
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId={testId}>{t('skin.clash.why')}</Disclosure>
      {open && <ul className="rt-guide__evidence">{evidence.map((e, i) => (
        <li key={i} className="rt-guide__src">{loc(e.claim, i18n.language)}{e.source?.title ? <> <a href={e.source.url} target="_blank" rel="noreferrer noopener" lang="en" data-i18n-skip>{e.source.title}{e.source.year ? ` (${e.source.year})` : ''}</a></> : null}</li>
      ))}</ul>}
    </section>
  );
}
export const Row = ({ children }: { children: ReactNode }) => <li className="rt-guide__row">{children}</li>;
