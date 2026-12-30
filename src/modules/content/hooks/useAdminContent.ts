import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminContentService } from '../services/contentService';
import type { AdminContent, AdminContentListQuery, ContentWorkflowAction, SaveContentRequest } from '../types/content.types';

export const adminContentKeys = {
  root: ['admin', 'content'] as const,
  list: (query: AdminContentListQuery) => ['admin', 'content', 'list', query] as const,
  detail: (id: string) => ['admin', 'content', 'detail', id] as const,
};

const CONTENT_INVALIDATIONS = [adminContentKeys.root, ['content'], ['home'], ['search'], ['admin', 'dashboard'], ['admin', 'stations']] as const;

export function useAdminContentList(query: AdminContentListQuery) {
  return useQuery({
    queryKey: adminContentKeys.list(query),
    queryFn: ({ signal }) => adminContentService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminContent(id: string | undefined) {
  return useQuery({
    queryKey: adminContentKeys.detail(id ?? ''),
    queryFn: ({ signal }) => adminContentService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

export function useSaveContent() {
  const { t } = useTranslation();

  return useApiMutation<AdminContent, { id: string | null; request: SaveContentRequest }>({
    mutationFn: ({ id, request }) => (id ? adminContentService.update(id, request) : adminContentService.create(request)),
    invalidate: CONTENT_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useContentAction() {
  const { t } = useTranslation();

  return useApiMutation<AdminContent, { id: string; action: ContentWorkflowAction }>({
    mutationFn: ({ id, action }) => adminContentService.runAction(id, action),
    invalidate: CONTENT_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useContentFeatured() {
  const { t } = useTranslation();

  return useApiMutation<AdminContent, { id: string; isFeatured: boolean }>({
    mutationFn: ({ id, isFeatured }) => adminContentService.setFeatured(id, isFeatured),
    invalidate: CONTENT_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useDeleteContent() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminContentService.remove(id),
    invalidate: CONTENT_INVALIDATIONS,
    deleted: (id) => [adminContentKeys.detail(id)],
    successMessage: t('feedback.deleted'),
  });
}
