import { useTranslation } from 'react-i18next';
import { exitSample, isSampleMode } from '../../lib/sample/mode.ts';
import './strings.ts';

/** Slim, always visible while Sample data is on: the data on screen is made up. Exit returns to the real data, untouched. */
export function SampleBanner() {
  const { t } = useTranslation();
  if (!isSampleMode()) return null;
  return (
    <div className="sample-banner" role="status" data-testid="sample-banner">
      <span>{t('sample.banner')} ·</span>
      <button type="button" className="sample-banner__exit" onClick={exitSample} data-testid="sample-exit">{t('sample.exit')}</button>
    </div>
  );
}
