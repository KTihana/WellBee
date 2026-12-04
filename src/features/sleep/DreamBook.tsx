import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, SeeLink } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { DreamCta } from './DreamCta.tsx';
import { NightBook } from './NightBook.tsx';
import { useDictation } from './useDictation.ts';
import './dreamStrings.ts';
import './strings.ts';

/**
 * The Sleep page's dream diary: the journal page of the selected night (or an empty page with the date), day tabs for the week, flips through the
 * night's pages and on to the next night, and the mic. "All pages" opens the full diary (list, search, filters).
 */
export function DreamBook({ day, today, onDay }: { day: DateKey; today: DateKey; onDay: (d: DateKey) => void }) {
  const { t } = useTranslation();
  const appendRef = useRef<((piece: string) => void) | null>(null);
  const dictation = useDictation((piece) => appendRef.current?.(piece));
  return (
    <Card className="sleep-dream" data-testid="sleep-dream">
      <div className="sleep-dream__head">
        <h2 className="ui-card__title">{t('sleep.diary.title')}</h2>
        <SeeLink to="/sleep/dreams" className="sleep-dream__link" data-testid="dream-see-all">{t('sleep.diary.allPages')}</SeeLink>
      </div>
      <NightBook day={day} today={today} onDay={onDay} dictation={dictation} appendRef={appendRef} testPrefix="dream" />
      <DreamCta dictation={dictation} />
    </Card>
  );
}
