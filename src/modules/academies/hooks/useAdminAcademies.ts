import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { academyService, adminAcademyService } from '../services/academyService';
import type { AdminAcademy, SaveAcademyRequest } from '../types/academy.types';

import { academyKeys } from './useAcademies';

const ACADEMY_INVALIDATIONS = [academyKeys.admin, academyKeys.root, ['home'], ['admin', 'dashboard']] as const;

export function useAdminAcademies() {
  return useQuery({
    queryKey: academyKeys.admin,
    queryFn: ({ signal }) => adminAcademyService.list(signal),
  });
}

export interface AcademyOption {
  id: string;
  /** The name in the language of the interface. */
  name: string;
}

export function useAcademyOptions() {
  const permissions = usePermissions();
  const includeHidden = permissions.has(PERMISSIONS.academiesView);

  return useQuery({
    queryKey: ['admin', 'academies', 'options', includeHidden] as const,
    queryFn: async ({ signal }): Promise<AcademyOption[]> => {
      const academies = includeHidden ? await adminAcademyService.list(signal) : await academyService.list(signal);
      return academies.map((academy) => ({ id: academy.id, name: academy.name }));
    },
    staleTime: 60_000,
  });
}

export function useSaveAcademy() {
  const { t } = useTranslation();

  return useApiMutation<AdminAcademy, { id: string | null; request: SaveAcademyRequest }>({
    mutationFn: ({ id, request }) => (id ? adminAcademyService.update(id, request) : adminAcademyService.create(request)),
    invalidate: ACADEMY_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useAcademyVisibility() {
  const { t } = useTranslation();

  return useApiMutation<AdminAcademy, { id: string; isVisible: boolean }>({
    mutationFn: ({ id, isVisible }) => adminAcademyService.setVisibility(id, isVisible),
    invalidate: ACADEMY_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useDeleteAcademy() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminAcademyService.remove(id),
    invalidate: ACADEMY_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}
