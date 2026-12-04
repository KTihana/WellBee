import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card, CloseButton } from '../../components/ui';
import { parseNum, waistHipRatio } from '../../lib/readings.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { saveMeasures } from '../fitness/actions.ts';
import { useMeasures } from '../fitness/BodyTab.tsx';
import { shortDay } from '../calendar/dates.ts';
import './strings.ts';
import './health.css';

/** Waist, hips and the waist-to-hip ratio. The numbers live in the one body record of the day (same as Fitness > Body), so nothing is entered twice. The ratio is a plain number: no category is shown. */
export function useWaistHips() {
  const { series } = useMeasures();
  const w = series.waistCm.at(-1), h = series.hipsCm.at(-1);
  return { waist: w, hips: h, ratio: waistHipRatio(w?.value, h?.value) };
}

export function BodyMeasureCard({ onAdd }: { onAdd: () => void }) {
  const { t, i18n } = useTranslation();
  const { waist, hips, ratio } = useWaistHips();
  const loc = i18n.language === 'hr' ? 'hr-HR' : 'en-GB';
  const f = (n: number, dp = 1) => n.toLocaleString(loc, { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return (
    <Card className="ui-stack labs__card" data-testid="body-measure-card">
      <div className="labs__head">
        <h2 className="ui-card__title">{t('tracker.body.title')}</h2>
        <button type="button" className="labs__add" onClick={onAdd} aria-label={t('tracker.body.add')} data-testid="body-measure-add"><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      <div className="labs__now">
        <span className="labs__value" data-testid="whr-value">{ratio !== null ? f(ratio, 2) : '–'}</span>
        <span className="labs__unit">{t('tracker.body.ratio')}</span>
      </div>
      <dl className="labs__avg">
        {waist && <div><dt>{t('tracker.body.waist')}</dt><dd>{f(waist.value)} · {shortDay(waist.date, i18n.language)}</dd></div>}
        {hips && <div><dt>{t('tracker.body.hips')}</dt><dd>{f(hips.value)} · {shortDay(hips.date, i18n.language)}</dd></div>}
      </dl>
    </Card>
  );
}

export function BodyMeasureSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} labelledBy="bm-sheet-title"><Form onClose={onClose} /></Sheet>;
}
function Form({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { waist, hips } = useWaistHips();
  const [w, setW] = useState('');
  const [h, setH] = useState('');
  const wn = parseNum(w), hn = parseNum(h);
  const bad = (s: string, n: number | null, lo: number, hi: number) => s.trim() !== '' && (n === null || n < lo || n > hi);
  const ok = (w.trim() !== '' || h.trim() !== '') && !bad(w, wn, 40, 250) && !bad(h, hn, 50, 250);
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (!ok) return; await saveMeasures({ ...(wn ? { waistCm: wn } : {}), ...(hn ? { hipsCm: hn } : {}) }); onClose(); };
  const field = (id: string, label: string, v: string, set: (s: string) => void, ph?: number, auto = false) => (
    <div className="field">
      <label htmlFor={id} className="field__label">{label}</label>
      <input id={id} className="ui-input field__input" inputMode="decimal" autoComplete="off" value={v} placeholder={ph ? String(ph) : undefined} onChange={(e) => set(e.target.value)} autoFocus={auto} data-autofocus={auto ? '' : undefined} data-testid={id} />
    </div>
  );
  return (
    <form className="sheet__body" onSubmit={save} data-testid="bm-sheet">
      <div className="sheet__head"><h2 id="bm-sheet-title" className="ui-card__title">{t('tracker.body.title')}</h2><CloseButton onClick={onClose} /></div>
      <div className="ui-stack">
        {field('bm-waist', t('tracker.body.waist'), w, setW, waist?.value, true)}
        {field('bm-hips', t('tracker.body.hips'), h, setH, hips?.value)}
      </div>
      <div className="sheet__actions"><Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="bm-save">{t('tracker.h.save')}</Button></div>
    </form>
  );
}
