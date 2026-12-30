import { useQuery } from '@tanstack/react-query';

import { currentLanguageCode } from '@/i18n/config';

import { takeEarlyHome } from '../services/earlyHome';
import { homeService } from '../services/homeService';

export const homeKeys = {
  root: ['home'] as const,
};

export function useHome() {
  return useQuery({
    queryKey: homeKeys.root,
    // The first request of a visit has usually been sent already, before the application started.
    queryFn: ({ signal }) => takeEarlyHome(currentLanguageCode())?.catch(() => homeService.get(signal)) ?? homeService.get(signal),
    staleTime: 60_000,
  });
}
