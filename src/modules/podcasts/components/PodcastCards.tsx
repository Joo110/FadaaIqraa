import { Clock, Headphones, ListMusic, Mic, Play, Podcast as PodcastIcon, Radio } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { FavoriteButton } from '@/modules/favorites/components/LibraryButtons';
import { PatternArt } from '@/shared/components/PatternArt';
import { leadingImagePriority, RailImages, SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge } from '@/shared/ui/Badge';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import type { Episode, Podcast } from '../types/podcast.types';

export interface EpisodeCardProps {
  episode: Episode;
  tone?: 'light' | 'dark';
  imagePriority?: ImagePriority;
  /** False inside the page of the podcast, where every card would repeat the same name. */
  showPodcast?: boolean;
}

/** One episode in a list: its picture or the cover of its podcast, whether it is heard or watched, and how long it is. */
export function EpisodeCard({ episode, tone = 'light', imagePriority, showPodcast = true }: EpisodeCardProps) {
  const { t } = useTranslation(['media', 'common']);
  const format = useFormatters();
  const dark = tone === 'dark';
  const Icon = episode.mediaType === 'Audio' ? Headphones : Play;
  const duration = formatDuration(episode.durationSeconds);
  // A cover of a podcast is square; shown whole on the dark ground it keeps its text readable.
  const ownImage = episode.coverImageUrl;

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border transition-shadow',
        dark ? 'border-gold/25 bg-deep-raised hover:border-gold/70' : 'border-line bg-surface shadow-card hover:shadow-raised',
      )}
    >
      <SmartImage
        src={ownImage ?? episode.podcastCoverImageUrl}
        alt=""
        className="aspect-video bg-deep"
        priority={imagePriority}
        fit={ownImage ? 'cover' : 'contain'}
        fallback={<PatternArt tone={dark ? 'primary' : 'deep'} icon={<Icon className="size-12" />} />}
      />
      <div className="absolute start-3 top-3 flex flex-wrap gap-2">
        <Badge tone="green" icon={<Icon aria-hidden="true" className="size-3.5" />}>
          {t(`common:enums.contentType.${episode.mediaType}`)}
        </Badge>
        {episode.sourceBroadcastId ? (
          <Badge tone="onDeep" className="bg-deep/95" icon={<Radio aria-hidden="true" className="size-3.5" />}>
            {t('podcasts.fromBroadcast')}
          </Badge>
        ) : null}
      </div>
      {duration ? (
        <span className="absolute end-3 top-3 rounded-full bg-deep/95 px-2.5 py-1 text-sm font-semibold text-white">
          <span dir="ltr">{duration}</span>
        </span>
      ) : null}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start gap-2">
          <h3 dir="auto" className={cn('line-clamp-2 min-w-0 flex-1 text-lg font-bold leading-8', dark ? 'text-white' : 'text-primary')}>
            <Link to={`/episodes/${encodeURIComponent(episode.slug)}`} className="after:absolute after:inset-0 after:rounded-2xl">
              {episode.title}
            </Link>
          </h3>
          <FavoriteButton type="Episode" targetId={episode.id} name={episode.title} tone={tone} />
        </div>
        {episode.description ? (
          <p dir="auto" className={cn('line-clamp-2 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
            {episode.description}
          </p>
        ) : null}
        <div className={cn('mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-sm font-medium', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
          {showPodcast ? (
            <span className={dark ? 'text-gold' : 'text-primary'}>
              <bdi>{episode.podcastTitle}</bdi>
            </span>
          ) : null}
          {episode.publishAt ? (
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden="true" className="size-4" />
              {format.date(episode.publishAt)}
            </span>
          ) : null}
          {episode.playCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Headphones aria-hidden="true" className="size-4" />
              <span className="sr-only">{t('podcasts.plays')}</span>
              {format.number(episode.playCount)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export interface EpisodeGridProps {
  episodes: Episode[];
  tone?: 'light' | 'dark';
  rail?: boolean;
  leading?: boolean;
  showPodcast?: boolean;
  className?: string;
}

export function EpisodeGrid({ episodes, tone = 'light', rail = false, leading = false, showPodcast = true, className }: EpisodeGridProps) {
  return (
    <RailImages rail={rail}>
      <ul className={cardListClasses({ rail, className })}>
        {episodes.map((episode, index) => (
          <li key={episode.id} className={cardItemClasses({ rail })}>
            <EpisodeCard episode={episode} tone={tone} showPodcast={showPodcast} imagePriority={leadingImagePriority(index, leading)} />
          </li>
        ))}
      </ul>
    </RailImages>
  );
}

/** One podcast in a list: its cover, who presents it and how many episodes it has. */
export function PodcastCard({ podcast, tone = 'light', imagePriority }: { podcast: Podcast; tone?: 'light' | 'dark'; imagePriority?: ImagePriority }) {
  const { t } = useTranslation('media');
  const format = useFormatters();
  const dark = tone === 'dark';

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border transition-shadow',
        dark ? 'border-gold/25 bg-deep-raised hover:border-gold/70' : 'border-line bg-surface shadow-card hover:shadow-raised',
      )}
    >
      <SmartImage
        src={podcast.coverImageUrl}
        alt=""
        className="aspect-square"
        priority={imagePriority}
        fallback={<PatternArt tone={dark ? 'primary' : 'deep'} icon={<PodcastIcon className="size-14" />} />}
      />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start gap-2">
          <h3 dir="auto" className={cn('line-clamp-2 min-w-0 flex-1 text-lg font-bold leading-8', dark ? 'text-white' : 'text-primary')}>
            <Link to={`/podcasts/${encodeURIComponent(podcast.slug)}`} className="after:absolute after:inset-0 after:rounded-2xl">
              {podcast.title}
            </Link>
          </h3>
          <FavoriteButton type="Podcast" targetId={podcast.id} name={podcast.title} tone={tone} />
        </div>
        {podcast.hosts ? (
          <p className={cn('inline-flex items-center gap-1.5 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
            <Mic aria-hidden="true" className="size-4 shrink-0" />
            <bdi className="line-clamp-1">{podcast.hosts}</bdi>
          </p>
        ) : null}
        <div className={cn('mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-sm font-medium', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
          {podcast.categoryName ? (
            <span className={dark ? 'text-gold' : 'text-primary'}>
              <bdi>{podcast.categoryName}</bdi>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <ListMusic aria-hidden="true" className="size-4" />
            {t('podcasts.episodeCount', { formatted: format.number(podcast.episodeCount) })}
          </span>
        </div>
      </div>
    </article>
  );
}

export function PodcastGrid({ podcasts, tone = 'light', rail = false, leading = false }: { podcasts: Podcast[]; tone?: 'light' | 'dark'; rail?: boolean; leading?: boolean }) {
  return (
    <RailImages rail={rail}>
      <ul className={cardListClasses({ rail })}>
        {podcasts.map((podcast, index) => (
          <li key={podcast.id} className={cardItemClasses({ rail })}>
            <PodcastCard podcast={podcast} tone={tone} imagePriority={leadingImagePriority(index, leading)} />
          </li>
        ))}
      </ul>
    </RailImages>
  );
}
