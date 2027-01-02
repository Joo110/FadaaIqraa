import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { authService, sessionStore, useSession } from '@/modules/authentication';

import type { CountrySummary } from '../types/country.types';

import { useCountryNames } from './useCountries';

const STORAGE_KEY = 'fadaa.country';
const SUGGESTION_KEY = 'fadaa.country.suggestion';
const CODE_PATTERN = /^[A-Z]{2}$/;

const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    return;
  } finally {
    listeners.forEach((listener) => listener());
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function asCode(value: string | null | undefined): string | null {
  const code = value?.trim().toUpperCase() ?? '';

  return CODE_PATTERN.test(code) ? code : null;
}

/** The country this device chose, whoever is signed in. */
export function storedCountryCode(): string | null {
  return asCode(read(STORAGE_KEY));
}

/**
 * The region the browser is set to ("ar-EG" names Egypt). It is only a hint about the visitor and never leaves the
 * device: nothing is looked up and no location is asked for.
 */
export function regionOfBrowser(): string | null {
  const tags = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]);

  for (const tag of tags) {
    try {
      const region = new Intl.Locale(tag).region;

      if (region && CODE_PATTERN.test(region)) {
        return region;
      }
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * The code of the country the visitor chose, without asking the API for anything: the account's country for a
 * member, the choice kept on this device otherwise.
 */
export function usePreferredCountryCode(): string | null {
  const { user } = useSession();
  const stored = useSyncExternalStore(subscribe, () => read(STORAGE_KEY), () => null);

  return asCode(user?.country) ?? asCode(stored);
}

export interface PreferredCountry {
  /** The chosen country, when it is one the platform shows. */
  country: CountrySummary | undefined;
  code: string | null;
  /** Stores the choice on this device and, for a member, in the account. `null` forgets it. */
  choose: (code: string | null) => void;
  /** A country to offer to a visitor who has not chosen: the region of the browser, unless it was turned down. */
  suggestion: CountrySummary | undefined;
  dismissSuggestion: () => void;
}

export function usePreferredCountry(): PreferredCountry {
  const { user } = useSession();
  const names = useCountryNames();
  const dismissed = useSyncExternalStore(subscribe, () => read(SUGGESTION_KEY), () => null);
  const code = usePreferredCountryCode();

  const choose = useCallback(
    (next: string | null) => {
      const value = asCode(next);

      write(STORAGE_KEY, value);

      if (user && asCode(user.country) !== value) {
        void authService
          .updateProfile({
            fullName: user.fullName,
            phoneNumber: user.phoneNumber,
            country: value,
            avatarUrl: user.avatarUrl,
            preferredLanguageCode: user.preferredLanguageCode,
          })
          .then((saved) => sessionStore.updateUser(saved))
          .catch(() => undefined);
      }
    },
    [user],
  );

  const dismissSuggestion = useCallback(() => write(SUGGESTION_KEY, 'dismissed'), []);

  return useMemo(() => {
    const region = code || dismissed ? null : regionOfBrowser();

    return {
      country: names.find(code),
      code,
      choose,
      suggestion: names.find(region),
      dismissSuggestion,
    };
  }, [code, dismissed, names, choose, dismissSuggestion]);
}
