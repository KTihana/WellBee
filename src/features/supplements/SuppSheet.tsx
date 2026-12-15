import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { PackagePlus, Plus, X } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, Segmented, RemoveButton, StartedField, Stepper } from '../../components/ui';
import { startWhenOf, type StartWhen } from '../../lib/approxDate.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import type { InventoryItem, SupplementStackItem } from '../../lib/db/entities.ts';
import type { ListEntry } from '../../lib/dna/types.ts';
import { doseText, parseDose, slotOf, SLOTS, type Slot } from '../../lib/supplements/stack.ts';
import { doseSummary, labelMax, perDayAmount } from '../../lib/supplements/shelf.ts';
import { isCountUnit, refillAmount, unitsPerTick } from '../../lib/supplements/stock.ts';
import { doseLabel } from '../today/doseLabel.ts';
import { isGrams, scoopLabel } from '../../lib/supplements/dose.ts';
import '../dna/dnaStrings.ts';
import type { ProductForm } from './actions.ts';
import type { ShelfProduct } from './hooks.ts';
import { suppLabel } from '../../lib/supplements/names.ts';
import { RanOutButton, RanOutChoice } from '../products/RanOutUi.tsx';
import { ranOut } from '../products/ranOut.ts';
import './strings.ts';

export interface Prefill { name?: string; brand?: string; form?: string; barcode?: string; dose?: number; doseUnit?: string; slot?: Slot }
export type Editing = { mode: 'add'; prefill?: Prefill } | { mode: 'edit'; p: ShelfProduct };
interface Props {
  editing: Editing | null; suggest: ListEntry[]; avoid: ListEntry[];
  onClose: () => void; onSave: (existing: ShelfProduct | null, f: ProductForm) => void; onRemove: (p: ShelfProduct) => void; onRefill: (p: ShelfProduct) => void;
}

const FORMS = ['capsule', 'tablet', 'powder', 'drops', 'gummy'] as const;
/** What a bare number counts: "2" with the form "capsule" is "2 capsules". */
const UNIT_OF: Record<(typeof FORMS)[number], string> = { capsule: 'capsules', tablet: 'tablets', powder: 'g', drops: 'drops', gummy: 'gummies' };
const ONE_OF: Record<(typeof FORMS)[number], string> = { capsule: 'capsule', tablet: 'tablet', powder: 'g', drops: 'drop', gummy: 'gummy' };

/** The product sheet of the supplement shelf: add your own, or open a product (details, schedule, stock, ingredients, dates, Why?, Ran out, Remove). Everything but the name is optional. */
export default function SuppSheet({ editing, suggest, avoid, onClose, onSave, onRemove, onRefill }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (editing && !d.open) d.showModal();
    if (!editing && d.open) d.close();
  }, [editing]);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="supp-title" onClose={onClose} onClick={(ev) => { if (ev.target === ref.current) onClose(); }} data-testid="supp-sheet">
      {editing && <FormBody key={editing.mode === 'edit' ? editing.p.key : 'add'} editing={editing} suggest={suggest} avoid={avoid} onClose={onClose} onSave={onSave} onRemove={onRemove} onRefill={onRefill} />}
    </dialog>
  );
}

function FormBody({ editing, suggest, avoid, onClose, onSave, onRemove, onRefill }: Omit<Props, 'editing'> & { editing: Editing }) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const p = editing.mode === 'edit' ? editing.p : null;
  const pre = editing.mode === 'add' ? editing.prefill : undefined;
  const s: SupplementStackItem | null = p?.primary ?? null;
  const stock: InventoryItem | undefined = p?.stock;
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState(s ? suppLabel(s.name) : pre?.name ?? '');
  const [brand, setBrand] = useState(p?.brand ?? pre?.brand ?? '');
  const [form, setForm] = useState<string>(p?.form ?? pre?.form ?? '');
  const [dose, setDose] = useState(p ? doseSummary(p) : pre?.dose ? doseText({ dose: pre.dose, doseUnit: pre.doseUnit ?? 'mg' }) : '');
  const [doseTouched, setDoseTouched] = useState(!p);
  const [slots, setSlots] = useState<Slot[]>(p ? p.slots : [pre?.slot ?? 'food']);
  // "How much": a count of pills per time of day (only when the amount is a count: capsules, tablets, gummies, drops)
  const recUnit = p?.records.find((r) => r.dose > 0)?.doseUnit;
  const powder = form === 'powder'; // a powder is counted in grams, with an optional scoop ("1 scoop = 5 g")
  const countable = !powder && (!p || !recUnit || isCountUnit(recUnit) || ['capsule', 'tablet', 'gummy', 'drops'].includes(form));
  const [grams, setGrams] = useState<number>(() => (p && isGrams(p.primary) && p.primary.dose > 0 ? p.primary.dose : pre?.dose && pre.doseUnit === 'g' ? pre.dose : 5));
  const [scoop, setScoop] = useState(String(p?.primary.scoopG ?? ''));
  const scoopNum = Number(scoop.replace(',', '.')) > 0 ? Number(scoop.replace(',', '.')) : 0;
  const scoopMode = scoopNum > 0 && Number.isInteger(grams / scoopNum); // step by whole scoops while the dose is a whole number of them
  const [doses, setDoses] = useState<Partial<Record<Slot, number>>>(() => Object.fromEntries(SLOTS.map((x) => [x, Math.max(1, Math.round(p?.records.find((r) => slotOf(r) === x)?.dose || pre?.dose || 1))])));
  const unitName = (): string => (form === 'tablet' ? 'tablet' : form === 'gummy' ? 'gummy' : form === 'drops' ? 'drops' : form === 'capsule' ? 'capsule' : recUnit && isCountUnit(recUnit) ? (/tab/i.test(recUnit) ? 'tablet' : /gum/i.test(recUnit) ? 'gummy' : 'capsule') : 'capsule');
  const unitOf = (n: number): string => { const u = unitName(); return u === 'drops' ? 'drops' : n === 1 ? u : u === 'gummy' ? 'gummies' : `${u}s`; };
  const total = slots.reduce((n, x) => n + (doses[x] ?? 1), 0);
  const nameNow = name.trim() || s?.name || '';
  const [count, setCount] = useState(stock ? String(stock.quantity) : '');
  const [pack, setPack] = useState(stock?.packSize ? String(stock.packSize) : '');
  const today = dayKeyOf();
  const [start, setStart] = useState<StartWhen | undefined>(s ? startWhenOf(s.startedOn, s.startWhen) : { kind: 'date', date: today });
  const [actives, setActives] = useState<{ name: string; amount: string; unit: string }[]>((p?.records.find((r) => r.actives)?.actives ?? []).map((a) => ({ name: a.name, amount: String(a.amount), unit: a.unit })));
  const [pao, setPao] = useState(p?.primary.paoMonths ? String(p.primary.paoMonths) : '');
  const [best, setBest] = useState(p?.records.find((r) => r.bestBefore)?.bestBefore ?? '');
  const [note, setNote] = useState(p?.records.find((r) => r.note)?.note ?? '');
  const [kcal100, setKcal100] = useState(p?.primary.kcalPer100 ? String(p.primary.kcalPer100) : '');
  const maxLabel = labelMax(note || p?.records.find((r) => r.note)?.note);
  const [more, setMore] = useState(false);
  const [why, setWhy] = useState(false);
  const num = (v: string) => { const n = Math.floor(Number(v)); return v.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null; };
  const dec = (v: string) => { const n = Number(v.replace(',', '.')); return v.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null; };
  const toggleSlot = (x: Slot) => setSlots((cur) => (cur.includes(x) ? (cur.length > 1 ? cur.filter((y) => y !== x) : cur) : SLOTS.filter((y) => y === x || cur.includes(y))));
  const perDay = Math.max(1, slots.length); // servings a day (the active amounts are per serving)
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!name.trim()) return;
    const c = num(count);
    const bare = /^\d+([.,]\d+)?$/.test(dose.trim());
    const parsed = parseDose(dose, s?.doseUnit ?? 'mg');
    const unit = bare && form ? (parsed.dose === 1 ? ONE_OF : UNIT_OF)[form as (typeof FORMS)[number]] ?? parsed.doseUnit : parsed.doseUnit;
    onSave(p, {
      name, brand, form: form || null, dose: powder ? grams : parsed.dose, doseUnit: powder ? 'g' : unit, doseTouched: doseTouched || countable || powder, scoopG: powder ? scoopNum || null : null,
      ...(countable ? { doses: Object.fromEntries(slots.map((x) => [x, { dose: doses[x] ?? 1, unit: unitOf(doses[x] ?? 1) }])) } : {}), slots,
      count: c, pack: c === null ? null : num(pack),
      actives: actives.flatMap((a) => { const n = dec(a.amount); return a.name.trim() && n !== null ? [{ name: a.name.trim(), amount: n, unit: a.unit.trim() || 'mg' }] : []; }),
      paoMonths: num(pao), bestBefore: best, note, barcode: p?.records.find((r) => r.barcode)?.barcode ?? pre?.barcode, start,
      kcalPer100: dec(kcal100),
      proteinPer100: p?.primary.proteinPer100 ?? null,
      carbsPer100: p?.primary.carbsPer100 ?? null,
      fatPer100: p?.primary.fatPer100 ?? null,
    });
  };
  const packN = stock ? refillAmount(stock) : 0;
  const upd = (i: number, patch: Partial<(typeof actives)[number]>) => setActives((cur) => cur.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const how = (
  <div className="field supp-how" data-testid="supp-how">
    <span className="field__label" id={`${uid}-t`}>{t('supp.howMuch')}</span>
    <div className="ui-chips" role="group" aria-labelledby={`${uid}-t`}>
      {SLOTS.map((x) => <Chip key={x} active={slots.includes(x)} onClick={() => toggleSlot(x)} data-testid={`supp-slot-${x}`}>{t(`supp.${x}`)}</Chip>)}
    </div>
    {countable ? SLOTS.filter((x) => slots.includes(x)).map((x) => (
      <div key={x} className="supp-how__row" data-testid={`supp-how-${x}`}>
        <span className="supp-how__slot">{t(`supp.${x}`)}</span>
        <Stepper value={doses[x] ?? 1} min={1} max={20} label={doseLabel({ dose: doses[x] ?? 1, doseUnit: unitOf(doses[x] ?? 1) }, i18n.language)} onChange={(n) => setDoses((d) => ({ ...d, [x]: n }))} minusLabel={t('supp.less')} plusLabel={t('supp.more1')} testId={`supp-step-${x}`} />
      </div>
    )) : powder ? (
      <>
        <div className="supp-how__row" data-testid="supp-powder">
          <span className="supp-how__slot">{t('supp.amount')}</span>
          <Stepper value={scoopMode ? grams / scoopNum : grams} min={1} max={500} label={scoopLabel({ dose: grams, doseUnit: 'g', scoopG: scoopNum }, i18n.language) ?? `${grams} g`}
            onChange={(n) => setGrams(scoopMode ? n * scoopNum : n)} minusLabel={t('supp.less')} plusLabel={t('supp.more1')} testId="supp-step-powder" />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-sc`} className="field__label">{t('supp.scoopG')}</label>
          <input id={`${uid}-sc`} className="ui-input field__input" type="number" inputMode="decimal" min="0" step="any" value={scoop} onChange={(e) => setScoop(e.target.value)} placeholder={t('supp.optional')} data-testid="supp-scoop" />
        </div>
      </>
    ) : (
      <input id={`${uid}-d`} className="ui-input field__input" value={dose} onChange={(e) => { setDose(e.target.value); setDoseTouched(true); }} placeholder={t('supp.amountHint')} aria-label={t('supp.amount')} autoComplete="off" data-testid="supp-dose" />
    )}
    {countable && <p className="supp-how__total" data-testid="supp-total">{t('supp.totalDay', { n: total })}</p>}
    {countable && maxLabel !== null && total > maxLabel && nameNow && <p className="ui-muted supp-how__hint" data-testid="supp-over">{t('supp.overLabel', { n: maxLabel })}</p>}
  </div>
  );
  return (
    <form className="sheet__body" onSubmit={submit}>
      <div className="sheet__head">
        <h2 id="supp-title" className="ui-card__title entry-form__title">{s ? suppLabel(s.name) : t('supp.addOwn')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {p && how}
      <div className="field">
        <label htmlFor={`${uid}-n`} className="field__label">{t('supp.name')}</label>
        <input id={`${uid}-n`} className="ui-input field__input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" data-testid="supp-name" />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-b`} className="field__label">{t('supp.brand')}</label>
        <input id={`${uid}-b`} className="ui-input field__input" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder={t('supp.optional')} autoComplete="off" data-testid="supp-brand" />
      </div>
      <div className="field">
        <span className="field__label" id={`${uid}-f`}>{t('supp.form')}</span>
        <Segmented<string> labelledBy={`${uid}-f`} value={form} onChange={(v) => setForm(v === form ? '' : v)} options={FORMS.map((x) => ({ value: x, label: t(`supp.forms.${x}`), testId: `supp-form-${x}` }))} />
      </div>
      {!p && how}
      <div className="supp-sheet__pair">
        <div className="field">
          <label htmlFor={`${uid}-c`} className="field__label">{t(powder ? 'supp.gramsLeft' : 'supp.servingsLeft')}</label>
          <input id={`${uid}-c`} className="ui-input field__input" type="number" inputMode="numeric" min="0" value={count} onChange={(e) => setCount(e.target.value)} placeholder={t('supp.optional')} data-testid="supp-count" />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-p`} className="field__label">{t(powder ? 'supp.tubSize' : 'supp.perPack')}</label>
          <input id={`${uid}-p`} className="ui-input field__input" type="number" inputMode="numeric" min="0" value={pack} onChange={(e) => setPack(e.target.value)} placeholder={t('supp.optional')} disabled={num(count) === null} data-testid="supp-pack" />
        </div>
      </div>
      {p && stock && packN > 0 && <Button onClick={() => { onClose(); onRefill(p); }} data-testid="supp-refill"><PackagePlus className="nav-icon" aria-hidden="true" />{t(stock.unit === 'g' ? 'supp.newPackG' : 'supp.newPackN', { count: packN })}</Button>}
      <StartedField value={start} onChange={setStart} today={today} testId="supp-started" />
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="supp-more-toggle">{t('supp.more')}</Disclosure>
      {more && (
        <div className="ui-stack" data-testid="supp-more">
          <div className="field">
            <span className="field__label">{t('supp.actives')}</span>
            {actives.map((a, i) => {
              const n = dec(a.amount);
              return (
                <div key={i} className="supp-act">
                  <input className="ui-input field__input supp-act__name" value={a.name} onChange={(e) => upd(i, { name: e.target.value })} placeholder={t('supp.activeName')} aria-label={t('supp.activeName')} autoComplete="off" data-testid="supp-active-name" />
                  <input className="ui-input field__input supp-act__amt" value={a.amount} inputMode="decimal" onChange={(e) => upd(i, { amount: e.target.value })} placeholder={t('supp.activeAmount')} aria-label={t('supp.activeAmount')} data-testid="supp-active-amount" />
                  <input className="ui-input field__input supp-act__unit" value={a.unit} onChange={(e) => upd(i, { unit: e.target.value })} placeholder="mg" aria-label={t('supp.activeUnit')} autoComplete="off" />
                  <button type="button" className="icon-btn" onClick={() => setActives((cur) => cur.filter((_, j) => j !== i))} aria-label={t('supp.removeActive', { name: a.name || t('supp.activeName') })}><X className="nav-icon" aria-hidden="true" /></button>
                  {n !== null && n > 0 && <p className="ui-muted supp-act__day" data-testid="supp-active-day">{t('supp.activeLine', { amount: n, unit: a.unit.trim() || 'mg', day: perDayAmount(n, { servings: perDay }) })}</p>}
                </div>
              );
            })}
            <Button onClick={() => setActives((cur) => [...cur, { name: '', amount: '', unit: 'mg' }])} data-testid="supp-active-add"><Plus className="nav-icon" aria-hidden="true" />{t('supp.addActive')}</Button>
          </div>
          <div className="supp-sheet__pair">
            <div className="field">
              <label htmlFor={`${uid}-pao`} className="field__label">{t('supp.pao')}</label>
              <input id={`${uid}-pao`} className="ui-input field__input" type="number" inputMode="numeric" min="0" value={pao} onChange={(e) => setPao(e.target.value)} placeholder={t('supp.optional')} data-testid="supp-pao" />
            </div>
            <div className="field">
              <label htmlFor={`${uid}-bb`} className="field__label">{t('supp.bestBefore')}</label>
              <input id={`${uid}-bb`} className="ui-input field__input" type="date" value={best} onChange={(e) => setBest(e.target.value)} data-testid="supp-best" />
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${uid}-kc`} className="field__label">{t('supp.kcalPer100')}</label>
            <input id={`${uid}-kc`} className="ui-input field__input" type="number" inputMode="decimal" min="0" step="any" value={kcal100} onChange={(e) => setKcal100(e.target.value)} placeholder={t('supp.optional')} data-testid="supp-kcal100" />
          </div>
          <div className="field">
            <label htmlFor={`${uid}-no`} className="field__label">{t('supp.note')}</label>
            <input id={`${uid}-no`} className="ui-input field__input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('supp.optional')} autoComplete="off" data-testid="supp-note-field" />
          </div>
        </div>
      )}
      {s && (
        <div className="supp-why">
          <Disclosure open={why} onToggle={() => setWhy(!why)} testId="supp-why-toggle">{t('supp.why')}</Disclosure>
          {why && <WhyBody s={s} avoidSlug={p?.avoid ?? null} suggest={suggest} avoid={avoid} />}
        </div>
      )}
      {asking && p ? <RanOutChoice onChoose={(c) => { onClose(); void ranOut('supplement', p.primary.id, c); }} /> : (
        <div className="sheet__actions">
          {p && <RemoveButton onClick={() => onRemove(p)} data-testid="supp-remove" />}
          {p && <RanOutButton onClick={() => setAsking(true)} />}
          <Button type="submit" variant="primary" className="sheet__save" disabled={!name.trim()} data-testid="supp-save">{t('supp.save')}</Button>
        </div>
      )}
    </form>
  );
}

/** Short and sourced: the guide, or the DNA rule (with its gene), or "your choice". Nothing the app does not already hold. */
function WhyBody({ s, avoidSlug, suggest, avoid }: { s: SupplementStackItem; avoidSlug: string | null; suggest: ListEntry[]; avoid: ListEntry[] }) {
  const { t, i18n } = useTranslation();
  const [kind, key] = (s.reason ?? '').split(':');
  const val = (slug: string) => (i18n.exists(`dna.val.${slug}`) ? t(`dna.val.${slug}`) : slug.replace(/_/g, ' '));
  const traces = (list: ListEntry[], slug: string) => list.find((e) => e.value === slug)?.traces ?? [];
  const dnaSlug = kind === 'dna' ? key : null;
  return (
    <div className="supp-why__body" data-testid="supp-why-body">
      <p className="ui-muted supp-why__src">{t(`supp.source.${kind === 'guide' ? 'guide' : kind === 'dna' ? 'dna' : 'self'}`)}</p>
      <p>{kind === 'note' ? (s.reason ?? '').slice(5) : kind === 'guide' && i18n.exists(`supp.why_${key}`) ? t(`supp.why_${key}`) : dnaSlug ? t('supp.whyDna', { what: val(dnaSlug) }) : t('supp.why_self')}</p>
      {dnaSlug && traces(suggest, dnaSlug).slice(0, 3).map((tr) => <p key={tr.markerId}><Link to={`/dna?m=${encodeURIComponent(tr.markerId)}`}>{t('supp.gene', { gene: tr.gene })}</Link></p>)}
      {avoidSlug && <p>{t('supp.whyAvoid', { what: val(avoidSlug) })} {traces(avoid, avoidSlug).slice(0, 2).map((tr) => <Link key={tr.markerId} to={`/dna?m=${encodeURIComponent(tr.markerId)}`}>{tr.gene}</Link>)}</p>}
    </div>
  );
}
