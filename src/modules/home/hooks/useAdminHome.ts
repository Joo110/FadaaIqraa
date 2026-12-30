import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminHomeService } from '../services/homeService';
import type { AdminHeroBanner, AdminHomeRow, AdminHomeSection, HomeSectionInput, SaveHeroBannerRequest, SaveHomeRowRequest } from '../types/home.types';
import { homeKeys } from './useHome';

export const adminHomeKeys = {
  root: ['admin', 'home'] as const,
  banners: ['admin', 'home', 'banners'] as const,
  sections: ['admin', 'home', 'sections'] as const,
  rows: ['admin', 'home', 'rows'] as const,
};

/** What the visitors see changes with every edit, so the public home page is read again as well. */
const HOME_INVALIDATIONS = [adminHomeKeys.root, homeKeys.root] as const;

export function useAdminBanners() {
  return useQuery({ queryKey: adminHomeKeys.banners, queryFn: ({ signal }) => adminHomeService.banners(signal) });
}

export function useAdminHomeSections() {
  return useQuery({ queryKey: adminHomeKeys.sections, queryFn: ({ signal }) => adminHomeService.sections(signal) });
}

export function useSaveBanner() {
  const { t } = useTranslation();

  return useApiMutation<AdminHeroBanner, { id: string | null; request: SaveHeroBannerRequest }>({
    mutationFn: ({ id, request }) => (id ? adminHomeService.updateBanner(id, request) : adminHomeService.createBanner(request)),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteBanner() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminHomeService.removeBanner(id),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}

export function useReorderBanners() {
  const { t } = useTranslation();

  return useApiMutation<void, string[]>({
    mutationFn: (ids) => adminHomeService.reorderBanners(ids),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useSaveHomeSections() {
  const { t } = useTranslation();

  return useApiMutation<AdminHomeSection[], HomeSectionInput[]>({
    mutationFn: (items) => adminHomeService.saveSections(items),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useAdminHomeRows() {
  return useQuery({ queryKey: adminHomeKeys.rows, queryFn: ({ signal }) => adminHomeService.rows(signal) });
}

export function useSaveHomeRow() {
  const { t } = useTranslation();

  return useApiMutation<AdminHomeRow, { id: string | null; request: SaveHomeRowRequest }>({
    mutationFn: ({ id, request }) => (id ? adminHomeService.updateRow(id, request) : adminHomeService.createRow(request)),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteHomeRow() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminHomeService.removeRow(id),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}

export function useReorderHomeRows() {
  const { t } = useTranslation();

  return useApiMutation<void, string[]>({
    mutationFn: (ids) => adminHomeService.reorderRows(ids),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}
