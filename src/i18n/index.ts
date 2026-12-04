import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import hr from './hr.json';
import { useSettings } from '../store/settings';

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hr: { translation: hr } },
  lng: useSettings.getState().lang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
    alwaysFormat: true,
  },
});

// Croatian writes the decimal comma: 7,5 h. Applied to every interpolated number; whole numbers pass through (years, counts, ids).
type Fmt = (value: unknown, format: string | undefined, lng: string | undefined, options?: unknown) => unknown;
const interpolator = i18n.services.interpolator as unknown as { format: Fmt };
const baseFormat = interpolator.format.bind(interpolator);
interpolator.format = (value, format, lng, options) => (!format && typeof value === 'number' && lng === 'hr' && !Number.isInteger(value)
  ? value.toLocaleString('hr-HR', { useGrouping: false, maximumFractionDigits: 20 }) : baseFormat(value, format, lng, options));

const sync = (lang: string) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
};
sync(i18n.language);
// Settings store is the source of truth; keep i18next in step (also after async rehydration).
useSettings.subscribe((s) => {
  if (s.lang !== i18n.language) i18n.changeLanguage(s.lang);
  sync(s.lang);
});

export default i18n;
