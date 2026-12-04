import { useTranslation } from 'react-i18next';
import { MOOD_CHOICES } from './scales.ts';
import './strings.ts';

/** Compact colour key for moods (dot + label, wraps). Reusable: `import { MoodLegend } from '../today/MoodLegend.tsx'`. */
export function MoodLegend({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <ul className={`mood-legend ${className}`.trim()} aria-label={t('today.mood.title')} data-testid="mood-legend">
      {MOOD_CHOICES.map((m) => (
        <li key={m.key} className="mood-legend__item">
          <span className="mood-legend__dot" style={{ background: m.colour }} aria-hidden="true" />
          {t(`today.mood.level.${m.key}`)}
        </li>
      ))}
    </ul>
  );
}
