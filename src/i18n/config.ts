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

export const NAMESPACES = ['common', 'navigation', 'home', 'stations', 'academies', 'library', 'media', 'questions', 'auth', 'admin', 'directory', 'member', 'hubs'] as const;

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
export type TranslationResources = typeof arabicResources & {
  admin: typeof import('./locales/ar/admin.json');
  /** Countries, scholars and representatives: pages most visits never open, so their texts load with them. */
  directory: typeof import('./locales/ar/directory.json');
  /** The library, the playlists, the preferences and the notifications of a signed-in member. */
  member: typeof import('./locales/ar/member.json');
  /** The themed pages: Quran, knowledge, Hajj and Umrah, family and Ramadan. */
  hubs: typeof import('./locales/ar/hubs.json');
};

const LANGUAGE_STORAGE_KEY = 'fadaa-iqraa.language';

/** The query parameter with which a link opens the site in a language: `…/series?lang=tr`. The API reads the same name. */
export const LANGUAGE_PARAMETER = 'lang';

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

/**
 * The language a link asked for (`?lang=tr`), taken out of the address bar: a reload or a copied address then follows
 * the reader's own choice again. `public/boot.js` has read the same parameter for the request it sends early.
 */
function takeAddressLanguage(): string | null {
  try {
    const address = new URL(window.location.href);
    const asked = address.searchParams.get(LANGUAGE_PARAMETER);

    if (asked === null) {
      return null;
    }

    address.searchParams.delete(LANGUAGE_PARAMETER);
    window.history.replaceState(window.history.state, '', `${address.pathname}${address.search}${address.hash}`);

    return asked.trim() || null;
  } catch {
    return null;
  }
}

/** What the link asked for, as it was written. A language that only the server knows is resolved once the server has answered. */
let askedByAddress = takeAddressLanguage();
/** The language the page was opened in through its address, while the interface is still in it. */
let addressLanguage: string | null = null;

function startLanguage(): string {
  const asked = resolveLanguage(askedByAddress);

  if (!asked) {
    return readStoredLanguage();
  }

  // Following a link into a language is a choice like any other: the pages opened from there stay in it.
  askedByAddress = null;
  addressLanguage = asked.code;
  storeLanguage(asked.code);

  return asked.code;
}

/**
 * The language this page was opened in by a link that names one, or `null`. The page then is the page of that
 * language and says so in its canonical address; once the reader picks a language themselves it no longer is.
 */
export function languageFromAddress(): string | null {
  return addressLanguage;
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

/** The groups of texts the home page shows, besides those of the menu. */
const HOME_NAMESPACES: readonly Namespace[] = ['home', 'media', 'stations', 'academies', 'questions'];

/**
 * The groups of texts asked for at the start. The home page is part of the application, so when a visit starts
 * there its texts are asked for together with those of the menu, not one round of requests later. In Arabic they
 * are part of the application and nothing is asked for at all.
 */
function startNamespaces(): Namespace[] {
  const atHome = typeof window !== 'undefined' && window.location.pathname === '/';

  return atHome ? ['common', 'navigation', ...HOME_NAMESPACES] : ['common', 'navigation'];
}

void i18n
  .use(lazyBackend)
  .use(initReactI18next)
  .init({
    lng: startLanguage(),
    fallbackLng: fallbackChain,
    // The set of languages is not fixed at build time: the server can add one. `changeLanguage` below is the gate.
    supportedLngs: false,
    load: 'currentOnly',
    ns: startNamespaces(),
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

/**
 * Asks for groups of interface texts in the language of the moment, before a page needs them. A page is fetched
 * when its address is opened; its texts can travel at the same time instead of after it. It never fails: a group
 * that did not arrive is asked for again by the page that shows it.
 */
export async function loadTexts(namespaces: readonly Namespace[]): Promise<void> {
  if (namespaces.length === 0) {
    return;
  }

  try {
    await i18n.loadNamespaces([...namespaces]);
  } catch {
    // The page asks again when it is drawn.
  }
}

/** Switches the interface language. Codes that do not name a registered language are ignored. */
export async function changeLanguage(code: string): Promise<void> {
  const target = resolveLanguage(code);

  if (!target) {
    return;
  }

  // Stored here, on a deliberate choice, and not on every change of language: at start-up the stored choice may name
  // a language that only the server knows, and it must survive until the server has been asked.
  storeLanguage(target.code);
  askedByAddress = null;
  addressLanguage = null;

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

  // A link asked for a language the registry did not know at start-up: now that the server has answered it may.
  const asked = resolveLanguage(askedByAddress);

  if (asked) {
    askedByAddress = null;
    addressLanguage = asked.code;
    storeLanguage(asked.code);

    if (asked.code !== i18n.language) {
      void i18n.changeLanguage(asked.code);
    }

    return;
  }

  const stored = resolveLanguage(readRawStoredLanguage());

  if (stored && stored.code !== i18n.language && i18n.language === DEFAULT_LANGUAGE_CODE && stored.code !== DEFAULT_LANGUAGE_CODE) {
    void i18n.changeLanguage(stored.code);
  }
}

export { i18n };
