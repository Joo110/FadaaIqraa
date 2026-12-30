import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { useKnownStationsByNumber } from '@/modules/stations/hooks/useStations';

export const STATION_SHORTCUTS = {
  quran: { number: 2, path: '/quran' },
  sunnah: { number: 5, path: '/sunnah' },
  children: { number: 14, path: '/children' },
} as const;

export type StationShortcutKey = keyof typeof STATION_SHORTCUTS;

type NavKey = 'home' | 'quran' | 'sunnah' | 'stations' | 'academies' | 'library' | 'watch' | 'listen' | 'podcasts' | 'learn' | 'questions';

export interface PublicNavItem {
  key: NavKey;
  label: string;
  to: string;
  active: boolean;
}

const SECTION_PATHS: Record<Exclude<NavKey, 'home' | 'quran' | 'sunnah' | 'stations'>, string> = {
  academies: '/academies',
  library: '/library',
  watch: '/watch',
  listen: '/listen',
  podcasts: '/podcasts',
  learn: '/learn',
  questions: '/questions',
};

function isWithin(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function usePublicNavigation(): PublicNavItem[] {
  const { t } = useTranslation('navigation');
  const { pathname } = useLocation();
  const stationsByNumber = useKnownStationsByNumber();

  return useMemo(() => {
    const shortcut = (key: StationShortcutKey): PublicNavItem => {
      const definition = STATION_SHORTCUTS[key];
      const station = stationsByNumber.get(definition.number);
      // Without the station at hand the link goes to the shortcut address, which finds the station and opens it.
      const to = station ? `/stations/${station.slug}` : definition.path;

      return { key: key as NavKey, label: t(`main.${key}`), to, active: pathname === to || pathname === definition.path };
    };

    const sections = (Object.keys(SECTION_PATHS) as Array<keyof typeof SECTION_PATHS>).map<PublicNavItem>((key) => ({
      key,
      label: t(`main.${key}`),
      to: SECTION_PATHS[key],
      active: isWithin(pathname, SECTION_PATHS[key]) || (key === 'learn' && isWithin(pathname, '/courses')) || (key === 'podcasts' && isWithin(pathname, '/episodes')),
    }));

    return [
      { key: 'home', label: t('main.home'), to: '/', active: pathname === '/' },
      shortcut('quran'),
      shortcut('sunnah'),
      { key: 'stations', label: t('main.stations'), to: '/stations', active: pathname === '/stations' },
      ...sections,
    ];
  }, [t, pathname, stationsByNumber]);
}
