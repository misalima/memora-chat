import { useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'theme';

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
  } catch {
    // ignore
  }
  return 'system';
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === 'system') {
    return systemPrefersDark() ? 'dark' : 'light';
  }
  return preference;
}

export function applyTheme(preference: ThemePreference) {
  const resolved = resolveTheme(preference);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

export function getThemePreference(): ThemePreference {
  return readPreference();
}

export function setThemePreference(preference: ThemePreference) {
  localStorage.setItem(STORAGE_KEY, preference);
  applyTheme(preference);
}

/** @deprecated Prefer getThemePreference / resolveTheme. Kept for ThemeToggle. */
export type Theme = ResolvedTheme;

export function getTheme(): Theme {
  return resolveTheme(readPreference());
}

export function setTheme(theme: Theme) {
  setThemePreference(theme);
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(readPreference);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  useEffect(() => {
    applyTheme(preference);
  }, [preference, systemDark]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const theme: ResolvedTheme =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  const setPreferenceAndStore = (next: ThemePreference) => {
    setThemePreference(next);
    setPreference(next);
  };

  const toggle = () => {
    const next: ThemePreference = theme === 'dark' ? 'light' : 'dark';
    setPreferenceAndStore(next);
  };

  return {
    theme,
    preference,
    setPreference: setPreferenceAndStore,
    toggle,
  };
}
