import { Clock, Eye, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { FavoriteButton, WatchLaterButton } from '@/modules/favorites/components/LibraryButtons';
import { contentTextAttributes } from '@/shared/components/ContentLanguage';
import { PatternArt } from '@/shared/components/PatternArt';
import { SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { WatchedBar } from '@/shared/components/WatchedBar';
import type { WatchedAmount } from '@/shared/components/WatchedBar';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge } from '@/shared/ui/Badge';
import { RAIL_IMAGE_SIZES } from '@/shared/ui/Rail';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import type { ContentSummary } from '../types/content.types';

import { contentTypeIcon } from './ContentCard';

/**
 * The cards of the home page besides the standard one. All of them put the text on the picture, so they only come
 * in the dark tone of the brand: `cinematic` is a wide still, `poster` an upright cover, `featured` a large card
 * with the summary, `ranked` a still with its place in the list.
 */
export type ContentTileVariant = 'cinematic' | 'poster' | 'featured' | 'ranked';

export interface ContentTileProps {
  item: ContentSummary;
  variant: ContentTileVariant;
  /** The place in a ranked list, starting at one. */
  rank?: number;
  imagePriority?: ImagePriority;
  /** How far the member got in the item; drawn as a line along the lower edge. */
  progress?: WatchedAmount | null;
}

const SHAPES: Readonly<Record<ContentTileVariant, string>> = {
  cinematic: 'aspect-video',
  poster: 'aspect-[2/3]',
  featured: 'aspect-video md:aspect-[21/9]',
  ranked: 'aspect-video',
};

const SIZES: Readonly<Record<ContentTileVariant, string>> = {
  cinematic: RAIL_IMAGE_SIZES.wide,
  poster: RAIL_IMAGE_SIZES.poster,
  featured: RAIL_IMAGE_SIZES.featured,
  ranked: RAIL_IMAGE_SIZES.wide,
};

/** The small line under a title: who published it, how long it is, how often it was opened. */
function TileMeta({ item, showDate = false }: { item: ContentSummary; showDate?: boolean }) {
  const { t } = useTranslation('common');
  const format = useFormatters();
  const date = item.type === 'Event' ? item.startsAt : item.publishedAt;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-on-deep-muted">
      <span className="text-gold-on-primary">
        <bdi>{item.stationName}</bdi>
      </span>
      {item.authorName ? (
        <span>
          <bdi>{item.authorName}</bdi>
        </span>
      ) : null}
      {showDate && date ? (
        <span className="inline-flex items-center gap-1">
          <Clock aria-hidden="true" className="size-4" />
          {format.date(date)}
        </span>
      ) : null}
      {item.viewCount > 0 ? (
        <span className="inline-flex items-center gap-1">
          <Eye aria-hidden="true" className="size-4" />
          <span className="sr-only">{t('fields.views')}</span>
          {format.number(item.viewCount)}
        </span>
      ) : null}
    </div>
  );
}

export function ContentTile({ item, variant, rank, imagePriority, progress }: ContentTileProps) {
  const { t } = useTranslation(['common', 'home']);
  const { backendCode } = useCurrentLanguage();
  const format = useFormatters();
  const Icon = contentTypeIcon(item.type);
  const duration = formatDuration(item.durationSeconds);
  // The card says which language it is in whenever that is not the language of the interface.
  const shownLanguage = (item.displayLanguageCode || item.languageCode).toLowerCase();
  const showLanguage = shownLanguage !== backendCode;
  const text = contentTextAttributes(shownLanguage);
  const featured = variant === 'featured';
  const poster = variant === 'poster';

  return (
    <article
      className={cn(
        'group relative isolate flex h-full overflow-hidden rounded-2xl border border-gold/20 bg-deep-raised transition-[border-color,box-shadow] duration-200',
        'hover:border-gold/70 hover:shadow-raised focus-within:border-gold/70',
      )}
    >
      <SmartImage
        src={item.thumbnailUrl}
        alt=""
        className={cn('w-full transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100', SHAPES[variant])}
        priority={imagePriority}
        sizes={SIZES[variant]}
        fit={item.type === 'Book' && !poster ? 'contain' : 'cover'}
        fallback={<PatternArt tone="primary" icon={<Icon className={poster ? 'size-10' : 'size-12'} />} />}
      />
      {/* Dark enough under the text for any picture, clear above it so the picture still reads. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-t from-deep via-deep/55 to-transparent" />

      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap gap-2">
          {variant === 'ranked' && rank ? (
            // The place is said in words for a screen reader. Not as a label on the mark: a label is not allowed on an
            // element without a role, and a screen reader may pass over it.
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-gold text-xl font-black text-deep">
              <span aria-hidden="true">{format.number(rank)}</span>
              <span className="sr-only">{t('home:sections.rank', { formatted: format.number(rank) })}</span>
            </span>
          ) : null}
          {poster ? null : (
            <Badge tone={item.type === 'LiveBroadcast' ? 'live' : 'green'} icon={<Icon aria-hidden="true" className="size-3.5" />}>
              {t(`enums.contentType.${item.type}`)}
            </Badge>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <WatchLaterButton contentItemId={item.id} name={item.title} tone="dark" />
          <FavoriteButton type="Content" targetId={item.id} name={item.title} tone="dark" />
        </div>
      </div>

      <div className={cn('absolute inset-x-0 bottom-0 flex flex-col gap-2', featured ? 'p-5 sm:p-6' : 'p-4')}>
        {featured && item.categoryName ? (
          <span className="text-sm font-semibold text-gold-on-primary">
            <bdi>{item.categoryName}</bdi>
          </span>
        ) : null}
        <h3 {...text} className={cn('font-bold text-white', featured ? 'line-clamp-2 text-2xl leading-10 sm:text-3xl sm:leading-[1.4]' : poster ? 'line-clamp-3 text-base leading-7' : 'line-clamp-2 text-lg leading-8')}>
          <Link to={`/content/${encodeURIComponent(item.slug)}`} className="after:absolute after:inset-0 after:rounded-2xl">
            {item.title}
          </Link>
        </h3>
        {featured && item.summary ? (
          <p {...text} className="line-clamp-2 max-w-3xl text-base text-on-deep-muted max-sm:hidden">
            {item.summary}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {poster ? null : <TileMeta item={item} showDate={featured} />}
          <div className="flex shrink-0 items-center gap-2 text-sm font-semibold text-white">
            {showLanguage ? (
              <span dir="ltr" title={t('language.contentLanguage')} className="rounded-full border border-white/60 px-2 text-xs font-bold uppercase">
                {shownLanguage}
              </span>
            ) : null}
            {duration ? (
              <span className="rounded-full bg-deep/90 px-2.5 py-1">
                <span dir="ltr">{duration}</span>
              </span>
            ) : null}
          </div>
        </div>
        {featured ? (
          <span aria-hidden="true" className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-gold px-4 py-2 text-base font-bold text-deep">
            <Play className="size-4 fill-current rtl:-scale-x-100" />
            {t('home:hero.primaryCta')}
          </span>
        ) : null}
      </div>
      {progress ? <WatchedBar progress={progress} className="absolute inset-x-0 bottom-0" /> : null}
    </article>
  );
}
