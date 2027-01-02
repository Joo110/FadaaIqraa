import { Radio } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { RailImages } from '@/shared/components/SmartImage';
import { Pagination } from '@/shared/ui/Navigation';
import { Rail } from '@/shared/ui/Rail';
import { SectionHeading } from '@/shared/ui/SectionHeading';

import { useBroadcasts, useLiveNow } from '../hooks/useLive';
import type { LiveBroadcast } from '../types/live.types';
import { BroadcastCard, BroadcastGrid } from './BroadcastCard';

/**
 * The broadcasts that are on air, on the dark ground of the home page and the live page. It draws nothing while there
 * are none, and appears by itself when one starts.
 */
export function LiveNowSection({ initial, action = false, bare = false }: { initial?: LiveBroadcast[]; action?: boolean; bare?: boolean }) {
  const { t } = useTranslation(['media', 'home']);
  const live = useLiveNow(initial);
  const broadcasts = live.data ?? [];

  if (broadcasts.length === 0) {
    return null;
  }

  const icon = <Radio aria-hidden="true" className="size-7 text-live" />;

  // The live page lists them in a grid among its other lists; the home page gives them one line that moves sideways.
  if (bare) {
    return (
      <div className="flex flex-col gap-6">
        <SectionHeading tone="dark" title={t('live.nowTitle')} icon={icon} action={action ? { label: t('home:live.browse'), to: '/live' } : undefined} />
        <BroadcastGrid broadcasts={broadcasts} tone="dark" rail leading />
      </div>
    );
  }

  return (
    <section className="border-y border-gold/20 bg-deep py-10 sm:py-12">
      <div className="container-page">
        <RailImages rail>
          <Rail
            title={t('live.nowTitle')}
            icon={icon}
            moreUrl={action ? '/live' : null}
            moreLabel={t('home:live.browse')}
            items={broadcasts}
            itemKey={(broadcast) => broadcast.id}
          >
            {(broadcast) => <BroadcastCard broadcast={broadcast} tone="dark" />}
          </Rail>
        </RailImages>
      </div>
    </section>
  );
}

/** Broadcasts that are announced for later. Nothing is drawn when none is. */
export function UpcomingBroadcastsSection() {
  const { t } = useTranslation('media');
  const upcoming = useBroadcasts({ state: 'Upcoming', pageSize: 8 });
  const broadcasts = upcoming.data?.items ?? [];

  if (broadcasts.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-6">
      <SectionHeading title={t('live.upcomingTitle')} />
      <BroadcastGrid broadcasts={broadcasts} />
    </section>
  );
}

/** Broadcasts that are over, newest first, a page at a time. Nothing is drawn when there are none. */
export function PreviousBroadcastsSection() {
  const { t } = useTranslation('media');
  const [page, setPage] = useState(1);
  const previous = useBroadcasts({ state: 'Previous', page, pageSize: 8 });

  if (!previous.data || previous.data.totalCount === 0) {
    return null;
  }

  return (
    <section aria-busy={previous.isFetching} className="flex flex-col gap-6">
      <SectionHeading title={t('live.previousTitle')} />
      <BroadcastGrid broadcasts={previous.data.items} />
      <Pagination page={previous.data.page} totalPages={previous.data.totalPages} totalCount={previous.data.totalCount} onPageChange={setPage} />
    </section>
  );
}
