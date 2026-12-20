import { useQuery } from '@tanstack/react-query';

import { homeService } from '../services/homeService';

export const homeKeys = {
  root: ['home'] as const,
};

export function useHome() {
  return useQuery({
    queryKey: homeKeys.root,
    queryFn: ({ signal }) => homeService.get(signal),
    staleTime: 60_000,
  });
}
