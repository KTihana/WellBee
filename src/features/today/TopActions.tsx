import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure, TickMark } from '../../components/ui';
import { DNA_SUGGESTION } from '../../lib/supplements/stack.ts';
import { suppLabel } from '../../lib/supplements/names.ts';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { RecReason } from '../dna/DnaReason.tsx';
import { addSuggestion } from '../supplements/actions.ts';
import { useStack } from '../supplements/hooks.ts';
import { useLog } from '../../lib/log';
import { dueState, nextDueFor } from '../../lib/checkups.ts';
import { checkupName, doneToday } from '../labs/actions.ts';
import { dayKey } from '../water/water.ts';
import { topThree, type Candidate } from './topActionsLogic.ts';
import './strings.ts';

/**
 * Today's top actions: what Today does not already show. The plan, pills and water are their own cards here, so they are not repeated;
 * what is left is what her DNA suggests (strong or moderate evidence only), e.g. a supplement she does not take yet, one tap to add it
 * (with the usual Undo toast). The list is fixed at the first tap, so an added one stays in its place as a ticked row and the card never
 * changes size. Nothing to suggest, no card; no DNA, no card.
 */
export function TopActions({ day }: { day?: string } = {}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const todayKey = day ?? dayKey();
  const stack = useStack(todayKey);
  const recs = useDnaRecs('supplements');
  const have = useMemo(() => stack.rows.flatMap((r) => [r.s.name, suppLabel(r.s.name)]), [stack.rows]);
  const suggest = useMemo(() => recs.defaults.filter((r) => r.target === 'supplements.suggest' && DNA_SUGGESTION[String(r.value)])
    .map((r) => ({ slug: String(r.value), name: DNA_SUGGESTION[String(r.value)]![lang] })), [recs.defaults, lang]);
  const checkups = useLog('checkups');
  const due = useMemo(() => checkups.items.filter((c) => dueState(c.nextDue ?? nextDueFor(c, todayKey), todayKey).kind === 'now')
    .map((c) => ({ id: c.id, name: checkupName(c), nextDue: c.nextDue ?? nextDueFor(c, todayKey) })), [checkups.items, todayKey]);
  const live = topThree(stack.loading ? [] : suggest, have, due); // not before the stack is known: a supplement she already takes must not be offered
  const [frozen, setFrozen] = useState<{ day: string; list: Candidate[] } | null>(null);
  const today = todayKey;
  const list = frozen && frozen.day === today ? frozen.list : live;
  const [open, setOpen] = useState<string | null>(null);
  if (list.length === 0) return null;

  const isDone = (c: Candidate) => c.kind === 'checkup' ? checkups.items.find((x) => x.id === c.ref)?.lastDate === todayKey : have.some((n) => n.trim().toLowerCase() === c.name.trim().toLowerCase());
  const run = (c: Candidate) => {
    if (isDone(c)) return;
    if (!frozen || frozen.day !== today) setFrozen({ day: today, list: live });
    if (c.kind === 'checkup') { const x = checkups.items.find((k) => k.id === c.ref); if (x) void doneToday(x, todayKey); return; }
    const d = DNA_SUGGESTION[c.slug]!;
    void addSuggestion({ name: c.name, slot: d.slot, reason: `dna:${c.slug}`, priceId: d.priceId });
  };

  return (
    <Card className="top-actions" data-testid="top-actions">
      <div className="ui-card__title">{t('today.actions.title')}</div>
      <ul className="top-actions__list">
        {list.map((c) => {
          const done = isDone(c);
          return (
            <li key={c.id} className="top-actions__row" data-testid="top-action">
              <div className="top-actions__main">
                <button type="button" className="plan__row" aria-pressed={done} data-done={done || undefined} onClick={() => run(c)} data-testid="top-action-tick">
                  <span className="cal-occ__tick"><TickMark /></span>
                  <span className="plan__title">{c.kind === 'checkup' ? t('today.actions.checkup', { name: c.name }) : t('today.actions.addSupp', { name: c.name })}</span>
                </button>
                <Disclosure open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)}>{t('today.actions.why')}</Disclosure>
              </div>
              {open === c.id && <div className="top-actions__why">{c.kind === 'checkup' ? <p className="ui-muted">{t('today.actions.whyCheckup', { date: c.due })}</p> : <RecReason recs={recs.defaults.filter((r) => String(r.value) === c.slug)} />}</div>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
