import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminSeriesService } from '../services/seriesService';
import type { AdminSeries, AdminSeriesListQuery, PlaceEpisodeRequest, SaveSeasonRequest, SaveSeriesRequest, SeriesWorkflowAction } from '../types/series.types';

import { seriesKeys } from './useSeries';

export const adminSeriesKeys = {
  root: ['admin', 'series'] as const,
  list: (query: AdminSeriesListQuery) => ['admin', 'series', 'list', query] as const,
  detail: (id: string) => ['admin', 'series', 'detail', id] as const,
};

/** A change to a series shows on its public page, on the pages of its episodes and on the home page. */
const SERIES_INVALIDATIONS = [adminSeriesKeys.root, seriesKeys.root, ['admin', 'content'], ['content'], ['home'], ['me']] as const;

export function useAdminSeriesList(query: AdminSeriesListQuery) {
  return useQuery({
    queryKey: adminSeriesKeys.list(query),
    queryFn: ({ signal }) => adminSeriesService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminSeries(id: string | undefined) {
  return useQuery({
    queryKey: adminSeriesKeys.detail(id ?? ''),
    queryFn: ({ signal }) => adminSeriesService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

export function useSaveSeries() {
  const { t } = useTranslation();

  return useApiMutation<AdminSeries, { id: string | null; request: SaveSeriesRequest }>({
    mutationFn: ({ id, request }) => (id ? adminSeriesService.update(id, request) : adminSeriesService.create(request)),
    invalidate: SERIES_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useSeriesAction() {
  const { t } = useTranslation();

  return useApiMutation<AdminSeries, { id: string; action: SeriesWorkflowAction }>({
    mutationFn: ({ id, action }) => adminSeriesService.runAction(id, action),
    invalidate: SERIES_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useDeleteSeries() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminSeriesService.remove(id),
    invalidate: SERIES_INVALIDATIONS,
    deleted: (id) => [adminSeriesKeys.detail(id)],
    successMessage: t('feedback.deleted'),
  });
}

export type SeasonChange =
  | { kind: 'add'; seriesId: string; request: SaveSeasonRequest }
  | { kind: 'update'; seriesId: string; seasonId: string; request: SaveSeasonRequest }
  | { kind: 'remove'; seriesId: string; seasonId: string };

export function useSeasonChange() {
  const { t } = useTranslation();

  return useApiMutation<AdminSeries, SeasonChange>({
    mutationFn: (change) =>
      change.kind === 'add'
        ? adminSeriesService.addSeason(change.seriesId, change.request)
        : change.kind === 'update'
          ? adminSeriesService.updateSeason(change.seriesId, change.seasonId, change.request)
          : adminSeriesService.removeSeason(change.seriesId, change.seasonId),
    invalidate: SERIES_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export type EpisodeChange =
  | { kind: 'place'; seriesId: string; contentId: string; request: PlaceEpisodeRequest }
  | { kind: 'remove'; seriesId: string; contentId: string }
  | { kind: 'order'; seriesId: string; seasonId: string; contentIds: string[] };

export function useEpisodeChange() {
  const { t } = useTranslation();

  return useApiMutation<AdminSeries, EpisodeChange>({
    mutationFn: (change) =>
      change.kind === 'place'
        ? adminSeriesService.placeEpisode(change.seriesId, change.contentId, change.request)
        : change.kind === 'remove'
          ? adminSeriesService.removeEpisode(change.seriesId, change.contentId)
          : adminSeriesService.orderEpisodes(change.seriesId, change.seasonId, change.contentIds),
    invalidate: SERIES_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}
