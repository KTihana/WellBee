import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Disclosure } from '../../components/ui';
import { addSuggestedToList } from './forYouActions.ts';
import { useForYou } from './useForYou.ts';
import './forYouStrings.ts';

/**
 * "Suggested for you (N)": the one place the app says what to buy, at the top of the shopping list. Collapsed until opened; nothing at all when nothing is missing.
 * Each row: a type sentence, a dose or a product that fits, Why? (reasons and sources, folded), Add to list and Not for me.
 */
export function SuggestedForYou({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const { t } = useTranslation();
  const { items, hide } = useForYou();
  const [open, setOpen] = useState(defaultOpen);
  const [why, setWhy] = useState<string | null>(null);
  if (items.length === 0) return null;
  return (
    <section className="foryou" data-testid="foryou">
      <Disclosure open={open} onToggle={() => setOpen(!open)} className="foryou__toggle" testId="foryou-toggle">{t('forYou.title', { count: items.length })}</Disclosure>
      {open && (
        <div className="foryou__list" data-testid="foryou-list">
          {items.map((s) => {
            const k = `${s.section}:${s.id}`;
            return (
              <div key={k} className="sug" data-testid="foryou-item" data-id={s.id}>
                <p className="sug__line">{s.title}</p>
                {s.sub && <p className="ui-muted foryou__sub">{s.sub}</p>}
                {s.match && <p className="ui-muted foryou__sub" data-testid="foryou-match">{t('forYou.eg', { name: s.match.label })}</p>}
                <div className="sug__foot">
                  <Disclosure open={why === k} onToggle={() => setWhy(why === k ? null : k)} testId="foryou-why">{t('forYou.why')}</Disclosure>
                  <div className="foryou__acts">
                    <button type="button" className="ui-link" onClick={() => hide(s)} data-testid="foryou-hide">{t('forYou.notForMe')}</button>
                    {s.entry && <Button size="sm" onClick={() => void addSuggestedToList(s)} data-testid="foryou-add"><Plus className="nav-icon" aria-hidden="true" />{t('forYou.add')}</Button>}
                  </div>
                </div>
                {why === k && (
                  <div className="ui-muted prod-note foryou__why" data-testid="foryou-reasons">
                    {s.reasons.map((r) => <p key={r}>{r}</p>)}
                    <p>{s.sources.map((r, i) => <span key={r.url}>{i > 0 && ' · '}<a href={r.url} target="_blank" rel="noopener noreferrer">{r.label}</a></span>)}</p>
                  </div>
                )}
              </div>
            );
          })}
          <p className="ui-muted foryou__foot" data-testid="foryou-footer">{t('forYou.footer')}</p>
        </div>
      )}
    </section>
  );
}
