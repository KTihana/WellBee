import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react';
import { Button, CloseButton, Disclosure, Segmented } from '../../components/ui';
import { useSettings } from '../../store/settings';
import { useProfile } from '../setup/profileStore.ts';
import { UNDO_MS, useToast } from '../../lib/log';
import { PRESETS, customOk, fatPct, macroKcal, readMacroPref, FAT_PCT_LOW, type MacroMode, type MacroPref, type MacroPreset } from './macroPreset.ts';
import { macroTargets } from './targets.ts';
import { useKnownWeightKg } from './useKnownWeight.ts';
import { fmtKcal } from './calorieStrings.ts';
import './macroStrings.ts';

interface Props { onBack: () => void; onClose: () => void; /** the daily calorie goal the targets are computed from (without a workout allowance) */ kcal: number; ageYears?: number }
const KEYS = ['p', 'c', 'f'] as const;
type Key = (typeof KEYS)[number];
const KCAL_PER_G: Record<Key, number> = { p: 4, c: 4, f: 9 };
const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));

/** Sub-view of the Daily calories sheet: pick a macro preset, or set your own P/C/F in % of energy or grams. Everything stays in place when you tap. */
export function MacroForm({ onBack, onClose, kcal, ageYears }: Props) {
  const { t } = useTranslation();
  const saved = useSettings((s) => s.macroPref);
  const profile = useProfile((s) => s.profile);
  const weightKg = useKnownWeightKg(profile?.weightKg);
  const cur = readMacroPref(saved);
  const [preset, setPreset] = useState<MacroPreset>(cur.preset);
  const [mode, setMode] = useState<MacroMode>(cur.mode ?? 'pct');
  const [why, setWhy] = useState(false);
  const [vals, setVals] = useState<Record<Key, string>>(() => (cur.preset === 'custom' ? fromPref(cur) : { p: '', c: '', f: '' }));

  // Targets of the chosen preset for her (read-only rows); a custom draft shows her typed numbers instead
  const shown = useMemo(() => macroTargets({ ageYears, weightKg, kcal, macroPref: preset === 'custom' ? null : { preset } }), [ageYears, weightKg, kcal, preset]);
  const rangeOf = (k: Key) => (k === 'p' ? shown.protein : k === 'c' ? shown.carbsG : shown.fatG);
  const text = (k: Key) => {
    const r = rangeOf(k);
    if (mode === 'g') return `${r.min}–${r.max} g`;
    const pct = (g: number) => Math.round((g * KCAL_PER_G[k] * 100) / kcal);
    return `${pct(r.min)}–${pct(r.max)} %`;
  };

  const draft: MacroPref = { preset: 'custom', mode, p: num(vals.p), c: num(vals.c), f: num(vals.f) };
  const typed = KEYS.every((k) => Number.isFinite(num(vals[k])));
  const customValid = typed && customOk(draft);
  const sumPct = KEYS.reduce((s, k) => s + (Number.isFinite(num(vals[k])) ? num(vals[k]) : 0), 0);
  const gramsKcal = macroKcal(num(vals.p) || 0, num(vals.c) || 0, num(vals.f) || 0);
  const fatLow = preset === 'custom' && typed && fatPct(draft) < FAT_PCT_LOW;
  const raised = preset === 'custom' && customValid && !!weightKg && macroTargets({ ageYears, weightKg, kcal, macroPref: draft }).proteinRaised;

  // Choosing Custom starts from the numbers she is looking at: the middle of the current preset
  const pick = (next: MacroPreset) => {
    if (next === 'custom' && !typed) setVals(seed(shown, mode, kcal));
    setPreset(next);
  };
  const switchMode = (next: MacroMode) => {
    if (next === mode) return;
    if (preset === 'custom' && customValid) {
      const g = KEYS.map((k) => (mode === 'pct' ? (kcal * num(vals[k])) / 100 / KCAL_PER_G[k] : num(vals[k])));
      setVals(next === 'g' ? { p: String(Math.round(g[0])), c: String(Math.round(g[1])), f: String(Math.round(g[2])) } : pctFromGrams(g[0], g[1], g[2]));
    } else if (preset === 'custom') setVals(seed(shown, next, kcal));
    setMode(next);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (preset === 'custom') {
      if (!customValid) return;
      useSettings.getState().setMacroPref({ preset: 'custom', mode, p: Math.round(num(vals.p) * 10) / 10, c: Math.round(num(vals.c) * 10) / 10, f: Math.round(num(vals.f) * 10) / 10 });
    } else useSettings.getState().setMacroPref(preset === 'balanced' ? null : { preset });
    onClose();
  };
  const backToBalanced = () => {
    const prev = saved;
    useSettings.getState().setMacroPref(null);
    useToast.getState().show(t('macro.backDone'), { expiresAt: Date.now() + UNDO_MS, undo: async () => { useSettings.getState().setMacroPref(prev); return true; } });
    onClose();
  };

  return (
    <form className="sheet__body" onSubmit={save} data-testid="macro-form">
      <div className="sheet__head">
        <div className="addfood__title">
          <Button size="sm" onClick={onBack} aria-label={t('macro.back')} data-testid="macro-back"><ChevronLeft className="nav-icon" aria-hidden="true" /></Button>
          <h2 id="cal-sheet-title" className="ui-card__title">{t('macro.title')}</h2>
        </div>
        <CloseButton onClick={onClose} />
      </div>
      <Segmented label={t('macro.presetLabel')} className="seg--2col" testId="macro-presets" value={preset} onChange={pick}
        options={PRESETS.map((p) => ({ value: p, label: t(`macro.preset.${p}`), testId: `macro-${p}` }))} />
      <div className="macro-desc ui-muted" data-testid="macro-desc">
        {PRESETS.map((p) => <p key={p} data-on={p === preset || undefined}>{t(`macro.desc.${p}`)}</p>)}
      </div>
      <Segmented label={t('macro.unit')} testId="macro-unit" value={mode} onChange={switchMode}
        options={[{ value: 'pct' as const, label: t('macro.unitPct'), testId: 'macro-unit-pct' }, { value: 'g' as const, label: t('macro.unitG'), testId: 'macro-unit-g' }]} />
      <div className="macro-rows">
        {KEYS.map((k) => {
          const name = t(`macro.${k === 'p' ? 'protein' : k === 'c' ? 'carbs' : 'fat'}`);
          return (
            <div key={k} className="macro-row" data-testid={`macro-row-${k}`}>
              <span className="macro-row__label">{name}</span>
              {preset === 'custom'
                ? <><input className="ui-input macro-row__input" type="number" inputMode="decimal" min={0} step={mode === 'pct' ? 1 : 5} value={vals[k]} aria-label={`${name} ${mode === 'pct' ? '%' : 'g'}`} data-testid={`macro-in-${k}`} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} /><span className="macro-row__unit ui-muted">{mode === 'pct' ? '%' : 'g'}</span></>
                : <span className="macro-row__value" data-testid={`macro-val-${k}`}>{text(k)}</span>}
            </div>
          );
        })}
      </div>
      <div className="cal-note ui-muted" data-testid="macro-note" data-low={(fatLow || (preset === 'custom' && typed && !customValid && mode === 'pct')) || undefined}>
        <span data-testid="macro-check">
          {preset !== 'custom' ? t('macro.forKcal', { kcal: fmtKcal(kcal) })
            : mode === 'pct' ? t(customValid ? 'macro.sumPctOk' : 'macro.sumPct', { sum: Math.round(sumPct * 10) / 10 })
            : t('macro.sumG', { kcal: fmtKcal(gramsKcal), goal: fmtKcal(kcal) })}
        </span>
        {fatLow && <> <span data-testid="macro-fat-low">{t('macro.fatLow')}</span></>}
        {raised && <> <span data-testid="macro-raised">{t('macro.raised')}</span></>}
      </div>
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="macro-why">{t('macro.why')}</Disclosure>
      {why && (
        <div className="cal-why ui-muted" data-testid="macro-why-text">
          <p>{t(`macro.whyText.${preset}`)}</p>
          <p>
            {t('macro.source')}: <a href="https://www.efsa.europa.eu/en/topics/topic/dietary-reference-values" target="_blank" rel="noopener noreferrer">{t('macro.efsa')}</a>
            {preset === 'higherProtein' && <>; <a href="https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0177-8" target="_blank" rel="noopener noreferrer">{t('macro.issn')}</a></>}
          </p>
        </div>
      )}
      <div className="sheet__actions">
        {saved != null && <Button type="button" onClick={backToBalanced} data-testid="macro-back-balanced">{t('macro.backBalanced')}</Button>}
        <Button type="submit" variant="primary" className="sheet__save" disabled={preset === 'custom' && !customValid} data-testid="macro-save">{t('macro.save')}</Button>
      </div>
    </form>
  );
}

function fromPref(p: MacroPref): Record<Key, string> { return { p: String(p.p ?? ''), c: String(p.c ?? ''), f: String(p.f ?? '') }; }

/** Middle of each range, as % (fat takes the rest so it adds up to 100) or grams. */
function seed(t: ReturnType<typeof macroTargets>, mode: MacroMode, kcal: number): Record<Key, string> {
  const mid = (r: { min: number; max: number }) => (r.min + r.max) / 2;
  const g = [mid(t.protein), mid(t.carbsG), mid(t.fatG)];
  return mode === 'g' ? { p: String(Math.round(g[0])), c: String(Math.round(g[1])), f: String(Math.round(g[2])) } : pctFromGrams(g[0], g[1], g[2], kcal);
}
function pctFromGrams(p: number, c: number, f: number, kcal?: number): Record<Key, string> {
  const total = kcal ?? macroKcal(p, c, f);
  const pp = Math.round((p * 400) / total), cp = Math.round((c * 400) / total);
  return { p: String(pp), c: String(cp), f: String(Math.max(0, 100 - pp - cp)) };
}
