import { ArrowUpRight, BookOpen, CalendarDays, ChevronLeft, ChevronRight, Clock, Eye, ListVideo, MapPin, ShieldCheck, TriangleAlert, Tv, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

import { languageAttributes } from '@/i18n/languages';
import { useSession } from '@/modules/authentication';
import { CountryLabel } from '@/modules/countries';
import { FavoriteButton, WatchLaterButton } from '@/modules/favorites/components/LibraryButtons';
import { useProgressReporter, useSeriesProgress, useWatchProgress } from '@/modules/favorites/hooks/useLibrary';
import { findSurah } from '@/modules/hubs/data/surahs';
import { useSurahName } from '@/modules/hubs/hooks/useSurahName';
import { PlaylistButton } from '@/modules/member/components/PlaylistButton';
import { PersonChips } from '@/modules/people/components/PersonCard';
import { usePublicSettings } from '@/modules/platform/hooks/usePlatform';
import { EpisodeList } from '@/modules/series/components/EpisodeList';
import { useSeriesDetails } from '@/modules/series/hooks/useSeries';
import { AvailableLanguages, contentTextAttributes, TranslationFallbackNotice } from '@/shared/components/ContentLanguage';
import { AudioPlayer } from '@/shared/components/media/AudioPlayer';
import { OnDemandPlayer } from '@/shared/components/media/OnDemandPlayer';
import type { PlayerLink } from '@/shared/components/media/PremiumPlayer';
import { VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { PageHero } from '@/shared/components/PageHero';
import { PatternArt } from '@/shared/components/PatternArt';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { mediaItemData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, buttonClasses, LinkButton, SectionHeading } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';
import { isHttpUrl } from '@/shared/utils/url';

import { ContentGrid, contentTypeIcon } from '../components/ContentCard';
import { useContentDetails, useRelatedContent } from '../hooks/useContent';
import { reportWatchTime } from '../services/watchTimeService';
import type { ContentDetails, ContentEpisodeLink, ContentSeries, ContentType } from '../types/content.types';

/** What is watched in the platform's own player: it resumes, follows on to the next episode and can fill the page. */
const WATCH_TYPES: ReadonlySet<ContentType> = new Set(['Video', 'Documentary', 'Lesson']);

const SECTION_OF: Record<ContentType, { path: string; key: 'watch' | 'listen' | 'live' | 'library' | 'events' }> = {
  Video: { path: '/watch', key: 'watch' },
  Documentary: { path: '/watch', key: 'watch' },
  Lesson: { path: '/watch', key: 'watch' },
  Audio: { path: '/listen', key: 'listen' },
  LiveBroadcast: { path: '/live', key: 'live' },
  Article: { path: '/library', key: 'library' },
  Book: { path: '/library', key: 'library' },
  Event: { path: '/events', key: 'events' },
};

function MetaItem({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-base text-on-deep-muted">
      <span className="text-gold">{icon}</span>
      {children}
    </span>
  );
}

function FileAction({ url }: { url: string | null }) {
  const { t } = useTranslation(['media', 'common']);

  if (!url || !isHttpUrl(url)) {
    return <p className="rounded-2xl border border-dashed border-primary/30 bg-mist/50 px-5 py-4 text-base text-ink-muted">{t('content.fileUnavailable')}</p>;
  }

  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: 'primary', size: 'lg' })}>
      {t('content.openFile')}
      <ArrowUpRight aria-hidden="true" className="size-5" />
      <span className="sr-only">{t('common:a11y.externalLink')}</span>
    </a>
  );
}

function ContentMedia({ content }: { content: ContentDetails }) {
  const TypeIcon = contentTypeIcon(content.type);

  if (content.type === 'Audio') {
    return <AudioPlayer url={content.mediaUrl} title={content.title} subtitle={content.authorName} />;
  }

  if (content.type === 'Book') {
    return (
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
        <SmartImage
          src={content.thumbnailUrl}
          alt={content.title}
          priority="high"
          className="aspect-[3/4] w-full max-w-60 rounded-2xl border border-line shadow-card"
          sizes="240px"
          fallback={<PatternArt icon={<TypeIcon className="size-14" />} />}
        />
        <FileAction url={content.mediaUrl} />
      </div>
    );
  }

  if (content.type === 'Article') {
    return content.mediaUrl ? <FileAction url={content.mediaUrl} /> : null;
  }

  if (content.type === 'Event' && !content.mediaUrl) {
    return null;
  }

  return <VideoPlayer url={content.mediaUrl} title={content.title} poster={content.thumbnailUrl} live={content.type === 'LiveBroadcast'} />;
}

/**
 * The player of a video, at the top of its page. It starts where the signed-in member stopped, tells the server how
 * far they are, leads on to the episode before and after, and grows to the width of the window when asked to.
 */
function WatchStage({ content }: { content: ContentDetails }) {
  const { t } = useTranslation('media');
  const format = useFormatters();
  const navigate = useNavigate();
  const location = useLocation();
  const { status } = useSession();
  const settings = usePublicSettings();
  const progress = useWatchProgress(content.id);
  const report = useProgressReporter(content.id);
  const [theatre, setTheatre] = useState(false);
  const series = content.series;
  const startsByItself = (location.state as { autoplay?: boolean } | null)?.autoplay === true;
  // Unknown until the session and the member's progress are there; a visitor has none.
  const resumeAt =
    status === 'loading' || (status === 'authenticated' && progress.isPending)
      ? undefined
      : progress.data && !progress.data.isCompleted
        ? progress.data.positionSeconds
        : null;

  const toLink = (link: ContentEpisodeLink | null): PlayerLink | null =>
    link
      ? {
          to: `/content/${encodeURIComponent(link.slug)}`,
          title: `${t('series.episodeLabel', { season: format.number(link.seasonNumber), episode: format.number(link.episodeNumber) })} — ${link.title}`,
          thumbnailUrl: link.thumbnailUrl,
        }
      : null;

  return (
    <div className={theatre ? 'bg-black' : 'container-page pt-6 sm:pt-8'}>
      {/*
        On a screen of ordinary height the player is made as wide as lets it show whole below the header, so its
        controls are in view without scrolling; the wide view gives up the header and takes what the window has.
        A phone held sideways is too low for either, and the player fits itself to it.
      */}
      <div className={cn('mx-auto w-full', theatre ? '[@media(min-height:34rem)]:max-w-[calc((100svh-4rem)*16/9)]' : '[@media(min-height:34rem)]:max-w-[calc((100svh-17rem)*16/9)]')}>
        <OnDemandPlayer
          key={content.id}
          url={content.mediaUrl}
          title={content.title}
          poster={content.video?.posterUrl ?? content.thumbnailUrl}
          textTracks={content.video?.textTracks}
          resumeAt={resumeAt}
          autoPlay={startsByItself}
          previous={series ? toLink(series.previous) : undefined}
          next={series ? toLink(series.next) : undefined}
          autoplayNextDefault={settings.data?.values['player.autoplayNext'] !== 'false'}
          theatre={theatre}
          onTheatreChange={setTheatre}
          onProgress={report}
          onWatched={(seconds) => reportWatchTime(content.id, seconds)}
          onNavigate={(to) => void navigate(to, { state: { autoplay: true } })}
        />
      </div>
    </div>
  );
}

/** Where an episode stands in its series: the way to the series, to the episode before and after, and the season. */
function EpisodeContext({ series, contentId }: { series: ContentSeries; contentId: string }) {
  const { t } = useTranslation('media');
  const format = useFormatters();
  const details = useSeriesDetails(series.slug);
  const progress = useSeriesProgress(series.id);
  const progressById = useMemo(() => new Map((progress.data ?? []).map((entry) => [entry.contentItemId, entry])), [progress.data]);
  const season = details.data?.seasons.find((item) => item.number === series.seasonNumber) ?? null;
  const place = t('series.episodeLabel', { season: format.number(series.seasonNumber), episode: format.number(series.episodeNumber) });

  return (
    <section aria-label={series.title} className="flex flex-col gap-5 rounded-3xl border border-line bg-mist/50 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-semibold text-ink-muted">{place}</span>
          <h2 className="text-xl font-bold text-primary sm:text-2xl">
            <Link to={`/series/${encodeURIComponent(series.slug)}`} className="inline-flex items-center gap-2 hover:underline">
              <ListVideo aria-hidden="true" className="size-6 shrink-0 text-gold-strong" />
              <bdi>{series.title}</bdi>
            </Link>
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {series.previous ? (
            <LinkButton
              to={`/content/${encodeURIComponent(series.previous.slug)}`}
              state={{ autoplay: true }}
              variant="outline"
              size="sm"
              icon={<ChevronRight aria-hidden="true" className="size-4 ltr:rotate-180" />}
            >
              {t('series.previousEpisode')}
            </LinkButton>
          ) : null}
          {series.next ? (
            <LinkButton to={`/content/${encodeURIComponent(series.next.slug)}`} state={{ autoplay: true }} variant="primary" size="sm">
              {t('series.nextEpisodeShort')}
              <ChevronLeft aria-hidden="true" className="size-4 ltr:rotate-180" />
            </LinkButton>
          ) : null}
        </div>
      </div>
      {season && season.episodes.length > 1 ? (
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold text-ink">
            {t('series.seasonEpisodes', { number: format.number(series.seasonNumber) })}
            {season.title ? (
              <>
                {' — '}
                <bdi>{season.title}</bdi>
              </>
            ) : null}
          </h3>
          <EpisodeList season={season} progress={progressById} currentContentId={contentId} compact className="max-h-[28rem] overflow-y-auto pe-1 lg:grid lg:grid-cols-2 lg:gap-3" />
        </div>
      ) : null}
    </section>
  );
}

function ContentView({ content }: { content: ContentDetails }) {
  const { t } = useTranslation(['media', 'navigation', 'common']);
  const format = useFormatters();
  const related = useRelatedContent(content.slug);
  const section = SECTION_OF[content.type];
  const TypeIcon = contentTypeIcon(content.type);
  const duration = formatDuration(content.durationSeconds);
  const categoryName = content.categoryName ?? '';
  // A video opens with its player; the title and the rest follow below it, as on every screen made for watching.
  const watch = WATCH_TYPES.has(content.type);
  const identity = usePageIdentity();
  const kind = content.type === 'Video' || content.type === 'Documentary' ? 'video' : content.type === 'Audio' ? 'audio' : 'article';
  const structuredData = useMemo(
    () =>
      mediaItemData(identity.site, {
        kind,
        title: content.title,
        description: content.metaDescription ?? content.summary,
        url: identity.url,
        imageUrl: content.thumbnailUrl,
        languageCode: content.languageCode,
        publishedAt: content.publishedAt,
        durationSeconds: content.durationSeconds,
        authorName: content.authorName,
      }),
    [identity, kind, content],
  );

  return (
    <>
      <Seo
        title={content.metaTitle ?? content.title}
        description={content.metaDescription ?? content.summary}
        image={content.thumbnailUrl}
        type={kind === 'video' && content.thumbnailUrl ? 'video.other' : 'article'}
        structuredData={structuredData}
      />
      <PageHero
        title={content.title}
        subtitle={content.summary}
        banner={watch ? <WatchStage content={content} /> : undefined}
        textLang={languageAttributes(content.displayLanguageCode).lang}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t(`navigation:main.${section.key}`), to: section.path },
          { label: content.title },
        ]}
        actions={
          <>
            <FavoriteButton variant="full" tone="dark" type="Content" targetId={content.id} name={content.title} />
            {watch || content.type === 'Audio' ? <WatchLaterButton variant="full" tone="dark" contentItemId={content.id} name={content.title} /> : null}
            <PlaylistButton tone="dark" contentItemId={content.id} name={content.title} />
          </>
        }
        eyebrow={
          <>
            <Badge tone={content.type === 'LiveBroadcast' ? 'live' : 'onDeep'} icon={<TypeIcon aria-hidden="true" className="size-4" />}>
              {t(`common:enums.contentType.${content.type}`)}
            </Badge>
            {categoryName ? <Badge tone="onDeep">{categoryName}</Badge> : null}
            {content.ageGroup ? <Badge tone="onDeep">{t(`common:enums.ageGroup.${content.ageGroup}`)}</Badge> : null}
          </>
        }
      >
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <MetaItem icon={<Tv aria-hidden="true" className="size-5" />}>
            <Link to={`/stations/${content.stationSlug}`} className="font-semibold text-white hover:text-gold hover:underline">
              {content.stationName}
            </Link>
          </MetaItem>
          {content.authorName ? <MetaItem icon={<UserRound aria-hidden="true" className="size-5" />}>{content.authorName}</MetaItem> : null}
          {content.publishedAt ? <MetaItem icon={<CalendarDays aria-hidden="true" className="size-5" />}>{format.date(content.publishedAt)}</MetaItem> : null}
          {duration ? (
            <MetaItem icon={<Clock aria-hidden="true" className="size-5" />}>
              <span dir="ltr">{duration}</span>
            </MetaItem>
          ) : null}
          <MetaItem icon={<Eye aria-hidden="true" className="size-5" />}>
            <span className="sr-only">{t('common:fields.views')}</span>
            {format.number(content.viewCount)}
          </MetaItem>
          {content.countryCode ? <CountryLabel code={content.countryCode} linked flagClassName="w-6" className="text-base text-on-deep-muted hover:text-gold" /> : null}
          {content.representativeSlug && content.representativeName ? (
            <MetaItem icon={<ShieldCheck aria-hidden="true" className="size-5" />}>
              {t('content.submittedBy')}
              <Link to={`/representatives/${content.representativeSlug}`} className="font-semibold text-white hover:text-gold hover:underline">
                <bdi>{content.representativeName}</bdi>
              </Link>
            </MetaItem>
          ) : null}
        </div>
        <PersonChips people={content.people} label={t('content.people')} tone="dark" className="mt-4" />
      </PageHero>

      <div className="container-page flex flex-col gap-12 py-10 sm:py-14">
        <TranslationFallbackNotice languageCode={content.displayLanguageCode} />
        {content.contentWarning ? (
          <p role="note" className="mx-auto flex w-full max-w-4xl items-start gap-3 rounded-2xl border border-warning/40 bg-warning-soft p-4 text-lg text-ink">
            <TriangleAlert aria-hidden="true" className="mt-1 size-6 shrink-0 text-warning" />
            <span>
              <span className="font-bold">{t('content.warning')}: </span>
              <bdi>{content.contentWarning}</bdi>
            </span>
          </p>
        ) : null}
        {watch ? null : <ContentMedia content={content} />}
        {content.series ? <EpisodeContext series={content.series} contentId={content.id} /> : null}

        {content.type === 'Event' ? (
          <section aria-label={t('content.eventDetails')} className="grid gap-4 rounded-3xl border border-line bg-mist/50 p-6 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-ink-muted">{t('common:fields.startsAt')}</span>
              <span className="text-lg font-bold text-primary">{format.dateTime(content.startsAt) || t('common:state.notProvided')}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-ink-muted">{t('common:fields.endsAt')}</span>
              <span className="text-lg font-bold text-primary">{format.dateTime(content.endsAt) || t('common:state.notProvided')}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-ink-muted">{t('common:fields.location')}</span>
              <span className="inline-flex items-center gap-2 text-lg font-bold text-primary">
                <MapPin aria-hidden="true" className="size-5 text-gold-strong" />
                {content.location ?? t('common:state.notProvided')}
              </span>
            </div>
          </section>
        ) : null}

        {content.body ? (
          <article className="mx-auto w-full max-w-4xl">
            <h2 className="mb-4 text-2xl font-bold text-primary">{t('content.about')}</h2>
            <div {...contentTextAttributes(content.displayLanguageCode)} className="prose-reading">
              {content.body}
            </div>
          </article>
        ) : null}

        <ContentSources content={content} />

        <AvailableLanguages codes={content.availableLanguages} className="mx-auto w-full max-w-4xl" />

        {related.data && related.data.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('content.related')} />
            <ContentGrid items={related.data} />
          </section>
        ) : null}
      </div>
    </>
  );
}

/**
 * Where the item comes from and what it rests on: the surah it is about, the religious references as the editors
 * wrote them, and the source the material is attributed to. Nothing is shown for an item that has none of them.
 */
function ContentSources({ content }: { content: ContentDetails }) {
  const { t } = useTranslation(['media', 'common']);
  const surahName = useSurahName();
  const surah = findSurah(content.surahNumber);

  if (!surah && !content.references && !content.sourceName && !content.sourceUrl) {
    return null;
  }

  return (
    <section aria-label={t('content.sourcesTitle')} className="mx-auto flex w-full max-w-4xl flex-col gap-5 rounded-3xl border border-line bg-mist/50 p-6">
      {surah ? (
        <p className="flex items-center gap-2 text-lg">
          <BookOpen aria-hidden="true" className="size-5 shrink-0 text-gold-strong" />
          <Link to={`/quran/surah/${surah.number}`} className="font-bold text-primary underline-offset-4 hover:underline">
            {t('content.surah', { name: surahName(surah) })}
          </Link>
        </p>
      ) : null}
      {content.references ? (
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-bold text-primary">{t('content.references')}</h2>
          <p dir="auto" className="whitespace-pre-wrap break-words text-lg leading-9 text-ink">
            {content.references}
          </p>
        </div>
      ) : null}
      {content.sourceName || content.sourceUrl ? (
        <p className="flex flex-wrap items-center gap-2 text-base text-ink">
          <span className="font-semibold text-ink-muted">{t('content.source')}:</span>
          {content.sourceUrl && isHttpUrl(content.sourceUrl) ? (
            <a href={content.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-primary underline-offset-4 hover:underline">
              <bdi>{content.sourceName ?? content.sourceUrl}</bdi>
              <span className="sr-only"> ({t('common:a11y.externalLink')})</span>
            </a>
          ) : (
            <bdi className="font-semibold">{content.sourceName}</bdi>
          )}
        </p>
      ) : null}
    </section>
  );
}

export function ContentDetailsPage() {
  const { slug } = useParams();
  const query = useContentDetails(slug);

  return (
    <QueryState detail query={query}>{(content) => <ContentView content={content} />}</QueryState>
  );
}
