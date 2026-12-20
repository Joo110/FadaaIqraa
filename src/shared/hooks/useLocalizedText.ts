import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { findLanguage } from '@/i18n/languages';

export type LocalizedPicker = (arabic: string | null | undefined, english?: string | null) => string;

export function useLocalizedText(): LocalizedPicker {
  const { i18n } = useTranslation();
  const prefersArabic = findLanguage(i18n.language).arabicScript;

  return useCallback(
    (arabic, english) => {
      const primary = prefersArabic ? arabic : english;
      const secondary = prefersArabic ? english : arabic;
      return primary?.trim() || secondary?.trim() || '';
    },
    [prefersArabic],
  );
}
