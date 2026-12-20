import { Radio, TvMinimal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { StationGrid } from '@/modules/stations/components/StationCard';
import type { StationSummary } from '@/modules/stations/types/station.types';
import { SectionHeading } from '@/shared/ui';

export function StationsSection({ stations }: { stations: StationSummary[] }) {
  const { t } = useTranslation(['home', 'common']);

  if (stations.length === 0) {
    return null;
  }

  return (
    <section className="bg-deep py-12 sm:py-16">
      <div className="container-page flex flex-col gap-8">
        <SectionHeading
          tone="dark"
          icon={<TvMinimal aria-hidden="true" className="size-8" />}
          title={t('stations.title')}
          subtitle={t('stations.subtitle')}
          action={{ label: t('common:actions.viewAll'), to: '/stations' }}
        />
        <StationGrid stations={stations} tone="dark" rail />
      </div>
    </section>
  );
}

export function LiveSection({ stations }: { stations: StationSummary[] }) {
  const { t } = useTranslation(['home', 'common']);

  return (
    <section className="border-y border-gold/20 bg-deep-raised py-10 sm:py-12">
      <div className="container-page flex flex-col gap-6">
        <SectionHeading
          tone="dark"
          icon={<Radio aria-hidden="true" className="size-8" />}
          title={t('live.title')}
          action={{ label: t('live.browse'), to: '/live' }}
        />
        {stations.length > 0 ? (
          <StationGrid stations={stations} tone="dark" rail />
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-dashed border-gold/30 px-5 py-4 text-lg text-on-deep-muted">
            {t('live.none')}
            <Link to="/stations" className="font-bold text-gold hover:underline">
              {t('hero.secondaryCta')}
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
