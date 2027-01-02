import { Clapperboard, Film, MonitorPlay } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { FavoriteButton } from '@/modules/favorites/components/LibraryButtons';
import { contentTextAttributes } from '@/shared/components/ContentLanguage';
import { HighlightedText } from '@/shared/components/Highlight';
import { PatternArt } from '@/shared/components/PatternArt';
import { leadingImagePriority, SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { RAIL_IMAGE_SIZES } from '@/shared/ui/Rail';
import { cn } from '@/shared/utils/cn';

import type { SeriesSummary, SeriesType } from '../types/series.types';

const TYPE_ICONS: Record<SeriesType, LucideIcon> = {
  Series: MonitorPlay,
  Documentary: Clapperboard,
  Program: Film,
};

export function seriesTypeIcon(type: SeriesType): LucideIcon {
  return TYPE_ICONS[type];
}

export interface SeriesCardProps {
  series: SeriesSummary;
  imagePriority?: ImagePriority;
  /** `wide` draws the wide picture of the series, for a grid whose other cards are wide. */
  shape?: 'poster' | 'wide';
  className?: string;
}

/**
 * A series as an upright poster with its name on it, the way films and series are shown everywhere. A series
 * without a poster shows its wide picture cut to the same shape, and without any picture the pattern of the brand.
 */
export function SeriesCard({ series, imagePriority, shape = 'poster', className }: SeriesCardProps) {
  const { t } = useTranslation(['media', 'common']);
  const format = useFormatters();
  const Icon = TYPE_ICONS[series.type];
  const text = contentTextAttributes((series.displayLanguageCode || series.languageCode).toLowerCase());

  return (
    <article
      className={cn(
        'group relative isolate flex h-full overflow-hidden rounded-2xl border border-gold/20 bg-deep-raised transition-[border-color,box-shadow] duration-200',
        'hover:border-gold/70 hover:shadow-raised focus-within:border-gold/70',
        className,
      )}
    >
      <SmartImage
        src={shape === 'wide' ? (series.backdropUrl ?? series.posterUrl) : (series.posterUrl ?? series.backdropUrl)}
        alt=""
        className={cn(
          'w-full transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100',
          shape === 'wide' ? 'aspect-video' : 'aspect-[2/3]',
        )}
        priority={imagePriority}
        sizes={shape === 'wide' ? undefined : RAIL_IMAGE_SIZES.poster}
        fallback={<PatternArt tone="primary" icon={<Icon className="size-10" />} />}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-t from-deep via-deep/45 to-transparent" />
      <div className="absolute inset-x-3 top-3 flex justify-end">
        <FavoriteButton type="Series" targetId={series.id} name={series.title} tone="dark" />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-3 sm:p-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-on-primary">
          <Icon aria-hidden="true" className="size-3.5" />
          {t(`series.types.${series.type}`)}
        </span>
        <h3 {...text} className="line-clamp-3 text-base font-bold leading-7 text-white">
          <Link to={`/series/${encodeURIComponent(series.slug)}`} className="after:absolute after:inset-0 after:rounded-2xl">
            <HighlightedText text={series.title} />
          </Link>
        </h3>
        <p className="text-sm font-medium text-on-deep-muted">
          {series.seasonCount > 1 ? `${t('series.seasonsCount', { formatted: format.number(series.seasonCount) })} · ` : ''}
          {t('series.episodesCount', { formatted: format.number(series.episodeCount) })}
        </p>
      </div>
    </article>
  );
}

export interface SeriesGridProps {
  items: SeriesSummary[];
  /** True for the list that opens a page: its first posters are on the first screen and load with the page. */
  leading?: boolean;
  className?: string;
}

export function SeriesGrid({ items, leading = false, className }: SeriesGridProps) {
  return (
    <ul className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6', className)}>
      {items.map((series, index) => (
        <li key={series.id}>
          <SeriesCard series={series} imagePriority={leadingImagePriority(index, leading)} />
        </li>
      ))}
    </ul>
  );
}
