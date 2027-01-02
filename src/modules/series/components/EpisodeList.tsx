import { CircleCheck, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { contentTypeIcon } from '@/modules/content/components/ContentCard';
import { WatchLaterButton } from '@/modules/favorites/components/LibraryButtons';
import type { WatchProgress } from '@/modules/favorites/types/favorites.types';
import { contentTextAttributes } from '@/shared/components/ContentLanguage';
import { PatternArt } from '@/shared/components/PatternArt';
import { SmartImage } from '@/shared/components/SmartImage';
import { WatchedBar } from '@/shared/components/WatchedBar';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import type { Season, SeriesEpisode } from '../types/series.types';

export interface EpisodeListProps {
  season: Season;
  /** How far the signed-in member is in the episodes, by content item. */
  progress?: ReadonlyMap<string, WatchProgress>;
  /** The episode that is open, when the list is shown beside its player. */
  currentContentId?: string;
  tone?: 'light' | 'dark';
  /** `compact` leaves the summary out: the list beside a player. */
  compact?: boolean;
  className?: string;
}

function EpisodeRow({
  episode,
  progress,
  current,
  tone,
  compact,
}: {
  episode: SeriesEpisode;
  progress?: WatchProgress;
  current: boolean;
  tone: 'light' | 'dark';
  compact: boolean;
}) {
  const { t } = useTranslation(['media', 'common']);
  const format = useFormatters();
  const item = episode.content;
  const Icon = contentTypeIcon(item.type);
  const duration = formatDuration(item.durationSeconds);
  const dark = tone === 'dark';
  const text = contentTextAttributes((item.displayLanguageCode || item.languageCode).toLowerCase());

  return (
    <li
      aria-current={current ? 'true' : undefined}
      className={cn(
        'group relative flex gap-3 rounded-2xl border p-2.5 transition-colors sm:gap-4 sm:p-3',
        dark ? 'border-gold/20 bg-deep-raised hover:border-gold/60' : 'border-line bg-surface shadow-card hover:border-primary/50',
        current && (dark ? 'border-gold bg-primary/40' : 'border-primary bg-mist'),
      )}
    >
      <div className={cn('relative shrink-0 overflow-hidden rounded-xl', compact ? 'w-32 sm:w-36' : 'w-32 sm:w-52')}>
        <SmartImage
          src={item.thumbnailUrl}
          alt=""
          className="aspect-video w-full"
          sizes="(min-width: 640px) 208px, 128px"
          fallback={<PatternArt tone={dark ? 'primary' : 'deep'} icon={<Icon className="size-8" />} />}
        />
        <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100">
          <span className="flex size-10 items-center justify-center rounded-full bg-gold text-deep">
            <Play className="size-5 translate-x-px fill-current" />
          </span>
        </span>
        {duration ? (
          <span dir="ltr" className="absolute bottom-1.5 end-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-xs font-bold text-white">
            {duration}
          </span>
        ) : null}
        {progress && !progress.isCompleted ? <WatchedBar progress={progress} className="absolute inset-x-0 bottom-0 h-1" /> : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-2">
          <h3 className={cn('min-w-0 flex-1 text-base font-bold leading-7 sm:text-lg', dark ? 'text-white' : 'text-primary')}>
            <Link to={`/content/${encodeURIComponent(item.slug)}`} state={{ autoplay: true }} className="after:absolute after:inset-0 after:rounded-2xl">
              <span className={dark ? 'text-gold' : 'text-gold-strong'}>{format.number(episode.episodeNumber)}.</span>{' '}
              <bdi {...text} className={compact ? 'line-clamp-2' : undefined}>
                {item.title}
              </bdi>
            </Link>
          </h3>
          {compact ? null : <WatchLaterButton contentItemId={item.id} name={item.title} tone={tone} />}
        </div>
        {!compact && item.summary ? (
          <p {...text} className={cn('line-clamp-2 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
            {item.summary}
          </p>
        ) : null}
        <div className={cn('mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
          {current ? <span className={dark ? 'text-gold' : 'text-primary'}>{t('series.nowPlaying')}</span> : null}
          {progress?.isCompleted ? (
            <span className="inline-flex items-center gap-1">
              <CircleCheck aria-hidden="true" className="size-4 text-gold-strong" />
              {t('series.watched')}
            </span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** The episodes of one season in order, each with its still, its length and how far the member got in it. */
export function EpisodeList({ season, progress, currentContentId, tone = 'light', compact = false, className }: EpisodeListProps) {
  return (
    <ol className={cn('flex flex-col gap-3', className)}>
      {season.episodes.map((episode) => (
        <EpisodeRow
          key={episode.content.id}
          episode={episode}
          progress={progress?.get(episode.content.id)}
          current={episode.content.id === currentContentId}
          tone={tone}
          compact={compact}
        />
      ))}
    </ol>
  );
}
