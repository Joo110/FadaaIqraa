/**
 * Builds the list of the 114 surahs the Quran page browses by, from the `quran-meta` package (a development
 * dependency, MIT licence):
 *
 *   src/modules/hubs/data/surahs.json   one entry per surah in order: [Arabic name, Latin transliteration]
 *
 * The Arabic names are the package's names without vowel marks, which it checks against the data of the King Fahd
 * Glorious Qur'an Printing Complex; the transliterations correspond to the Tanzil metadata (CC BY 3.0). Nothing is
 * typed by hand here. The file is committed, so building the site does not need the package. Run
 * `npm run quran:data` after updating the package.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { surahNamesAr, surahNamesEn } from 'quran-meta/i18n';

const SURAH_COUNT = 114;
const target = resolve(dirname(fileURLToPath(import.meta.url)), '../src/modules/hubs/data');

const surahs = [];

for (let number = 1; number <= SURAH_COUNT; number += 1) {
  const arabic = surahNamesAr[number]?.[1]?.trim();
  const latin = surahNamesEn[number]?.[0]?.trim();

  if (!arabic || !latin) {
    throw new Error(`The package has no name for surah ${number}.`);
  }

  surahs.push([arabic, latin]);
}

// The lists of the package are padded with an empty entry at each end; anything else after the last surah would
// mean the package counts differently from this script.
const named = (list) => list.filter((entry) => Array.isArray(entry) && entry.length > 0).length;

if (named(surahNamesAr) !== SURAH_COUNT || named(surahNamesEn) !== SURAH_COUNT) {
  throw new Error('The package does not list exactly 114 surahs.');
}

mkdirSync(target, { recursive: true });
writeFileSync(resolve(target, 'surahs.json'), `${JSON.stringify(surahs)}\n`, 'utf8');
console.log(`surahs.json: ${surahs.length} surahs`);
