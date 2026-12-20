import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { findLanguage, getLanguages, getSelectableLanguages, subscribeToLanguages } from './languages';
import type { AppLanguage } from './languages';

/** The languages a visitor can choose. Updates when the server reports a new or a deactivated language. */
export function useSelectableLanguages(): readonly AppLanguage[] {
  return useSyncExternalStore(subscribeToLanguages, getSelectableLanguages, getSelectableLanguages);
}

/** Every registered language, active or not. Content can be translated into any of them. */
export function useRegisteredLanguages(): readonly AppLanguage[] {
  return useSyncExternalStore(subscribeToLanguages, getLanguages, getLanguages);
}

/** The language of the interface, with its direction, script and formats. */
export function useCurrentLanguage(): AppLanguage {
  const { i18n } = useTranslation();

  // Subscribing keeps the direction current when the server changes it for the selected language.
  useSyncExternalStore(subscribeToLanguages, getLanguages, getLanguages);

  return findLanguage(i18n.language);
}
