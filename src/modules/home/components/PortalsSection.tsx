import { BookOpen, ChevronRight, Clapperboard, Landmark, LibraryBig, ScrollText, Smile } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useAllStations, useStationCount } from '@/modules/stations/hooks/useStations';
import type { StationSummary } from '@/modules/stations/types/station.types';
import { SectionHeading } from '@/shared/ui/SectionHeading';

type PortalKey = 'quran' | 'sunnah' | 'children' | 'library' | 'documentaries' | 'atlas';

interface PortalDefinition {
  key: PortalKey;
  icon: LucideIcon;
  stationNumber?: number;
}

const PORTALS: readonly PortalDefinition[] = [
  { key: 'quran', icon: BookOpen, stationNumber: 2 },
  { key: 'sunnah', icon: ScrollText, stationNumber: 5 },
  { key: 'children', icon: Smile, stationNumber: 14 },
  { key: 'library', icon: LibraryBig },
  { key: 'documentaries', icon: Clapperboard, stationNumber: 19 },
  { key: 'atlas', icon: Landmark, stationNumber: 11 },
];

interface Portal {
  key: PortalKey;
  icon: LucideIcon;
  title: string;
  to: string;
}

/**
 * The stations the portals point at. They are normally among the stations the home page has already received. The
 * full list is requested only when one of them is missing and the home page was given fewer stations than exist;
 * when it already has them all, a missing station is hidden or deleted, and asking again would not bring it back.
 */
function usePortalStations(homeStations: StationSummary[] | undefined, ready: boolean): Map<number, StationSummary> {
  const known = new Map((homeStations ?? []).map((station) => [station.number, station]));
  const incomplete = PORTALS.some(({ stationNumber }) => stationNumber !== undefined && !known.has(stationNumber));
  const total = useStationCount().data;
  const all = useAllStations(ready && incomplete && total !== undefined && known.size < total);

  for (const station of all.data ?? []) {
    known.set(station.number, station);
  }

  return known;
}

export interface PortalsSectionProps {
  /** The stations of the home page, once they have arrived. */
  stations: StationSummary[] | undefined;
  /** False while the home page is still loading, so that the full list is not requested prematurely. */
  ready: boolean;
}

export function PortalsSection({ stations, ready }: PortalsSectionProps) {
  const { t } = useTranslation(['home', 'navigation']);
  const stationsByNumber = usePortalStations(stations, ready);

  const portals = PORTALS.reduce<Portal[]>((list, definition) => {
    if (definition.stationNumber === undefined) {
      list.push({ key: definition.key, icon: definition.icon, title: t('navigation:main.library'), to: '/library' });
      return list;
    }

    const station = stationsByNumber.get(definition.stationNumber);

    if (station) {
      list.push({
        key: definition.key,
        icon: definition.icon,
        title: station.name,
        to: `/stations/${station.slug}`,
      });
    }

    return list;
  }, []);

  return (
    <section className="bg-deep py-12 sm:py-16">
      <div className="container-page flex flex-col gap-8">
        <SectionHeading tone="dark" title={t('portals.title')} />
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {portals.map(({ key, icon: Icon, title, to }) => (
            <li key={key}>
              <Link
                to={to}
                className="group relative flex h-full items-start gap-4 overflow-hidden rounded-2xl border border-gold/30 bg-linear-to-br from-primary to-deep-raised p-6 transition-colors hover:border-gold"
              >
                <span aria-hidden="true" className="pattern-gold absolute inset-0 opacity-15" />
                <span className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gold text-deep">
                  <Icon aria-hidden="true" className="size-7" />
                </span>
                <span className="relative flex min-w-0 flex-col gap-1.5">
                  <span className="text-xl font-bold leading-9 text-white">{title}</span>
                  <span className="text-base text-on-deep-muted">{t(`portals.${key}`)}</span>
                </span>
                <ChevronRight aria-hidden="true" className="relative ms-auto mt-2 size-5 shrink-0 text-gold transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
