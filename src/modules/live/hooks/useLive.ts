import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { liveService } from '../services/liveService';
import type { BroadcastStatus, LiveBroadcast, LiveBroadcastListQuery } from '../types/live.types';

export const liveKeys = {
  root: ['live'] as const,
  now: ['live', 'now'] as const,
  list: (query: LiveBroadcastListQuery) => ['live', 'list', query] as const,
  detail: (slug: string) => ['live', 'detail', slug] as const,
  state: (id: string) => ['live', 'state', id] as const,
};

/** How often a list of broadcasts that are on air is read again while it is on screen. */
const LIVE_LIST_INTERVAL_MS = 30_000;
/**
 * How often a watch page asks whether the broadcast is still on air: often while it is, rarely while it waits. The
 * API may ask for more patience (`pollSeconds`), which it does as the audience grows.
 */
const STATE_SECONDS_LIVE = 4;
const STATE_SECONDS_WAITING = 12;
const STATE_SECONDS_LIMITS = { shortest: 2, longest: 60 } as const;
/** Every wait is a little shorter or longer than asked, so that thousands of pages do not ask in the same instant. */
const STATE_JITTER = 0.15;

/** The pause before a watch page asks for the state of its broadcast again, in milliseconds. */
export function nextStateInterval(status: BroadcastStatus | undefined, pollSeconds: number | undefined, failed = false, random: () => number = Math.random): number {
  const usual = status === 'Live' && !failed ? STATE_SECONDS_LIVE : STATE_SECONDS_WAITING;
  const asked = !failed && typeof pollSeconds === 'number' && Number.isFinite(pollSeconds) && pollSeconds > 0 ? pollSeconds : usual;
  const seconds = Math.min(STATE_SECONDS_LIMITS.longest, Math.max(STATE_SECONDS_LIMITS.shortest, asked));

  return Math.round(seconds * 1000 * (1 - STATE_JITTER + random() * 2 * STATE_JITTER));
}

export interface UseBroadcastsOptions {
  enabled?: boolean;
  /** What is already known, for a list that another answer of the API carried. */
  initialItems?: LiveBroadcast[];
}

export function useBroadcasts(query: LiveBroadcastListQuery, options: UseBroadcastsOptions = {}) {
  const onAir = query.state === 'Live';

  return useQuery({
    queryKey: liveKeys.list(query),
    queryFn: ({ signal }) => liveService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
    staleTime: onAir ? LIVE_LIST_INTERVAL_MS : 60_000,
    refetchInterval: onAir ? LIVE_LIST_INTERVAL_MS : false,
  });
}

/** The broadcasts that are on air right now, kept up to date while the page is open. */
export function useLiveNow(initialItems?: LiveBroadcast[]) {
  const query: LiveBroadcastListQuery = { state: 'Live', pageSize: 12 };

  return useQuery({
    queryKey: liveKeys.now,
    queryFn: async ({ signal }) => (await liveService.list(query, signal)).items,
    initialData: initialItems,
    staleTime: LIVE_LIST_INTERVAL_MS,
    refetchInterval: LIVE_LIST_INTERVAL_MS,
  });
}

export function useBroadcast(slug: string | undefined) {
  return useQuery({
    queryKey: liveKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => liveService.get(slug ?? '', signal),
    enabled: Boolean(slug),
    staleTime: 0,
  });
}

/**
 * Whether a broadcast is on air and sending, and how many people watch it. Asking also counts this tab as a viewer.
 * Nothing is asked once the broadcast has ended.
 */
export function useBroadcastState(broadcast: Pick<LiveBroadcast, 'id' | 'status'> | undefined) {
  return useQuery({
    queryKey: liveKeys.state(broadcast?.id ?? ''),
    queryFn: ({ signal }) => liveService.state(broadcast?.id ?? '', signal),
    enabled: Boolean(broadcast) && broadcast?.status !== 'Ended',
    staleTime: 0,
    gcTime: 0,
    refetchInterval: (query) => {
      const status = query.state.data?.status ?? broadcast?.status;

      return nextStateInterval(status, query.state.data?.pollSeconds, status === 'Ended' || query.state.status === 'error');
    },
  });
}
