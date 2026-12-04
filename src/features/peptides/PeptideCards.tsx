import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Plus } from 'lucide-react';
import { Button, Card, SeeLink, Segmented, SwipeRow } from '../../components/ui';
import type { CheckRec, DoseRec, EffectLevel, PeptideRec, VialRec } from '../../lib/db/peptide-entities.ts';
import { activeVial, checkOf, concentrationMgPerMl, drawVolume, dosesLeft, EFFECTS, peptideName, pregnancyWarn, supplyNotes, vitalsSince } from '../../lib/peptides.ts';
import { addDays } from '../../lib/recurrence.ts';
import { useLog } from '../../lib/log';
import { useSettings } from '../../store/settings';
import { AddToCalendarToggle, useWhenLabels } from '../calendar/AddToCalendarButton.tsx';
import { shortDay } from '../calendar/dates.ts';
import { whenText } from '../calendar/when.ts';
import { noEffects, removeDose, setEffect } from './actions.ts';
import type { Peptides } from './data.ts';
import { DoseSheet } from './DoseSheet.tsx';
import { PeptideSheet } from './PeptideSheet.tsx';
import { scheduleId, setSchedule, weeklyRule } from './schedule.ts';
import { VialSheet } from './VialSheet.tsx';
import './strings.ts';
import './peptides.css';

const useNum = () => { const { i18n } = useTranslation(); return (n: number, dp = 1) => n.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: dp }); };
export const useName = () => { const { t } = useTranslation(); return (p?: Pick<PeptideRec, 'preset' | 'name'>) => (p ? peptideName(p, t as never) : t('pept.unnamed')); };

/** Calm warning while pregnancy mode is Trying or Pregnant. */
export function PregnancyNote() {
  const { t } = useTranslation();
  const mode = useSettings((s) => s.pregnancy);
  if (!pregnancyWarn(mode)) return null;
  return <Card className="ui-stack" data-testid="pept-pregnancy"><h2 className="ui-card__title">{t('pept.warn.title')}</h2><p>{t('pept.warn.body')}</p></Card>;
}

/** Peptides > Today: each peptide with its next dose and weekly calendar toggle, then Log dose. */
export function NextDoseCard({ data, day }: { data: Peptides; day?: string }) {
  const { t, i18n } = useTranslation();
  const name = useName();
  const labels = useWhenLabels();
  const [dose, setDose] = useState<string | null | undefined>(undefined);
  const [edit, setEdit] = useState<PeptideRec | null | undefined>(undefined);
  const [vial, setVial] = useState<string | undefined>(undefined);
  const outOf = (p: PeptideRec) => { const v = activeVial(data.vials, p.id); return !!v && dosesLeft(v, data.doses) === 0; };
  const empty = data.peptides.filter(outOf);
  const text = (p: PeptideRec) => {
    if (outOf(p)) return t('pept.today.out');
    const n = data.next(p);
    if (!n) return t('pept.today.none');
    const word = n.state === 'today' ? t('pept.today.due') : n.state === 'overdue' ? t('pept.today.overdue', { count: n.days }) : t('pept.today.in', { count: n.days });
    return n.state === 'today' ? word : `${shortDay(n.date, i18n.language)} · ${word}`;
  };
  return (
    <Card className="ui-stack" data-testid="pept-next">
      <div className="labs__head pept-hd">
        <h2 className="ui-card__title">{t('pept.today.next')}</h2>
        <button type="button" className="labs__add" onClick={() => setEdit(null)} aria-label={t('pept.today.add')} data-testid="pept-add"><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      {data.peptides.map((p) => {
        const last = data.doses.find((d) => d.peptideId === p.id);
        const it = data.item(p);
        const when = whenText(it?.recurrence ?? weeklyRule(last, data.today), it ? it.time : undefined, data.today, labels); // the proposal names the weekday only, so it never wraps next to the button
        const plannedNow = data.planned(p), pv = activeVial(data.vials, p.id), vol = plannedNow && pv ? drawVolume(plannedNow, pv.strengthMg, pv.waterMl) : null;
        return (
          <div key={p.id} className="pept-block" data-testid="pept-peptide">
            <button type="button" className="pept-row" onClick={() => setEdit(p)} data-testid="pept-row"><span className="pept-row__main"><b>{name(p)}</b><span className={outOf(p) ? 'pept-out' : 'ui-muted'} data-testid="pept-next-text">{text(p)}</span>{plannedNow && !outOf(p) && <span className="ui-muted" data-testid="pept-planned">{t('pept.plan.planned', { mg: plannedNow.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB') })}{vol?.ml != null ? ` · ${t('pept.vol.short', { ml: vol.ml.toLocaleString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: 3 }) })}` : ''}</span>}</span><ChevronRight className="nav-icon" aria-hidden="true" /></button>
            <AddToCalendarToggle item={it} when={when} loading={data.loading} testId={`pept-atc-${p.id}`} onAdd={() => setSchedule(p, true, last)} onRemove={() => setSchedule(p, false)} />
          </div>
        );
      })}
      {data.peptides.length === 0
        ? <Button variant="primary" block onClick={() => setEdit(null)} data-testid="pept-first">{t('pept.today.addFirst')}</Button>
        : empty.length > 0
          ? <>
            <Button variant="primary" block onClick={() => setVial(empty[0].id)} data-testid="pept-bought">{t('pept.today.bought')}</Button>
            <Button block onClick={() => setDose(null)} data-testid="pept-log">{t('pept.today.logDose')}</Button>
          </>
          : <Button variant="primary" block onClick={() => setDose(null)} data-testid="pept-log">{t('pept.today.logDose')}</Button>}
      <VialSheet open={vial !== undefined} onClose={() => setVial(undefined)} data={data} peptideId={vial} />
      <DoseSheet open={dose !== undefined} onClose={() => setDose(undefined)} data={data} peptideId={dose ?? undefined} defaultDate={day} />
      <PeptideSheet open={edit !== undefined} onClose={() => setEdit(undefined)} entry={edit ?? undefined} />
    </Card>
  );
}

/** The one-tap check after the latest dose (for three days): each effect is None / Mild / Strong; nothing moves when you tap. */
export function CheckCard({ data, day: _day }: { data: Peptides; day?: string }) {
  const { t, i18n } = useTranslation();
  const dose = data.doses[0];
  if (!dose || dose.date < addDays(data.today, -3)) return null;
  const check = checkOf(data.checks, dose.id);
  const day = check?.date ?? data.today; // how it feels today, unless this dose was already answered on another day
  const level = (e: (typeof EFFECTS)[number]): EffectLevel | 'none' => check?.effects?.[e] ?? 'none';
  return (
    <Card className="ui-stack" data-testid="pept-check">
      <div className="pept-head"><h2 className="ui-card__title">{t('pept.today.check')}</h2><span className="ui-muted">{day === data.today ? t('day.today') : shortDay(day, i18n.language)}</span></div>
      <ul className="pept-effects">
        {EFFECTS.map((e) => (
          <li key={e} className="pept-effect">
            <span className="pept-effect__label" id={`eff-${e}`}>{t(`pept.effect.${e}`)}</span>
            <Segmented<EffectLevel | 'none'> className="pept-effect__seg" labelledBy={`eff-${e}`} value={level(e)} onChange={(v) => void setEffect(dose.id, day, check, e, v === level(e) ? 'none' : v)} testId={`eff-${e}`}
              options={(['mild', 'strong'] as const).map((l) => ({ value: l, label: t(`pept.level.${l}`), testId: `eff-${e}-${l}` }))} />
          </li>
        ))}
      </ul>
      <Button block aria-pressed={!!check && !Object.keys(check.effects).length} onClick={() => void noEffects(dose.id, day, check)} data-testid="pept-nothing">{t('pept.today.nothing')}</Button>
    </Card>
  );
}

const vialName = (v: VialRec, peptides: PeptideRec[], name: (p?: PeptideRec) => string) => `${name(peptides.find((p) => p.id === v.peptideId))} ${v.strengthMg} mg`;

/** Low-supply, expiry and fridge notes for the open vials. Nothing to say = no card. */
export function SupplyNotes({ data }: { data: Peptides }) {
  const { t } = useTranslation();
  const name = useName();
  const raw = supplyNotes(data.vials, data.doses, data.today);
  const emptyIds = new Set(raw.filter((n) => n.kind === 'empty').map((n) => n.vialId));
  const all = raw.filter((n) => n.kind !== 'empty' && !(n.kind === 'fridge' && emptyIds.has(n.vialId))); // "out of doses" leads the Next dose card; no fridge reminder for a vial that is used up
  const notes = all.filter((n) => n.kind !== 'fridge' || all.findIndex((x) => x.kind === 'fridge') === all.indexOf(n)); // the fridge reminder once, however many vials
  if (!notes.length) return null;
  return (
    <Card className="ui-stack" data-testid="pept-notes">
      <h2 className="ui-card__title">{t('pept.today.supplies')}</h2>
      <ul className="pept-notes">
        {notes.map((n) => {
          const v = data.vials.find((x) => x.id === n.vialId)!, nm = vialName(v, data.peptides, name);
          const text = n.kind === 'low' ? t('pept.note.low', { name: nm, count: n.left }) : n.kind === 'expiring' ? t('pept.note.expiring', { name: nm, count: n.days }) : n.kind === 'fridge' ? t('pept.note.fridge') : t(`pept.note.${n.kind}`, { name: nm });
          return <li key={`${n.kind}-${n.vialId}`} data-kind={n.kind}>{text}</li>;
        })}
      </ul>
      <SeeLink to="/peptides/supplies">{t('pept.today.more')}</SeeLink>
    </Card>
  );
}

/** Peptides > Log: weight, resting pulse and blood pressure since the first dose (read from the body and readings stores). */
export function VitalsCard({ data }: { data: Peptides }) {
  const { t } = useTranslation();
  const n = useNum();
  const body = useLog('bodyLog').items, readings = useLog('homeReadings').items;
  const v = vitalsSince(data.doses, body, readings);
  if (!v.weight && !v.pulse && !v.bp) return null;
  const sign = (x: number, dp = 1) => `${x > 0 ? '+' : ''}${n(x, dp)}`;
  return (
    <Card className="ui-stack" data-testid="pept-vitals">
      <h2 className="ui-card__title">{t('pept.log.since')}</h2>
      <dl className="labs__avg">
        {v.weight && <div data-testid="pept-v-weight"><dt>{t('pept.log.weight')}</dt><dd>{t('pept.log.change', { from: n(v.weight.start), to: n(v.weight.now) })} kg ({sign(v.weight.change)})</dd></div>}
        {v.pulse && <div data-testid="pept-v-pulse"><dt>{t('pept.log.pulse')}</dt><dd>{t('pept.log.change', { from: n(v.pulse.start, 0), to: n(v.pulse.now, 0) })} bpm</dd></div>}
        {v.bp && <div data-testid="pept-v-bp"><dt>{t('pept.log.bp')}</dt><dd>{t('pept.log.change', { from: v.bp.start, to: v.bp.now })}</dd></div>}
      </dl>
    </Card>
  );
}

/** Peptides > Log: every dose, newest first. Tap to edit; swipe or the sheet's trash removes it (Undo). */
export function DosesCard({ data, day }: { data: Peptides; day?: string }) {
  const { t, i18n } = useTranslation();
  const name = useName();
  const n = useNum();
  const [revealed, setRevealed] = useState<string | null>(null);
  const [sheet, setSheet] = useState<DoseRec | null | undefined>(undefined);
  const [all, setAll] = useState(false);
  const shown = all ? data.doses : data.doses.slice(0, 12);
  const felt = (c?: CheckRec) => c ? Object.entries(c.effects).map(([k, l]) => `${t(`pept.effect.${k}`)} ${t(`pept.level.${l}`).toLowerCase()}`).join(', ') : '';
  return (
    <Card className="ui-stack" data-testid="pept-doses">
      <div className="labs__head pept-hd">
        <h2 className="ui-card__title">{t('pept.log.doses')}</h2>
        <button type="button" className="labs__add" onClick={() => setSheet(null)} aria-label={t('pept.today.logDose')} data-testid="pept-dose-add"><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      {!data.loading && data.doses.length === 0 && <p className="ui-muted labs__empty" data-testid="pept-empty">{t('pept.log.empty')}</p>}
      <ul className="labs__hist">
        {shown.map((d) => {
          const p = data.peptides.find((x) => x.id === d.peptideId), fx = felt(checkOf(data.checks, d.id));
          return (
            <li key={d.id}>
              <SwipeRow id={d.id} revealed={revealed === d.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeDose(d.id); }} label={`${name(p)} ${n(d.mg, 2)} mg`} testId="pept-dose-item">
                <button type="button" className="labs__row pept-dose" onClick={() => setSheet(d)} data-testid="pept-dose">
                  <span className="pept-row__main"><b>{shortDay(d.date, i18n.language)} · {d.time}</b><span className="ui-muted">{[name(p), d.site ? t(`pept.site.${d.site}`) : '', fx].filter(Boolean).join(' · ')}</span></span>
                  <b>{n(d.mg, 2)} mg</b>
                </button>
              </SwipeRow>
            </li>
          );
        })}
      </ul>
      {data.doses.length > 12 && <button type="button" className="ui-link" onClick={() => setAll(!all)} data-testid="pept-earlier">{all ? t('pept.log.less') : t('pept.log.earlier')}</button>}
      <DoseSheet open={sheet !== undefined} onClose={() => setSheet(undefined)} data={data} entry={sheet ?? undefined} defaultDate={day} />
    </Card>
  );
}

/** Peptides > Supplies: the vials, with concentration and doses left worked out. */
export function VialsCard({ data }: { data: Peptides }) {
  const { t, i18n } = useTranslation();
  const name = useName();
  const n = useNum();
  const [sheet, setSheet] = useState<VialRec | null | undefined>(undefined);
  const vials = [...data.vials].sort((a, b) => Number(!!a.finishedOn) - Number(!!b.finishedOn) || (b.openedOn ?? b.createdAt).localeCompare(a.openedOn ?? a.createdAt));
  return (
    <Card className="ui-stack" data-testid="pept-vials">
      <div className="labs__head pept-hd">
        <h2 className="ui-card__title">{t('pept.sup.title')}</h2>
        <button type="button" className="labs__add" onClick={() => setSheet(null)} aria-label={t('pept.sup.add')} data-testid="vial-add" disabled={data.peptides.length === 0}><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      {!data.loading && vials.length === 0 && <p className="ui-muted labs__empty" data-testid="vial-empty">{t('pept.sup.empty')}</p>}
      <ul className="labs__hist">
        {vials.map((v) => {
          const left = dosesLeft(v, data.doses), c = concentrationMgPerMl(v.strengthMg, v.waterMl);
          const bits = [
            v.finishedOn ? t('pept.sup.finishedOn', { day: shortDay(v.finishedOn, i18n.language) }) : left === null ? t('pept.sup.leftUnknown') : t('pept.sup.left', { count: left }),
            c !== null ? t('pept.sup.conc', { value: n(c, 3) }) : '',
            v.openedOn ? t('pept.sup.openedOn', { day: shortDay(v.openedOn, i18n.language) }) : '',
            v.expiresOn ? t('pept.sup.expiresOn', { day: shortDay(v.expiresOn, i18n.language) }) : '',
          ].filter(Boolean);
          return (
            <li key={v.id}>
              <button type="button" className="labs__row pept-dose" onClick={() => setSheet(v)} data-testid="vial-row" data-finished={v.finishedOn ? 'yes' : undefined}>
                <span className="pept-row__main"><b>{vialName(v, data.peptides, name)}</b><span className="ui-muted">{bits.join(' · ')}</span></span>
                <ChevronRight className="nav-icon" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      <VialSheet open={sheet !== undefined} onClose={() => setSheet(undefined)} data={data} entry={sheet ?? undefined} />
    </Card>
  );
}
export { scheduleId };
