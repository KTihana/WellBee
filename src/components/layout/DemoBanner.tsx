import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { demoRequested } from '../../lib/dev/demoMode.ts';
import './demoStrings.ts';

/** Visible while the synthetic demo DNA is on (dev only, explicit flag): it is not her data and nothing from it is saved. */
export function DemoBanner() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  if (!demoRequested(params)) return null;
  return <div className="demo-banner" role="status" data-testid="demo-banner">{t('demoDna.banner')}</div>;
}
