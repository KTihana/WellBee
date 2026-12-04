import { useTranslation } from 'react-i18next';
import { Segmented } from '../ui';
import { useSettings, type Lang } from '../../store/settings';

/** Compact EN / HR switch (Settings, lock and setup screens). Same Segmented control as Me > Customize. */
export function LanguageToggle() {
  const { t } = useTranslation();
  const lang = useSettings((s) => s.lang);
  const setLang = useSettings((s) => s.setLang);
  return (
    <Segmented<Lang> className="lang" label={t('nav.language')} value={lang} onChange={setLang}
      options={(['en', 'hr'] as Lang[]).map((l) => ({ value: l, label: l.toUpperCase(), testId: `lang-toggle-${l}` }))} />
  );
}
