import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { seriesService } from '../services/seriesService';
import type { SeriesListQuery } from '../types/series.types';

export const seriesKeys = {
  root: ['series'] as const,
  list: (query: SeriesListQuery) => ['series', 'list', query] as const,
  detail: (slug: string) => ['series', 'detail', slug] as const,
};

export function useSeriesList(query: SeriesListQuery, enabled = true) {
  return useQuery({
    queryKey: seriesKeys.list(query),
    queryFn: ({ signal }) => seriesService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSeriesDetails(slug: string | undefined) {
  return useQuery({
    queryKey: seriesKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => seriesService.getBySlug(slug ?? '', signal),
    enabled: Boolean(slug),
  });
}
