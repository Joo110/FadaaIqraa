import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminContentService } from '../services/contentService';
import type { AdminContent, AdminContentListQuery, ContentWorkflowAction, SaveContentRequest } from '../types/content.types';

export const adminContentKeys = {
  root: ['admin', 'content'] as const,
  list: (query: AdminContentListQuery) => ['admin', 'content', 'list', query] as const,
  detail: (id: string) => ['admin', 'content', 'detail', id] as const,
  history: (id: string) => ['admin', 'content', 'history', id] as const,
  editorial: ['admin', 'content', 'editorial'] as const,
};

/** What an edit can change elsewhere: the public lists, the home page and the themed pages, the search and the counts of the dashboard. */
const CONTENT_INVALIDATIONS = [adminContentKeys.root, ['content'], ['home'], ['hubs'], ['quran'], ['search'], ['admin', 'dashboard'], ['admin', 'stations']] as const;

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

/** Takes an editorial step. The two steps of a reviewer carry a note: optional with an approval, required with a request for changes. */
export function useContentAction() {
  const { t } = useTranslation();

  return useApiMutation<AdminContent, { id: string; action: ContentWorkflowAction; note?: string | null }>({
    mutationFn: ({ id, action, note }) => adminContentService.runAction(id, action, note),
    invalidate: CONTENT_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

/** The publishing history of an item: every step with who took it and the note that came with it. */
export function useContentHistory(id: string | undefined) {
  return useQuery({
    queryKey: adminContentKeys.history(id ?? ''),
    queryFn: ({ signal }) => adminContentService.history(id ?? '', signal),
    enabled: Boolean(id),
  });
}

/** How much content waits at each editorial step, and whether approval is required before publishing. */
export function useEditorialSummary(enabled = true) {
  return useQuery({
    queryKey: adminContentKeys.editorial,
    queryFn: ({ signal }) => adminContentService.editorialSummary(signal),
    enabled,
    staleTime: 60_000,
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
