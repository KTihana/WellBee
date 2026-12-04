import { useTranslation } from 'react-i18next';
import { Card, FaceRow, MOOD_ICONS } from '../../components/ui';
import { MOOD_SCALE, type MoodKey } from '../today/scales.ts';
import './strings.ts';

const SCORE: Record<MoodKey, number> = { great: 5, good: 4, okay: 3, low: 2, rough: 1 };

/** The check-in faces (the shared set: one tap, the same tap again clears it). */
export function FaceCheck({ prefix, label, cur, onPick }: { prefix: string; label: string; cur?: MoodKey; onPick: (k: MoodKey | null) => void }) {
  const { t } = useTranslation();
  return (
    <FaceRow label={label} selected={cur} onPick={(id) => onPick(id === cur ? null : (id as MoodKey))}
      options={MOOD_SCALE.map((m) => { const Icon = MOOD_ICONS[m.key]; return { id: m.key, icon: <Icon />, label: t(`today.mood.level.${m.key}`), colour: m.colour, ink: m.ink, testId: `${prefix}-feel-${m.key}` }; })} />
  );
}

/** The daily check-in card. */
export function CheckInCard({ prefix, title, cur, onPick }: { prefix: string; title: string; cur?: MoodKey; onPick: (k: MoodKey | null) => void }) {
  const { t } = useTranslation();
  return (
    <Card className="rt-check rt-o4 ui-stack" data-testid={`${prefix}-check`} data-card={`${prefix}-check`}>
      <div className="ui-card__title">{title}</div>
      <FaceCheck prefix={prefix} label={title} cur={cur} onPick={onPick} />
    </Card>
  );
}

/** The Progress tab's trend: one bar per day of the last check-ins (oldest first) and how often each face came up. Until there are check-ins it is one friendly line. */
export function TrendCard({ prefix, title, series }: { prefix: string; title: string; /** oldest first, one slot per day, undefined = no check-in */ series: readonly (MoodKey | undefined)[] }) {
  const { t } = useTranslation();
  const have = series.filter(Boolean).length;
  if (!have) return null; // nothing to show yet: no empty card
  return (
    <Card className="rt-trendcard ui-stack" data-testid={`${prefix}-trendcard`} data-card={`${prefix}-trend`}>
      <div className="ui-card__title">{title}</div>
            {have > 0 && (
        <div className="rt-trend" data-testid={`${prefix}-trend`} role="img" aria-label={title}>
          <div className="rt-trend__bars">
            {series.map((k, i) => <span key={i} className="rt-trend__bar" data-empty={!k || undefined} style={{ '--n': k ? SCORE[k] : 0 } as React.CSSProperties} />)}
          </div>
          <span className="rt-trend__label">{t('routine.progress.trend', { n: series.length })}</span>
        </div>
      )}
      {have > 0 && (
        <ul className="rt-tally" data-testid={`${prefix}-tally`}>
          {MOOD_SCALE.map((m) => { const n = series.filter((k) => k === m.key).length; const Icon = MOOD_ICONS[m.key]; return n > 0 ? <li key={m.key} className="rt-tally__item"><span className="rt-tally__face" aria-hidden="true"><Icon /></span><span>{t(`today.mood.level.${m.key}`)}</span><b>{n}</b></li> : null; })}
        </ul>
      )}
    </Card>
  );
}
