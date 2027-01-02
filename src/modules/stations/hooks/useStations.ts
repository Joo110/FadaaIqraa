import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { MAX_PAGE_SIZE } from '@/shared/api';

import { stationService } from '../services/stationService';
import type { StationListQuery, StationSummary } from '../types/station.types';

export const stationKeys = {
  root: ['stations'] as const,
  list: (query: StationListQuery) => ['stations', 'list', query] as const,
  all: ['stations', 'all'] as const,
  count: ['stations', 'count'] as const,
  detail: (slug: string) => ['stations', 'detail', slug] as const,
  categories: ['stations', 'categories'] as const,
};

const FIVE_MINUTES = 5 * 60_000;

export function useStations(query: StationListQuery, enabled = true) {
  return useQuery({
    queryKey: stationKeys.list(query),
    queryFn: ({ signal }) => stationService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAllStations(enabled = true) {
  return useQuery({
    queryKey: stationKeys.all,
    queryFn: async ({ signal }) => (await stationService.list({ pageSize: MAX_PAGE_SIZE }, signal)).items,
    staleTime: FIVE_MINUTES,
    enabled,
  });
}

/** How many stations visitors can see. One row is requested, because only the total of the answer is used. */
export function useStationCount() {
  return useQuery({
    queryKey: stationKeys.count,
    queryFn: async ({ signal }) => (await stationService.list({ pageSize: 1 }, signal)).totalCount,
    staleTime: FIVE_MINUTES,
  });
}

/**
 * The stations by number, from the list of all stations if a page has already loaded it. This never requests the
 * list itself: the header uses it on every page, and a hundred stations are too much to download for two links.
 */
export function useKnownStationsByNumber(): Map<number, StationSummary> {
  const { data } = useAllStations(false);
  return useMemo(() => new Map((data ?? []).map((station) => [station.number, station])), [data]);
}

export function useStation(slug: string | undefined) {
  return useQuery({
    queryKey: stationKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => stationService.getBySlug(slug ?? '', signal),
    enabled: Boolean(slug),
  });
}

export function useStationCategories() {
  return useQuery({
    queryKey: stationKeys.categories,
    queryFn: ({ signal }) => stationService.categories(signal),
    staleTime: FIVE_MINUTES,
  });
}
