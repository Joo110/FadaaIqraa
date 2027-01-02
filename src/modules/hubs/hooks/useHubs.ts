import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { usePublicSettings } from '@/modules/platform/hooks/usePlatform';
import { http } from '@/shared/api';

export interface SurahCount {
  number: number;
  count: number;
}

export interface ActiveHubs {
  /** The keys of the themed pages that have something to show. */
  keys: ReadonlySet<string>;
  /**
   * False while it is not known yet: on a first visit, or with a copy of the settings from before the themed
   * pages. A page that depends on the answer waits for it instead of guessing.
   */
  known: boolean;
}

/**
 * Which themed pages have something to show. The list comes with the public settings, which every page asks for
 * anyway, so the menu costs no request of its own.
 */
export function useActiveHubs(): ActiveHubs {
  const settings = usePublicSettings();
  const hubs = settings.data?.hubs;

  // An answer without the list comes from an API from before the themed pages: it has none, and that is known.
  const known = hubs !== undefined || settings.isFetched || settings.isError;

  return useMemo(() => ({ keys: new Set(hubs ?? []), known }), [hubs, known]);
}

/** How many published items each surah has; a surah without any is not listed. */
export function useSurahCounts(enabled = true) {
  return useQuery({
    queryKey: ['quran', 'surahs'] as const,
    queryFn: ({ signal }) => http.get<SurahCount[]>('/quran/surahs', { signal }),
    enabled,
    staleTime: 5 * 60_000,
  });
}
