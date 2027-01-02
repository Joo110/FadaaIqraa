import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminCountryService } from '../services/countryService';
import type { AdminCountry, AdminCountryListQuery, SaveCountryRequest } from '../types/country.types';

import { countryKeys } from './useCountries';

export const adminCountryKeys = {
  root: ['admin', 'countries'] as const,
  list: (query: AdminCountryListQuery) => ['admin', 'countries', 'list', query] as const,
  detail: (id: string) => ['admin', 'countries', 'detail', id] as const,
};

const INVALIDATIONS = [adminCountryKeys.root, countryKeys.root] as const;

export function useAdminCountries(query: AdminCountryListQuery) {
  return useQuery({
    queryKey: adminCountryKeys.list(query),
    queryFn: ({ signal }) => adminCountryService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

/** One country with its translations, which the list leaves out. */
export function useAdminCountry(id: string | null) {
  return useQuery({
    queryKey: adminCountryKeys.detail(id ?? ''),
    queryFn: ({ signal }) => adminCountryService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

export function useSaveCountry() {
  const { t } = useTranslation();

  return useApiMutation<AdminCountry, { id: string | null; request: SaveCountryRequest }>({
    mutationFn: ({ id, request }) => (id ? adminCountryService.update(id, request) : adminCountryService.create(request)),
    invalidate: INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

/**
 * Shows, hides, features or unfeatures a country from its row. The translations are not sent, so the API leaves
 * them as they are.
 */
export function useCountryFlags() {
  const { t } = useTranslation();

  return useApiMutation<AdminCountry, { country: AdminCountry; change: Partial<Pick<SaveCountryRequest, 'isActive' | 'isFeatured'>> }>({
    mutationFn: ({ country, change }) =>
      adminCountryService.update(country.id, {
        slug: country.slug,
        nameAr: country.nameAr,
        nameEn: country.nameEn,
        continent: country.continent,
        isActive: country.isActive,
        isFeatured: country.isFeatured,
        displayOrder: country.displayOrder,
        coverImageUrl: country.coverImageUrl,
        introAr: country.introAr,
        announcementAr: country.announcementAr,
        ...change,
      }),
    invalidate: INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteCountry() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminCountryService.remove(id),
    invalidate: INVALIDATIONS,
    deleted: (id) => [adminCountryKeys.detail(id)],
    successMessage: t('feedback.deleted'),
  });
}
