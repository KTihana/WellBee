import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Disclosure, TimeField } from '../../components/ui';
import { DnaBadge } from '../../components/ui/DnaBadge.tsx';
import { EvidenceBadge } from '../dna/parts.tsx';
import { DnaReason } from '../dna/DnaReason.tsx';
import '../dna/badgeStrings.ts';
import '../dna/dna.css';
import type { WhyItem } from '../../lib/meal-window.ts';
import { useSettings } from '../../store/settings';
import { appliedWindow } from '../../lib/eating-status.ts';
import { useMealWindow } from './mealWindow.ts';
import './windowStrings.ts';

/** One compact row on the Diary: "Recommended eating window 08:30–20:00" with a one-tap Use this; once used it reads "Your eating window" (still following the recommendation unless she edits a time) and Stop using it sits behind Why?. Nothing in pregnancy mode "trying"/"pregnant". */
export function EatingWindow() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const view = useMealWindow();
  const pref = useSettings((s) => s.eatingWindow);
  const setPref = useSettings((s) => s.setEatingWindow);
  if (!view) return null;
  const { win, shift } = view;
  const mine = appliedWindow(win, pref);
  const shown = mine ?? win;
  const custom = !!mine && (pref.start != null || pref.end != null);
  const line = (w: WhyItem) => (w.kind === 'pattern' ? t(`mealWin.pattern.${w.key}`, w.vars ?? {}) : w.kind === 'cycle' ? t('mealWin.luteal') : t(`mealWin.${w.key}`, w.vars ?? {}));
  return (
    <Card className="ewin" data-testid="eating-window">
      <div className={`ewin__row${mine ? ' ewin__row--text' : ''}`}>
        <span className="ewin__text">
          <span className="ui-muted" data-testid="eating-window-label">{t(mine ? 'mealWin.yours' : 'mealWin.label')}</span>
          <b className="ewin__time" data-testid="eating-window-time">{shown.start}{'–'}{shown.end}</b>
          {shift && !custom && <DnaBadge markers={shift.markers} from={shift.from} to={shift.to} />}
        </span>
        <span className="ewin__actions">
          {!mine && <Button size="sm" variant="add" onClick={() => setPref({ on: true })} data-testid="eating-window-use">{t('mealWin.use')}</Button>}
          <Disclosure open={open} onToggle={() => setOpen(!open)} testId="eating-window-why">{t('mealWin.why')}</Disclosure>
        </span>
      </div>
      {open && (
        <ul className="ewin__why">
          {win.why.map((w) => (
            <li key={`${w.kind}.${w.key}`} className="ewin__why-item">
              <span>{line(w)}</span>
              {w.evidence && <EvidenceBadge level={w.evidence.level} />}
            </li>
          ))}
        </ul>
      )}
      {open && win.dna.lastMeal && <DnaReason items={win.dna.genes.map((g) => ({ gene: g.gene, genotype: g.genotype, evidence: g.evidence }))} />}
      {open && mine && (
        <div className="ewin__edit">
          <label className="ewin__time-field"><span className="ui-muted">{t('mealWin.from')}</span><TimeField value={mine.start} onChange={(v) => setPref({ ...pref, start: v })} testId="eating-window-start" /></label>
          <label className="ewin__time-field"><span className="ui-muted">{t('mealWin.until')}</span><TimeField value={mine.end} onChange={(v) => setPref({ ...pref, end: v })} testId="eating-window-end" /></label>
          {custom && <Button size="sm" variant="light" onClick={() => setPref({ on: true })} data-testid="eating-window-follow">{t('mealWin.follow')}</Button>}
          <Button size="sm" variant="light" onClick={() => setPref({ on: false })} data-testid="eating-window-stop">{t('mealWin.stop')}</Button>
        </div>
      )}
    </Card>
  );
}
