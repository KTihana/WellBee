import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { Button } from '../../components/ui';
import './useStrings.ts';

/**
 * The one confirm button at the bottom of a Plan: "Use this routine" puts the planned routine on Today (its Calendar item is switched on, the same switch as
 * More > Add to calendar). It stays in place and only changes its label to "On my Today" with a check, so nothing moves; tap again to take it off (Undo toast).
 */
export function UseRoutineButton({ on, onUse, onOff, testId }: { on: boolean; onUse: () => Promise<unknown>; onOff: () => Promise<unknown>; testId: string }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const tap = async () => { if (busy) return; setBusy(true); try { await (on ? onOff() : onUse()); } finally { setBusy(false); } };
  return (
    <Button variant={on ? undefined : 'primary'} block aria-pressed={on} disabled={busy} onClick={() => void tap()} data-testid={testId} data-on={on ? 'yes' : 'no'} className="rt-use">
      {on && <Check className="nav-icon" aria-hidden="true" />}{t(on ? 'routine.use.on' : 'routine.use.go')}
    </Button>
  );
}
