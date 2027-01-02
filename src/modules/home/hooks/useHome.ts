import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { currentLanguageCode } from '@/i18n/config';
import { useSession } from '@/modules/authentication';

import { takeEarlyHome } from '../services/earlyHome';
import { homeService } from '../services/homeService';
import type { HomeLayout } from '../types/home.types';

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

/**
 * The parts of the home page after the first one, asked for one at a time as the visitor reaches the end of what is
 * there. `first` is the part that came with the home answer; it says whether there is more and where it starts.
 */
export function useHomeSections(first: HomeLayout | null | undefined) {
  return useInfiniteQuery({
    queryKey: [...homeKeys.root, 'sections', first?.nextOffset ?? 0] as const,
    queryFn: ({ pageParam, signal }) => homeService.sections(pageParam, signal),
    initialPageParam: first?.nextOffset ?? 0,
    getNextPageParam: (last) => (last.hasMore ? last.nextOffset : undefined),
    enabled: false,
    staleTime: 60_000,
  });
}

/**
 * The personal sections of the home page, filled for the signed-in member. The country chosen on this device is
 * sent along, so a section about the member's country follows the choice at once.
 */
export function usePersonalSections(wanted: boolean, country: string | null = null) {
  const { status } = useSession();

  return useQuery({
    queryKey: ['me', 'home', 'sections', country] as const,
    queryFn: ({ signal }) => homeService.personalSections(country, signal),
    enabled: wanted && status === 'authenticated',
    staleTime: 60_000,
  });
}

/**
 * The sections that depend on a country alone, for a visitor who chose one on this device. A member gets them
 * with the personal sections; a visitor without a country has none, so nothing is asked.
 */
export function useCountrySections(wanted: boolean, country: string | null) {
  const { status } = useSession();

  return useQuery({
    queryKey: [...homeKeys.root, 'country-sections', country] as const,
    queryFn: ({ signal }) => homeService.countrySections(country ?? '', signal),
    enabled: wanted && status === 'anonymous' && country !== null,
    staleTime: 5 * 60_000,
  });
}

/** A themed page with its sections. */
export function useHub(key: string, enabled = true) {
  return useQuery({
    queryKey: ['hubs', key] as const,
    queryFn: ({ signal }) => homeService.hub(key, signal),
    enabled,
    staleTime: 60_000,
  });
}
