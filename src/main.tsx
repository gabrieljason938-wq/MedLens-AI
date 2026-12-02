import { LocalizationNotice } from './i18n/UiText';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { FirebaseProvider } from './context/FirebaseContext.tsx';
import { LanguageProvider } from './context/LanguageContext.tsx';
import './index.css';
import './components/patient-refinements.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <FirebaseProvider>
    <LanguageProvider>
      <LocalizationNotice /><App />
    </LanguageProvider>
  </FirebaseProvider>
);


