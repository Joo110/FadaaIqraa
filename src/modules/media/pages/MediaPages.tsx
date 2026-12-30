import { Radio } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ContentBrowser } from '@/modules/content';
import type { ContentType } from '@/modules/content';
import { LiveNowSection, PreviousBroadcastsSection, UpcomingBroadcastsSection } from '@/modules/live/components/LiveSections';
import { StationGrid } from '@/modules/stations/components/StationCard';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { CardGridSkeleton, EmptyState, SectionHeading } from '@/shared/ui';

import { useLiveStations } from '../hooks/useLiveStations';

const WATCH_TYPES: readonly ContentType[] = ['Video', 'Documentary', 'Lesson'];
const LISTEN_TYPES: readonly ContentType[] = ['Audio'];
const LIVE_TYPES: readonly ContentType[] = ['LiveBroadcast'];

function LibrarySection({ section, types }: { section: 'watch' | 'listen'; types: readonly ContentType[] }) {
  const { t } = useTranslation(['media', 'navigation']);
  const title = t(`${section}.title`);

  return (
    <>
      <Seo title={title} description={t(`${section}.subtitle`)} />
      <PageHero title={title} subtitle={t(`${section}.subtitle`)} breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: title }]} />
      <div className="container-page py-10 sm:py-14">
        <ContentBrowser label={title} types={types} />
      </div>
    </>
  );
}

export function WatchPage() {
  return <LibrarySection section="watch" types={WATCH_TYPES} />;
}

export function ListenPage() {
  return <LibrarySection section="listen" types={LISTEN_TYPES} />;
}

export function LivePage() {
  const { t } = useTranslation(['media', 'navigation']);
  const liveStations = useLiveStations();

  return (
    <>
      <Seo title={t('live.title')} description={t('live.subtitle')} />
      <PageHero
        title={t('live.title')}
        subtitle={t('live.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('live.title') }]}
      />
      <section className="bg-deep pb-14">
        <div className="container-page flex flex-col gap-10">
          <LiveNowSection bare />
          <div className="flex flex-col gap-6">
            <SectionHeading tone="dark" title={t('live.stationsTitle')} icon={<Radio aria-hidden="true" className="size-7 text-live" />} />
            <QueryState
              query={liveStations}
              tone="dark"
              skeleton={<CardGridSkeleton tone="dark" count={4} />}
              isEmpty={(stations) => stations.length === 0}
              empty={<EmptyState tone="dark" title={t('live.noStations')} description={t('live.noStationsHint')} icon={<Radio aria-hidden="true" className="size-7" />} />}
            >
              {(stations) => <StationGrid stations={stations} leading />}
            </QueryState>
          </div>
        </div>
      </section>
      <div className="container-page flex flex-col gap-12 py-12 sm:py-16">
        <UpcomingBroadcastsSection />
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('live.broadcastsTitle')} />
          <ContentBrowser label={t('live.broadcastsTitle')} types={LIVE_TYPES} />
        </section>
        <PreviousBroadcastsSection />
      </div>
    </>
  );
}
