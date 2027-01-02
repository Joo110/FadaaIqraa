import { Baby, BookMarked, BookOpen, ChevronRight, CircleHelp, Clapperboard, GraduationCap, Landmark, Mic, ScrollText, Tv } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { FavoriteButton } from '@/modules/favorites/components/LibraryButtons';
import { PatternArt } from '@/shared/components/PatternArt';
import { leadingImagePriority, RailImages, SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { VerifiedMark } from '@/shared/components/VerifiedMark';
import { Badge } from '@/shared/ui/Badge';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';
import { cn } from '@/shared/utils/cn';

import type { StationStatus, StationSummary } from '../types/station.types';

const STATION_ICONS: Record<number, LucideIcon> = {
  2: BookOpen,
  3: BookMarked,
  4: ScrollText,
  8: Landmark,
  9: Landmark,
  12: CircleHelp,
  14: Baby,
  19: Clapperboard,
  20: GraduationCap,
  36: Mic,
};

export function stationIcon(stationNumber: number): LucideIcon {
  return STATION_ICONS[stationNumber] ?? Tv;
}

export interface StationStatusBadgeProps {
  status: StationStatus;
  hasLiveStream: boolean;
  onDeep?: boolean;
  /** True when the badge lies on a picture: it then brings its own dark ground, whatever the picture shows. */
  overImage?: boolean;
}

export function StationStatusBadge({ status, hasLiveStream, onDeep = false, overImage = false }: StationStatusBadgeProps) {
  const { t } = useTranslation(['media', 'common']);

  if (status === 'Live' && hasLiveStream) {
    return <Badge tone="live">{t('live.badge')}</Badge>;
  }

  return (
    <Badge tone={status === 'Planned' ? (onDeep ? 'onDeep' : 'gold') : onDeep ? 'onDeep' : 'neutral'} className={overImage ? 'bg-deep/95' : undefined}>
      {t(`common:enums.stationStatus.${status}`)}
    </Badge>
  );
}

export interface StationCardProps {
  station: StationSummary;
  categoryName?: string;
  tone?: 'dark' | 'light';
  imagePriority?: ImagePriority;
}

export function StationCard({ station, categoryName, tone = 'dark', imagePriority }: StationCardProps) {
  const { t } = useTranslation(['stations', 'common']);
  const format = useFormatters();
  const Icon = stationIcon(station.number);
  const dark = tone === 'dark';
  const name = station.name;

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border transition-all',
        dark ? 'border-gold/30 bg-deep-raised hover:border-gold' : 'border-line bg-surface shadow-card hover:shadow-raised',
      )}
    >
      <SmartImage
        src={station.coverImageUrl ?? station.logoUrl}
        alt=""
        fit={station.coverImageUrl ? 'cover' : 'contain'}
        priority={imagePriority}
        className="aspect-[16/10]"
        fallback={<PatternArt tone={dark ? 'primary' : 'deep'} icon={<Icon className="size-12" />} />}
      />
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <span dir="ltr" className="rounded-full bg-deep/95 px-2.5 py-1 text-sm font-bold text-gold" title={t('card.number', { number: station.number })}>
          {String(station.number).padStart(2, '0')}
        </span>
        <StationStatusBadge status={station.status} hasLiveStream={station.hasLiveStream} onDeep overImage />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start gap-2">
          <h3 className={cn('flex min-w-0 flex-1 items-start gap-2 text-lg font-bold leading-8', dark ? 'text-white' : 'text-primary')}>
            <Icon aria-hidden="true" className="mt-1.5 size-5 shrink-0 text-gold" />
            <Link to={`/stations/${station.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
              {name}
            </Link>
            {station.isVerified ? <VerifiedMark label={t('common:badges.verifiedChannel')} className="mt-1.5 size-5" /> : null}
          </h3>
          <FavoriteButton type="Station" targetId={station.id} name={name} tone={tone} />
        </div>
        <p className={cn('line-clamp-2 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
          {station.specialization}
        </p>
        {station.subchannelCount > 0 ? (
          <p className={cn('text-sm font-semibold', dark ? 'text-gold' : 'text-primary')}>
            {t('card.subchannels', { formatted: format.number(station.subchannelCount) })}
          </p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          {categoryName ? <span className={cn('truncate text-sm font-medium', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>{categoryName}</span> : <span />}
          <span className={cn('inline-flex shrink-0 items-center gap-1 text-sm font-bold', dark ? 'text-gold' : 'text-primary')}>
            {t('card.view')}
            <ChevronRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function StationGrid({
  stations,
  categoryNames,
  tone = 'dark',
  rail = false,
  leading = false,
}: {
  stations: StationSummary[];
  categoryNames?: Map<string, string>;
  tone?: 'dark' | 'light';
  rail?: boolean;
  /** True for the list that opens a page: its first images are on the first screen and load with the page. */
  leading?: boolean;
}) {
  return (
    <RailImages rail={rail}>
      <ul className={cardListClasses({ rail })}>
        {stations.map((station, index) => (
          <li key={station.id} className={cardItemClasses({ rail })}>
            <StationCard station={station} tone={tone} categoryName={categoryNames?.get(station.categoryId)} imagePriority={leadingImagePriority(index, leading)} />
          </li>
        ))}
      </ul>
    </RailImages>
  );
}
