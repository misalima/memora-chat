import { useEffect, useState } from 'react';

export type DictationLang = 'pt-BR' | 'en-US' | 'es-ES';

const STORAGE_KEY = 'dictationLang';

const SUPPORTED: DictationLang[] = ['pt-BR', 'en-US', 'es-ES'];

export function getDictationLang(): DictationLang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && SUPPORTED.includes(stored as DictationLang)) {
      return stored as DictationLang;
    }
  } catch {
    // ignore
  }
  return 'pt-BR';
}

export function setDictationLang(lang: DictationLang) {
  localStorage.setItem(STORAGE_KEY, lang);
}

export function useDictationLang() {
  const [lang, setLangState] = useState<DictationLang>(getDictationLang);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setLangState(getDictationLang());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setLang = (next: DictationLang) => {
    setDictationLang(next);
    setLangState(next);
  };

  return { lang, setLang };
}
