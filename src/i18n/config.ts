import i18n from 'i18next';
import type { BackendModule, ResourceKey } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANGUAGE_CODE, fallbackLanguages, findLanguage, registerRemoteLanguages, resolveLanguage, subscribeToLanguages } from './languages';
import type { RemoteLanguage } from './languages';
import arAcademies from './locales/ar/academies.json';
import arAuth from './locales/ar/auth.json';
import arCommon from './locales/ar/common.json';
import arHome from './locales/ar/home.json';
import arLibrary from './locales/ar/library.json';
import arMedia from './locales/ar/media.json';
import arNavigation from './locales/ar/navigation.json';
import arQuestions from './locales/ar/questions.json';
import arStations from './locales/ar/stations.json';

export const NAMESPACES = ['common', 'navigation', 'home', 'stations', 'academies', 'library', 'media', 'questions', 'auth', 'admin'] as const;

export type Namespace = (typeof NAMESPACES)[number];

/**
 * The Arabic texts every visitor may need, shipped with the application so that the default language never waits.
 * The dictionary of the dashboard is the largest one and only its users need it, so it is loaded on demand like
 * the dictionaries of the other languages.
 */
export const arabicResources = {
  common: arCommon,
  navigation: arNavigation,
  home: arHome,
  stations: arStations,
  academies: arAcademies,
  library: arLibrary,
  media: arMedia,
  questions: arQuestions,
  auth: arAuth,
} as const;

/** The shape of every dictionary, the lazily loaded one included; this is what `t()` is typed against. */
export type TranslationResources = typeof arabicResources & { admin: typeof import('./locales/ar/admin.json') };

const LANGUAGE_STORAGE_KEY = 'fadaa-iqraa.language';

/**
 * Every `locales/<code>/<namespace>.json` file in the project. Adding a folder is all it takes to give a language an
 * interface translation: the files are found here and loaded when the language is selected.
 */
const lazyLocales = import.meta.glob<{ default: ResourceKey }>([
  './locales/*/*.json',
  '!./locales/ar/{academies,auth,common,home,library,media,navigation,questions,stations}.json',
]);

/** The codes that have a locale folder, Arabic included. */
export const BUNDLED_LANGUAGE_CODES: ReadonlySet<string> = new Set([
  DEFAULT_LANGUAGE_CODE,
  ...Object.keys(lazyLocales).map((file) => file.split('/')[2] as string),
]);

const lazyBackend: BackendModule = {
  type: 'backend',
  init() {
    return undefined;
  },
  read(languageCode, namespace, callback) {
    const load = lazyLocales[`./locales/${languageCode}/${namespace}.json`];

    if (!load) {
      // A language the server registered without an interface translation: nothing to load, and every text comes
      // from the fallback languages.
      callback(null, {});
      return;
    }

    load()
      .then((module) => callback(null, module.default))
      .catch((error: unknown) => callback(error instanceof Error ? error : new Error(String(error)), null));
  },
};

/**
 * The language to start in: the visitor's stored choice, or Arabic for a first visit. A choice stored under a code
 * of an earlier version (`zh-Hans`) or for a language the server added resolves to its current code.
 */
export function readStoredLanguage(): string {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return resolveLanguage(stored)?.code ?? DEFAULT_LANGUAGE_CODE;
  } catch {
    return DEFAULT_LANGUAGE_CODE;
  }
}

function readRawStoredLanguage(): string | null {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeLanguage(code: string): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  } catch {
    return;
  }
}

/** Puts the language, its direction and its script on `<html>`, which is what the layout and the fonts key off. */
function applyDocumentLanguage(code: string): void {
  const active = findLanguage(code);
  const root = document.documentElement;

  root.lang = active.code;
  root.dir = active.dir;
  root.dataset.script = active.script;
}

function fallbackChain(code: string): string[] {
  return fallbackLanguages(code);
}

void i18n
  .use(lazyBackend)
  .use(initReactI18next)
  .init({
    lng: readStoredLanguage(),
    fallbackLng: fallbackChain,
    // The set of languages is not fixed at build time: the server can add one. `changeLanguage` below is the gate.
    supportedLngs: false,
    load: 'currentOnly',
    ns: ['common', 'navigation'],
    defaultNS: 'common',
    resources: { ar: arabicResources },
    partialBundledLanguages: true,
    interpolation: { escapeValue: false },
    react: { useSuspense: true },
  });

i18n.on('languageChanged', (code) => {
  applyDocumentLanguage(code);
});

applyDocumentLanguage(i18n.language);

// The server can change the direction of a language, so the document follows the registry as well as the selection.
subscribeToLanguages(() => applyDocumentLanguage(i18n.language));

/** Switches the interface language. Codes that do not name a registered language are ignored. */
export async function changeLanguage(code: string): Promise<void> {
  const target = resolveLanguage(code);

  if (!target) {
    return;
  }

  // Stored here, on a deliberate choice, and not on every change of language: at start-up the stored choice may name
  // a language that only the server knows, and it must survive until the server has been asked.
  storeLanguage(target.code);

  if (target.code !== i18n.language) {
    await i18n.changeLanguage(target.code);
  }
}

/** The language of the interface right now, as the API should be asked for it. */
export function currentLanguageCode(): string {
  return findLanguage(i18n.language).code;
}

/**
 * Tells the registry which languages the server has. A visitor whose stored choice is a language that only the
 * server knows starts in Arabic, because the registry is empty at start-up; once the server has answered, that
 * choice is restored here.
 */
export function syncLanguagesWithServer(languages: readonly RemoteLanguage[]): void {
  registerRemoteLanguages(languages, BUNDLED_LANGUAGE_CODES);

  const stored = resolveLanguage(readRawStoredLanguage());

  if (stored && stored.code !== i18n.language && i18n.language === DEFAULT_LANGUAGE_CODE && stored.code !== DEFAULT_LANGUAGE_CODE) {
    void i18n.changeLanguage(stored.code);
  }
}

export { i18n };
