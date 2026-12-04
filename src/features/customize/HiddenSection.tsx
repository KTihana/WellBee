import { useTranslation } from 'react-i18next';
import { Button, Card, SectionHeader } from '../../components/ui';
import { useSettings } from '../../store/settings';
import { toggleSection, type SectionKey } from '../../lib/sections';
import './strings';

/** Shown in place of a switched-off section when someone opens its link directly. Nothing is deleted; "Show it" turns it back on. */
export function HiddenSection({ section }: { section: SectionKey }) {
  const { t } = useTranslation();
  const setHidden = useSettings((s) => s.setHiddenSections);
  return (
    <>
      <SectionHeader title={t(`nav.${section}`)} />
      <Card className="ui-stack" data-testid="section-hidden">
        <p className="ui-muted">{t('customize.hidden')}</p>
        <Button variant="primary" onClick={() => setHidden(toggleSection(useSettings.getState().hiddenSections, section))} data-testid="section-show">{t('customize.show')}</Button>
      </Card>
    </>
  );
}
