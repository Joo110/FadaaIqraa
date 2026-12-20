import { afterEach, describe, expect, it } from 'vitest';

import { changeLanguage, currentLanguageCode, i18n, readStoredLanguage, syncLanguagesWithServer } from './config';
import {
  APP_LANGUAGES,
  canonicalLanguageTag,
  DEFAULT_LANGUAGE_CODE,
  fallbackLanguages,
  findContentLanguage,
  findLanguage,
  getLanguages,
  getSelectableLanguages,
  isSupportedLanguage,
  languageAttributes,
  registerRemoteLanguages,
  resetLanguageRegistry,
  resolveLanguage,
  SUPPORTED_LANGUAGE_CODES,
} from './languages';
import type { RemoteLanguage } from './languages';

const REQUIRED_CODES = [
  'ar', 'en', 'fr', 'es', 'de', 'tr', 'ur', 'fa', 'id', 'ms', 'bn', 'hi', 'zh-CN', 'zh-TW', 'ja', 'ko', 'ru', 'pt', 'it', 'nl', 'sw', 'ha', 'so', 'ps', 'ku', 'az', 'uz', 'kk', 'sq', 'bs',
];

/** The built-in languages the way a server reports them, all active. */
function serverList(extra: RemoteLanguage[] = [], change: (language: RemoteLanguage) => RemoteLanguage = (language) => language): RemoteLanguage[] {
  return [
    ...APP_LANGUAGES.map((language) => change({ code: language.backendCode, name: language.name, nativeName: language.nativeName, isRightToLeft: language.dir === 'rtl', isActive: true })),
    ...extra,
  ];
}

afterEach(() => {
  resetLanguageRegistry();
});

describe('interface languages', () => {
  it('lists the thirty required languages once each, with Arabic as the default', () => {
    expect(SUPPORTED_LANGUAGE_CODES).toHaveLength(30);
    expect(new Set(SUPPORTED_LANGUAGE_CODES).size).toBe(30);
    expect([...SUPPORTED_LANGUAGE_CODES].sort()).toEqual([...REQUIRED_CODES].sort());
    expect(DEFAULT_LANGUAGE_CODE).toBe('ar');
    expect(APP_LANGUAGES[0]?.code).toBe('ar');
  });

  it('marks exactly the right-to-left languages as RTL', () => {
    const rtl = APP_LANGUAGES.filter((language) => language.dir === 'rtl').map((language) => language.code);

    expect(rtl.sort()).toEqual(['ar', 'fa', 'ps', 'ur']);
    expect(findLanguage('en').dir).toBe('ltr');
    expect(findLanguage('ku').dir).toBe('ltr');
  });

  it('gives every language the code the API uses, a script and a locale for dates and numbers', () => {
    for (const language of APP_LANGUAGES) {
      expect(language.backendCode, language.code).toBe(language.code.toLowerCase());
      expect(language.script, language.code).toMatch(/^[A-Z][a-z]{3}$/);
      expect(() => new Intl.DateTimeFormat(language.locale), language.code).not.toThrow();
      expect(() => new Intl.NumberFormat(language.locale), language.code).not.toThrow();
    }

    expect(findLanguage('zh-CN')).toMatchObject({ backendCode: 'zh-cn', script: 'Hans' });
    expect(findLanguage('zh-TW')).toMatchObject({ backendCode: 'zh-tw', script: 'Hant' });
    expect(findLanguage('ru').script).toBe('Cyrl');
    expect(findLanguage('ur')).toMatchObject({ script: 'Arab', arabicScript: true });
    expect(findLanguage('bn').script).toBe('Beng');
  });

  it('understands other spellings of a language, including the codes of earlier versions', () => {
    expect(resolveLanguage('zh-Hans')?.code).toBe('zh-CN');
    expect(resolveLanguage('zh-Hant')?.code).toBe('zh-TW');
    expect(resolveLanguage('zh')?.code).toBe('zh-CN');
    expect(resolveLanguage('zh-HK')?.code).toBe('zh-TW');
    expect(resolveLanguage('ZH_cn')?.code).toBe('zh-CN');
    expect(resolveLanguage('en-GB')?.code).toBe('en');
    expect(resolveLanguage('pt-BR')?.code).toBe('pt');
    expect(resolveLanguage('in')?.code).toBe('id');
    expect(canonicalLanguageTag('sr-latn-rs')).toBe('sr-Latn-RS');
    expect(canonicalLanguageTag('not a tag')).toBeNull();
  });

  it('falls back to Arabic for unknown or missing codes', () => {
    expect(isSupportedLanguage('xx')).toBe(false);
    expect(isSupportedLanguage(null)).toBe(false);
    expect(findLanguage('xx').code).toBe('ar');
    expect(findLanguage(undefined).code).toBe('ar');
  });

  it('falls back the way the API does: Arabic script reads Arabic first, the Chinese variants each other', () => {
    expect(fallbackLanguages('ar')).toEqual(['ar']);
    expect(fallbackLanguages('fr')).toEqual(['en', 'ar']);
    expect(fallbackLanguages('ur')).toEqual(['ar', 'en']);
    expect(fallbackLanguages('fa')).toEqual(['ar', 'en']);
    expect(fallbackLanguages('zh-TW')).toEqual(['zh-CN', 'en', 'ar']);
    expect(fallbackLanguages('zh-CN')).toEqual(['zh-TW', 'en', 'ar']);
  });
});

describe('languages registered on the server', () => {
  it('adds a language the interface was not built with, with the direction the server gives it', () => {
    registerRemoteLanguages(serverList([{ code: 'he', name: 'Hebrew', nativeName: 'עברית', isRightToLeft: true, isActive: true }]));

    const hebrew = resolveLanguage('he');

    expect(hebrew).toMatchObject({ code: 'he', backendCode: 'he', dir: 'rtl', script: 'Hebr', nativeName: 'עברית', bundled: false, publicCoverage: 'none' });
    expect(getSelectableLanguages()).toHaveLength(31);
    expect(getSelectableLanguages().at(-1)?.code).toBe('he');
    expect(languageAttributes('he')).toEqual({ lang: 'he', dir: 'rtl' });
    // A language without interface texts falls back like any other: Hebrew is not Arabic script, so English first.
    expect(fallbackLanguages('he')).toEqual(['en', 'ar']);
  });

  it('derives the script and the formats of an added language from its tag', () => {
    registerRemoteLanguages(
      serverList([
        { code: 'th', name: 'Thai', nativeName: 'ไทย', isRightToLeft: false, isActive: true },
        { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', isRightToLeft: false, isActive: true },
        { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', isRightToLeft: false, isActive: true },
        { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', isRightToLeft: false, isActive: true },
      ]),
    );

    expect(resolveLanguage('th')).toMatchObject({ script: 'Thai', dir: 'ltr', locale: 'th' });
    expect(resolveLanguage('uk')?.script).toBe('Cyrl');
    expect(resolveLanguage('el')?.script).toBe('Grek');
    expect(resolveLanguage('vi')?.script).toBe('Latn');
    expect(getSelectableLanguages()).toHaveLength(34);
  });

  it('lets the server decide the direction of a built-in language, such as Kurdish written in Arabic script', () => {
    registerRemoteLanguages(serverList([], (language) => (language.code === 'ku' ? { ...language, isRightToLeft: true } : language)));

    expect(findLanguage('ku').dir).toBe('rtl');
    expect(findLanguage('tr').dir).toBe('ltr');
    expect(getSelectableLanguages()).toHaveLength(30);
  });

  it('stops offering a language that was switched off, without forgetting it', () => {
    registerRemoteLanguages(serverList([], (language) => (language.code === 'nl' ? { ...language, isActive: false } : language)));

    expect(getSelectableLanguages().map((language) => language.code)).not.toContain('nl');
    expect(getSelectableLanguages()).toHaveLength(29);
    expect(getLanguages()).toHaveLength(30);
    // Content that exists in Dutch can still be labelled.
    expect(findContentLanguage('nl')?.nativeName).toBe('Nederlands');
  });

  it('matches content languages exactly, without parents or aliases', () => {
    expect(findContentLanguage('zh-cn')?.code).toBe('zh-CN');
    expect(findContentLanguage('ZH-TW')?.code).toBe('zh-TW');
    expect(findContentLanguage('zh')).toBeNull();
    expect(findContentLanguage('en-gb')).toBeNull();
    expect(languageAttributes('xx')).toEqual({});
    expect(languageAttributes(null)).toEqual({});
  });
});

describe('language switching', () => {
  it('starts in Arabic with a right-to-left document', () => {
    expect(i18n.language).toBe('ar');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.dataset.script).toBe('Arab');
    expect(i18n.t('actions.save')).toBe('حفظ');
    expect(currentLanguageCode()).toBe('ar');
  });

  it('switches to English, flips the direction and remembers the choice', async () => {
    await changeLanguage('en');

    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.dataset.script).toBe('Latn');
    expect(i18n.t('actions.save')).toBe('Save');
    expect(window.localStorage.getItem('fadaa-iqraa.language')).toBe('en');
    expect(readStoredLanguage()).toBe('en');
  });

  it('keeps a right-to-left document for Urdu and ignores unsupported codes', async () => {
    await changeLanguage('ur');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ur');
    expect(document.documentElement.dataset.script).toBe('Arab');

    await changeLanguage('xx');
    expect(i18n.language).toBe('ur');
  });

  it('marks the document with the script, which is what selects the fonts', async () => {
    const scripts: Record<string, string> = { 'zh-CN': 'Hans', 'zh-TW': 'Hant', ja: 'Jpan', ko: 'Kore', hi: 'Deva', bn: 'Beng', kk: 'Cyrl', fa: 'Arab', sw: 'Latn' };

    for (const [code, script] of Object.entries(scripts)) {
      await changeLanguage(code);
      expect(document.documentElement.lang, code).toBe(code);
      expect(document.documentElement.dataset.script, code).toBe(script);
    }
  });

  it('accepts an alias and switches to the language it names', async () => {
    await changeLanguage('zh-Hant');

    expect(i18n.language).toBe('zh-TW');
    expect(document.documentElement.lang).toBe('zh-TW');
    expect(window.localStorage.getItem('fadaa-iqraa.language')).toBe('zh-TW');
    expect(currentLanguageCode()).toBe('zh-TW');
  });

  it('ignores a stored language that is not supported', () => {
    window.localStorage.setItem('fadaa-iqraa.language', 'xx');
    expect(readStoredLanguage()).toBe('ar');
  });

  it('reads a choice stored under the code of an earlier version', () => {
    window.localStorage.setItem('fadaa-iqraa.language', 'zh-Hans');
    expect(readStoredLanguage()).toBe('zh-CN');
  });

  it('restores a stored choice for a language that only the server knows, once the server has answered', async () => {
    window.localStorage.setItem('fadaa-iqraa.language', 'he');
    // At start-up the registry holds the built-in languages only, so the page opens in Arabic.
    expect(readStoredLanguage()).toBe('ar');

    syncLanguagesWithServer(serverList([{ code: 'he', name: 'Hebrew', nativeName: 'עברית', isRightToLeft: true, isActive: true }]));

    await expect.poll(() => i18n.language).toBe('he');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.dataset.script).toBe('Hebr');
    // No interface texts exist for Hebrew: nothing is missing on screen, the texts come from the fallback languages.
    expect(i18n.t('actions.save')).toBe('Save');
    expect(window.localStorage.getItem('fadaa-iqraa.language')).toBe('he');
  });

  it('follows the server when it changes the direction of the language in use', async () => {
    await changeLanguage('ku');
    expect(document.documentElement.dir).toBe('ltr');

    syncLanguagesWithServer(serverList([], (language) => (language.code === 'ku' ? { ...language, isRightToLeft: true } : language)));

    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ku');
  });
});
