import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pill, Plus, ScanBarcode, Search, Sparkles } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { RecReason } from '../dna/DnaReason.tsx';
import type { DnaRec } from '../../lib/dna/recommend.ts';
import { DEFAULT_STACK, DNA_SUGGESTION, GUIDE_EXTRAS, guideMatches, type Slot } from '../../lib/supplements/stack.ts';
import type { ListEntry } from '../../lib/dna/types.ts';
import { loadBatches, isSupplement } from '../pending/pending.ts';
import { addSuggestion, nameOf } from './actions.ts';
import type { Prefill } from './SuppSheet.tsx';
import '../scanner/strings.ts';
import './strings.ts';

const ProductScanSheet = lazy(() => import('../products/ProductScanSheet.tsx'));
const ProductPhotoScannerSheet = lazy(() => import('../scanner/ProductPhotoScannerSheet.tsx'));
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Add a supplement, the same flow as Add product: search the guide and DNA suggestions (one tap adds), scan a barcode, or "Add your own".
 * What she already has is not offered again.
 */
export default function AddSuppSheet({ open, onClose, owned, dnaSuggest, dnaRecs, dnaEarly, onOwn }: {
  open: boolean; onClose: () => void; owned: string[]; dnaSuggest: ListEntry[]; dnaRecs: DnaRec[]; dnaEarly: DnaRec[]; onOwn: (p: Prefill) => void;
}) {
  const [aiScan, setAiScan] = useState(false);
  return (
    <>
      <Sheet open={open && !aiScan} onClose={() => { if (!aiScan) onClose(); }} labelledBy="supp-add-title">
        <Flow onClose={onClose} owned={owned} dnaSuggest={dnaSuggest} dnaRecs={dnaRecs} dnaEarly={dnaEarly} onOwn={onOwn} onOpenAiScan={() => setAiScan(true)} />
      </Sheet>
      {aiScan && (
        <Suspense fallback={null}>
          <ProductPhotoScannerSheet
            open
            hintDomain="supplement"
            onClose={() => setAiScan(false)}
            onSaved={() => { setAiScan(false); onClose(); }}
          />
        </Suspense>
      )}
    </>
  );
}

function Flow({ onClose, owned, dnaSuggest, dnaRecs, dnaEarly, onOwn, onOpenAiScan }: { onClose: () => void; owned: string[]; dnaSuggest: ListEntry[]; dnaRecs: DnaRec[]; dnaEarly: DnaRec[]; onOwn: (p: Prefill) => void; onOpenAiScan: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const [q, setQ] = useState('');
  const [scanning, setScanning] = useState(false);
  const [why, setWhy] = useState(false);
  const has = (n: string) => owned.includes(n.toLowerCase());
  const guide = useMemo(() => [...DEFAULT_STACK, ...GUIDE_EXTRAS].filter((g) => !has(g.en) && !has(g.hr) && guideMatches(g, q)), [owned.join('|'), q]); // eslint-disable-line react-hooks/exhaustive-deps
  const dna = useMemo(() => {
    const seen = new Set<string>();
    return dnaSuggest.flatMap((e) => {
      const d = DNA_SUGGESTION[e.value];
      if (!d || seen.has(d.en) || has(d.en) || has(d.hr) || !norm(`${d.en} ${d.hr}`).includes(norm(q.trim()))) return [];
      seen.add(d.en);
      return [{ slug: e.value, ...d, name: d[lang] }];
    });
  }, [dnaSuggest, lang, owned.join('|'), q]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (o: { name: string; dose?: number; doseUnit?: string; slot: Slot; reason: string; pack?: number; priceId?: string; form?: string; scoopG?: number }) => { onClose(); void addSuggestion(o); };
  const scanned = async (r: { kind: 'found' | 'unknown'; code: string; product?: { name: string; brandName: string } }) => {
    setScanning(false); onClose();
    const hit = (await loadBatches().catch(() => [])).flatMap((b) => b.items).find((i) => isSupplement(i) && i.ean === r.code);
    if (hit && isSupplement(hit)) onOwn({ name: hit.name, brand: hit.brand, form: hit.form, barcode: r.code });
    else if (r.kind === 'found' && r.product) onOwn({ name: r.product.name, brand: r.product.brandName, barcode: r.code });
    else onOwn({ barcode: r.code });
  };
  return (
    <div className="sheet__body" data-testid="supp-addsheet">
      <div className="sheet__head">
        <h2 id="supp-add-title" className="ui-card__title">{t('supp.addSheet')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label htmlFor="supp-q" className="field__label">{t('supp.search')}</label>
        <input id="supp-q" className="ui-input field__input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('supp.search')} autoComplete="off" data-autofocus data-testid="supp-search" />
      </div>
      <div className="prod-quick">
        <Button onClick={() => setScanning(true)} data-testid="supp-scan"><ScanBarcode className="nav-icon" aria-hidden="true" />{t('supp.scan')}</Button>
        <Button onClick={onOpenAiScan} data-testid="supp-ai-photo"><Sparkles className="nav-icon" aria-hidden="true" />{t('scanner.btn')}</Button>
      </div>
      {guide.length > 0 && (
        <div className="supp__sugg" data-testid="supp-guide">
          <span className="supp__label">{t('supp.fromGuide')}</span>
          <div className="ui-chips">
            {guide.map((g) => <Chip key={g.key} onClick={() => pick({ name: nameOf(g, lang), dose: g.dose, doseUnit: g.doseUnit, slot: g.slot, reason: `guide:${g.key}`, pack: g.pack, priceId: g.priceId, form: g.form, scoopG: g.scoopG })} data-testid="supp-suggest"><Plus className="quick__plus" aria-hidden="true" />{nameOf(g, lang)}{g.dose > 0 ? ` ${g.dose} ${g.doseUnit}` : ''}</Chip>)}
          </div>
        </div>
      )}
      {dna.length > 0 && (
        <div className="supp__sugg" data-testid="supp-dna">
          <span className="supp__label">{t('supp.fromDna')}</span>
          <div className="ui-chips">
            {dna.map((d) => <Chip key={d.slug} onClick={() => pick({ name: d.name, slot: d.slot, reason: `dna:${d.slug}`, priceId: d.priceId })} data-testid="supp-suggest-dna"><Plus className="quick__plus" aria-hidden="true" />{d.name}</Chip>)}
          </div>
        </div>
      )}
      {q.trim() && guide.length + dna.length === 0 && <p className="ui-muted" data-testid="supp-nomatch"><Search className="nav-icon" aria-hidden="true" /> {t('supp.noMatch')}</p>}
      {!q.trim() && (dnaRecs.length > 0 || dnaEarly.length > 0) && (
        <div className="supp__sugg" data-testid="supp-dna-why">
          <Disclosure open={why} onToggle={() => setWhy(!why)} testId="supp-dna-why-toggle">{t('supp.why')}</Disclosure>
          {why && <div className="ui-stack"><RecReason recs={dnaRecs} /><RecReason recs={dnaEarly} early /></div>}
        </div>
      )}
      <div className="sheet__actions">
        <Button variant="primary" className="sheet__save" onClick={() => { onClose(); onOwn({ name: q.trim() || undefined }); }} data-testid="supp-add-own"><Pill className="nav-icon" aria-hidden="true" />{t('supp.addOwn')}</Button>
      </div>
      {scanning && <Suspense fallback={null}><ProductScanSheet kind="skin" online={false} onResult={(r) => void scanned(r)} onClose={() => setScanning(false)} /></Suspense>}
    </div>
  );
}
