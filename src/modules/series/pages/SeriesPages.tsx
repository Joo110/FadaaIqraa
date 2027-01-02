import { CalendarDays, Clapperboard, ListVideo, Play, Tv } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { languageAttributes } from '@/i18n/languages';
import { CountryLabel } from '@/modules/countries';
import { FavoriteButton } from '@/modules/favorites/components/LibraryButtons';
import { useSeriesProgress } from '@/modules/favorites/hooks/useLibrary';
import type { WatchProgress } from '@/modules/favorites/types/favorites.types';
import { PersonChips } from '@/modules/people/components/PersonCard';
import { AvailableLanguages, contentTextAttributes, TranslationFallbackNotice } from '@/shared/components/ContentLanguage';
import { PageHero } from '@/shared/components/PageHero';
import { PatternArt } from '@/shared/components/PatternArt';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { RailImages, SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { seriesData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, Button, CardGridSkeleton, EmptyState, ErrorState, FilterSelect, LinkButton, Pagination, Rail, SearchInput, SectionHeading } from '@/shared/ui';
import { Breadcrumbs } from '@/shared/ui/Navigation';

import { EpisodeList } from '../components/EpisodeList';
import { SeriesCard, SeriesGrid, seriesTypeIcon } from '../components/SeriesCard';
import { useSeriesDetails, useSeriesList } from '../hooks/useSeries';
import { isSeriesType, SERIES_TYPES } from '../types/series.types';
import type { Season, SeriesDetails, SeriesEpisode, SeriesSort } from '../types/series.types';

// The trailer opens in a dialog with a player; most visitors never ask for it.
const TrailerDialog = lazy(() => import('../components/TrailerDialog').then((module) => ({ default: module.TrailerDialog })));

const FILTER_KEYS = ['q', 'type', 'sort'] as const;
const SORTS = ['Latest', 'Title'] as const satisfies readonly SeriesSort[];
const PAGE_SIZE = 24;

/** Every published series, documentary and programme, with search and a choice of kind. */
export function SeriesListPage() {
  const { t } = useTranslation(['media', 'navigation', 'common']);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const sort = SORTS.find((value) => value === filters.sort) ?? 'Latest';
  const series = useSeriesList({
    search: filters.q || undefined,
    type: isSeriesType(filters.type) ? filters.type : undefined,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });

  return (
    <>
      <Seo title={t('series.title')} description={t('series.subtitle')} />
      <PageHero
        title={t('series.title')}
        subtitle={t('series.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('series.title') }]}
      />
      <div className="bg-deep pb-14 pt-2 text-white">
        <div className="container-page flex flex-col gap-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('series.searchLabel')} tone="dark" className="lg:max-w-md" />
            <FilterSelect
              label={t('series.kindLabel')}
              value={filters.type}
              onValueChange={(value) => setFilter('type', value)}
              allLabel={t('series.allKinds')}
              options={SERIES_TYPES.map((value) => ({ value, label: t(`series.types.${value}`) }))}
              tone="dark"
            />
            <FilterSelect
              label={t('content.sortLabel')}
              value={sort}
              onValueChange={(value) => setFilter('sort', value === 'Latest' ? '' : value)}
              options={SORTS.map((value) => ({ value, label: t(`content.sort.${value}`) }))}
              tone="dark"
            />
          </div>

          {series.isError ? (
            <ErrorState tone="dark" error={series.error} onRetry={() => void series.refetch()} />
          ) : series.isPending ? (
            <CardGridSkeleton tone="dark" />
          ) : series.data.items.length === 0 ? (
            <EmptyState tone="dark" title={hasFilters ? t('common:state.emptyFiltered') : t('series.empty')} description={hasFilters ? undefined : t('series.emptyHint')} />
          ) : (
            <>
              <SeriesGrid items={series.data.items} leading={page === 1} />
              <Pagination tone="dark" page={series.data.page} totalPages={series.data.totalPages} totalCount={series.data.totalCount} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>
    </>
  );
}

function MetaItem({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-base text-on-deep-muted">
      <span className="text-gold">{icon}</span>
      {children}
    </span>
  );
}

interface NextUp {
  episode: SeriesEpisode;
  season: Season;
  /** The member stopped in the middle of this episode. */
  resumes: boolean;
}

/**
 * What the large button starts: the episode the member stopped in, the one after the last episode they finished,
 * or the very first one for someone who has not started.
 */
function nextUp(series: SeriesDetails, progress: readonly WatchProgress[] | undefined): NextUp | null {
  const ordered = series.seasons.flatMap((season) => season.episodes.map((episode) => ({ episode, season })));
  const first = ordered[0];

  if (!first) {
    return null;
  }

  // The answer lists what was watched, most recent first.
  const latest = progress?.[0];
  const index = latest ? ordered.findIndex((entry) => entry.episode.content.id === latest.contentItemId) : -1;

  if (!latest || index < 0) {
    return { ...first, resumes: false };
  }

  if (!latest.isCompleted) {
    return { ...ordered[index]!, resumes: true };
  }

  const following = ordered[index + 1];

  return following ? { ...following, resumes: false } : { ...first, resumes: false };
}

function SeriesView({ series }: { series: SeriesDetails }) {
  const { t } = useTranslation(['media', 'navigation', 'common']);
  const identity = usePageIdentity();
  const format = useFormatters();
  const progress = useSeriesProgress(series.id);
  const [seasonId, setSeasonId] = useState<string | null>(null);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const TypeIcon = seriesTypeIcon(series.type);
  const text = contentTextAttributes(series.displayLanguageCode);
  const progressById = useMemo(() => new Map((progress.data ?? []).map((entry) => [entry.contentItemId, entry])), [progress.data]);
  const upNext = useMemo(() => nextUp(series, progress.data), [series, progress.data]);
  // The season of the episode to watch next opens first; the visitor's own choice replaces it.
  const season = series.seasons.find((item) => item.id === seasonId) ?? upNext?.season ?? series.seasons[0] ?? null;
  const similar = useSeriesList(
    series.categoryId ? { categoryId: series.categoryId, pageSize: 13 } : { stationId: series.stationId, pageSize: 13 },
  );
  const others = (similar.data?.items ?? []).filter((item) => item.id !== series.id).slice(0, 12);
  const upNextLabel = upNext
    ? t(upNext.resumes ? 'series.continueEpisode' : progress.data?.length ? 'series.nextEpisode' : 'series.watchFirst', {
        season: format.number(upNext.season.number),
        episode: format.number(upNext.episode.episodeNumber),
      })
    : null;

  return (
    <>
      <Seo
        title={series.title}
        description={series.summary}
        image={series.backdropUrl ?? series.posterUrl}
        type="video.tv_show"
        structuredData={seriesData(identity.site, {
          title: series.title,
          description: series.summary ?? series.description,
          url: identity.url,
          imageUrl: series.posterUrl ?? series.backdropUrl,
          languageCode: series.languageCode,
          seasons: series.seasonCount,
          episodes: series.episodeCount,
        })}
      />

      {/* The picture of the series fills the top of the page; the text stands on a darkened part of it. */}
      <section className="relative isolate overflow-hidden bg-deep text-white">
        {series.backdropUrl ? (
          <SmartImage src={series.backdropUrl} alt="" priority="high" sizes="100vw" className="absolute inset-0 -z-10 size-full" fallback={null} />
        ) : (
          <div aria-hidden="true" className="pattern-gold absolute inset-0 -z-10 opacity-20" />
        )}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-deep via-deep/80 to-deep/45" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-deep/85 via-deep/30 to-transparent rtl:bg-linear-to-l" />

        <div className="container-page flex flex-col gap-6 pb-10 pt-8 sm:pb-14 sm:pt-10">
          <Breadcrumbs
            tone="dark"
            items={[{ label: t('navigation:main.home'), to: '/' }, { label: t('series.title'), to: '/series' }, { label: series.title }]}
          />
          <div className="flex flex-col gap-8 pt-6 sm:pt-16 md:flex-row md:items-end lg:pt-24">
            <SmartImage
              src={series.posterUrl}
              alt=""
              priority="high"
              sizes="224px"
              className="aspect-[2/3] w-44 shrink-0 rounded-2xl border border-gold/40 shadow-raised max-md:hidden lg:w-56"
              fallback={<PatternArt tone="primary" icon={<TypeIcon className="size-14" />} />}
            />
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="onDeep" icon={<TypeIcon aria-hidden="true" className="size-4" />}>
                  {t(`series.types.${series.type}`)}
                </Badge>
                {series.categoryName ? <Badge tone="onDeep">{series.categoryName}</Badge> : null}
                {series.ageGroup ? <Badge tone="onDeep">{t(`common:enums.ageGroup.${series.ageGroup}`)}</Badge> : null}
              </div>
              <h1 className="text-3xl font-bold sm:text-4xl lg:text-5xl">
                <bdi lang={languageAttributes(series.displayLanguageCode).lang}>{series.title}</bdi>
              </h1>
              <div className="gold-rule" />
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                <MetaItem icon={<Tv aria-hidden="true" className="size-5" />}>
                  <Link to={`/stations/${series.stationSlug}`} className="font-semibold text-white hover:text-gold hover:underline">
                    {series.stationName}
                  </Link>
                </MetaItem>
                {series.releaseYear ? (
                  <MetaItem icon={<CalendarDays aria-hidden="true" className="size-5" />}>
                    <bdi>{series.releaseYear}</bdi>
                  </MetaItem>
                ) : null}
                <MetaItem icon={<ListVideo aria-hidden="true" className="size-5" />}>
                  {series.seasonCount > 1 ? `${t('series.seasonsCount', { formatted: format.number(series.seasonCount) })} · ` : ''}
                  {t('series.episodesCount', { formatted: format.number(series.episodeCount) })}
                </MetaItem>
                {series.countryCode ? <CountryLabel code={series.countryCode} linked flagClassName="w-6" className="text-base text-on-deep-muted hover:text-gold" /> : null}
              </div>
              <PersonChips people={series.people} label={t('content.people')} tone="dark" />
              {series.summary ? (
                <p {...text} className="max-w-3xl text-lg text-on-deep-muted sm:text-xl">
                  {series.summary}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {upNext && upNextLabel ? (
                  <LinkButton
                    to={`/content/${encodeURIComponent(upNext.episode.content.slug)}`}
                    state={{ autoplay: true }}
                    variant="gold"
                    size="lg"
                    icon={<Play aria-hidden="true" className="size-5 fill-current rtl:-scale-x-100" />}
                  >
                    {upNextLabel}
                  </LinkButton>
                ) : null}
                {series.trailerUrl ? (
                  <Button variant="outlineLight" size="lg" icon={<Clapperboard aria-hidden="true" className="size-5" />} onClick={() => setTrailerOpen(true)}>
                    {t('series.trailer')}
                  </Button>
                ) : null}
                <FavoriteButton variant="full" tone="dark" type="Series" targetId={series.id} name={series.title} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page flex flex-col gap-12 py-10 sm:py-14">
        <TranslationFallbackNotice languageCode={series.displayLanguageCode} />

        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading title={t('series.episodes')} />
            {series.seasons.length > 1 && season ? (
              <FilterSelect
                label={t('series.season')}
                value={season.id}
                onValueChange={setSeasonId}
                options={series.seasons.map((item) => ({
                  value: item.id,
                  label: item.title ? `${t('series.seasonNumber', { number: format.number(item.number) })} — ${item.title}` : t('series.seasonNumber', { number: format.number(item.number) }),
                }))}
              />
            ) : null}
          </div>
          {season && season.episodes.length > 0 ? (
            <EpisodeList season={season} progress={progressById} />
          ) : (
            <EmptyState title={t('series.noEpisodes')} description={t('series.noEpisodesHint')} />
          )}
        </section>

        {series.description ? (
          <article className="mx-auto w-full max-w-4xl">
            <h2 className="mb-4 text-2xl font-bold text-primary">{t('series.about')}</h2>
            <div {...text} className="prose-reading">
              {series.description}
            </div>
          </article>
        ) : null}

        <AvailableLanguages codes={series.availableLanguages} className="mx-auto w-full max-w-4xl" />
      </div>

      {others.length > 0 ? (
        <div className="bg-deep py-10 sm:py-12">
          <div className="container-page">
            <RailImages rail>
              <Rail title={t('series.similar')} items={others} itemKey={(item) => item.id} size="poster" moreUrl="/series">
                {(item) => <SeriesCard series={item} />}
              </Rail>
            </RailImages>
          </div>
        </div>
      ) : null}

      {trailerOpen && series.trailerUrl ? (
        <Suspense fallback={null}>
          <TrailerDialog url={series.trailerUrl} title={series.title} poster={series.backdropUrl} onClose={() => setTrailerOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

export function SeriesDetailsPage() {
  const { slug } = useParams();
  const query = useSeriesDetails(slug);

  return (
    <QueryState detail query={query}>
      {(series) => <SeriesView key={series.id} series={series} />}
    </QueryState>
  );
}
