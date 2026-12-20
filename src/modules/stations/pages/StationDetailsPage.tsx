import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams } from 'react-router-dom';

import { ContentBrowser, CONTENT_TYPES } from '@/modules/content';
import { MediaUnavailable, VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { PageHero } from '@/shared/components/PageHero';
import { PatternArt } from '@/shared/components/PatternArt';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { NotFoundScreen } from '@/shared/components/StatusScreen';
import { Badge, ErrorState, PageLoader, SectionHeading } from '@/shared/ui';

import { StationGrid, stationIcon, StationStatusBadge } from '../components/StationCard';
import { useAllStations, useStation } from '../hooks/useStations';
import type { StationDetails } from '../types/station.types';

function StationView({ station }: { station: StationDetails }) {
  const { t } = useTranslation(['stations', 'media', 'navigation', 'common']);
  const allStations = useAllStations();
  const Icon = stationIcon(station.number);
  const name = station.name;
  const specialization = station.specialization;
  const description = station.description ?? '';
  const hasStream = Boolean(station.liveStreamUrl);

  const related = useMemo(
    () => (allStations.data ?? []).filter((item) => item.categoryId === station.categoryId && item.id !== station.id).slice(0, 8),
    [allStations.data, station.categoryId, station.id],
  );

  const sections = useMemo(
    () => station.sections.filter((section) => section.isActive).map((section) => ({ value: section.id, label: section.name })),
    [station.sections],
  );

  return (
    <>
      <Seo title={name} description={description || specialization} image={station.coverImageUrl ?? station.logoUrl} />
      <PageHero
        title={name}
        subtitle={specialization}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('navigation:main.stations'), to: '/stations' },
          { label: name },
        ]}
        eyebrow={
          <>
            <Badge tone="onDeep">{t('card.number', { number: station.number })}</Badge>
            <Link to={`/stations?category=${station.categorySlug}`} className="rounded-full">
              <Badge tone="onDeep">{(station.categoryName ?? '')}</Badge>
            </Link>
            <StationStatusBadge status={station.status} hasLiveStream={hasStream} onDeep />
          </>
        }
        aside={
          <SmartImage
            src={station.logoUrl ?? station.coverImageUrl}
            alt={name}
            fit={station.logoUrl ? 'contain' : 'cover'}
            className="size-40 rounded-3xl border border-gold/40 bg-[#fcf4e9] sm:size-48"
            fallback={<PatternArt icon={<Icon className="size-16" />} />}
          />
        }
      />

      <section aria-labelledby="station-live" className="bg-deep pb-14">
        <div className="container-page flex flex-col gap-6">
          <SectionHeading tone="dark" title={t('details.liveTitle')} />
          <h2 id="station-live" className="sr-only">
            {t('details.liveTitle')}
          </h2>
          <div className="mx-auto w-full max-w-5xl">
            {hasStream ? (
              <VideoPlayer url={station.liveStreamUrl} title={name} poster={station.coverImageUrl} live={station.status === 'Live'} />
            ) : (
              <MediaUnavailable
                title={t('media:live.notConfiguredTitle')}
                description={station.status === 'Planned' ? t('media:live.plannedBody') : t('media:live.notConfiguredBody')}
              />
            )}
          </div>
        </div>
      </section>

      <div className="container-page flex flex-col gap-14 py-12 sm:py-16">
        <section className="flex flex-col gap-5">
          <SectionHeading title={t('details.about')} />
          <p dir="auto" className="prose-reading max-w-4xl">
            {description || t('details.noDescription')}
          </p>
        </section>

        <section className="flex flex-col gap-6">
          <SectionHeading title={t('details.contentTitle')} subtitle={t('details.contentCount', { count: station.publishedContentCount })} />
          <ContentBrowser label={t('details.contentTitle')} types={CONTENT_TYPES} allowAllTypes stationSlug={station.slug} sections={sections} />
        </section>

        {related.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('details.relatedTitle')} action={{ label: t('common:actions.viewAll'), to: `/stations?category=${station.categorySlug}` }} />
            <StationGrid stations={related} tone="light" />
          </section>
        ) : null}
      </div>
    </>
  );
}

export function StationDetailsPage() {
  const { slug } = useParams();
  const query = useStation(slug);

  return <QueryState detail query={query}>{(station) => <StationView station={station} />}</QueryState>;
}

export function StationShortcutPage({ stationNumber }: { stationNumber: number }) {
  const stations = useAllStations();

  if (stations.isPending) {
    return <PageLoader />;
  }

  if (stations.isError) {
    return (
      <div className="container-page py-16">
        <ErrorState error={stations.error} onRetry={() => void stations.refetch()} />
      </div>
    );
  }

  const station = stations.data.find((item) => item.number === stationNumber);

  return station ? <Navigate to={`/stations/${station.slug}`} replace /> : <NotFoundScreen />;
}
