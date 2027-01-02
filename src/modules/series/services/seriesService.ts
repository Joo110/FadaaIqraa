import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  AdminSeries,
  AdminSeriesListQuery,
  PlaceEpisodeRequest,
  SaveSeasonRequest,
  SaveSeriesRequest,
  SeriesDetails,
  SeriesListQuery,
  SeriesSummary,
  SeriesWorkflowAction,
} from '../types/series.types';

export const seriesService = {
  list(query: SeriesListQuery, signal?: AbortSignal): Promise<PagedResult<SeriesSummary>> {
    return http.get<PagedResult<SeriesSummary>>('/series', { params: query, signal });
  },
  getBySlug(slug: string, signal?: AbortSignal): Promise<SeriesDetails> {
    return http.get<SeriesDetails>(`/series/${encodeURIComponent(slug)}`, { signal });
  },
};

export const adminSeriesService = {
  list(query: AdminSeriesListQuery, signal?: AbortSignal): Promise<PagedResult<AdminSeries>> {
    return http.get<PagedResult<AdminSeries>>('/admin/series', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminSeries> {
    return http.get<AdminSeries>(`/admin/series/${id}`, { signal });
  },
  create(request: SaveSeriesRequest): Promise<AdminSeries> {
    return http.post<AdminSeries>('/admin/series', request);
  },
  update(id: string, request: SaveSeriesRequest): Promise<AdminSeries> {
    return http.put<AdminSeries>(`/admin/series/${id}`, request);
  },
  runAction(id: string, action: SeriesWorkflowAction): Promise<AdminSeries> {
    return http.post<AdminSeries>(`/admin/series/${id}/${action}`);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/series/${id}`);
  },
  addSeason(id: string, request: SaveSeasonRequest): Promise<AdminSeries> {
    return http.post<AdminSeries>(`/admin/series/${id}/seasons`, request);
  },
  updateSeason(id: string, seasonId: string, request: SaveSeasonRequest): Promise<AdminSeries> {
    return http.put<AdminSeries>(`/admin/series/${id}/seasons/${seasonId}`, request);
  },
  removeSeason(id: string, seasonId: string): Promise<AdminSeries> {
    return http.delete<AdminSeries>(`/admin/series/${id}/seasons/${seasonId}`);
  },
  orderEpisodes(id: string, seasonId: string, contentIds: string[]): Promise<AdminSeries> {
    return http.put<AdminSeries>(`/admin/series/${id}/seasons/${seasonId}/order`, { contentIds });
  },
  placeEpisode(id: string, contentId: string, request: PlaceEpisodeRequest): Promise<AdminSeries> {
    return http.put<AdminSeries>(`/admin/series/${id}/episodes/${contentId}`, request);
  },
  removeEpisode(id: string, contentId: string): Promise<AdminSeries> {
    return http.delete<AdminSeries>(`/admin/series/${id}/episodes/${contentId}`);
  },
};
