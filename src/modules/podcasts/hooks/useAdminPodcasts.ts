import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { MAX_PAGE_SIZE } from '@/shared/api';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminPodcastService } from '../services/podcastService';
import type { AdminEpisode, AdminPodcast, AdminPodcastListQuery, PodcastCategory, SaveEpisodeRequest, SavePodcastCategoryRequest, SavePodcastRequest } from '../types/podcast.types';
import { podcastKeys } from './usePodcasts';

export const adminPodcastKeys = {
  root: ['admin', 'podcasts'] as const,
  categories: ['admin', 'podcasts', 'categories'] as const,
  list: (query: AdminPodcastListQuery) => ['admin', 'podcasts', 'list', query] as const,
  detail: (id: string) => ['admin', 'podcasts', 'detail', id] as const,
  episodes: (podcastId: string) => ['admin', 'podcasts', 'episodes', podcastId] as const,
};

/**
 * What the visitors see changes with every edit: the podcast pages, the live pages that share the categories and
 * list the recordings, and the home page.
 */
export const PODCAST_INVALIDATIONS = [adminPodcastKeys.root, podcastKeys.root, ['admin', 'live'], ['live'], ['home']] as const;

export function useAdminPodcastCategories(enabled = true) {
  return useQuery({ queryKey: adminPodcastKeys.categories, queryFn: ({ signal }) => adminPodcastService.categories(signal), enabled });
}

export function useSavePodcastCategory() {
  const { t } = useTranslation();

  return useApiMutation<PodcastCategory, { id: string | null; request: SavePodcastCategoryRequest }>({
    mutationFn: ({ id, request }) => (id ? adminPodcastService.updateCategory(id, request) : adminPodcastService.createCategory(request)),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeletePodcastCategory() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminPodcastService.removeCategory(id),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}

export function useAdminPodcasts(query: AdminPodcastListQuery) {
  return useQuery({ queryKey: adminPodcastKeys.list(query), queryFn: ({ signal }) => adminPodcastService.list(query, signal), placeholderData: keepPreviousData });
}

/** Every podcast by name, for a field that asks which podcast something belongs to. */
export function usePodcastOptions(enabled = true) {
  const query: AdminPodcastListQuery = { pageSize: MAX_PAGE_SIZE };

  return useQuery({
    queryKey: adminPodcastKeys.list(query),
    queryFn: ({ signal }) => adminPodcastService.list(query, signal),
    select: (result) => result.items,
    enabled,
  });
}

export function useAdminPodcast(id: string | undefined) {
  return useQuery({
    queryKey: adminPodcastKeys.detail(id ?? ''),
    queryFn: ({ signal }) => adminPodcastService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

export function useSavePodcast() {
  const { t } = useTranslation();

  return useApiMutation<AdminPodcast, { id: string | null; request: SavePodcastRequest }>({
    mutationFn: ({ id, request }) => (id ? adminPodcastService.update(id, request) : adminPodcastService.create(request)),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function usePodcastPublished() {
  const { t } = useTranslation();

  return useApiMutation<AdminPodcast, { id: string; published: boolean }>({
    mutationFn: ({ id, published }) => adminPodcastService.setPublished(id, published),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function usePodcastFeatured() {
  const { t } = useTranslation();

  return useApiMutation<AdminPodcast, { id: string; isFeatured: boolean }>({
    mutationFn: ({ id, isFeatured }) => adminPodcastService.setFeatured(id, isFeatured),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeletePodcast() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminPodcastService.remove(id),
    invalidate: PODCAST_INVALIDATIONS,
    deleted: (id) => [adminPodcastKeys.detail(id), adminPodcastKeys.episodes(id)],
    successMessage: t('feedback.deleted'),
  });
}

export function useAdminEpisodes(podcastId: string | undefined) {
  return useQuery({
    queryKey: adminPodcastKeys.episodes(podcastId ?? ''),
    queryFn: ({ signal }) => adminPodcastService.allEpisodes(podcastId ?? '', signal),
    enabled: Boolean(podcastId),
  });
}

export function useSaveEpisode() {
  const { t } = useTranslation();

  return useApiMutation<AdminEpisode, { id: string | null; request: SaveEpisodeRequest }>({
    mutationFn: ({ id, request }) => (id ? adminPodcastService.updateEpisode(id, request) : adminPodcastService.createEpisode(request)),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

/** Publishes an episode now or for a later time (`publishAt`), or takes it back (`publish: false`). */
export function useEpisodePublished() {
  const { t } = useTranslation();

  return useApiMutation<AdminEpisode, { id: string; publish: boolean; publishAt?: string | null }>({
    mutationFn: ({ id, publish, publishAt }) => (publish ? adminPodcastService.publishEpisode(id, publishAt ?? null) : adminPodcastService.unpublishEpisode(id)),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useEpisodeFeatured() {
  const { t } = useTranslation();

  return useApiMutation<AdminEpisode, { id: string; isFeatured: boolean }>({
    mutationFn: ({ id, isFeatured }) => adminPodcastService.setEpisodeFeatured(id, isFeatured),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useReorderEpisodes() {
  const { t } = useTranslation();

  return useApiMutation<void, { podcastId: string; ids: string[] }>({
    mutationFn: ({ podcastId, ids }) => adminPodcastService.reorderEpisodes(podcastId, ids),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteEpisode() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminPodcastService.removeEpisode(id),
    invalidate: PODCAST_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}
