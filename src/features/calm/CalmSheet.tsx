import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, Hand, Waves, Wind, type LucideIcon } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, SwitchRow } from '../../components/ui';
import { logCreate } from '../../lib/log';
import type { CalmKind } from '../../lib/db/entities.ts';
import { dayKey, timeKey } from '../water/water.ts';
import { DURATIONS, PATTERN_IDS, type PatternId } from './engine.ts';
import { BodyScan, Breathing, Grounding, LookAround, type DoneInfo } from './Exercises.tsx';
import { loadPrefs, savePrefs, type CalmPrefs } from './prefs.ts';
import { useCalmUi } from './ui.ts';
import './strings.ts';

const KINDS: { kind: CalmKind; icon: LucideIcon }[] = [
  { kind: 'breathing', icon: Wind }, { kind: 'lookAround', icon: Eye }, { kind: 'grounding', icon: Hand }, { kind: 'bodyScan', icon: Waves },
];
type Stage = 'pick' | 'run' | 'done';

/** Full-screen calm sheet: pick (last used preselected, one tap to start), run one exercise, a warm finish. Logged when finished. */
export default function CalmSheet({ kind, pattern, onClose }: { kind?: CalmKind; pattern?: PatternId; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const [prefs, setPrefs] = useState<CalmPrefs>(() => { const p = loadPrefs(); return kind ? { ...p, kind, ...(pattern ? { pattern } : {}) } : p; });
  const [stage, setStage] = useState<Stage>('pick');
  const [more, setMore] = useState(false);
  const [why, setWhy] = useState(false);
  const result = useRef<DoneInfo | null>(null);
  const logged = useRef(false);
  const helped = useRef<boolean | undefined>(undefined);

  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const set = (p: Partial<CalmPrefs>) => { const n = { ...prefs, ...p }; setPrefs(n); savePrefs(n); };

  const finish = () => { // log once, then close (the Undo toast shows on the page behind)
    if (stage === 'done' && result.current && !logged.current) {
      logged.current = true;
      const r = result.current;
      const targetDate = useCalmUi.getState().date ?? dayKey();
      void logCreate('calmLog', {
        date: targetDate, time: timeKey(), kind: prefs.kind, durationSec: r.durationSec,
        ...(prefs.kind === 'breathing' ? { pattern: prefs.pattern } : {}), ...(r.notes ? { notes: r.notes } : {}), ...(helped.current != null ? { helped: helped.current } : {}),
      }, t('calm.saved'));
    }
    onClose();
  };
  const done = (i: DoneInfo) => { result.current = i; setStage('done'); };
  const exit = () => setStage('pick');
  const answer = (v: boolean) => { helped.current = v; ref.current?.close(); }; // one tap: save the answer with the session and close

  return (
    <dialog ref={ref} className="calm" aria-labelledby="calm-title" onClose={finish} data-testid="calm-sheet">
      <div className="calm__inner">
        <div className="calm__head">
          <h2 id="calm-title" className="ui-card__title">{t('calm.title')}</h2>
          <CloseButton onClick={() => ref.current?.close()} />
        </div>

        {stage === 'pick' && (
          <div className="calm__body">
            <div className="calm-options" role="radiogroup" aria-label={t('calm.title')}>
              {KINDS.map(({ kind: k, icon: Icon }) => (
                <button key={k} type="button" role="radio" aria-checked={prefs.kind === k} className="calm-option" data-testid={`calm-opt-${k}`} onClick={() => set({ kind: k })}>
                  <span className="calm-option__icon"><Icon className="nav-icon" aria-hidden="true" /></span>
                  <span className="calm-option__text">
                    <span className="calm-option__title">{t(`calm.kind.${k}`)}</span>
                    <span className="ui-muted calm-option__hint">{t(`calm.kindHint.${k}`)}</span>
                  </span>
                </button>
              ))}
            </div>
            {prefs.kind === 'breathing' && (
              <div className="calm-settings">
                <div className="calm-chips" role="group" aria-label={t('calm.pattern.label')}>
                  {PATTERN_IDS.map((p: PatternId) => <Chip key={p} active={prefs.pattern === p} onClick={() => set({ pattern: p })}>{t(`calm.pattern.${p}`)}</Chip>)}
                </div>
                <p className="ui-muted calm-settings__hint">{t(`calm.patternHint.${prefs.pattern}`)}</p>
                <div className="calm-chips" role="group" aria-label={t('calm.length')}>
                  {DURATIONS.map((m) => <Chip key={m} active={prefs.minutes === m} onClick={() => set({ minutes: m })}>{t('calm.minutes', { count: m })}</Chip>)}
                </div>
                <div className="calm-links">
                  <Disclosure open={more} onToggle={() => setMore(!more)}>{t('calm.more')}</Disclosure>
                  <Disclosure open={why} onToggle={() => setWhy(!why)}>{t('calm.why')}</Disclosure>
                </div>
                {more && (
                  <SwitchRow label={t('calm.vibrate')} on={prefs.vibrate} onToggle={() => set({ vibrate: !prefs.vibrate })} />
                )}
                {why && <p className="ui-muted calm-why">{t('calm.whyText')}</p>}
              </div>
            )}
            <Button variant="primary" block className="calm__start" data-testid="calm-start" onClick={() => setStage('run')}>{t('calm.start')}</Button>
          </div>
        )}

        {stage === 'run' && (
          <div className="calm__body calm__body--run">
            {prefs.kind === 'breathing' && <Breathing pattern={prefs.pattern} minutes={prefs.minutes} vibrate={prefs.vibrate} onDone={done} onExit={exit} />}
            {prefs.kind === 'lookAround' && <LookAround onDone={done} onExit={exit} />}
            {prefs.kind === 'grounding' && <Grounding onDone={done} onExit={exit} />}
            {prefs.kind === 'bodyScan' && <BodyScan onDone={done} onExit={exit} />}
          </div>
        )}

        {stage === 'done' && (
          <div className="calm__body calm__body--run">
            <div className="calm-run" data-testid="calm-done">
              <h3 className="calm-run__title">{t('calm.doneTitle')}</h3>
              <p className="ui-muted calm-run__text">{t('calm.doneText')}</p>
              <div className="calm-run__ask" role="group" aria-label={t('calm.better.q')}>
                <span className="calm-run__q">{t('calm.better.q')}</span>
                <div className="calm-run__answers">
                  <Button onClick={() => answer(true)} data-testid="calm-better-yes">{t('calm.better.yes')}</Button>
                  <Button onClick={() => answer(false)} data-testid="calm-better-no">{t('calm.better.no')}</Button>
                </div>
              </div>
              <Button variant="primary" className="calm-run__cta" onClick={() => ref.current?.close()}>{t('calm.done')}</Button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
