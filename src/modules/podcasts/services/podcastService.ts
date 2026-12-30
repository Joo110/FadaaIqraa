import { http, MAX_PAGE_SIZE } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  AdminEpisode,
  AdminEpisodeListQuery,
  AdminPodcast,
  AdminPodcastListQuery,
  Episode,
  EpisodeListQuery,
  Podcast,
  PodcastCategory,
  PodcastHub,
  PodcastListQuery,
  SaveEpisodeRequest,
  SavePodcastCategoryRequest,
  SavePodcastRequest,
} from '../types/podcast.types';

export const podcastService = {
  hub(signal?: AbortSignal): Promise<PodcastHub> {
    return http.get<PodcastHub>('/podcast-hub', { signal });
  },
  categories(signal?: AbortSignal): Promise<PodcastCategory[]> {
    return http.get<PodcastCategory[]>('/podcast-categories', { signal });
  },
  list(query: PodcastListQuery, signal?: AbortSignal): Promise<PagedResult<Podcast>> {
    return http.get<PagedResult<Podcast>>('/podcasts', { params: query, signal });
  },
  get(slug: string, signal?: AbortSignal): Promise<Podcast> {
    return http.get<Podcast>(`/podcasts/${encodeURIComponent(slug)}`, { signal });
  },
  episodes(query: EpisodeListQuery, signal?: AbortSignal): Promise<PagedResult<Episode>> {
    return http.get<PagedResult<Episode>>('/podcast-episodes', { params: query, signal });
  },
  episode(slug: string, signal?: AbortSignal): Promise<Episode> {
    return http.get<Episode>(`/podcast-episodes/${encodeURIComponent(slug)}`, { signal });
  },
  /** Tells the API that someone started to play the episode. Nothing depends on the answer. */
  countPlay(id: string): Promise<void> {
    return http.post(`/podcast-episodes/${id}/plays`);
  },
};

export const adminPodcastService = {
  categories(signal?: AbortSignal): Promise<PodcastCategory[]> {
    return http.get<PodcastCategory[]>('/admin/podcast-categories', { signal });
  },
  createCategory(request: SavePodcastCategoryRequest): Promise<PodcastCategory> {
    return http.post<PodcastCategory>('/admin/podcast-categories', request);
  },
  updateCategory(id: string, request: SavePodcastCategoryRequest): Promise<PodcastCategory> {
    return http.put<PodcastCategory>(`/admin/podcast-categories/${id}`, request);
  },
  removeCategory(id: string): Promise<void> {
    return http.delete(`/admin/podcast-categories/${id}`);
  },
  list(query: AdminPodcastListQuery, signal?: AbortSignal): Promise<PagedResult<AdminPodcast>> {
    return http.get<PagedResult<AdminPodcast>>('/admin/podcasts', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminPodcast> {
    return http.get<AdminPodcast>(`/admin/podcasts/${id}`, { signal });
  },
  create(request: SavePodcastRequest): Promise<AdminPodcast> {
    return http.post<AdminPodcast>('/admin/podcasts', request);
  },
  update(id: string, request: SavePodcastRequest): Promise<AdminPodcast> {
    return http.put<AdminPodcast>(`/admin/podcasts/${id}`, request);
  },
  setPublished(id: string, published: boolean): Promise<AdminPodcast> {
    return http.post<AdminPodcast>(`/admin/podcasts/${id}/${published ? 'publish' : 'unpublish'}`);
  },
  setFeatured(id: string, isFeatured: boolean): Promise<AdminPodcast> {
    return http.put<AdminPodcast>(`/admin/podcasts/${id}/featured`, { isFeatured });
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/podcasts/${id}`);
  },
  episodes(query: AdminEpisodeListQuery, signal?: AbortSignal): Promise<PagedResult<AdminEpisode>> {
    return http.get<PagedResult<AdminEpisode>>('/admin/podcast-episodes', { params: query, signal });
  },
  /** Every episode of a podcast in the order of the dashboard, however many requests that takes. */
  async allEpisodes(podcastId: string, signal?: AbortSignal): Promise<AdminEpisode[]> {
    const episodes: AdminEpisode[] = [];

    for (let page = 1; ; page += 1) {
      const result = await adminPodcastService.episodes({ podcastId, sort: 'Order', page, pageSize: MAX_PAGE_SIZE }, signal);

      episodes.push(...result.items);

      if (!result.hasNextPage) {
        return episodes;
      }
    }
  },
  createEpisode(request: SaveEpisodeRequest): Promise<AdminEpisode> {
    return http.post<AdminEpisode>('/admin/podcast-episodes', request);
  },
  updateEpisode(id: string, request: SaveEpisodeRequest): Promise<AdminEpisode> {
    return http.put<AdminEpisode>(`/admin/podcast-episodes/${id}`, request);
  },
  /** Publishes at once, or for the given time when it lies ahead. */
  publishEpisode(id: string, publishAt: string | null): Promise<AdminEpisode> {
    return http.post<AdminEpisode>(`/admin/podcast-episodes/${id}/publish`, { publishAt });
  },
  unpublishEpisode(id: string): Promise<AdminEpisode> {
    return http.post<AdminEpisode>(`/admin/podcast-episodes/${id}/unpublish`);
  },
  setEpisodeFeatured(id: string, isFeatured: boolean): Promise<AdminEpisode> {
    return http.put<AdminEpisode>(`/admin/podcast-episodes/${id}/featured`, { isFeatured });
  },
  reorderEpisodes(podcastId: string, ids: string[]): Promise<void> {
    return http.put(`/admin/podcasts/${podcastId}/episodes/order`, { ids });
  },
  removeEpisode(id: string): Promise<void> {
    return http.delete(`/admin/podcast-episodes/${id}`);
  },
};
