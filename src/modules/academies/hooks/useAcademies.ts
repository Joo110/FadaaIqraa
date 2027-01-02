import { useQuery } from '@tanstack/react-query';

import { academyService } from '../services/academyService';

export const academyKeys = {
  root: ['academies'] as const,
  list: ['academies', 'list'] as const,
  detail: (slug: string) => ['academies', 'detail', slug] as const,
  admin: ['admin', 'academies'] as const,
};

export function useAcademies(enabled = true) {
  return useQuery({
    queryKey: academyKeys.list,
    queryFn: ({ signal }) => academyService.list(signal),
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useAcademy(slug: string | undefined) {
  return useQuery({
    queryKey: academyKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => academyService.getBySlug(slug ?? '', signal),
    enabled: Boolean(slug),
  });
}
