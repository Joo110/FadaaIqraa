import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Clock, Eye, Hourglass, Podcast, Radio, VideoOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CountryLabel } from '@/modules/countries';
import { ReminderButton } from '@/modules/notifications/components/ReminderButton';
import { VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { broadcastData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, LinkButton } from '@/shared/ui';
import { formatDuration } from '@/shared/utils/format';

import { LiveChatPanel } from '../chat/LiveChatPanel';
import { BroadcastStatusBadge } from '../components/BroadcastCard';
import { liveKeys, useBroadcast, useBroadcastState } from '../hooks/useLive';
import { liveStreamUrl } from '../services/liveService';
import type { LiveBroadcast } from '../types/live.types';

function MetaItem({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 text-base text-on-deep-muted">
      <span className="text-gold">{icon}</span>
      {children}
    </span>
  );
}

/** What stands in the place of the picture while there is none: the broadcast has not started, pauses or is over. */
function BroadcastNotice({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div
      role="status"
      className="player-fits-screen relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl border border-gold/30 bg-deep px-6 text-center text-white"
    >
      <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-20" />
      <span className="relative flex size-16 items-center justify-center rounded-full bg-white/10 text-gold">{icon}</span>
      <p className="relative text-xl font-bold">{title}</p>
      {children ? <div className="relative max-w-lg text-base text-on-deep-muted">{children}</div> : null}
    </div>
  );
}

function BroadcastView({ broadcast }: { broadcast: LiveBroadcast }) {
  const { t } = useTranslation(['media', 'navigation', 'common']);
  const identity = usePageIdentity();
  const format = useFormatters();
  const queryClient = useQueryClient();
  const permissions = usePermissions();
  const state = useBroadcastState(broadcast);
  // The conversation is shown where comments are on, and to a moderator always, who is the one to switch them on.
  const showChat = broadcast.chatEnabled || permissions.has(PERMISSIONS.liveModerate);
  const status = state.data?.status ?? broadcast.status;
  const source = state.data?.source ?? broadcast.source;
  const hasSignal = state.data?.hasSignal ?? false;
  const viewers = state.data?.viewers ?? broadcast.viewers;
  const changedAt = state.data?.updatedAt ?? null;
  const lastChange = useRef<string | null | undefined>(undefined);
  const hadSignal = useRef(false);
  // The player is started afresh every time the picture comes back, so a stream that paused does not stay frozen.
  const [signalRound, setSignalRound] = useState(0);

  // The details are read again whenever the server reports a change: the broadcast started, stopped, changed its
  // source or got its recording. The page then follows without being refreshed.
  useEffect(() => {
    if (!state.data) {
      return;
    }

    const changed = lastChange.current !== undefined && lastChange.current !== changedAt;

    lastChange.current = changedAt;

    if (changed || state.data.status !== broadcast.status || state.data.source !== broadcast.source) {
      void queryClient.invalidateQueries({ queryKey: liveKeys.detail(broadcast.slug) });
    }
  }, [state.data, changedAt, broadcast.status, broadcast.source, broadcast.slug, queryClient]);

  useEffect(() => {
    if (hasSignal && !hadSignal.current) {
      setSignalRound((round) => round + 1);
    }

    hadSignal.current = hasSignal;
  }, [hasSignal]);

  const replay = broadcast.provider === 'YouTube' || broadcast.provider === 'Vimeo' || broadcast.provider === 'File';
  let picture: ReactNode;

  if (status === 'Live' && source === 'Camera') {
    picture =
      hasSignal && broadcast.streamPath ? (
        <VideoPlayer key={signalRound} url={liveStreamUrl(broadcast.streamPath)} title={broadcast.title} poster={broadcast.thumbnailUrl} live />
      ) : (
        <BroadcastNotice icon={<Hourglass aria-hidden="true" className="size-8" />} title={t('live.waitingTitle')}>
          {t('live.waitingBody')}
        </BroadcastNotice>
      );
  } else if (status === 'Live') {
    picture = broadcast.externalUrl ? (
      <VideoPlayer url={broadcast.externalUrl} title={broadcast.title} poster={broadcast.thumbnailUrl} live />
    ) : (
      <BroadcastNotice icon={<Hourglass aria-hidden="true" className="size-8" />} title={t('live.waitingTitle')}>
        {t('live.waitingBody')}
      </BroadcastNotice>
    );
  } else if (status === 'Scheduled') {
    picture = (
      <BroadcastNotice icon={<CalendarClock aria-hidden="true" className="size-8" />} title={t('live.scheduledTitle')}>
        {broadcast.scheduledStartAt ? (
          <p className="font-semibold text-white">
            {t('common:fields.startsAt')}: {format.dateTime(broadcast.scheduledStartAt)}
          </p>
        ) : null}
        <p>{t('live.scheduledBody')}</p>
      </BroadcastNotice>
    );
  } else if (broadcast.recordingUrl) {
    picture = <VideoPlayer url={broadcast.recordingUrl} title={broadcast.title} poster={broadcast.thumbnailUrl} />;
  } else if (source === 'External' && replay && broadcast.externalUrl) {
    picture = <VideoPlayer url={broadcast.externalUrl} title={broadcast.title} poster={broadcast.thumbnailUrl} />;
  } else {
    picture = (
      <BroadcastNotice icon={<VideoOff aria-hidden="true" className="size-8" />} title={t('live.endedTitle')}>
        {t('live.endedBody')}
      </BroadcastNotice>
    );
  }

  const duration = formatDuration(broadcast.recordingDurationSeconds);

  return (
    <>
      <Seo
        title={broadcast.title}
        description={broadcast.description}
        image={broadcast.thumbnailUrl}
        structuredData={broadcastData(identity.site, {
          title: broadcast.title,
          description: broadcast.description,
          url: identity.url,
          imageUrl: broadcast.thumbnailUrl,
          startsAt: broadcast.startedAt ?? broadcast.scheduledStartAt,
        })}
      />
      <PageHero
        title={broadcast.title}
        subtitle={broadcast.description}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('live.title'), to: '/live' }, { label: broadcast.title }]}
        // A broadcast that has not started can be waited for: the member is told the moment it goes on air.
        actions={status === 'Scheduled' ? <ReminderButton variant="full" tone="dark" broadcastId={broadcast.id} name={broadcast.title} /> : undefined}
        eyebrow={
          <>
            <BroadcastStatusBadge status={status} />
            <Badge tone="onDeep" icon={<Radio aria-hidden="true" className="size-4" />}>
              {t('common:enums.contentType.LiveBroadcast')}
            </Badge>
            {broadcast.categoryName ? <Badge tone="onDeep">{broadcast.categoryName}</Badge> : null}
            {broadcast.countryCode ? (
              <Badge tone="onDeep">
                <CountryLabel code={broadcast.countryCode} linked flagClassName="w-5" />
              </Badge>
            ) : null}
          </>
        }
      >
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {status === 'Live' ? (
            <MetaItem icon={<Eye aria-hidden="true" className="size-5" />}>
              <span aria-live="polite">{t('live.watching', { formatted: format.number(viewers) })}</span>
            </MetaItem>
          ) : null}
          {status === 'Scheduled' && broadcast.scheduledStartAt ? (
            <MetaItem icon={<CalendarClock aria-hidden="true" className="size-5" />}>
              {t('common:fields.startsAt')}: {format.dateTime(broadcast.scheduledStartAt)}
            </MetaItem>
          ) : null}
          {status !== 'Scheduled' && broadcast.startedAt ? <MetaItem icon={<CalendarClock aria-hidden="true" className="size-5" />}>{format.dateTime(broadcast.startedAt)}</MetaItem> : null}
          {status === 'Ended' && duration ? (
            <MetaItem icon={<Clock aria-hidden="true" className="size-5" />}>
              <span dir="ltr">{duration}</span>
            </MetaItem>
          ) : null}
        </div>
      </PageHero>

      <div className={showChat ? 'container-page grid gap-6 py-10 sm:py-14 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)] lg:items-start' : 'container-page py-10 sm:py-14'}>
        <div className="flex min-w-0 flex-col gap-6">
          {status === 'Ended' && broadcast.recordingUrl ? <h2 className="text-2xl font-bold text-primary">{t('live.recordingTitle')}</h2> : null}
          {picture}
          {status === 'Ended' && broadcast.episodeSlug ? (
            <LinkButton to={`/episodes/${encodeURIComponent(broadcast.episodeSlug)}`} variant="primary" className="self-start" icon={<Podcast aria-hidden="true" className="size-5" />}>
              {t('live.openEpisode')}
            </LinkButton>
          ) : null}
        </div>
        {/* Beside the picture on a wide screen and as tall as the screen allows; under the picture on a narrow one. */}
        {showChat ? (
          <LiveChatPanel
            broadcastId={broadcast.id}
            phase={status === 'Live' ? 'live' : status === 'Ended' ? 'ended' : 'upcoming'}
            className="h-[30rem] lg:sticky lg:top-24 lg:h-[min(40rem,calc(100dvh-8rem))]"
          />
        ) : null}
      </div>
    </>
  );
}

/** One broadcast: the live picture while it is on air, what to expect before it starts, and its recording afterwards. */
export function BroadcastPage() {
  const { slug } = useParams();
  const query = useBroadcast(slug);

  return (
    <QueryState detail query={query}>
      {(broadcast) => <BroadcastView key={broadcast.id} broadcast={broadcast} />}
    </QueryState>
  );
}
