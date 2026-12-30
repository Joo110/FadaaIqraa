import { useSyncExternalStore } from 'react';

/** What the visitor chose: a fixed theme, or `system` to follow the setting of their device. */
export type ThemePreference = 'light' | 'dark' | 'system';

/** The theme the page is drawn in. */
export type Theme = 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

/** `public/boot.js` reads the same key before the first paint. */
const THEME_STORAGE_KEY = 'fadaa-iqraa.theme';

const SYSTEM_DARK = '(prefers-color-scheme: dark)';

const listeners = new Set<() => void>();

function systemTheme(): Theme {
  return typeof window.matchMedia === 'function' && window.matchMedia(SYSTEM_DARK).matches ? 'dark' : 'light';
}

export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function resolveTheme(preference: ThemePreference): Theme {
  return preference === 'system' ? systemTheme() : preference;
}

/** Puts the theme on `<html>`, where the style sheet reads it, and tells the components that show it. */
export function applyTheme(): void {
  document.documentElement.dataset.theme = resolveTheme(readThemePreference());

  for (const listener of listeners) {
    listener();
  }
}

export function setThemePreference(preference: ThemePreference): void {
  try {
    if (preference === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Without storage the choice still applies to this visit.
    document.documentElement.dataset.theme = resolveTheme(preference);

    for (const listener of listeners) {
      listener();
    }

    return;
  }

  applyTheme();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export interface ThemeState {
  preference: ThemePreference;
  theme: Theme;
  setPreference: (preference: ThemePreference) => void;
}

/** The visitor's choice, the theme in effect and the way to change it. */
export function useTheme(): ThemeState {
  const preference = useSyncExternalStore(subscribe, readThemePreference);
  const theme = useSyncExternalStore(subscribe, currentTheme);

  return { preference, theme, setPreference: setThemePreference };
}

// A visitor who made no choice follows their device, also when it switches while the page is open.
if (typeof window.matchMedia === 'function') {
  window.matchMedia(SYSTEM_DARK).addEventListener('change', () => {
    if (readThemePreference() === 'system') {
      applyTheme();
    }
  });
}

// A choice made in another tab applies here as well.
window.addEventListener('storage', (event) => {
  if (event.key === THEME_STORAGE_KEY || event.key === null) {
    applyTheme();
  }
});

// `boot.js` has normally done this already; this covers the cases where it did not run.
applyTheme();
