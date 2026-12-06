import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { Button } from '../../components/ui';
import { BeeWordmark } from '../../components/brand/BeeMark.tsx';
import { LanguageToggle } from '../../components/layout/LanguageToggle';
import { codeProblem, commitCode, emptyCode, firstBackupIfSilent } from '../backup/BackupParts.tsx';
import { fsAccessSupported } from '../../lib/backup/target.ts';
import { useBackup } from '../backup/store.ts';
import { saveState } from '../../lib/backup/service.ts';
import { BackupStep, BodyStep, CycleStep, GoalsStep, MoreStep, type Draft } from './steps.tsx';
import { useProfile } from './profileStore.ts';
import { repos } from '../../lib/db/repos.ts';
import type { HistoryRecord } from '../../lib/db/health-entities.ts';
import { emitLogChange } from '../../lib/log';
import '../sync/strings.ts';
import './strings.ts';
import './setup.css';

type StepId = 'goals' | 'body' | 'cycle' | 'backup' | 'more';
const FIRST: StepId[] = ['goals', 'body', 'cycle', 'backup'];
const EDIT: StepId[] = ['goals', 'body', 'cycle', 'more', 'backup'];

const TITLE: Record<StepId, [string, string | null]> = {
  goals: ['setup.goalsTitle', 'setup.goalsHint'], body: ['setup.bodyTitle', 'setup.bodyHint'], cycle: ['setup.cycleTitle', 'setup.cycleHint'],
  backup: ['backup.setupTitle', 'backup.setupHint'], more: ['setup.moreTitle', null],
};

// Dev only: `?step=3` jumps to a step (headless screenshots).
const devStep = (): number => (import.meta.env.DEV ? Number(/[?&]step=(\d)/.exec(location.href)?.[1] ?? 1) - 1 : 0);

/**
 * Guided setup: 4 short steps on first launch (goals, body, cycle, backup), every one skippable, nothing required.
 * `mode="edit"` (Settings > Edit my profile) adds the "More about you" step that is otherwise asked later, in context (askOnce).
 */
export function Setup({ mode, onDone }: { mode: 'first' | 'edit'; onDone: () => void }) {
  const { t } = useTranslation();
  const steps = mode === 'edit' ? EDIT : (fsAccessSupported() ? FIRST : (['goals', 'body', 'cycle'] as StepId[]));
  const existing = useProfile((s) => s.profile);
  const [i, setI] = useState(Math.min(Math.max(devStep(), 0), steps.length - 1));
  const [draft, setDraft] = useState<Draft>(() => ({ ...(existing ?? {}) }));
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(emptyCode);
  const [codeErr, setCodeErr] = useState('');
  const step = steps[i];
  const last = i === steps.length - 1;
  const set = (patch: Draft) => setDraft((d) => ({ ...d, ...patch }));

  /** Typed backup code is never lost: any way out of the backup step saves a valid code, or shows the problem and stays. */
  const guardCode = async (): Promise<boolean> => {
    const p = codeProblem(code);
    if (p) { setCodeErr(t(p)); if (step !== 'backup') setI(steps.indexOf('backup')); return false; }
    setCodeErr('');
    return commitCode(code);
  };
  const finish = async (skippedBackup: boolean) => {
    setBusy(true);
    try {
      if (!(await guardCode())) return;
      const { allergies, ...rest } = draft;
      const cleanAllergies = allergies ? allergies.map((a) => a.trim()).filter(Boolean) : undefined;
      await useProfile.getState().save({ ...rest, ...(cleanAllergies ? { allergies: cleanAllergies } : {}), setupDoneAt: existing?.setupDoneAt ?? new Date().toISOString() });
      if (cleanAllergies) {
        try {
          const all = (await repos.medicalHistory.all()) as HistoryRecord[];
          const live = all.filter((r) => !r.deletedAt && r.kind === 'allergy');
          const norm = (s: string) => s.trim().toLowerCase();
          const want = new Set(cleanAllergies.map(norm));
          const have = new Set(live.map((r) => norm(r.name)));
          let changed = false;
          for (const rec of live) {
            if (!want.has(norm(rec.name))) { await repos.medicalHistory.put({ ...rec, deletedAt: new Date().toISOString() }); changed = true; }
          }
          for (const name of cleanAllergies) {
            if (!have.has(norm(name))) { await repos.medicalHistory.put({ kind: 'allergy', name } as never); changed = true; }
          }
          if (changed) emitLogChange('medicalHistory');
        } catch { /* ignore if locked */ }
      }
      if (skippedBackup && !useBackup.getState().hasCode) await saveState({ skippedAt: new Date().toISOString() });
      else await firstBackupIfSilent().catch(() => false);
    } finally { setBusy(false); }
    onDone();
  };
  const next = () => (last ? finish(false) : setI(i + 1));
  const skip = () => (last ? finish(step === 'backup') : setI(i + 1));
  const [titleKey, hintKey] = TITLE[step];

  return (
    <div className="setup" data-testid="setup">
      <div className="setup__lang"><LanguageToggle /></div>
      <section className="setup__card" aria-labelledby="setup-title">
        {mode === 'first' && i === 0 && <div className="setup__brand"><BeeWordmark size={36} /></div>}
        <div className="setup__eyebrow">{t('setup.eyebrow', { n: i + 1, total: steps.length })}</div>
        <div className="setup__progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1}>
          {steps.map((s, k) => <span key={s} className={k <= i ? 'is-on' : ''} />)}
        </div>
        <h1 id="setup-title" className="setup__title">{t(titleKey)}</h1>
        {hintKey && <p className="setup__hint">{t(hintKey)}</p>}
        <div className="setup__body">
          {step === 'goals' && <GoalsStep draft={draft} set={set} />}
          {step === 'goals' && mode === 'first' && (
            <button type="button" className="ui-link" data-testid="setup-join" onClick={() => { location.hash = '#/join'; }}>{t('sync.alreadyUse')} {t('sync.join')}<ChevronRight className="nav-icon" aria-hidden="true" /></button>
          )}
          {step === 'body' && <BodyStep draft={draft} set={set} />}
          {step === 'cycle' && <CycleStep draft={draft} set={set} />}
          {step === 'more' && <MoreStep draft={draft} set={set} />}
          {step === 'backup' && <BackupStep code={code} onCode={(c) => { setCode(c); setCodeErr(''); }} error={codeErr} />}
        </div>
        <div className="setup__nav">
          <Button className="setup__btn" disabled={i === 0 || busy} onClick={() => setI(i - 1)}>{t('setup.back')}</Button>
          <Button className="setup__btn" disabled={busy} onClick={skip}>{t('setup.skip')}</Button>
          <Button className="setup__btn" variant="primary" disabled={busy} onClick={next}>{last ? t('setup.done') : t('setup.next')}</Button>
        </div>
        {mode === 'first' && (
          <button type="button" className="setup__later" data-testid="setup-later" onClick={() => finish(true)}>{t('setup.later')}</button>
        )}
      </section>
    </div>
  );
}
