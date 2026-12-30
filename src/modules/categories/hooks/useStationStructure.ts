import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { adminStationCategoryService } from '@/modules/stations/services/stationService';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { applyStructurePlan, buildStructurePlan, loadAllAdminStations } from '../services/stationStructureService';
import type { StructurePlan, StructureResult } from '../types/category.types';

const STRUCTURE_INVALIDATIONS: readonly QueryKey[] = [['admin', 'station-categories'], ['admin', 'stations'], ['stations'], ['home'], ['search'], ['admin', 'dashboard']];

export function useStationStructurePlan(): StructurePlan | null {
  const categories = useQuery({
    queryKey: ['admin', 'station-categories', 'structure'] as const,
    queryFn: ({ signal }) => adminStationCategoryService.list(signal),
  });
  const stations = useQuery({
    queryKey: ['admin', 'stations', 'structure'] as const,
    queryFn: ({ signal }) => loadAllAdminStations(signal),
  });

  return useMemo(() => (categories.data && stations.data ? buildStructurePlan(categories.data, stations.data) : null), [categories.data, stations.data]);
}

export function useApplyStationStructure() {
  const { t } = useTranslation('admin');
  const queryClient = useQueryClient();

  return useApiMutation<StructureResult, StructurePlan>({
    mutationFn: async (plan) => {
      try {
        return await applyStructurePlan(plan);
      } finally {
        STRUCTURE_INVALIDATIONS.forEach((queryKey) => {
          void queryClient.invalidateQueries({ queryKey });
        });
      }
    },
    successMessage: t('categories.structure.applied'),
  });
}
