import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { MAX_PAGE_SIZE } from '@/shared/api';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminStationCategoryService, adminStationService, stationService } from '../services/stationService';
import type { AdminStation, AdminStationListQuery, SaveStationRequest, StationOrderItem, StationStatus } from '../types/station.types';

export const adminStationKeys = {
  root: ['admin', 'stations'] as const,
  list: (query: AdminStationListQuery) => ['admin', 'stations', 'list', query] as const,
  categories: ['admin', 'station-categories'] as const,
};

const STATION_INVALIDATIONS = [adminStationKeys.root, ['stations'], ['home'], ['admin', 'dashboard']] as const;

export function useAdminStations(query: AdminStationListQuery) {
  return useQuery({
    queryKey: adminStationKeys.list(query),
    queryFn: ({ signal }) => adminStationService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminStationCategories(enabled = true) {
  return useQuery({
    queryKey: adminStationKeys.categories,
    queryFn: ({ signal }) => adminStationCategoryService.list(signal),
    enabled,
  });
}

export function useSaveStation() {
  const { t } = useTranslation();

  return useApiMutation<AdminStation, { id: string | null; request: SaveStationRequest }>({
    mutationFn: ({ id, request }) => (id ? adminStationService.update(id, request) : adminStationService.create(request)),
    invalidate: STATION_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteStation() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminStationService.remove(id),
    invalidate: STATION_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}

export function useStationVisibility() {
  const { t } = useTranslation();

  return useApiMutation<AdminStation, { id: string; isVisible: boolean }>({
    mutationFn: ({ id, isVisible }) => adminStationService.setVisibility(id, isVisible),
    invalidate: STATION_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useStationStatus() {
  const { t } = useTranslation();

  return useApiMutation<AdminStation, { id: string; status: StationStatus }>({
    mutationFn: ({ id, status }) => adminStationService.setStatus(id, status),
    invalidate: STATION_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useReorderStations() {
  const { t } = useTranslation('admin');

  return useApiMutation<void, StationOrderItem[]>({
    mutationFn: (items) => adminStationService.reorder(items),
    invalidate: STATION_INVALIDATIONS,
    successMessage: t('stations.reordered'),
  });
}

/** The main channels, for choosing the parent of a subchannel and for filtering the list by parent. */
export function useMainStations(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'stations', 'main'] as const,
    queryFn: async ({ signal }) => (await adminStationService.list({ topLevelOnly: true, pageSize: MAX_PAGE_SIZE }, signal)).items,
    enabled,
    staleTime: 30_000,
  });
}

export interface StationOption {
  id: string;
  number: number;
  /** The name in the language of the interface. */
  name: string;
}

export function useStationOptions() {
  const permissions = usePermissions();
  const includeHidden = permissions.has(PERMISSIONS.stationsView);

  return useQuery({
    queryKey: ['admin', 'stations', 'options', includeHidden] as const,
    queryFn: async ({ signal }): Promise<StationOption[]> => {
      const query = { pageSize: MAX_PAGE_SIZE };
      const result = includeHidden ? await adminStationService.list(query, signal) : await stationService.list(query, signal);
      return result.items.map((station) => ({ id: station.id, number: station.number, name: station.name }));
    },
    staleTime: 60_000,
  });
}
