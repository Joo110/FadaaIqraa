import names from './surahs.json';

/** One surah of the Quran: its number in the mushaf, its Arabic name and the name in Latin letters. */
export interface Surah {
  number: number;
  arabic: string;
  latin: string;
}

export const SURAH_COUNT = 114;

/**
 * The 114 surahs in the order of the mushaf. The names are generated from the `quran-meta` package by
 * `scripts/build-surah-data.mjs`; nothing here is typed by hand.
 */
export const SURAHS: readonly Surah[] = (names as string[][]).map(([arabic = '', latin = ''], index) => ({ number: index + 1, arabic, latin }));

export function findSurah(number: number | null | undefined): Surah | undefined {
  return typeof number === 'number' && Number.isInteger(number) && number >= 1 && number <= SURAH_COUNT ? SURAHS[number - 1] : undefined;
}

/** Reads the number of a surah from an address. Anything that is not a whole number from 1 to 114 is nothing. */
export function parseSurahNumber(value: string | null | undefined): number | null {
  const number = /^\d{1,3}$/.test(value ?? '') ? Number(value) : Number.NaN;

  return findSurah(number) ? number : null;
}
