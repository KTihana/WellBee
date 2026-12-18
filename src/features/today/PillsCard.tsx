import { useTranslation } from 'react-i18next';
import { useMemo, useState } from 'react';
import { Clock, Moon, Sunrise, Utensils } from 'lucide-react';
import { Button, Card, Disclosure, Tick } from '../../components/ui';
import { useSectionOn } from '../../lib/sections';
import { suppLabel } from '../../lib/supplements/names';
import { buildHourlySupplementPlan } from '../../lib/supplements/schedule';
import { setGroup, toggle } from '../supplements/actions';
import { useStack } from '../supplements/hooks';
import { SuppEditor } from '../supplements/SuppEditor';
import type { Editing } from '../supplements/SuppSheet';
import { doseLabel } from './doseLabel';
import '../supplements/strings';

const iconForHour = (hour: number) => (hour <= 8 ? Sunrise : hour >= 20 ? Moon : hour === 13 || hour === 14 ? Utensils : Clock);

/**
 * Today > Supplements: ALL her active supplements as one hourly "best plan" checklist,
 * separating competing minerals/meds (thyroid, iron, zinc, calcium, magnesium) by hour so they are never accidentally combined.
 * It is the same stack, the same completion records and the same actions (so counted stock goes down once and the two screens always agree).
 * Ran out, stopped and not-yet-owned items are not in the stack. Ticking never removes a row or changes the card's size. No supplements = no card. Hidden when Nutrition is off.
 */
export function PillsCard({ day }: { day?: string } = {}) { return useSectionOn('nutrition') ? <Pills day={day} /> : null; }

function Pills({ day }: { day?: string }) {
  const { t, i18n } = useTranslation();
  const { rows, products, done, total, date } = useStack(day);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [whyOpen, setWhyOpen] = useState(false);
  const { groups, hasSpacing } = useMemo(() => buildHourlySupplementPlan(rows), [rows]);
  if (!total) return null;
  const open = (id: string) => { const p = products.find((x) => x.records.some((r) => r.id === id)); if (p) setEditing({ mode: 'edit', p }); };
  return (
    <Card className="pills ui-stack" data-testid="pills">
      <div className="supp__head">
        <div className="ui-card__title">{t('supp.title')}</div>
        <span className="supp__count" data-testid="pills-progress">{t('supp.progress', { done, total })}</span>
      </div>
      {groups.map((g) => {
        const Icon = iconForHour(g.hour);
        const all = g.rows.every((r) => r.taken);
        const label = t(g.titleKey);
        return (
          <section key={g.hour} className="supp__group" data-testid={`pills-group-${g.hour}`}>
            <div className="supp__ghead">
              <div className="pills__ginfo">
                <h3 className="supp__gtitle">
                  <Icon className="nav-icon" aria-hidden="true" />
                  <span className="pills__time">{g.timeLabel}</span>
                  <span>{label}</span>
                </h3>
                {g.hintKey && <span className="pills__hint">{t(g.hintKey)}</span>}
              </div>
              <Button size="sm" className="supp__all" onClick={() => void setGroup(`${g.timeLabel} ${label}`, g.rows.map((r) => r.s), date, !all)} data-testid={all ? 'pills-undo-all' : 'pills-all'}>{all ? t('supp.undoAll') : t('supp.allTaken')}</Button>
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
      {hasSpacing && (
        <Disclosure label={t('supp.plan.whyLabel')} open={whyOpen} onToggle={() => setWhyOpen((v) => !v)} testId="pills-why">
          <p className="ui-muted pills__why">{t('supp.plan.whyBody')}</p>
        </Disclosure>
      )}
      <SuppEditor editing={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}
