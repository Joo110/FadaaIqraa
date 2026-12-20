import translationStatus from './translation-status.json';

export type TextDirection = 'rtl' | 'ltr';

/**
 * How far the interface translation of a language can be trusted: `source` is the original text, `reviewed` has been
 * checked by a native speaker, `unreviewed` was written with the source but not checked, `machine-draft` was drafted by
 * a machine and is marked as such in the language menu, `none` has no locale files.
 */
export type TranslationStatus = 'source' | 'reviewed' | 'unreviewed' | 'machine-draft' | 'none';

export type TranslationCoverage = 'complete' | 'partial' | 'none';

/** ISO 15924 script code. It selects the font stack in `styles/globals.css`. */
export type ScriptCode = string;

export interface AppLanguage {
  /** Canonical BCP 47 tag: the name of the locale folder and the value of `<html lang>`. */
  code: string;
  /** The code the API stores and returns. Always the lower-case form of `code`. */
  backendCode: string;
  name: string;
  nativeName: string;
  dir: TextDirection;
  /** Locale passed to `Intl` for dates and numbers. */
  locale: string;
  script: ScriptCode;
  arabicScript: boolean;
  /** Whether the interface has been translated into this language. Content can be translated into any language. */
  bundled: boolean;
  status: TranslationStatus;
  publicCoverage: TranslationCoverage;
  adminCoverage: TranslationCoverage;
}

/** A language as the API describes it (`GET /languages`). */
export interface RemoteLanguage {
  code: string;
  name: string;
  nativeName: string;
  isRightToLeft: boolean;
  isActive?: boolean;
  isDefault?: boolean;
  displayOrder?: number;
}

interface LanguageDefinition {
  code: string;
  name: string;
  nativeName: string;
  dir?: TextDirection;
  locale?: string;
  script?: ScriptCode;
  status?: TranslationStatus;
}

/**
 * The languages the interface ships with. This list is the single place to register one in the frontend:
 * add an entry here and a folder `locales/<code>/` with the namespace files, and the selector, the document
 * direction, the fonts and the formatters pick it up.
 *
 * Languages an administrator adds on the server do not need an entry. They are merged in at runtime from
 * `GET /languages` (see `registerRemoteLanguages`), with their direction taken from the server and their
 * script and formats derived from the language tag.
 */
const LANGUAGE_DEFINITIONS: readonly LanguageDefinition[] = [
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl', script: 'Arab', locale: 'ar-u-nu-latn-ca-gregory', status: 'source' },
  { code: 'en', name: 'English', nativeName: 'English', status: 'unreviewed' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', dir: 'rtl', script: 'Arab', locale: 'ur-u-nu-latn' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', dir: 'rtl', script: 'Arab', locale: 'fa-u-nu-latn-ca-gregory' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', script: 'Beng', locale: 'bn-u-nu-latn' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', script: 'Deva', locale: 'hi-u-nu-latn' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '简体中文', script: 'Hans' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文', script: 'Hant' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', script: 'Jpan' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', script: 'Kore' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', script: 'Cyrl' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili' },
  { code: 'ha', name: 'Hausa', nativeName: 'Hausa' },
  { code: 'so', name: 'Somali', nativeName: 'Soomaali' },
  { code: 'ps', name: 'Pashto', nativeName: 'پښتو', dir: 'rtl', script: 'Arab', locale: 'ps-u-nu-latn-ca-gregory' },
  { code: 'ku', name: 'Kurdish (Kurmanji)', nativeName: 'Kurdî' },
  { code: 'az', name: 'Azerbaijani', nativeName: 'Azərbaycanca' },
  { code: 'uz', name: 'Uzbek', nativeName: 'Oʻzbekcha' },
  { code: 'kk', name: 'Kazakh', nativeName: 'Қазақша', script: 'Cyrl' },
  { code: 'sq', name: 'Albanian', nativeName: 'Shqip' },
  { code: 'bs', name: 'Bosnian', nativeName: 'Bosanski' },
];

/**
 * Other spellings that mean one of the registered languages. `zh`, `zh-Hans` and `zh-Hant` were the codes of
 * earlier versions, so a stored preference or an old link keeps working.
 */
const LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  zh: 'zh-CN',
  'zh-hans': 'zh-CN',
  'zh-hans-cn': 'zh-CN',
  'zh-sg': 'zh-CN',
  'zh-my': 'zh-CN',
  'zh-hant': 'zh-TW',
  'zh-hant-tw': 'zh-TW',
  'zh-hk': 'zh-TW',
  'zh-mo': 'zh-TW',
  in: 'id',
  iw: 'he',
};

/** Scripts written from right to left. Used only for languages the server did not describe. */
const RIGHT_TO_LEFT_SCRIPTS: ReadonlySet<string> = new Set(['Arab', 'Hebr', 'Syrc', 'Thaa', 'Nkoo', 'Adlm', 'Rohg', 'Mand', 'Samr']);

export const DEFAULT_LANGUAGE_CODE = 'ar';

const translatedCounts: Record<string, { public: number; admin: number } | undefined> = translationStatus.languages;

function coverage(translated: number, total: number): TranslationCoverage {
  if (total > 0 && translated >= total) {
    return 'complete';
  }

  return translated > 0 ? 'partial' : 'none';
}

/** `zh-cn` becomes `zh-CN`, `sr-latn-rs` becomes `sr-Latn-RS`. Returns `null` for anything that is not a language tag. */
export function canonicalLanguageTag(code: string | null | undefined): string | null {
  const trimmed = code?.trim().replace(/_/g, '-');

  if (!trimmed) {
    return null;
  }

  try {
    return Intl.getCanonicalLocales(trimmed)[0] ?? null;
  } catch {
    return null;
  }
}

function scriptOf(code: string): ScriptCode {
  try {
    return new Intl.Locale(code).maximize().script ?? 'Latn';
  } catch {
    return 'Latn';
  }
}

function build(definition: LanguageDefinition, bundled: boolean): AppLanguage {
  const script = definition.script ?? scriptOf(definition.code);
  const translated = translatedCounts[definition.code] ?? { public: 0, admin: 0 };

  return {
    code: definition.code,
    backendCode: definition.code.toLowerCase(),
    name: definition.name,
    nativeName: definition.nativeName,
    dir: definition.dir ?? (RIGHT_TO_LEFT_SCRIPTS.has(script) ? 'rtl' : 'ltr'),
    locale: definition.locale ?? definition.code,
    script,
    arabicScript: script === 'Arab',
    bundled,
    status: bundled ? (definition.status ?? 'machine-draft') : 'none',
    publicCoverage: bundled ? coverage(translated.public, translationStatus.totals.public) : 'none',
    adminCoverage: bundled ? coverage(translated.admin, translationStatus.totals.admin) : 'none',
  };
}

/** The languages the interface is translated into, in the order of the selector. */
export const APP_LANGUAGES: readonly AppLanguage[] = LANGUAGE_DEFINITIONS.map((definition) => build(definition, true));

export const SUPPORTED_LANGUAGE_CODES: string[] = APP_LANGUAGES.map((item) => item.code);

interface RegistryState {
  /** Every language that can be selected, built-in ones first. */
  languages: readonly AppLanguage[];
  /** Lower-case code to language, for built-in and server-registered languages alike. */
  byKey: ReadonlyMap<string, AppLanguage>;
  /** The languages offered to visitors. Kept here so that the same array is returned until the registry changes. */
  selectable: readonly AppLanguage[];
}

/** @param activeKeys Lower-case codes the server reported as active, or `null` before the server has answered. */
function createState(languages: readonly AppLanguage[], activeKeys: ReadonlySet<string> | null): RegistryState {
  return {
    languages,
    byKey: new Map(languages.map((item) => [item.backendCode, item])),
    selectable: activeKeys ? languages.filter((item) => activeKeys.has(item.backendCode)) : languages,
  };
}

let state: RegistryState = createState(APP_LANGUAGES, null);
let remoteSignature = '';

const listeners = new Set<() => void>();

export function subscribeToLanguages(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function resolveKey(code: string | null | undefined): string | null {
  const canonical = canonicalLanguageTag(code);

  if (!canonical) {
    return null;
  }

  let key = canonical.toLowerCase();

  // Walk from the full tag to its parents: `en-GB` resolves to `en`, `zh-Hant-HK` to `zh-TW` through its alias.
  while (key) {
    if (state.byKey.has(key)) {
      return key;
    }

    const alias = LANGUAGE_ALIASES[key];

    if (alias && state.byKey.has(alias.toLowerCase())) {
      return alias.toLowerCase();
    }

    const cut = key.lastIndexOf('-');
    key = cut > 0 ? key.slice(0, cut) : '';
  }

  return null;
}

/** The registered language a code refers to, or `null`. Case, underscores, regions and aliases are tolerated. */
export function resolveLanguage(code: string | null | undefined): AppLanguage | null {
  const key = resolveKey(code);
  return key ? (state.byKey.get(key) ?? null) : null;
}

export function isSupportedLanguage(code: string | null | undefined): code is string {
  return resolveLanguage(code) !== null;
}

/** Like `resolveLanguage`, but falls back to the default language so that callers always get a language. */
export function findLanguage(code: string | null | undefined): AppLanguage {
  return resolveLanguage(code) ?? (state.byKey.get(DEFAULT_LANGUAGE_CODE) as AppLanguage);
}

/** Every registered language: the built-in ones and those the server added. */
export function getLanguages(): readonly AppLanguage[] {
  return state.languages;
}

/**
 * The languages offered to visitors. Before the server has answered this is the built-in list; afterwards it is
 * limited to the languages that are active on the server, so a language an administrator switches off disappears.
 */
export function getSelectableLanguages(): readonly AppLanguage[] {
  return state.selectable;
}

/**
 * Merges the languages the server knows into the registry. A language without a built-in definition becomes
 * selectable at once: its direction comes from the server, its script and formats from the tag, and the interface
 * falls back to another language until a `locales/<code>/` folder exists. For built-in languages the server's
 * direction wins, which is how Kurdish written in Arabic script is switched to right-to-left.
 */
export function registerRemoteLanguages(remote: readonly RemoteLanguage[], bundledCodes: ReadonlySet<string> = new Set()): void {
  const signature = remote.map((item) => `${item.code}:${item.isRightToLeft ? 'r' : 'l'}:${item.isActive === false ? '0' : '1'}:${item.nativeName}`).join('|');

  if (signature === remoteSignature) {
    return;
  }

  remoteSignature = signature;

  const builtIn = new Map(APP_LANGUAGES.map((item) => [item.backendCode, item]));
  const merged = new Map<string, AppLanguage>(builtIn);
  const active = new Set<string>();
  const added: AppLanguage[] = [];

  for (const item of remote) {
    const canonical = canonicalLanguageTag(item.code);

    if (!canonical) {
      continue;
    }

    const key = canonical.toLowerCase();
    const dir: TextDirection = item.isRightToLeft ? 'rtl' : 'ltr';
    const known = builtIn.get(key);

    if (item.isActive !== false) {
      active.add(key);
    }

    if (known) {
      merged.set(key, known.dir === dir ? known : { ...known, dir });
      continue;
    }

    const language = build({ code: canonical, name: item.name, nativeName: item.nativeName || item.name, dir }, bundledCodes.has(canonical));

    merged.set(key, language);
    added.push(language);
  }

  const ordered = [...APP_LANGUAGES.map((item) => merged.get(item.backendCode) as AppLanguage), ...added];

  state = createState(ordered, remote.length > 0 ? active : null);
  listeners.forEach((listener) => listener());
}

/** Restores the built-in registry. Used by tests. */
export function resetLanguageRegistry(): void {
  remoteSignature = '';
  state = createState(APP_LANGUAGES, null);
  listeners.forEach((listener) => listener());
}

/**
 * The languages the interface falls back to, in order, when a text is missing in `code`. It mirrors the fallback of
 * the API: languages in Arabic script read Arabic before English, Traditional and Simplified Chinese borrow from
 * each other, and everything ends at Arabic, which is complete by definition.
 */
export function fallbackLanguages(code: string): string[] {
  const language = findLanguage(code);

  if (language.code === DEFAULT_LANGUAGE_CODE) {
    return [DEFAULT_LANGUAGE_CODE];
  }

  if (language.code === 'zh-TW') {
    return ['zh-CN', 'en', DEFAULT_LANGUAGE_CODE];
  }

  if (language.code === 'zh-CN') {
    return ['zh-TW', 'en', DEFAULT_LANGUAGE_CODE];
  }

  return language.arabicScript ? [DEFAULT_LANGUAGE_CODE, 'en'] : ['en', DEFAULT_LANGUAGE_CODE];
}

/** The registered language for a code of the API (`zh-cn`), matched exactly: no parent and no alias. */
export function findContentLanguage(code: string | null | undefined): AppLanguage | null {
  const key = code?.trim().toLowerCase();
  return key ? (state.byKey.get(key) ?? null) : null;
}

/**
 * The `lang` and `dir` attributes for text that is known to be in one language: a translation being edited, an
 * article shown in its original language. Empty for an unknown language, which leaves the text to `dir="auto"`.
 */
export function languageAttributes(code: string | null | undefined): { lang?: string; dir?: TextDirection } {
  const language = findContentLanguage(code);
  return language ? { lang: language.code, dir: language.dir } : {};
}
