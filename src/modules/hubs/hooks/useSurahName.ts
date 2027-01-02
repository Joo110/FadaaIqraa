import { useCurrentLanguage } from '@/i18n/useLanguages';

import type { Surah } from '../data/surahs';

/**
 * The name of a surah for the language of the interface: its Arabic name where the language is written in the
 * Arabic script, and the name in Latin letters elsewhere.
 */
export function useSurahName(): (surah: Surah) => string {
  const { arabicScript } = useCurrentLanguage();

  return (surah) => (arabicScript ? surah.arabic : surah.latin);
}
