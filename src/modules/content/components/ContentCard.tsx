import { BookOpen, CalendarDays, Clapperboard, Clock, Eye, FileText, GraduationCap, Headphones, Play, Radio } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { FavoriteButton, WatchLaterButton } from '@/modules/favorites/components/LibraryButtons';
import { contentTextAttributes } from '@/shared/components/ContentLanguage';
import { HighlightedText } from '@/shared/components/Highlight';
import { PatternArt } from '@/shared/components/PatternArt';
import { leadingImagePriority, RailImages, SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { WatchedBar } from '@/shared/components/WatchedBar';
import type { WatchedAmount } from '@/shared/components/WatchedBar';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge } from '@/shared/ui/Badge';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import type { ContentSummary, ContentType } from '../types/content.types';

/** What is watched or listened to, and so can be put aside for later; an article or a book is read where it is found. */
const LATER_TYPES: ReadonlySet<ContentType> = new Set(['Video', 'Audio', 'Documentary', 'Lesson']);

const TYPE_ICONS: Record<ContentType, LucideIcon> = {
  Video: Play,
  Audio: Headphones,
  LiveBroadcast: Radio,
  Article: FileText,
  Book: BookOpen,
  Documentary: Clapperboard,
  Lesson: GraduationCap,
  Event: CalendarDays,
};

export function contentTypeIcon(type: ContentType): LucideIcon {
  return TYPE_ICONS[type];
}

export interface ContentCardProps {
  item: ContentSummary;
  tone?: 'light' | 'dark';
  imagePriority?: ImagePriority;
  /** How far the member got in the item; drawn as a line under the picture. */
  progress?: WatchedAmount | null;
}

export function ContentCard({ item, tone = 'light', imagePriority, progress }: ContentCardProps) {
  const { t } = useTranslation(['media', 'common']);
  const { backendCode } = useCurrentLanguage();
  const format = useFormatters();
  const Icon = TYPE_ICONS[item.type];
  const duration = formatDuration(item.durationSeconds);
  const dark = tone === 'dark';
  const date = item.type === 'Event' ? item.startsAt : item.publishedAt;
  // The card says which language it is in whenever that is not the language of the interface: the item has not
  // been translated, and the reader should know before opening it.
  const shownLanguage = (item.displayLanguageCode || item.languageCode).toLowerCase();
  const showLanguage = shownLanguage !== backendCode;
  const text = contentTextAttributes(shownLanguage);

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border transition-shadow',
        dark ? 'border-gold/25 bg-deep-raised hover:border-gold/70' : 'border-line bg-surface shadow-card hover:shadow-raised',
      )}
    >
      <SmartImage
        src={item.thumbnailUrl}
        alt=""
        className="aspect-video"
        priority={imagePriority}
        fit={item.type === 'Book' ? 'contain' : 'cover'}
        fallback={<PatternArt tone={dark ? 'primary' : 'deep'} icon={<Icon className="size-12" />} />}
      />
      {progress ? (
        // As tall as the picture, so that the line lies on its lower edge whatever the width of the card.
        <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-video items-end">
          <WatchedBar progress={progress} />
        </div>
      ) : null}
      <div className="absolute start-3 top-3 flex flex-wrap gap-2">
        <Badge tone={item.type === 'LiveBroadcast' ? 'live' : 'green'} icon={<Icon aria-hidden="true" className="size-3.5" />}>
          {t(`common:enums.contentType.${item.type}`)}
        </Badge>
      </div>
      {duration ? (
        <span className="absolute end-3 top-3 rounded-full bg-deep/95 px-2.5 py-1 text-sm font-semibold text-white">
          <span dir="ltr">{duration}</span>
        </span>
      ) : null}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start gap-2">
          <h3 {...text} className={cn('line-clamp-2 min-w-0 flex-1 text-lg font-bold leading-8', dark ? 'text-white' : 'text-primary')}>
            <Link to={`/content/${encodeURIComponent(item.slug)}`} className="after:absolute after:inset-0 after:rounded-2xl">
              <HighlightedText text={item.title} />
            </Link>
          </h3>
          {LATER_TYPES.has(item.type) ? <WatchLaterButton contentItemId={item.id} name={item.title} tone={tone} /> : null}
          <FavoriteButton type="Content" targetId={item.id} name={item.title} tone={tone} />
        </div>
        {item.summary ? (
          <p {...text} className={cn('line-clamp-2 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
            <HighlightedText text={item.summary} />
          </p>
        ) : null}
        <div className={cn('mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-sm font-medium', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
          <span className={dark ? 'text-gold' : 'text-primary'}>
            <bdi>{item.stationName}</bdi>
          </span>
          {item.authorName ? (
            <span>
              <bdi>{item.authorName}</bdi>
            </span>
          ) : null}
          {date ? (
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden="true" className="size-4" />
              {format.date(date)}
            </span>
          ) : null}
          {item.viewCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Eye aria-hidden="true" className="size-4" />
              <span className="sr-only">{t('common:fields.views')}</span>
              {format.number(item.viewCount)}
            </span>
          ) : null}
          {showLanguage ? (
            <span dir="ltr" title={t('common:language.contentLanguage')} className="rounded-full border border-current px-2 text-xs font-bold uppercase">
              {shownLanguage}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export interface ContentGridProps {
  items: ContentSummary[];
  tone?: 'light' | 'dark';
  rail?: boolean;
  className?: string;
  /** True for the list that opens a page: its first images are on the first screen and load with the page. */
  leading?: boolean;
}

export function ContentGrid({ items, tone = 'light', rail = false, className, leading = false }: ContentGridProps) {
  return (
    <RailImages rail={rail}>
      <ul className={cardListClasses({ rail, className })}>
        {items.map((item, index) => (
          <li key={item.id} className={cardItemClasses({ rail })}>
            <ContentCard item={item} tone={tone} imagePriority={leadingImagePriority(index, leading)} />
          </li>
        ))}
      </ul>
    </RailImages>
  );
}
