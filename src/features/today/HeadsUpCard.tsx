import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../components/ui';
import { pmsHeadsUp, symptomPatterns } from '../../lib/cycle-insights.ts';
import { useCycle } from '../cycle/store.ts';
import { useSectionOn } from '../../lib/sections.ts';
import '../cycle/strings.ts';
import '../cycle/phaseStrings.ts';

const KEY = 'wellbee.pmsHeadsUp.dismissed';
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(-60) : []; } catch { return []; } };
const write = (keys: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(keys.slice(-60))); } catch { /* per-device convenience only */ } };

/** "Headaches often start in the next day or two." One quiet line 1-2 days before a symptom that reliably comes in the second half of her cycle; once per cycle per symptom, dismissible. */
export function HeadsUpCard() {
  const { t } = useTranslation();
  const { loaded, model, days, paused } = useCycle();
  const [seen, setSeen] = useState(read);
  const patterns = useMemo(() => symptomPatterns(model, days), [model, days]);
  const cycleOn = useSectionOn('cycle');
  const live = loaded && !paused && cycleOn ? pmsHeadsUp(model, patterns, new Set(seen)) : null;
  // Tapping OK must not collapse the card: keep showing the note we have (OK greyed out); it is gone on the next visit.
  const kept = useRef(live);
  if (live) kept.current = live;
  const note = live ?? kept.current;
  if (!note) return null;
  const acked = seen.includes(note.key);
  const subject = t(`cycle.headsUp.subject.${note.symptom}`, { defaultValue: t(`cycle.symptom.${note.symptom}`, { defaultValue: note.symptom }) });
  const plural = (t('cycle.headsUp.plural', { returnObjects: true }) as string[]).includes(note.symptom);
  const line = t(`cycle.headsUp.${note.inDays === 0 ? 'now' : 'soon'}${plural ? 'Many' : 'One'}`, { subject });
  const touch = t(`cycle.headsUp.touch.${note.symptom}`, { defaultValue: '' });
  return (
    <Card className="checkin heads-up" data-testid="checkin-headsup" data-symptom={note.symptom}>
      <div className="ui-card__title">{line}</div>
      {touch && <p className="ui-muted heads-up__touch">{touch}</p>}
      <div className="heads-up__actions"><Button disabled={acked} onClick={() => { const next = [...seen, note.key]; write(next); setSeen(next); }} data-testid="headsup-ok">{t('cycle.headsUp.ok')}</Button></div>
    </Card>
  );
}
