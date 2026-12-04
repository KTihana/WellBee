import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react';
import { loadCatalog } from '../../lib/products/catalog.ts';
import { normName } from '../../lib/products/knowledge.ts';
import type { CatalogKind } from '../../lib/products/types.ts';
import './strings.ts';

/** The known ingredient names, most common first (from the bundled product lists). */
async function vocabulary(kind: CatalogKind): Promise<string[]> {
  const cat = await loadCatalog(kind);
  const n = new Map<string, number>();
  for (const p of cat.products) for (const i of p.inci) n.set(i, (n.get(i) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

/** Add ingredients one tap at a time: type a few letters, tap a suggestion, it becomes a pill (tap the X on a pill to take it off). No pasting. */
export function IngredientPicker({ kind, value, onChange }: { kind: CatalogKind; value: readonly string[]; onChange: (v: string[]) => void }) {
  const { t } = useTranslation();
  const [vocab, setVocab] = useState<string[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => { let on = true; void vocabulary(kind).then((v) => { if (on) setVocab(v); }).catch(() => undefined); return () => { on = false; }; }, [kind]);
  const have = useMemo(() => new Set(value.map(normName)), [value]);
  const hits = useMemo(() => {
    const n = normName(q);
    if (n.length < 2) return [];
    const starts = vocab.filter((v) => !have.has(normName(v)) && normName(v).startsWith(n));
    const inside = vocab.filter((v) => !have.has(normName(v)) && !normName(v).startsWith(n) && normName(v).includes(n));
    return [...starts, ...inside].slice(0, 6);
  }, [q, vocab, have]);
  const add = (name: string) => { if (!have.has(normName(name))) onChange([...value, name]); setQ(''); };
  const own = q.trim();
  return (
    <div className="prod-picker" data-testid="prod-picker">
      {value.length > 0 && (
        <ul className="prod-picker__pills" aria-label={t('prod.ingredients')}>
          {value.map((v) => (
            <li key={v} className="prod-picker__pill">
              <span>{v}</span>
              <button type="button" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={t('prod.removeIng', { name: v })}><X className="nav-icon" aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
      <input className="ui-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('prod.ingSearch')} aria-label={t('prod.ingSearch')} autoComplete="off" data-testid="prod-ing-search"
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (hits[0]) add(hits[0]); else if (own.length > 1) add(own); } }} />
      {(hits.length > 0 || own.length > 1) && (
        <ul className="prod-picker__hits" data-testid="prod-ing-hits">
          {hits.map((h) => <li key={h}><button type="button" className="prod-picker__hit" onClick={() => add(h)} data-testid="prod-ing-hit"><Plus className="nav-icon" aria-hidden="true" />{h}</button></li>)}
          {hits.length === 0 && <li><button type="button" className="prod-picker__hit" onClick={() => add(own)}><Plus className="nav-icon" aria-hidden="true" />{t('prod.ingAddOwn', { name: own })}</button></li>}
        </ul>
      )}
    </div>
  );
}
