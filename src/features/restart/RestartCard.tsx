import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Button, Card, CloseButton, SwitchRow } from '../../components/ui';
import { resolveTarget, runBackup } from '../../lib/backup/service.ts';
import { useBackup } from '../backup/store.ts';
import { restartEverywhere } from './restart.ts';
import './strings.ts';
import './restart.css';

const HOLD_MS = 2000;

/** Me > Settings > Restart: a danger card that opens one confirm sheet (what goes, what stays, back up first, hold 2 s). */
export function RestartCard() {
  const { t } = useTranslation();
  const [open, setOpen] = useState<false | 'restart' | 'fresh'>(false);
  const [done, setDone] = useState(false);
  return (
    <Card className="ui-stack restart" data-testid="restart-card">
      <div className="ui-card__title">{t('restart.title')}</div>
      <p className="ui-muted settings-note">{done ? t('restart.done') : t('restart.note')}</p>
      <Button className="sheet__delete restart__open" onClick={() => setOpen('restart')} data-testid="restart-open">{t('restart.open')}</Button>
      <Button className="sheet__delete restart__open" onClick={() => setOpen('fresh')} data-testid="fresh-open">{t('restart.freshOpen')}</Button>
      <RestartSheet open={open} onClose={() => setOpen(false)} onDone={() => { setOpen(false); setDone(true); }} />
    </Card>
  );
}

function RestartSheet({ open: mode, onClose, onDone }: { open: false | 'restart' | 'fresh'; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const uid = useId();
  const open = mode !== false;
  const fresh = mode === 'fresh';
  const ref = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const hasCode = useBackup((s) => s.hasCode);
  const [backup, setBackup] = useState(true);
  const [holding, setHolding] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'backup' | 'restart'>('idle');
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); setMsg(''); setPhase('idle'); void useBackup.getState().refresh(); }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const go = async () => {
    setHolding(false);
    try {
      if (backup && hasCode) {
        setPhase('backup');
        const target = await resolveTarget();
        if (target.kind === 'fs-access' && (await target.permission(true)) !== 'granted') throw new Error(t('backup.needsPermission'));
        await runBackup(target);
      }
    } catch (e) { setPhase('idle'); setMsg(t('restart.backupFailed', { error: e instanceof Error ? e.message : String(e) })); return; }
    setPhase('restart');
    await restartEverywhere(undefined, fresh ? 'fresh' : undefined);
    onDone();
    navigate('/');
  };
  const start = () => { if (phase !== 'idle' || timer.current) return; setHolding(true); timer.current = setTimeout(() => { timer.current = null; void go(); }, HOLD_MS); };
  const stop = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } setHolding(false); };
  const busy = phase !== 'idle';
  const cleared = t(fresh ? 'restart.freshCleared' : 'restart.cleared', { returnObjects: true }) as string[];

  return (
    <dialog ref={ref} className="sheet" aria-labelledby={`${uid}-t`} onClose={() => { stop(); onClose(); }} onClick={(e) => { if (e.target === ref.current && !busy) onClose(); }} data-testid="restart-sheet">
      {open && (
        <div className="sheet__body">
          <div className="sheet__head">
            <h2 id={`${uid}-t`} className="ui-card__title">{t(fresh ? 'restart.freshSheetTitle' : 'restart.sheetTitle')}</h2>
            <CloseButton onClick={onClose} testId="restart-close" />
          </div>
          <div className="restart__block">
            <div className="restart__label">{t(fresh ? 'restart.freshClearedTitle' : 'restart.clearedTitle')}</div>
            <ul className="restart__list">{cleared.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
          <div className="restart__block">
            <div className="restart__label">{t('restart.keptTitle')}</div>
            <p className="sheet__note ui-muted">{t(fresh ? 'restart.freshKept' : 'restart.kept')}</p>
          </div>
          {hasCode
            ? <SwitchRow label={t(fresh ? 'restart.freshBackupFirst' : 'restart.backupFirst')} on={backup} onToggle={() => setBackup(!backup)} disabled={busy} testId="restart-backup" />
            : <p className="sheet__note ui-muted">{t('restart.backupNoCode')}</p>}
          {msg && <p className="sheet__note bk-error" role="alert">{msg}</p>}
          <div className="sheet__actions">
            <Button onClick={onClose} disabled={busy}>{t('restart.cancel')}</Button>
            <button type="button" className={`ui-btn ui-btn--danger sheet__save restart__hold${holding ? ' is-holding' : ''}`} disabled={busy} data-testid="restart-hold"
              aria-describedby={`${uid}-h`}
              onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }}
              onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') stop(); }}>
              <span className="restart__fill" aria-hidden="true" />
              <span className="restart__text">{phase === 'backup' ? t('restart.backingUp') : phase === 'restart' ? t('restart.working') : t(fresh ? 'restart.freshHold' : 'restart.hold')}</span>
            </button>
          </div>
          <p id={`${uid}-h`} className="sheet__note ui-muted restart__hint">{t('restart.holdHint')}</p>
        </div>
      )}
    </dialog>
  );
}
