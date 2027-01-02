import { CalendarClock, Clock, Eye, Radio } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { ReminderButton } from '@/modules/notifications/components/ReminderButton';
import { PatternArt } from '@/shared/components/PatternArt';
import { leadingImagePriority, RailImages, SmartImage } from '@/shared/components/SmartImage';
import type { ImagePriority } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge } from '@/shared/ui/Badge';
import { cardItemClasses, cardListClasses } from '@/shared/ui/cardList';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import type { BroadcastStatus, LiveBroadcast } from '../types/live.types';

/** "Live" on a broadcast that is on air, otherwise whether it is still to come or over. */
export function BroadcastStatusBadge({ status, overImage = false }: { status: BroadcastStatus; overImage?: boolean }) {
  const { t } = useTranslation('media');

  if (status === 'Live') {
    return <Badge tone="live">{t('live.badge')}</Badge>;
  }

  return (
    <Badge tone={status === 'Scheduled' ? 'gold' : 'onDeep'} className={overImage && status === 'Ended' ? 'bg-deep/95' : undefined}>
      {t(`live.status.${status}`)}
    </Badge>
  );
}

export interface BroadcastCardProps {
  broadcast: LiveBroadcast;
  tone?: 'light' | 'dark';
  imagePriority?: ImagePriority;
}

/** One broadcast in a list: its picture, whether it is on air, and when it starts or how long its recording is. */
export function BroadcastCard({ broadcast, tone = 'light', imagePriority }: BroadcastCardProps) {
  const { t } = useTranslation(['media', 'common']);
  const format = useFormatters();
  const dark = tone === 'dark';
  const duration = formatDuration(broadcast.recordingDurationSeconds);

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border transition-shadow',
        dark ? 'border-gold/25 bg-deep-raised hover:border-gold/70' : 'border-line bg-surface shadow-card hover:shadow-raised',
      )}
    >
      <SmartImage
        src={broadcast.thumbnailUrl}
        alt=""
        className="aspect-video"
        priority={imagePriority}
        fallback={<PatternArt tone={dark ? 'primary' : 'deep'} icon={<Radio className="size-12" />} />}
      />
      <div className="absolute start-3 top-3 flex flex-wrap gap-2">
        <BroadcastStatusBadge status={broadcast.status} overImage />
      </div>
      {broadcast.status === 'Ended' && duration ? (
        <span className="absolute end-3 top-3 rounded-full bg-deep/95 px-2.5 py-1 text-sm font-semibold text-white">
          <span dir="ltr">{duration}</span>
        </span>
      ) : null}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start gap-2">
          <h3 dir="auto" className={cn('line-clamp-2 min-w-0 flex-1 text-lg font-bold leading-8', dark ? 'text-white' : 'text-primary')}>
            <Link to={`/live/${encodeURIComponent(broadcast.slug)}`} className="after:absolute after:inset-0 after:rounded-2xl">
              {broadcast.title}
            </Link>
          </h3>
          {/* Only a broadcast that has not started can be waited for. */}
          {broadcast.status === 'Scheduled' ? <ReminderButton broadcastId={broadcast.id} name={broadcast.title} tone={tone} /> : null}
        </div>
        {broadcast.description ? (
          <p dir="auto" className={cn('line-clamp-2 text-base', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
            {broadcast.description}
          </p>
        ) : null}
        <div className={cn('mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-sm font-medium', dark ? 'text-on-deep-muted' : 'text-ink-muted')}>
          {broadcast.categoryName ? (
            <span className={dark ? 'text-gold' : 'text-primary'}>
              <bdi>{broadcast.categoryName}</bdi>
            </span>
          ) : null}
          {broadcast.status === 'Live' && broadcast.viewers > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Eye aria-hidden="true" className="size-4" />
              {t('live.watching', { formatted: format.number(broadcast.viewers) })}
            </span>
          ) : null}
          {broadcast.status === 'Scheduled' && broadcast.scheduledStartAt ? (
            <span className="inline-flex items-center gap-1">
              <CalendarClock aria-hidden="true" className="size-4" />
              <span className="sr-only">{t('common:fields.startsAt')}</span>
              {format.dateTime(broadcast.scheduledStartAt)}
            </span>
          ) : null}
          {broadcast.status === 'Ended' && (broadcast.endedAt ?? broadcast.startedAt) ? (
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden="true" className="size-4" />
              {format.date(broadcast.endedAt ?? broadcast.startedAt)}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export interface BroadcastGridProps {
  broadcasts: LiveBroadcast[];
  tone?: 'light' | 'dark';
  rail?: boolean;
  /** True for the list that opens a page: its first pictures are on the first screen and load with the page. */
  leading?: boolean;
  className?: string;
}

export function BroadcastGrid({ broadcasts, tone = 'light', rail = false, leading = false, className }: BroadcastGridProps) {
  return (
    <RailImages rail={rail}>
      <ul className={cardListClasses({ rail, className })}>
        {broadcasts.map((broadcast, index) => (
          <li key={broadcast.id} className={cardItemClasses({ rail })}>
            <BroadcastCard broadcast={broadcast} tone={tone} imagePriority={leadingImagePriority(index, leading)} />
          </li>
        ))}
      </ul>
    </RailImages>
  );
}
