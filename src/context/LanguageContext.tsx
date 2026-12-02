import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import i18n from '../i18n';
import type { SupportedLanguage } from '../i18n/translations';
import { useFirebaseAuth } from './FirebaseContext';
import { getUserPreferences, saveUserPreferences } from '../services/firestoreService';
import { ui } from '../i18n/UiText';

interface LanguageContextType {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  t: (key: string, fallback?: string) => string;
  showOriginalEnglish: boolean;
  setShowOriginalEnglish: (val: boolean) => void;
  toggleEnglish: () => void;
  isTranslated: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'medlens_language_preference';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useFirebaseAuth();
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && ['en', 'ta', 'hi', 'te', 'ml'].includes(saved)) {
        return saved as SupportedLanguage;
      }
    }
    return (i18n.language as SupportedLanguage) || 'en';
  });

  const [showOriginalEnglish, setShowOriginalEnglish] = useState(false);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    getUserPreferences(user.uid).then(prefs => {
      const saved = prefs?.language as SupportedLanguage;
      if (active && ['en','ta','hi','te','ml'].includes(saved)) {
        setLanguageState(saved);
        localStorage.setItem(STORAGE_KEY, saved);
        void i18n.changeLanguage(saved);
      }
    }).catch(() => { /* Keep the non-sensitive local preference if sync is unavailable. */ });
    return () => { active = false; };
  }, [user?.uid]);

  // Set language and persist to localStorage + Firestore
  const setLanguage = useCallback(
    async (newLang: SupportedLanguage) => {
      setLanguageState(newLang);
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, newLang);
      }
      await i18n.changeLanguage(newLang);

      // If user is authenticated, sync to Cloud Firestore userPreferences
      if (user) {
        saveUserPreferences(user.uid, { language: newLang }).catch((err) =>
          import.meta.env.DEV && console.warn('Language preference could not be saved.')
        );
      }
    },
    [user]
  );

  const toggleEnglish = useCallback(() => {
    setShowOriginalEnglish((prev) => !prev);
  }, []);

  const t = useCallback(
    (key: string, fallback?: string): string => {
      const original = i18n.getResource('en','translation',key);
      const result = typeof original === 'string' ? ui(original) : fallback ? ui(fallback) : i18n.t(key);
      if (result === key && fallback) {
        return fallback;
      }
      return result || fallback || key;
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        showOriginalEnglish,
        setShowOriginalEnglish,
        toggleEnglish,
        isTranslated: language !== 'en' && !showOriginalEnglish,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
