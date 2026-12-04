import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Moon, Sunrise, Utensils } from 'lucide-react';
import { Button, Card, Tick } from '../../components/ui';
import { useSectionOn } from '../../lib/sections';
import { suppLabel } from '../../lib/supplements/names';
import { setGroup, toggle } from '../supplements/actions';
import { useStack } from '../supplements/hooks';
import { SuppEditor } from '../supplements/SuppEditor';
import type { Editing } from '../supplements/SuppSheet';
import { doseLabel } from './doseLabel';
import '../supplements/strings';

const SLOT_ICON = { morning: Sunrise, food: Utensils, evening: Moon } as const;

/**
 * Today > Supplements: ALL her active supplements as one checklist, grouped like Nutrition > Supplements (morning, with food, evening), each group with "All taken".
 * It is the same stack, the same completion records and the same actions (so counted stock goes down once and the two screens always agree).
 * Ran out, stopped and not-yet-owned items are not in the stack. Ticking never removes a row or changes the card's size. No supplements = no card. Hidden when Nutrition is off.
 */
export function PillsCard({ day }: { day?: string } = {}) { return useSectionOn('nutrition') ? <Pills day={day} /> : null; }

function Pills({ day }: { day?: string }) {
  const { t, i18n } = useTranslation();
  const { groups, products, done, total, date } = useStack(day);
  const [editing, setEditing] = useState<Editing | null>(null);
  if (!total) return null;
  const open = (id: string) => { const p = products.find((x) => x.records.some((r) => r.id === id)); if (p) setEditing({ mode: 'edit', p }); };
  return (
    <Card className="pills ui-stack" data-testid="pills">
      <div className="supp__head">
        <div className="ui-card__title">{t('supp.title')}</div>
        <span className="supp__count" data-testid="pills-progress">{t('supp.progress', { done, total })}</span>
      </div>
      {groups.map((g) => {
        const Icon = SLOT_ICON[g.slot];
        const all = g.rows.every((r) => r.taken);
        const label = t(`supp.${g.slot}`);
        return (
          <section key={g.slot} className="supp__group" data-testid={`pills-group-${g.slot}`}>
            <div className="supp__ghead">
              <h3 className="supp__gtitle"><Icon className="nav-icon" aria-hidden="true" />{label}</h3>
              <Button size="sm" className="supp__all" onClick={() => void setGroup(label, g.rows.map((r) => r.s), date, !all)} data-testid={all ? 'pills-undo-all' : 'pills-all'}>{all ? t('supp.undoAll') : t('supp.allTaken')}</Button>
            </div>
            <div className="pills__list">
              {g.rows.map((r) => {
                const id = `pill-${r.s.id}`, dose = doseLabel(r.s, i18n.language);
                const extra = r.s.reason && !/^(guide:|dna:|self$)/i.test(r.s.reason) ? r.s.reason : '';
                const pillHint = [dose, extra].filter(Boolean).join(' · ');
                return (
                  <div className="pills__row" key={r.s.id} data-testid="pill" data-taken={r.taken ? '1' : '0'}>
                    <Tick id={id} label={t('supp.taken', { name: suppLabel(r.s.name) })} checked={r.taken} onChange={() => void toggle(r.s, date)} data-testid="pill-tick" />
                    <button type="button" className="pills__open" onClick={() => open(r.s.id)} aria-label={t('supp.open', { name: suppLabel(r.s.name) })} data-testid="pill-open"><span className="pills__name">{suppLabel(r.s.name)}</span>{pillHint && <span className="pills__dose">{pillHint}</span>}</button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <SuppEditor editing={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}
