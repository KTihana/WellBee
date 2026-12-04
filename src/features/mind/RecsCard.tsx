import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Card, Button, Disclosure } from '../../components/ui';
import { logCreate } from '../../lib/log';
import type { RecId } from '../../lib/mind/recommend.ts';
import { shiftDay } from '../../lib/mind/series.ts';
import { useCalmUi } from '../calm/ui.ts';
import '../dna/whyStrings.ts';
import '../dna/why.css';
import { dayKey } from '../water/water.ts';
import { useMindRecs } from './useMindRecs.ts';
import './strings.ts';

/** Verified pages (docs/mind-sources.md). Only suggestions with a source here are shown. */
const SOURCES: Record<RecId, { url: string; key: string }[]> = {
  windDown: [{ url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/', key: 'src' }],
  breathe: [{ url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/', key: 'src' }],
  calmMinute: [{ url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/', key: 'src' }],
  walk: [{ url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/be-active-for-your-mental-health/', key: 'src' }, { url: 'https://www.nhs.uk/mental-health/conditions/seasonal-affective-disorder-sad/overview/', key: 'src2' }],
  reachOut: [{ url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-talk-about-your-mental-health/', key: 'src' }],
};

/** A walk today at the next full hour (tomorrow at noon after 20:00), 20 minutes, one tap. */
function walkSlot(now: Date): { date: string; time: string } {
  const h = now.getHours() + 1;
  const today = dayKey(now);
  return h >= 20 ? { date: shiftDay(today, 1), time: '12:00' } : { date: today, time: `${String(Math.max(h, 8)).padStart(2, '0')}:00` };
}

export function RecsCard() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const calm = useCalmUi((s) => s.show);
  const { ready, recs } = useMindRecs();
  const [open, setOpen] = useState<RecId | null>(null);
  if (!ready) return null;
  const act = (id: RecId) => {
    if (id === 'windDown') nav('/sleep');
    else if (id === 'breathe' || id === 'calmMinute') calm('breathing', 'calm');
    else if (id === 'reachOut') document.getElementById('mind-support')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else { const s = walkSlot(new Date()); void logCreate('calendarItems', { title: t('mind.recs.walkTitle'), type: 'custom', time: s.time, durationMin: 20, recurrence: { kind: 'once', startDate: s.date } }, t('mind.recs.walkAdded')); }
  };
  return (
    <Card className="mind-recs" data-testid="mind-recs">
      <h2 className="ui-card__title">{t('mind.recs.title')}</h2>
      <ul className="mind-recs__list">
        {recs.map((id) => (
          <li key={id} className="mind-recs__item" data-testid={`rec-${id}`}>
            <div className="mind-recs__row">
              <span className="mind-recs__text"><b>{t(`mind.recs.${id}.title`)}</b><span className="ui-muted">{t(`mind.recs.${id}.body`)}</span></span>
              <Button size="sm" onClick={() => act(id)} data-testid={`rec-act-${id}`}>{t(`mind.recs.${id}.action`)}</Button>
            </div>
            <Disclosure className="mind-recs__why" open={open === id} onToggle={() => setOpen(open === id ? null : id)} testId={`rec-why-${id}`}>{t('mind.recs.why')}</Disclosure>
            {open === id && (
              <div className="dna-reason" data-testid={`rec-why-body-${id}`}>
                <p className="ui-muted">{t(`mind.recs.${id}.why`)}</p>
                <div className="dna-reason__meta">
                  {SOURCES[id].map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer noopener">{t(`mind.recs.${id}.${s.key}`)}</a>)}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
