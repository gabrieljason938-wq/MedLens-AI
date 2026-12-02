import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { translations, type SupportedLanguage } from './translations';
import en from './locales/en.json';
import ta from './locales/ta.json';
import hi from './locales/hi.json';
import te from './locales/te.json';
import ml from './locales/ml.json';

const getInitialLanguage = (): SupportedLanguage => {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = localStorage.getItem('medlens_language_preference');
    if (saved && ['en', 'ta', 'hi', 'te', 'ml'].includes(saved)) {
      return saved as SupportedLanguage;
    }
  }
  return 'en';
};

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: translations.en, interface: en },
      ta: { translation: translations.ta, interface: ta },
      hi: { translation: translations.hi, interface: hi },
      te: { translation: translations.te, interface: te },
      ml: { translation: translations.ml, interface: ml },
    },
    lng: getInitialLanguage(),
    ns: ['translation','interface'],
    react: { useSuspense: false },
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // React already safeguards from XSS
    },
  });

export default i18n;
export { translations };
export type { SupportedLanguage };
