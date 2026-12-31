import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useCurrentLanguage } from '@/i18n/useLanguages';

import type { PrayerLocation } from './prayer.types';

/** The name of a country in the language of the interface, from the browser's own data. */
export function useCountryName(): (code: string) => string {
  const { locale } = useCurrentLanguage();

  return useMemo(() => {
    let names: Intl.DisplayNames | null = null;

    try {
      names = new Intl.DisplayNames([locale], { type: 'region' });
    } catch {
      names = null;
    }

    return (code: string) => {
      if (!code) {
        return '';
      }

      try {
        return names?.of(code) ?? code;
      } catch {
        return code;
      }
    };
  }, [locale]);
}

/** How a place is written on the bar: the city, in Arabic where the interface is Arabic and the list has the name, and its country. */
export function usePlaceLabel(): (location: PrayerLocation) => string {
  const { t } = useTranslation('common');
  const { code } = useCurrentLanguage();
  const countryName = useCountryName();

  return (location) => {
    const city = (code === 'ar' ? location.nameAr : null) ?? location.name ?? t('prayer.myLocation');
    const country = countryName(location.country);

    return country ? t('prayer.place', { city, country }) : city;
  };
}
