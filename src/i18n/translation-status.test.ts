import { describe, expect, it } from 'vitest';

import { APP_LANGUAGES, SUPPORTED_LANGUAGE_CODES } from './languages';
import translationStatus from './translation-status.json';

type Tree = { [key: string]: string | Tree };

const ADMIN_NAMESPACES = new Set(['admin']);

const files = import.meta.glob<Tree>('./locales/*/*.json', { eager: true, import: 'default' });

function flatten(node: Tree, prefix = '', out = new Map<string, string>()): Map<string, string> {
  for (const [key, value] of Object.entries(node)) {
    const full = prefix ? `${prefix}.${key}` : key;

    if (typeof value === 'string') {
      out.set(full, value);
    } else {
      flatten(value, full, out);
    }
  }

  return out;
}

function placeholders(text: string): string {
  return [...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)]
    .map((match) => match[1])
    .sort()
    .join(',');
}

const resources = new Map<string, Map<string, Map<string, string>>>();

for (const [file, tree] of Object.entries(files)) {
  const match = /^\.\/locales\/([^/]+)\/([^/]+)\.json$/.exec(file);

  if (match?.[1] && match[2]) {
    const byNamespace = resources.get(match[1]) ?? new Map<string, Map<string, string>>();
    byNamespace.set(match[2], flatten(tree));
    resources.set(match[1], byNamespace);
  }
}

const source = resources.get('ar') ?? new Map<string, Map<string, string>>();

describe('translation files', () => {
  it('only contains folders for registered languages', () => {
    expect([...resources.keys()].filter((code) => !SUPPORTED_LANGUAGE_CODES.includes(code))).toEqual([]);
  });

  it('keeps every translated string aligned with the Arabic source', () => {
    const problems: string[] = [];

    for (const [language, namespaces] of resources) {
      for (const [namespace, entries] of namespaces) {
        const sourceEntries = source.get(namespace);

        if (!sourceEntries) {
          problems.push(`${language}/${namespace}: unknown namespace`);
          continue;
        }

        for (const [key, value] of entries) {
          const original = sourceEntries.get(key);

          if (original === undefined) {
            problems.push(`${language}/${namespace}: unknown key ${key}`);
          } else if (value.trim() === '') {
            problems.push(`${language}/${namespace}: empty ${key}`);
          } else if (placeholders(value) !== placeholders(original)) {
            problems.push(`${language}/${namespace}: placeholders differ in ${key}`);
          }
        }
      }
    }

    expect(problems).toEqual([]);
  });

  it('has every text in every one of the thirty languages', () => {
    const missing: string[] = [];

    for (const code of SUPPORTED_LANGUAGE_CODES) {
      for (const [namespace, entries] of source) {
        const translated = resources.get(code)?.get(namespace);

        for (const key of entries.keys()) {
          if (!translated?.has(key)) {
            missing.push(`${code}/${namespace}: ${key}`);
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });

  it('writes each language in its own script', () => {
    // A sample of the scripts a wrong or copied file would get wrong: the share of letters in the expected script.
    const scripts: Record<string, RegExp> = {
      ar: /\p{Script=Arabic}/u,
      ur: /\p{Script=Arabic}/u,
      fa: /\p{Script=Arabic}/u,
      ps: /\p{Script=Arabic}/u,
      ru: /\p{Script=Cyrillic}/u,
      kk: /\p{Script=Cyrillic}/u,
      hi: /\p{Script=Devanagari}/u,
      bn: /\p{Script=Bengali}/u,
      'zh-CN': /\p{Script=Han}/u,
      'zh-TW': /\p{Script=Han}/u,
      ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
      ko: /\p{Script=Hangul}/u,
    };

    for (const language of APP_LANGUAGES) {
      const expected = scripts[language.code] ?? /\p{Script=Latin}/u;
      let inScript = 0;
      let letters = 0;

      for (const entries of resources.get(language.code)?.values() ?? []) {
        for (const value of entries.values()) {
          for (const character of value.replace(/\{\{.*?\}\}/g, '')) {
            if (/\p{L}/u.test(character)) {
              letters += 1;
              inScript += expected.test(character) ? 1 : 0;
            }
          }
        }
      }

      expect(letters, language.code).toBeGreaterThan(0);
      expect(inScript / letters, language.code).toBeGreaterThan(0.8);
    }
  });

  it('does not reuse one translation for several languages', () => {
    const flat = new Map<string, Map<string, string>>();

    for (const [language, namespaces] of resources) {
      const all = new Map<string, string>();

      for (const [namespace, entries] of namespaces) {
        for (const [key, value] of entries) {
          all.set(`${namespace}:${key}`, value);
        }
      }

      flat.set(language, all);
    }

    const copies: string[] = [];
    const codes = [...flat.keys()];

    for (let left = 0; left < codes.length; left += 1) {
      for (let right = left + 1; right < codes.length; right += 1) {
        const first = flat.get(codes[left] as string) as Map<string, string>;
        const second = flat.get(codes[right] as string) as Map<string, string>;
        let same = 0;

        for (const [key, value] of first) {
          same += second.get(key) === value ? 1 : 0;
        }

        // Closely related languages share some wording; a file that is mostly the same was copied.
        if (first.size > 0 && same / first.size > 0.6) {
          copies.push(`${codes[left]} and ${codes[right]}: ${same} of ${first.size} texts are identical`);
        }
      }
    }

    expect(copies).toEqual([]);
  });

  it('does not pass English text off as a translation', () => {
    const english = resources.get('en');
    const copied: string[] = [];

    for (const [language, namespaces] of resources) {
      if (language === 'ar' || language === 'en') {
        continue;
      }

      let identical = 0;
      let total = 0;

      for (const [namespace, entries] of namespaces) {
        for (const [key, value] of entries) {
          total += 1;

          if (/[A-Za-z]{4,}/.test(value.replace(/\{\{.*?\}\}/g, '')) && value === english?.get(namespace)?.get(key)) {
            identical += 1;
          }
        }
      }

      if (total > 0 && identical / total > 0.2) {
        copied.push(`${language}: ${identical} of ${total} strings are identical to English`);
      }
    }

    expect(copied).toEqual([]);
  });

  it('does not pass Arabic text off as a translation', () => {
    const copied: string[] = [];

    for (const [language, namespaces] of resources) {
      if (language === 'ar') {
        continue;
      }

      let identical = 0;
      let total = 0;

      for (const [namespace, entries] of namespaces) {
        for (const [key, value] of entries) {
          total += 1;

          if (/[؀-ۿ]/.test(value) && value === source.get(namespace)?.get(key)) {
            identical += 1;
          }
        }
      }

      if (total > 0 && identical / total > 0.05) {
        copied.push(`${language}: ${identical} of ${total} strings are identical to Arabic`);
      }
    }

    expect(copied).toEqual([]);
  });

  it('reports a translation status that matches the files', () => {
    const totals = { public: 0, admin: 0 };

    for (const [namespace, entries] of source) {
      totals[ADMIN_NAMESPACES.has(namespace) ? 'admin' : 'public'] += entries.size;
    }

    expect(translationStatus.totals).toEqual(totals);

    const counts: Record<string, { public: number; admin: number } | undefined> = translationStatus.languages;

    for (const language of APP_LANGUAGES) {
      const actual = { public: 0, admin: 0 };

      for (const [namespace, entries] of resources.get(language.code) ?? []) {
        actual[ADMIN_NAMESPACES.has(namespace) ? 'admin' : 'public'] += entries.size;
      }

      expect(counts[language.code], language.code).toEqual(actual);
      expect(language.publicCoverage, language.code).toBe(actual.public === totals.public ? 'complete' : actual.public > 0 ? 'partial' : 'none');
    }
  });

  it('marks only Arabic as source text and never calls a draft reviewed', () => {
    expect(APP_LANGUAGES.filter((language) => language.status === 'source').map((language) => language.code)).toEqual(['ar']);
    expect(APP_LANGUAGES.filter((language) => language.status === 'unreviewed').map((language) => language.code)).toEqual(['en']);
    expect(APP_LANGUAGES.filter((language) => language.status === 'machine-draft')).toHaveLength(28);
  });
});
