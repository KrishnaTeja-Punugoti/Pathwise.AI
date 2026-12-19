import { createContext, useContext, useState } from 'react';
import en from '../locales/en.json';
import hi from '../locales/hi.json';
import te from '../locales/te.json';

const TRANSLATIONS = { en, te, hi };

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem('pathwise_language');
    return saved && TRANSLATIONS[saved] ? saved : 'en';
  });

  const setLanguage = (lang) => {
    if (TRANSLATIONS[lang]) {
      setLanguageState(lang);
      localStorage.setItem('pathwise_language', lang);
    }
  };

  const t = (key) => {
    const parts = key.split('.');
    let current = TRANSLATIONS[language] || TRANSLATIONS.en;
    for (const part of parts) {
      current = current?.[part];
    }
    if (typeof current === 'string') return current;

    let fallback = TRANSLATIONS.en;
    for (const part of parts) {
      fallback = fallback?.[part];
    }
    return typeof fallback === 'string' ? fallback : key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
