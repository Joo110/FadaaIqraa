import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { countryService } from '../services/countryService';
import type { CountryListQuery, CountrySummary } from '../types/country.types';

const TEN_MINUTES = 10 * 60_000;

export const countryKeys = {
  root: ['countries'] as const,
  list: (query: CountryListQuery) => ['countries', 'list', query] as const,
  detail: (slug: string) => ['countries', 'detail', slug] as const,
};

/** Every visible country. The list is small and changes rarely, so the whole site shares one copy of it. */
export function useCountries(enabled = true) {
  return useQuery({
    queryKey: countryKeys.list({}),
    queryFn: ({ signal }) => countryService.list({}, signal),
    staleTime: TEN_MINUTES,
    enabled,
  });
}

export function useCountryDetails(slug: string | undefined) {
  return useQuery({
    queryKey: countryKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => countryService.get(slug ?? '', signal),
    placeholderData: keepPreviousData,
    enabled: Boolean(slug),
  });
}

type NamedCountry = Pick<CountrySummary, 'code' | 'name' | 'nameLanguageCode'>;

export interface CountryNames {
  /** The country behind a code, once the list has arrived. */
  find: (code: string | null | undefined) => CountrySummary | undefined;
  /** The name to show for a country in the language of the interface. */
  label: (country: NamedCountry) => string;
  /** The name for a code; the code itself while the list is on its way or when the country is hidden. */
  nameOf: (code: string | null | undefined) => string;
  isLoading: boolean;
}

function primaryTag(code: string): string {
  return code.toLowerCase().split('-')[0] ?? '';
}

/**
 * The name of a region in the language of the interface, from what the browser itself knows: no request is made.
 * The few names the platform words in its own way come from the dictionary. `null` for a code nothing knows.
 */
export function useRegionName(): (code: string) => string | null {
  const { t, i18n } = useTranslation('common');
  const language = i18n.language;

  return useMemo(() => {
    let regions: Intl.DisplayNames | null = null;

    try {
      regions = new Intl.DisplayNames([language], { type: 'region', fallback: 'none' });
    } catch {
      regions = null;
    }

    return (code: string) => {
      const key = code.toUpperCase();

      if (i18n.exists(`common:countryNames.${key}`)) {
        return t(`countryNames.${key}` as 'countryNames.PS');
      }

      try {
        return regions?.of(key) ?? null;
      } catch {
        return null;
      }
    };
  }, [language, i18n, t]);
}

/**
 * Names of countries in the language of the interface.
 *
 * The platform stores Arabic and English names and whatever the administration translated. For the other languages
 * the name comes from the browser's own list of regions, so a visitor reading Turkish sees Turkish country names
 * without anybody having typed them in. A few names the platform words in its own way have an entry in the
 * dictionary (`countryNames`), which wins over the browser.
 */
export function useCountryNames(enabled = true): CountryNames {
  const { i18n } = useTranslation('common');
  const countries = useCountries(enabled);
  const regionName = useRegionName();
  const language = i18n.language;
  const list = countries.data;
  const isLoading = countries.isPending;

  return useMemo(() => {
    const byCode = new Map((list ?? []).map((country) => [country.code, country]));
    const interfaceTag = primaryTag(language);

    const label = (country: NamedCountry): string => (primaryTag(country.nameLanguageCode) === interfaceTag ? country.name : (regionName(country.code) ?? country.name));

    const find = (code: string | null | undefined) => (code ? byCode.get(code.toUpperCase()) : undefined);

    return {
      find,
      label,
      nameOf: (code) => {
        const country = find(code);

        // While the list is on its way, or for a country the site no longer shows, the browser's own name stands in.
        return country ? label(country) : code ? (regionName(code) ?? code.toUpperCase()) : '';
      },
      isLoading,
    };
  }, [list, language, isLoading, regionName]);
}
