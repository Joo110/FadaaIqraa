import { ArrowUpRight, BadgeCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams } from 'react-router-dom';

import { getLanguages } from '@/i18n/languages';
import { ContentBrowser, CONTENT_TYPES } from '@/modules/content';
import { CountryLabel } from '@/modules/countries';
import { FavoriteButton, FollowButton } from '@/modules/favorites/components/LibraryButtons';
import { SeriesGrid } from '@/modules/series/components/SeriesCard';
import { useSeriesList } from '@/modules/series/hooks/useSeries';
import { MediaUnavailable, VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { PageHero } from '@/shared/components/PageHero';
import { PatternArt } from '@/shared/components/PatternArt';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { NotFoundScreen } from '@/shared/components/StatusScreen';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { collectionData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, ErrorState, PageLoader, SectionHeading } from '@/shared/ui';
import { isHttpUrl } from '@/shared/utils/url';

import { StationGrid, stationIcon, StationStatusBadge } from '../components/StationCard';
import { PLATFORM_NAMES } from '../constants/platforms';
import { useAllStations, useStation } from '../hooks/useStations';
import type { StationDetails } from '../types/station.types';

/** How many series of the channel its page shows. */
const SERIES_SHOWN = 12;

function StationView({ station }: { station: StationDetails }) {
  const { t } = useTranslation(['stations', 'media', 'navigation', 'common']);
  const identity = usePageIdentity();
  const format = useFormatters();
  const allStations = useAllStations();
  const Icon = stationIcon(station.number);
  const name = station.name;
  const specialization = station.specialization;
  const description = station.description ?? '';
  const hasStream = Boolean(station.liveStreamUrl);

  // Other main channels of the category; the channel's own subchannels have their section above.
  const related = useMemo(
    () => (allStations.data ?? []).filter((item) => item.categoryId === station.categoryId && item.id !== station.id && item.parentStationId === null).slice(0, 8),
    [allStations.data, station.categoryId, station.id],
  );

  // The series and documentaries the channel publishes; a channel without any shows no such section.
  const series = useSeriesList({ stationId: station.id, pageSize: SERIES_SHOWN });
  const links = station.links.filter((link) => isHttpUrl(link.url));
  const languageNames = station.languages.map((code) => getLanguages().find((language) => language.backendCode === code.toLowerCase())?.nativeName ?? code);
  const stats = [
    { label: t('details.stats.content'), value: station.publishedContentCount > 0 ? format.number(station.publishedContentCount) : null },
    { label: t('details.stats.views'), value: station.totalViews > 0 ? format.number(station.totalViews) : null },
    { label: t('details.stats.subchannels'), value: station.subchannels.length > 0 ? format.number(station.subchannels.length) : null },
    { label: t('details.stats.languages'), value: languageNames.length > 0 ? languageNames.join(' · ') : null },
  ].filter((entry): entry is { label: string; value: string } => entry.value !== null);

  const sections = useMemo(
    () => station.sections.filter((section) => section.isActive).map((section) => ({ value: section.id, label: section.name })),
    [station.sections],
  );

  return (
    <>
      <Seo
        title={name}
        description={description || specialization}
        image={station.coverImageUrl ?? station.logoUrl}
        structuredData={collectionData(identity.site, { name, description: description || specialization, url: identity.url })}
      />
      <PageHero
        title={name}
        subtitle={specialization}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('navigation:main.stations'), to: '/stations' },
          ...(station.parent ? [{ label: station.parent.name, to: `/stations/${station.parent.slug}` }] : []),
          { label: name },
        ]}
        actions={
          <>
            <FollowButton stationId={station.id} slug={station.slug} name={name} followersCount={station.followersCount} />
            <FavoriteButton variant="full" tone="dark" type="Station" targetId={station.id} name={name} />
          </>
        }
        banner={
          station.coverImageUrl ? (
            <SmartImage src={station.coverImageUrl} alt="" priority="high" sizes="100vw" className="h-40 w-full sm:h-56 lg:h-72" fallback={null} />
          ) : undefined
        }
        eyebrow={
          <>
            <Badge tone="onDeep">{t('card.number', { number: station.number })}</Badge>
            <Link to={`/stations?category=${station.categorySlug}`} className="rounded-full">
              <Badge tone="onDeep">{(station.categoryName ?? '')}</Badge>
            </Link>
            <StationStatusBadge status={station.status} hasLiveStream={hasStream} onDeep />
            {station.isVerified ? (
              <Badge tone="onDeep" icon={<BadgeCheck aria-hidden="true" className="size-4 text-gold" />}>
                {t('common:badges.verifiedChannel')}
              </Badge>
            ) : null}
            {station.countryCode ? (
              <Badge tone="onDeep">
                <CountryLabel code={station.countryCode} linked flagClassName="w-5" />
              </Badge>
            ) : null}
            {station.parent ? (
              <Link to={`/stations/${station.parent.slug}`} className="rounded-full">
                <Badge tone="onDeep">{t('details.partOf', { name: station.parent.name })}</Badge>
              </Link>
            ) : null}
          </>
        }
        aside={
          <SmartImage
            src={station.logoUrl ?? station.coverImageUrl}
            alt={name}
            fit={station.logoUrl ? 'contain' : 'cover'}
            priority={station.coverImageUrl ? 'lazy' : 'high'}
            className="size-40 rounded-3xl border border-gold/40 bg-[#fcf4e9] sm:size-48"
            sizes="192px"
            fallback={<PatternArt icon={<Icon className="size-16" />} />}
          />
        }
      />

      <section aria-label={t('details.liveTitle')} className="bg-deep pb-14">
        <div className="container-page flex flex-col gap-6">
          <SectionHeading tone="dark" title={t('details.liveTitle')} />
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
          {stats.length > 0 ? (
            <dl aria-label={t('details.statsTitle')} className="flex flex-wrap gap-x-10 gap-y-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
              {stats.map((entry) => (
                <div key={entry.label} className="flex flex-col gap-0.5">
                  <dt className="text-sm font-semibold text-ink-muted">{entry.label}</dt>
                  <dd className="text-xl font-bold text-primary">
                    <bdi>{entry.value}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          {links.length > 0 ? (
            <div className="flex flex-col gap-3">
              <h3 className="text-lg font-bold text-primary">{t('details.linksTitle')}</h3>
              <ul className="flex flex-wrap gap-2">
                {links.map((link) => (
                  <li key={link.platform}>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-primary/30 px-4 py-2 text-base font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
                    >
                      {link.platform === 'Website' ? t('details.website') : <span dir="ltr">{PLATFORM_NAMES[link.platform]}</span>}
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                      <span className="sr-only">{t('common:a11y.externalLink')}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {station.subchannels.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('details.subchannelsTitle')} />
            <StationGrid stations={station.subchannels} tone="light" />
          </section>
        ) : null}

        {(series.data?.items.length ?? 0) > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('details.seriesTitle')} />
            <SeriesGrid items={series.data?.items ?? []} />
          </section>
        ) : null}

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
