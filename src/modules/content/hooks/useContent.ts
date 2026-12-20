import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { contentService } from '../services/contentService';
import type { ContentListQuery } from '../types/content.types';

export const contentKeys = {
  root: ['content'] as const,
  list: (query: ContentListQuery) => ['content', 'list', query] as const,
  detail: (slug: string) => ['content', 'detail', slug] as const,
  related: (slug: string) => ['content', 'related', slug] as const,
  categories: (stationId: string | undefined) => ['content', 'categories', stationId ?? 'all'] as const,
};

export function useContentList(query: ContentListQuery, enabled = true) {
  return useQuery({
    queryKey: contentKeys.list(query),
    queryFn: ({ signal }) => contentService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useContentDetails(slug: string | undefined) {
  return useQuery({
    queryKey: contentKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => contentService.getBySlug(slug ?? '', signal),
    enabled: Boolean(slug),
    staleTime: 5 * 60_000,
  });
}

export function useRelatedContent(slug: string | undefined, limit = 4) {
  return useQuery({
    queryKey: contentKeys.related(slug ?? ''),
    queryFn: ({ signal }) => contentService.related(slug ?? '', limit, signal),
    enabled: Boolean(slug),
  });
}

export function useContentCategories(stationId?: string) {
  return useQuery({
    queryKey: contentKeys.categories(stationId),
    queryFn: ({ signal }) => contentService.categories(stationId, signal),
    staleTime: 5 * 60_000,
  });
}
