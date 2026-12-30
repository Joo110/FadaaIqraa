import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { podcastService } from '../services/podcastService';
import type { EpisodeListQuery, PodcastListQuery } from '../types/podcast.types';

export const podcastKeys = {
  root: ['podcasts'] as const,
  hub: ['podcasts', 'hub'] as const,
  categories: ['podcasts', 'categories'] as const,
  list: (query: PodcastListQuery) => ['podcasts', 'list', query] as const,
  detail: (slug: string) => ['podcasts', 'detail', slug] as const,
  episodes: (query: EpisodeListQuery) => ['podcasts', 'episodes', query] as const,
  episode: (slug: string) => ['podcasts', 'episode', slug] as const,
};

/** The podcast page. It carries broadcasts that are on air, so it is read again every minute while it is open. */
export function usePodcastHub() {
  return useQuery({ queryKey: podcastKeys.hub, queryFn: ({ signal }) => podcastService.hub(signal), staleTime: 30_000, refetchInterval: 60_000 });
}

export function usePodcastCategories() {
  return useQuery({ queryKey: podcastKeys.categories, queryFn: ({ signal }) => podcastService.categories(signal), staleTime: 5 * 60_000 });
}

export function usePodcastList(query: PodcastListQuery, enabled = true) {
  return useQuery({
    queryKey: podcastKeys.list(query),
    queryFn: ({ signal }) => podcastService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePodcast(slug: string | undefined) {
  return useQuery({
    queryKey: podcastKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => podcastService.get(slug ?? '', signal),
    enabled: Boolean(slug),
  });
}

export function useEpisodes(query: EpisodeListQuery, enabled = true) {
  return useQuery({
    queryKey: podcastKeys.episodes(query),
    queryFn: ({ signal }) => podcastService.episodes(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useEpisode(slug: string | undefined) {
  return useQuery({
    queryKey: podcastKeys.episode(slug ?? ''),
    queryFn: ({ signal }) => podcastService.episode(slug ?? '', signal),
    enabled: Boolean(slug),
  });
}
