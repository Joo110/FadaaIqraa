import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { platformKeys } from '@/modules/platform/hooks/usePlatform';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminHomeService } from '../services/homeService';
import type {
  AdminHeroBanner,
  AdminHomeLayout,
  AdminHomeRow,
  AdminHomeSection,
  CreateFromTemplateRequest,
  HomeLayoutOrderEntry,
  HomeSectionInput,
  SaveHeroBannerRequest,
  SaveHomeRowRequest,
} from '../types/home.types';
import { homeKeys } from './useHome';

export const adminHomeKeys = {
  root: ['admin', 'home'] as const,
  banners: ['admin', 'home', 'banners'] as const,
  sections: ['admin', 'home', 'sections'] as const,
  rows: ['admin', 'home', 'rows'] as const,
  layout: ['admin', 'home', 'layout'] as const,
  templates: ['admin', 'home', 'templates'] as const,
};

/**
 * What the visitors see changes with every edit, so the public home page is read again as well, and with it the
 * themed pages and the settings, which say which themed pages have something to show.
 */
const HOME_INVALIDATIONS = [adminHomeKeys.root, homeKeys.root, ['hubs'], platformKeys.settings] as const;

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

/** The sections of one page in their order; the home page when no page is named. */
export function useAdminHomeRows(page: string = 'home') {
  return useQuery({ queryKey: [...adminHomeKeys.rows, page] as const, queryFn: ({ signal }) => adminHomeService.rows(page, signal) });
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

/** Blocks and sections of the home page in one list, in the order visitors get them. */
export function useAdminHomeLayout() {
  return useQuery({ queryKey: adminHomeKeys.layout, queryFn: ({ signal }) => adminHomeService.layout(signal) });
}

export function useSaveHomeOrder() {
  const { t } = useTranslation();

  return useApiMutation<AdminHomeLayout, HomeLayoutOrderEntry[]>({
    mutationFn: (entries) => adminHomeService.saveOrder(entries),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useHomeTemplates(enabled = true) {
  return useQuery({ queryKey: adminHomeKeys.templates, queryFn: ({ signal }) => adminHomeService.templates(signal), enabled });
}

export function useCreateFromTemplate() {
  const { t } = useTranslation();

  return useApiMutation<AdminHomeRow, CreateFromTemplateRequest>({
    mutationFn: (request) => adminHomeService.createFromTemplate(request),
    invalidate: HOME_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useAddRecommendedSections() {
  return useApiMutation<AdminHomeRow[]>({
    mutationFn: () => adminHomeService.addRecommended(),
    invalidate: HOME_INVALIDATIONS,
  });
}
