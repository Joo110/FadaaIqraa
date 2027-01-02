import { Radio, TvMinimal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { StationCard } from '@/modules/stations/components/StationCard';
import type { StationSummary } from '@/modules/stations/types/station.types';
import { RailImages } from '@/shared/components/SmartImage';
import { Rail } from '@/shared/ui/Rail';
import { SectionHeading } from '@/shared/ui/SectionHeading';

/** The channels of the platform in one line that moves sideways; the page of all channels is one press away. */
export function StationsSection({ stations }: { stations: StationSummary[] }) {
  const { t } = useTranslation('home');

  if (stations.length === 0) {
    return null;
  }

  return (
    <section className="bg-deep py-10 sm:py-12">
      <div className="container-page">
        <RailImages rail>
          <Rail
            title={t('stations.title')}
            subtitle={t('stations.subtitle')}
            icon={<TvMinimal aria-hidden="true" className="size-8" />}
            moreUrl="/stations"
            items={stations}
            itemKey={(station) => station.id}
          >
            {(station) => <StationCard station={station} tone="dark" />}
          </Rail>
        </RailImages>
      </div>
    </section>
  );
}

export function LiveSection({ stations }: { stations: StationSummary[] }) {
  const { t } = useTranslation('home');
  const icon = <Radio aria-hidden="true" className="size-8" />;

  return (
    <section className="border-y border-gold/20 bg-deep-raised py-10 sm:py-12">
      <div className="container-page">
        {stations.length > 0 ? (
          <RailImages rail>
            <Rail title={t('live.title')} icon={icon} moreUrl="/live" moreLabel={t('live.browse')} items={stations} itemKey={(station) => station.id}>
              {(station) => <StationCard station={station} tone="dark" />}
            </Rail>
          </RailImages>
        ) : (
          <div className="flex flex-col gap-6">
            <SectionHeading tone="dark" icon={icon} title={t('live.title')} action={{ label: t('live.browse'), to: '/live' }} />
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-dashed border-gold/30 px-5 py-4 text-lg text-on-deep-muted">
              {t('live.none')}
              <Link to="/stations" className="font-bold text-gold hover:underline">
                {t('hero.secondaryCta')}
              </Link>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
