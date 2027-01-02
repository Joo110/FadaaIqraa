import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const localesDir = path.join(root, 'src', 'i18n', 'locales');
const statusFile = path.join(root, 'src', 'i18n', 'translation-status.json');
const registryFile = path.join(root, 'src', 'i18n', 'languages.ts');

const SOURCE_LANGUAGE = 'ar';
const PUBLIC_NAMESPACES = ['common', 'navigation', 'home', 'stations', 'academies', 'library', 'media', 'questions', 'auth', 'directory', 'member', 'hubs'];
const ADMIN_NAMESPACES = ['admin'];
const NAMESPACES = [...PUBLIC_NAMESPACES, ...ADMIN_NAMESPACES];

const args = new Set(process.argv.slice(2));
const shouldWrite = args.has('--write');
const asMarkdown = args.has('--markdown');
// Every registered language must be complete. While a new language is being translated, this flag lets the check
// pass with gaps; the interface then shows the fallback language for the missing texts.
const allowIncomplete = args.has('--allow-incomplete');

/** More than this share of texts identical to another language means the file was copied, not translated. */
const COPIED_FROM_ARABIC_LIMIT = 0.05;
const COPIED_FROM_ENGLISH_LIMIT = 0.2;

function flatten(node, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(node)) {
    const full = prefix ? `${prefix}.${key}` : key;

    if (value !== null && typeof value === 'object') {
      flatten(value, full, out);
    } else {
      out.set(full, value);
    }
  }

  return out;
}

function placeholders(text) {
  return [...String(text).matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)]
    .map((match) => match[1])
    .sort()
    .join(',');
}

function readNamespace(language, namespace, errors) {
  const file = path.join(localesDir, language, `${namespace}.json`);

  if (!existsSync(file)) {
    return null;
  }

  try {
    return flatten(JSON.parse(readFileSync(file, 'utf8')));
  } catch (error) {
    errors.push(`${language}/${namespace}.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

function readLanguageCodes() {
  // The registry is the list of `{ code: 'xx', ... }` entries in LANGUAGE_DEFINITIONS.
  const text = readFileSync(registryFile, 'utf8');
  const start = text.indexOf('const LANGUAGE_DEFINITIONS');
  const end = text.indexOf('];', start);
  const codes = start < 0 ? [] : [...text.slice(start, end).matchAll(/\{ code: '([^']+)'/g)].map((match) => match[1]);

  if (codes.length === 0) {
    throw new Error(`No languages found in ${path.relative(root, registryFile)}`);
  }

  return codes;
}

const errors = [];
const source = new Map();

for (const namespace of NAMESPACES) {
  const keys = readNamespace(SOURCE_LANGUAGE, namespace, errors);

  if (!keys) {
    errors.push(`Source file ${SOURCE_LANGUAGE}/${namespace}.json is missing or invalid`);
    source.set(namespace, new Map());
    continue;
  }

  for (const [key, value] of keys) {
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${SOURCE_LANGUAGE}/${namespace}: "${key}" must be a non-empty string`);
    }
  }

  source.set(namespace, keys);
}

const count = (namespaces) => namespaces.reduce((sum, namespace) => sum + source.get(namespace).size, 0);
const totals = { public: count(PUBLIC_NAMESPACES), admin: count(ADMIN_NAMESPACES) };
const languages = {};
const registered = readLanguageCodes();
const english = new Map(NAMESPACES.map((namespace) => [namespace, readNamespace('en', namespace, []) ?? new Map()]));

for (const folder of readdirSync(localesDir)) {
  if (statSync(path.join(localesDir, folder)).isDirectory() && !registered.includes(folder)) {
    errors.push(`locales/${folder} is not a registered language. Add it to LANGUAGE_DEFINITIONS in src/i18n/languages.ts or remove the folder`);
  }
}

for (const language of registered) {
  const translated = { public: 0, admin: 0 };
  const missing = [];
  let sameAsArabic = 0;
  let sameAsEnglish = 0;

  for (const namespace of NAMESPACES) {
    const sourceKeys = source.get(namespace);
    const keys = language === SOURCE_LANGUAGE ? sourceKeys : readNamespace(language, namespace, errors);
    const scope = ADMIN_NAMESPACES.includes(namespace) ? 'admin' : 'public';

    if (!keys) {
      missing.push(`${namespace}.json`);
      continue;
    }

    for (const key of sourceKeys.keys()) {
      if (!keys.has(key)) {
        missing.push(`${namespace}:${key}`);
      }
    }

    for (const [key, value] of keys) {
      if (!sourceKeys.has(key)) {
        errors.push(`${language}/${namespace}: "${key}" does not exist in the Arabic source`);
        continue;
      }

      if (typeof value !== 'string' || value.trim() === '') {
        errors.push(`${language}/${namespace}: "${key}" is empty`);
        continue;
      }

      if (placeholders(value) !== placeholders(sourceKeys.get(key))) {
        errors.push(`${language}/${namespace}: "${key}" does not keep the placeholders of the source (${placeholders(sourceKeys.get(key)) || 'none'})`);
        continue;
      }

      translated[scope] += 1;

      if (language !== SOURCE_LANGUAGE && value === sourceKeys.get(key) && /[\u0600-\u06FF]/.test(value)) {
        sameAsArabic += 1;
      }

      if (language !== 'en' && language !== SOURCE_LANGUAGE && value === english.get(namespace).get(key) && /[A-Za-z]{4,}/.test(value.replace(/\{\{.*?\}\}/g, ''))) {
        sameAsEnglish += 1;
      }
    }
  }

  const done = translated.public + translated.admin;

  if (missing.length > 0 && !allowIncomplete) {
    errors.push(`${language}: ${missing.length} text(s) are missing, starting with ${missing.slice(0, 5).join(', ')}`);
  }

  if (done > 0 && sameAsArabic / done > COPIED_FROM_ARABIC_LIMIT) {
    errors.push(`${language}: ${sameAsArabic} of ${done} texts are identical to the Arabic source, which is a copy and not a translation`);
  }

  if (done > 0 && sameAsEnglish / done > COPIED_FROM_ENGLISH_LIMIT) {
    errors.push(`${language}: ${sameAsEnglish} of ${done} texts are identical to English, which is a copy and not a translation`);
  }

  languages[language] = translated;
}

const status = { totals, languages };
const serialized = `${JSON.stringify(status, null, 2)}\n`;
const percent = (value, total) => (total === 0 ? '100%' : `${Math.floor((value / total) * 100)}%`);

if (asMarkdown) {
  console.log('| Code | Public interface | Dashboard |');
  console.log('| --- | --- | --- |');

  for (const [language, translated] of Object.entries(languages)) {
    console.log(
      `| \`${language}\` | ${translated.public} / ${totals.public} (${percent(translated.public, totals.public)}) | ${translated.admin} / ${totals.admin} (${percent(translated.admin, totals.admin)}) |`,
    );
  }
} else {
  console.log(`Source language: ${SOURCE_LANGUAGE} (${totals.public} public strings, ${totals.admin} dashboard strings)`);

  for (const [language, translated] of Object.entries(languages)) {
    console.log(
      `${language.padEnd(8)} public ${String(translated.public).padStart(4)}/${totals.public} ${percent(translated.public, totals.public).padStart(4)}   dashboard ${String(translated.admin).padStart(4)}/${totals.admin} ${percent(translated.admin, totals.admin).padStart(4)}`,
    );
  }
}

if (shouldWrite) {
  writeFileSync(statusFile, serialized);
  console.log(`Wrote ${path.relative(root, statusFile)}`);
} else if (!existsSync(statusFile) || readFileSync(statusFile, 'utf8') !== serialized) {
  errors.push(`${path.relative(root, statusFile)} is out of date. Run: npm run i18n:status`);
}

if (errors.length > 0) {
  console.error(`\n${errors.length} problem(s):`);

  for (const message of errors.slice(0, 200)) {
    console.error(`- ${message}`);
  }

  process.exit(1);
}

if (!asMarkdown) {
  console.log('\nTranslation files are consistent.');
}
