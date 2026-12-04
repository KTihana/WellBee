import { useTranslation } from 'react-i18next';
import { addDays, format, parseISO } from 'date-fns';
import { enGB } from 'date-fns/locale/en-GB';
import { hr } from 'date-fns/locale/hr';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const key = (d: Date) => format(d, 'yyyy-MM-dd');

interface Props {
  /** Selected day, yyyy-MM-dd. */
  day: string;
  /** Today's day key (the next arrow is disabled when day >= today). */
  today: string;
  onChange: (day: string) => void;
  className?: string;
  /** Label testid. */
  'data-testid'?: string;
}

/** Full-width "‹ Today ›" switcher, the same everywhere. Label: Today / Yesterday / "Sat 8 Nov" (HR "sub, 8. stu"). */
export function DaySwitcher({ day, today, onChange, className = '', 'data-testid': testId }: Props) {
  const { t, i18n } = useTranslation();
  const isHr = i18n.language === 'hr';
  const d = parseISO(day);
  const isToday = day >= today;
  const label = day === today ? t('day.today')
    : day === key(addDays(parseISO(today), -1)) ? t('day.yesterday')
    : isHr ? format(d, 'EEE, d. MMM', { locale: hr }) : format(d, 'EEE d MMM', { locale: enGB });
  return (
    <div className={`day-switcher ${className}`.trim()}>
      <button type="button" className="day-switcher__btn" aria-label={t('day.prev')} onClick={() => onChange(key(addDays(d, -1)))}>
        <ChevronLeft className="nav-icon" aria-hidden="true" />
      </button>
      <div className="day-switcher__label" data-testid={testId} aria-live="polite">{label}</div>
      <button type="button" className="day-switcher__btn" aria-label={t('day.next')} disabled={isToday} onClick={() => onChange(key(addDays(d, 1)))}>
        <ChevronRight className="nav-icon" aria-hidden="true" />
      </button>
    </div>
  );
}
