import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dna, Moon, Sunrise, TriangleAlert, Stethoscope, Utensils } from 'lucide-react';
import { Button, Card, DaySwitcher, Tick, SortableStack } from '../../components/ui';
import { Shelf, type ShelfRow } from '../routine/Shelf.tsx';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { type Slot } from '../../lib/supplements/stack.ts';
import { doseLabel } from '../today/doseLabel.ts';
import { doseSummary } from '../../lib/supplements/shelf.ts';
import { suppLabel } from '../../lib/supplements/names.ts';
import { fullName } from '../products/draft.ts';
import { refill, removeProduct, saveProduct, setGroup, toggle } from './actions.ts';
import { useStack, type Row, type ShelfProduct } from './hooks.ts';
import { useLog } from '../../lib/log';
import { inferTeaMeta } from '../../lib/teas/catalog.ts';
import { isHighTanninTea, isTeaFoodEntry, teaVitaminNotes } from '../../lib/teas/interactions.ts';
import { dayKey } from '../water/water.ts';
import SuppSheet, { type Editing, type Prefill } from './SuppSheet.tsx';
import AddSuppSheet from './AddSuppSheet.tsx';
import '../teas/strings.ts';
import './strings.ts';

const SLOT_ICON = { morning: Sunrise, food: Utensils, evening: Moon } as const;

/** One tick of today's checklist: round tick, name and dose. Stock, flags and editing live on the shelf (one place each). */
function ItemRow({ r, date, onOpen }: { r: Row; date: string; onOpen: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const id = `supp-${r.s.id}`;
  const dose = doseLabel(r.s, i18n.language);
  const note = r.s.reason && !/^(guide:|dna:|self$)/i.test(r.s.reason) ? r.s.reason : '';
  const sub = [dose, note].filter(Boolean).join(' · ');
  return (
    <li className="supp-row" data-testid="supp-row" data-taken={r.taken ? '1' : '0'} data-low={r.low ? '1' : '0'}>
      <Tick id={id} label={t('supp.taken', { name: suppLabel(r.s.name) })} checked={r.taken} onChange={() => void toggle(r.s, date)} data-testid="supp-tick" />
      <button type="button" className="supp-row__open" onClick={() => onOpen(r.s.id)} aria-label={t('supp.open', { name: suppLabel(r.s.name) })} data-testid="supp-row-open">
        <span className="supp-row__name">{suppLabel(r.s.name)}</span>
        {sub && <span className="supp-row__sub"><span>{sub}</span></span>}
      </button>
    </li>
  );
}

/** The shelf row's second line: amount, times of day, what is left (a gentle mark when low) and flags. */
function ShelfSub({ p }: { p: ShelfProduct }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const dose = doseSummary(p, lang);
  const when = p.slots.map((x) => t(`supp.${x}`)).join(' + ');
  const date = p.expiry ? new Date(`${p.expiry.on}T12:00:00`).toLocaleDateString(lang === 'hr' ? 'hr-HR' : 'en-GB', { month: 'short', year: 'numeric' }) : '';
  return (
    <>
      <span>{[dose, when].filter(Boolean).join(' \u00b7 ')}</span>
      {p.stock && (p.low
        ? <span className="fresh fresh--soon" data-testid="supp-low"><TriangleAlert className="nav-icon" aria-hidden="true" />{t(p.stock.unit === 'g' ? 'supp.leftG' : 'supp.left', { count: p.stock.quantity })}</span>
        : <span data-testid="supp-left">{t(p.stock.unit === 'g' ? 'supp.leftG' : 'supp.left', { count: p.stock.quantity })}</span>)}
      {p.expiry && (p.expiry.past || p.expiry.soon) && <span className={`fresh ${p.expiry.past ? 'fresh--today' : 'fresh--soon'}`} data-testid="supp-expiry"><TriangleAlert className="nav-icon" aria-hidden="true" />{t(p.expiry.past ? 'supp.pastDate' : 'supp.bestBy', { date })}</span>}
      {p.avoid ? <span className="fresh" data-testid="supp-avoid"><Dna className="nav-icon" aria-hidden="true" />{t('supp.askDna')}</span>
        : p.preg === 'flag' && <span className="fresh" data-testid="supp-preg"><Stethoscope className="nav-icon" aria-hidden="true" />{t('supp.ask')}</span>}
    </>
  );
}

/** `?day=YYYY-MM-DD` in the hash route, or null. */
function dayFromLink(): string | null { const d = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('day'); return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; }

const suppDayStore = { day: null as string | null, today: null as string | null };
function useSelectedSuppDay(today: string): [string, (next: string) => void] {
  const [day, setDayState] = useState(() => {
    const linked = dayFromLink();
    if (linked && linked <= today) { suppDayStore.day = linked; suppDayStore.today = today; return linked; }
    if (suppDayStore.today === today && suppDayStore.day && suppDayStore.day <= today) return suppDayStore.day;
    suppDayStore.day = today; suppDayStore.today = today;
    return today;
  });
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      if (day === prevToday.current || day > today) { setDayState(today); suppDayStore.day = today; }
      suppDayStore.today = today;
      prevToday.current = today;
    }
  }, [today, day]);
  const setDay = (next: string) => {
    const clamped = next > today ? today : next;
    suppDayStore.day = clamped; suppDayStore.today = today;
    setDayState(clamped);
  };
  return [day, setDay];
}

export default function SupplementsPage() {
  const { t, i18n } = useTranslation();
  const today = dayKey();
  const [day, setDay] = useSelectedSuppDay(today);
  const { products, rows: stackRows, groups, done, total, date, suggest, loading } = useStack(day);
  const foodForDay = useLog('foodLog', { date: day });
  const invAll = useLog('inventory');
  const teaTimingAlert = useMemo(() => {
    const activeSupps = stackRows.map((r) => r.s);
    if (!activeSupps.length) return null;
    const teaShelfById = new Map(invAll.items.filter((i) => i.kind === 'tea').map((i) => [i.id, i]));
    const brewedTanninNames: string[] = [];
    const affectedSupps = new Set<string>();
    for (const f of foodForDay.items) {
      if (!isTeaFoodEntry(f)) continue;
      const linkedId = f.portionLabel?.startsWith('tea:') ? f.portionLabel.slice(4) : undefined;
      const linked = linkedId ? teaShelfById.get(linkedId) : undefined;
      const teaObj = linked ?? { name: f.name, tea: inferTeaMeta(f.name) };
      if (!isHighTanninTea(teaObj.name, teaObj.tea)) continue;
      const notes = teaVitaminNotes(teaObj, activeSupps).filter((n) => n.severity === 'space');
      if (notes.length) {
        brewedTanninNames.push(linked?.name ?? f.name);
        for (const n of notes) for (const s of n.supplements) affectedSupps.add(s);
      }
    }
    if (!brewedTanninNames.length || !affectedSupps.size) return null;
    return {
      teas: [...new Set(brewedTanninNames)].slice(0, 3).join(', '),
      supps: [...affectedSupps].join(', '),
    };
  }, [foodForDay.items, invAll.items, stackRows]);
  const profile = useDnaTargetProfile();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [adding, setAdding] = useState(false);
  const recs = useDnaRecs('supplements');
  const dnaRecs = recs.defaults.filter((r) => r.target === 'supplements.suggest' || r.target === 'supplements.avoid');
  const dnaEarly = recs.early.filter((r) => r.target === 'supplements.suggest' || r.target === 'supplements.avoid');
  const owned = products.flatMap((p) => [p.name.toLowerCase(), suppLabel(p.name).toLowerCase()]);
  const rows: ShelfRow[] = products.map((p) => {
    const label = fullName(suppLabel(p.name), p.brand);
    return { id: p.key, name: label, type: p.form ?? 'supplement', editLabel: t('supp.open', { name: label }), sub: <ShelfSub p={p} /> };
  });
  const open = (key: string) => { const p = products.find((x) => x.key === key); if (p) setEditing({ mode: 'edit', p }); };

  const openRec = (id: string) => { const p = products.find((x) => x.records.some((r) => r.id === id)); if (p) setEditing({ mode: 'edit', p }); };

  return (
    <>
      <DaySwitcher day={day} today={today} onChange={setDay} data-testid="supp-day" />
      <SortableStack pageId="supplements" testId="supplements" className="supp" items={[
        ...(loading || total > 0 ? [{ id: 'stack', node: (
        <Card className="ui-stack" data-slot="1" data-testid="supp-stack">
          <div className="supp__head">
            <div className="ui-card__title">{t('supp.title')}</div>
            {total > 0 && <span className="supp__count" data-testid="supp-progress">{t('supp.progress', { done, total })}</span>}
          </div>
          {teaTimingAlert && (
            <div className="tea-supp-banner" data-testid="supp-tea-banner">
              <TriangleAlert className="nav-icon" aria-hidden="true" />
              <span>{t('tea.suppBanner', { names: teaTimingAlert.teas, supps: teaTimingAlert.supps })}</span>
            </div>
          )}
          {groups.map((g) => {
            const Icon = SLOT_ICON[g.slot as Slot];
            const all = g.rows.every((r) => r.taken);
            const label = t(`supp.${g.slot}`);
            return (
              <section key={g.slot} className="supp__group" data-testid={`supp-group-${g.slot}`}>
                <div className="supp__ghead">
                  <h3 className="supp__gtitle"><Icon className="nav-icon" aria-hidden="true" />{label}</h3>
                  <Button size="sm" className="supp__all" onClick={() => void setGroup(label, g.rows.map((r) => r.s), date, !all)} data-testid={all ? 'supp-undo-all' : 'supp-all'}>{all ? t('supp.undoAll') : t('supp.allTaken')}</Button>
                </div>
                <ul className="supp__list">{g.rows.map((r) => <ItemRow key={r.s.id} r={r} date={date} onOpen={openRec} />)}</ul>
              </section>
            );
          })}
        </Card>
        ) }] : []),
        { id: 'add', node: (
        <Shelf prefix="supp" title={t('supp.shelfTitle')} rows={rows} loading={loading} emptyText={t('supp.shelfEmpty')} addLabel={t('supp.addSupp')} buyLabel={t('supp.newPack')}
          onAdd={() => setAdding(true)} onEdit={open} onBuy={() => undefined} onRemove={(key) => { const p = products.find((x) => x.key === key); if (p) void removeProduct(p.records); }} />
        ) },
      ]} />

      <AddSuppSheet open={adding} onClose={() => setAdding(false)} owned={owned} dnaSuggest={suggest} dnaRecs={dnaRecs} dnaEarly={dnaEarly}
        onOwn={(p: Prefill) => setEditing({ mode: 'add', prefill: p })} />
      <SuppSheet editing={editing} suggest={suggest} avoid={profile?.lists['supplements.avoid'] ?? []} onClose={() => setEditing(null)}
        onSave={(p, f) => { setEditing(null); void saveProduct(p, f, { reason: p ? undefined : 'self' }); }} onRemove={(p) => { setEditing(null); void removeProduct(p.records); }} onRefill={(p) => void refill(p.primary)} />
    </>
  );
}
