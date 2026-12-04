import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, SectionHeader } from '../components/ui';
import { format } from 'date-fns';
import { enGB } from 'date-fns/locale/en-GB';
import { hr } from 'date-fns/locale/hr';

const HR_MONTH_GENITIVE = ['siječnja', 'veljače', 'ožujka', 'travnja', 'svibnja', 'lipnja',
  'srpnja', 'kolovoza', 'rujna', 'listopada', 'studenoga', 'prosinca'];

/** "Monday 9 November" / "ponedjeljak, 9. studenoga" for the page eyebrow. */
export function dateEyebrow(language: string, now = new Date()): string {
  return language === 'hr'
    // date-fns hr gives the nominative month ("studenog"); the eyebrow needs the genitive ("studenoga").
    ? `${format(now, 'EEEE', { locale: hr })}, ${format(now, 'd', { locale: hr })}. ${HR_MONTH_GENITIVE[now.getMonth()]}`
    : format(now, 'EEEE d MMMM', { locale: enGB });
}

/** Placeholder screen: title + "coming soon" card. `bare` = no header (a GroupLayout renders it). */
export function Placeholder({ titleKey, bare, children }: { titleKey: string; bare?: boolean; children?: ReactNode }) {
  const { t, i18n } = useTranslation();
  const date = dateEyebrow(i18n.language);
  return (
    <>
      {!bare && <SectionHeader eyebrow={date} title={t(titleKey)} />}
      <div className="page-grid">
        <Card className="span-2 ui-stack">
          <div className="ui-card__title">{t('common.comingSoon')}</div>
          <p className="ui-muted">{t('common.comingSoonText')}</p>
        </Card>
        {children}
      </div>
    </>
  );
}
