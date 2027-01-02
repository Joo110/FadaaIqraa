import { CalendarDays, Clock, Headphones, ListMusic, Mic, Play, Podcast as PodcastIcon, Radio, Users } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { CountryLabel } from '@/modules/countries';
import { FavoriteButton } from '@/modules/favorites/components/LibraryButtons';
import { BroadcastGrid } from '@/modules/live/components/BroadcastCard';
import { PersonChips } from '@/modules/people/components/PersonCard';
import { AudioPlayer } from '@/shared/components/media/AudioPlayer';
import { VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { PageHero } from '@/shared/components/PageHero';
import { PatternArt } from '@/shared/components/PatternArt';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { episodeData, podcastData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, CardGridSkeleton, EmptyState, FilterSelect, Pagination, SearchInput, SectionHeading } from '@/shared/ui';
import { formatDuration } from '@/shared/utils/format';

import { EpisodeGrid, PodcastGrid } from '../components/PodcastCards';
import { useEpisode, useEpisodes, usePodcast, usePodcastHub, usePodcastList } from '../hooks/usePodcasts';
import { podcastService } from '../services/podcastService';
import { EPISODE_MEDIA_TYPES, isEpisodeMediaType, isEpisodeSort } from '../types/podcast.types';
import type { Episode, EpisodeSort, Podcast, PodcastHub } from '../types/podcast.types';

const FILTER_KEYS = ['q', 'category', 'type', 'sort'] as const;
const PAGE_SIZE = 12;
/** How many podcasts the podcast page lists at a time: the size of the first page the API sends along. */
const PODCAST_PAGE_SIZE = 12;

function MetaItem({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-base text-on-deep-muted">
      <span className="text-gold">{icon}</span>
      {children}
    </span>
  );
}

/** Every podcast, a page at a time. The first page arrives with the rest of the podcast page. */
function AllPodcasts({ first, total }: { first: Podcast[]; total: number }) {
  const { t } = useTranslation('media');
  const [page, setPage] = useState(1);
  const further = usePodcastList({ page, pageSize: PODCAST_PAGE_SIZE }, page > 1);
  const podcasts = page === 1 ? first : further.data?.items;

  return (
    <section className="flex flex-col gap-6">
      <SectionHeading title={t('podcasts.all')} />
      {podcasts ? <PodcastGrid podcasts={podcasts} /> : <CardGridSkeleton count={4} />}
      {total > PODCAST_PAGE_SIZE ? <Pagination page={page} totalPages={Math.ceil(total / PODCAST_PAGE_SIZE)} onPageChange={setPage} /> : null}
    </section>
  );
}

/** The sections of the podcast page, each only when it has something to show. */
function HubSections({ hub }: { hub: PodcastHub }) {
  const { t } = useTranslation(['media', 'common', 'home']);
  const format = useFormatters();
  const nothing =
    hub.liveNow.length + hub.upcoming.length + hub.latestEpisodes.length + hub.podcasts.length + hub.previousBroadcasts.length === 0;

  if (nothing) {
    return (
      <div className="container-page py-12 sm:py-16">
        <EmptyState title={t('podcasts.empty')} description={t('podcasts.emptyHint')} icon={<PodcastIcon aria-hidden="true" className="size-7" />} />
      </div>
    );
  }

  return (
    <>
      {hub.liveNow.length > 0 ? (
        <section className="border-y border-gold/20 bg-deep py-10 sm:py-12">
          <div className="container-page flex flex-col gap-6">
            <SectionHeading tone="dark" title={t('live.nowTitle')} icon={<Radio aria-hidden="true" className="size-7 text-live" />} action={{ label: t('home:live.browse'), to: '/live' }} />
            <BroadcastGrid broadcasts={hub.liveNow} tone="dark" rail leading />
          </div>
        </section>
      ) : null}

      <div className="container-page flex flex-col gap-12 py-10 sm:gap-14 sm:py-14">
        {hub.upcoming.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('live.upcomingTitle')} action={{ label: t('home:live.browse'), to: '/live' }} />
            <BroadcastGrid broadcasts={hub.upcoming} rail />
          </section>
        ) : null}

        {hub.latestEpisodes.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('podcasts.latestEpisodes')} />
            <EpisodeGrid episodes={hub.latestEpisodes} rail leading={hub.liveNow.length === 0} />
          </section>
        ) : null}

        {hub.featuredPodcasts.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('podcasts.featured')} />
            <PodcastGrid podcasts={hub.featuredPodcasts} rail />
          </section>
        ) : null}

        {hub.featuredEpisodes.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('podcasts.featuredEpisodes')} />
            <EpisodeGrid episodes={hub.featuredEpisodes} rail />
          </section>
        ) : null}

        {hub.popularEpisodes.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('podcasts.popularEpisodes')} />
            <EpisodeGrid episodes={hub.popularEpisodes} rail />
          </section>
        ) : null}

        {hub.podcasts.length > 0 ? <AllPodcasts first={hub.podcasts} total={hub.podcastCount} /> : null}

        {hub.categories.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('podcasts.categories')} />
            <ul className="flex flex-wrap gap-3">
              {hub.categories.map((category) => (
                <li key={category.id}>
                  <Link
                    to={`/podcasts?category=${encodeURIComponent(category.slug)}`}
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-base font-semibold text-primary shadow-card transition-colors hover:border-primary/50 hover:bg-mist"
                  >
                    <bdi>{category.name}</bdi>
                    <span className="rounded-full bg-mist px-2 text-sm text-ink-muted">{format.number(category.podcastCount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {hub.previousBroadcasts.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('live.previousTitle')} action={{ label: t('common:actions.viewAll'), to: '/live' }} />
            <BroadcastGrid broadcasts={hub.previousBroadcasts} rail />
          </section>
        ) : null}
      </div>
    </>
  );
}

/** The podcast section: what is on air, what is new and what is popular, and a search through every episode. */
export function PodcastsPage() {
  const { t } = useTranslation(['media', 'navigation', 'common']);
  const { filters, page, setFilter, setPage } = useListParams(FILTER_KEYS);
  const hub = usePodcastHub();
  const searching = Boolean(filters.q || filters.category || filters.type);
  const sort: EpisodeSort = isEpisodeSort(filters.sort) ? filters.sort : 'Latest';
  const results = useEpisodes(
    {
      search: filters.q || undefined,
      category: filters.category || undefined,
      mediaType: isEpisodeMediaType(filters.type) ? filters.type : undefined,
      sort,
      page,
      pageSize: PAGE_SIZE,
    },
    searching,
  );
  const categories = hub.data?.categories ?? [];

  return (
    <>
      <Seo title={t('podcasts.title')} description={t('podcasts.subtitle')} />
      <PageHero
        title={t('podcasts.title')}
        subtitle={t('podcasts.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('podcasts.title') }]}
      />
      <div className="container-page pt-8 sm:pt-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('podcasts.searchLabel')} className="lg:max-w-xl" />
          <div className="flex flex-wrap gap-4">
            {categories.length > 0 || filters.category ? (
              <FilterSelect
                label={t('common:fields.category')}
                value={filters.category}
                onValueChange={(value) => setFilter('category', value)}
                allLabel={t('common:fields.all')}
                options={categories.map((category) => ({ value: category.slug, label: category.name }))}
              />
            ) : null}
            <FilterSelect
              label={t('common:fields.type')}
              value={filters.type}
              onValueChange={(value) => setFilter('type', value)}
              allLabel={t('common:fields.all')}
              options={EPISODE_MEDIA_TYPES.map((value) => ({ value, label: t(`common:enums.contentType.${value}`) }))}
            />
            {searching ? (
              <FilterSelect
                label={t('content.sortLabel')}
                value={sort === 'Latest' ? '' : sort}
                onValueChange={(value) => setFilter('sort', value)}
                allLabel={t('podcasts.sort.Latest')}
                options={[{ value: 'Popular', label: t('podcasts.sort.Popular') }]}
              />
            ) : null}
          </div>
        </div>
      </div>

      {searching ? (
        <section aria-label={t('podcasts.results')} aria-busy={results.isFetching} className="container-page flex flex-col gap-6 py-10 sm:py-14">
          <SectionHeading title={t('podcasts.results')} />
          <QueryState query={results} skeleton={<CardGridSkeleton count={8} />} isEmpty={(data) => data.items.length === 0} empty={<EmptyState title={t('common:state.emptyFiltered')} />}>
            {(data) => (
              <div className="flex flex-col gap-8">
                <EpisodeGrid episodes={data.items} leading />
                <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} />
              </div>
            )}
          </QueryState>
        </section>
      ) : (
        <QueryState
          query={hub}
          skeleton={
            <div className="container-page py-10 sm:py-14">
              <CardGridSkeleton count={8} />
            </div>
          }
        >
          {(data) => <HubSections hub={data} />}
        </QueryState>
      )}
    </>
  );
}

function PodcastView({ podcast }: { podcast: Podcast }) {
  const { t } = useTranslation(['media', 'navigation', 'common']);
  const format = useFormatters();
  const { filters, page, setFilter, setPage } = useListParams(['sort'] as const);
  const sort: EpisodeSort = isEpisodeSort(filters.sort) ? filters.sort : 'Order';
  const episodes = useEpisodes({ podcast: podcast.slug, sort, page, pageSize: PAGE_SIZE });
  const identity = usePageIdentity();

  return (
    <>
      <Seo
        title={podcast.title}
        description={podcast.description}
        image={podcast.coverImageUrl}
        structuredData={podcastData(identity.site, { title: podcast.title, description: podcast.description, url: identity.url, imageUrl: podcast.coverImageUrl })}
      />
      <PageHero
        title={podcast.title}
        subtitle={podcast.description}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('podcasts.title'), to: '/podcasts' }, { label: podcast.title }]}
        actions={<FavoriteButton variant="full" tone="dark" type="Podcast" targetId={podcast.id} name={podcast.title} />}
        eyebrow={
          <>
            <Badge tone="onDeep" icon={<PodcastIcon aria-hidden="true" className="size-4" />}>
              {t('podcasts.title')}
            </Badge>
            {podcast.categoryName ? <Badge tone="onDeep">{podcast.categoryName}</Badge> : null}
          </>
        }
        aside={
          podcast.coverImageUrl ? (
            <SmartImage
              src={podcast.coverImageUrl}
              alt=""
              priority="high"
              sizes="240px"
              className="aspect-square w-40 shrink-0 rounded-3xl border border-gold/30 shadow-raised sm:w-56"
              fallback={<PatternArt icon={<PodcastIcon className="size-14" />} />}
            />
          ) : undefined
        }
      >
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {podcast.hosts ? (
            <MetaItem icon={<Mic aria-hidden="true" className="size-5" />}>
              <span className="sr-only">{t('podcasts.hosts')}</span>
              <bdi>{podcast.hosts}</bdi>
            </MetaItem>
          ) : null}
          <MetaItem icon={<ListMusic aria-hidden="true" className="size-5" />}>{t('podcasts.episodeCount', { formatted: format.number(podcast.episodeCount) })}</MetaItem>
          {podcast.countryCode ? <CountryLabel code={podcast.countryCode} linked flagClassName="w-6" className="text-base text-on-deep-muted hover:text-gold" /> : null}
        </div>
        <PersonChips people={podcast.people} label={t('content.people')} tone="dark" className="mt-4" />
      </PageHero>

      <section aria-label={t('podcasts.episodes')} aria-busy={episodes.isFetching} className="container-page flex flex-col gap-6 py-10 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading title={t('podcasts.episodes')} />
          <FilterSelect
            label={t('content.sortLabel')}
            value={sort === 'Order' ? '' : sort}
            onValueChange={(value) => setFilter('sort', value)}
            allLabel={t('podcasts.sort.Order')}
            options={[
              { value: 'Latest', label: t('podcasts.sort.Latest') },
              { value: 'Popular', label: t('podcasts.sort.Popular') },
            ]}
          />
        </div>
        <QueryState
          query={episodes}
          skeleton={<CardGridSkeleton count={4} />}
          isEmpty={(data) => data.items.length === 0}
          empty={<EmptyState title={t('podcasts.noEpisodes')} icon={<Headphones aria-hidden="true" className="size-7" />} />}
        >
          {(data) => (
            <div className="flex flex-col gap-8">
              <EpisodeGrid episodes={data.items} showPodcast={false} leading />
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} />
            </div>
          )}
        </QueryState>
      </section>
    </>
  );
}

export function PodcastDetailsPage() {
  const { slug } = useParams();
  const query = usePodcast(slug);

  return (
    <QueryState detail query={query}>
      {(podcast) => <PodcastView podcast={podcast} />}
    </QueryState>
  );
}

function EpisodeView({ episode }: { episode: Episode }) {
  const { t } = useTranslation(['media', 'navigation', 'common']);
  const format = useFormatters();
  const more = useEpisodes({ podcast: episode.podcastSlug, sort: 'Order', pageSize: 9 });
  const others = (more.data?.items ?? []).filter((item) => item.id !== episode.id).slice(0, 8);
  const Icon = episode.mediaType === 'Audio' ? Headphones : Play;
  const duration = formatDuration(episode.durationSeconds);
  const image = episode.coverImageUrl ?? episode.podcastCoverImageUrl;
  // A play is counted when the visitor starts the recording, once for every visit to the page.
  const countPlay = () => void podcastService.countPlay(episode.id).catch(() => undefined);
  const identity = usePageIdentity();

  return (
    <>
      <Seo
        title={episode.title}
        description={episode.description}
        image={image}
        type="article"
        structuredData={episodeData(identity.site, {
          title: episode.title,
          description: episode.description,
          url: identity.url,
          imageUrl: image,
          publishedAt: episode.publishAt,
          durationSeconds: episode.durationSeconds,
        })}
      />
      <PageHero
        title={episode.title}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('podcasts.title'), to: '/podcasts' },
          { label: episode.podcastTitle, to: `/podcasts/${encodeURIComponent(episode.podcastSlug)}` },
          { label: episode.title },
        ]}
        actions={<FavoriteButton variant="full" tone="dark" type="Episode" targetId={episode.id} name={episode.title} />}
        eyebrow={
          <>
            <Badge tone="onDeep" icon={<Icon aria-hidden="true" className="size-4" />}>
              {t(`common:enums.contentType.${episode.mediaType}`)}
            </Badge>
            {episode.categoryName ? <Badge tone="onDeep">{episode.categoryName}</Badge> : null}
            {episode.seasonNumber ? <Badge tone="onDeep">{t('podcasts.seasonNumber', { number: format.number(episode.seasonNumber) })}</Badge> : null}
            {episode.episodeNumber ? <Badge tone="onDeep">{t('podcasts.episodeNumber', { number: format.number(episode.episodeNumber) })}</Badge> : null}
            {episode.sourceBroadcastId ? (
              <Badge tone="onDeep" icon={<Radio aria-hidden="true" className="size-4" />}>
                {t('podcasts.fromBroadcast')}
              </Badge>
            ) : null}
          </>
        }
      >
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <MetaItem icon={<PodcastIcon aria-hidden="true" className="size-5" />}>
            <Link to={`/podcasts/${encodeURIComponent(episode.podcastSlug)}`} className="font-semibold text-white hover:text-gold hover:underline">
              <bdi>{episode.podcastTitle}</bdi>
            </Link>
          </MetaItem>
          {episode.hosts ? (
            <MetaItem icon={<Mic aria-hidden="true" className="size-5" />}>
              <span className="sr-only">{t('podcasts.hosts')}</span>
              <bdi>{episode.hosts}</bdi>
            </MetaItem>
          ) : null}
          {episode.guests ? (
            <MetaItem icon={<Users aria-hidden="true" className="size-5" />}>
              <span>
                {t('podcasts.guests')}: <bdi>{episode.guests}</bdi>
              </span>
            </MetaItem>
          ) : null}
          {episode.publishAt ? <MetaItem icon={<CalendarDays aria-hidden="true" className="size-5" />}>{format.date(episode.publishAt)}</MetaItem> : null}
          {duration ? (
            <MetaItem icon={<Clock aria-hidden="true" className="size-5" />}>
              <span dir="ltr">{duration}</span>
            </MetaItem>
          ) : null}
          {episode.playCount > 0 ? (
            <MetaItem icon={<Headphones aria-hidden="true" className="size-5" />}>
              <span className="sr-only">{t('podcasts.plays')}</span>
              {format.number(episode.playCount)}
            </MetaItem>
          ) : null}
        </div>
      </PageHero>

      <div className="container-page flex flex-col gap-12 py-10 sm:py-14">
        {episode.mediaType === 'Audio' ? (
          <AudioPlayer url={episode.mediaUrl} title={episode.title} subtitle={episode.podcastTitle} onPlay={countPlay} />
        ) : (
          <VideoPlayer url={episode.mediaUrl} title={episode.title} poster={image} onPlay={countPlay} />
        )}

        {episode.description ? (
          <article className="mx-auto w-full max-w-4xl">
            <h2 className="mb-4 text-2xl font-bold text-primary">{t('podcasts.aboutEpisode')}</h2>
            <div dir="auto" className="prose-reading">
              {episode.description}
            </div>
          </article>
        ) : null}

        {others.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('podcasts.moreEpisodes')} action={{ label: t('common:actions.viewAll'), to: `/podcasts/${encodeURIComponent(episode.podcastSlug)}` }} />
            <EpisodeGrid episodes={others} showPodcast={false} />
          </section>
        ) : null}
      </div>
    </>
  );
}

export function EpisodePage() {
  const { slug } = useParams();
  const query = useEpisode(slug);

  return (
    <QueryState detail query={query}>
      {(episode) => <EpisodeView key={episode.id} episode={episode} />}
    </QueryState>
  );
}
