import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import type { AdminEpisode } from '@/modules/podcasts/types/podcast.types';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminLiveService } from '../services/liveService';
import type { AdminLiveBroadcast, AdminLiveBroadcastListQuery, BroadcastSource, BroadcastStatus, SaveLiveBroadcastRequest } from '../types/live.types';
import { liveKeys } from './useLive';

export const adminLiveKeys = {
  root: ['admin', 'live'] as const,
  list: (query: AdminLiveBroadcastListQuery) => ['admin', 'live', 'list', query] as const,
  detail: (id: string) => ['admin', 'live', 'detail', id] as const,
};

/** A broadcast shows on the live pages, the podcast page and the home page; its recording can be an episode. */
export const LIVE_INVALIDATIONS = [adminLiveKeys.root, liveKeys.root, ['home'], ['podcasts'], ['admin', 'podcasts']] as const;

/** While something is on air the list follows it: viewers and the state of the signal change by the second. */
const ON_AIR_INTERVAL_MS = 10_000;

export function useAdminBroadcasts(query: AdminLiveBroadcastListQuery) {
  return useQuery({
    queryKey: adminLiveKeys.list(query),
    queryFn: ({ signal }) => adminLiveService.list(query, signal),
    placeholderData: keepPreviousData,
    refetchInterval: (state) => (state.state.data?.items.some((broadcast) => broadcast.status === 'Live') ? ON_AIR_INTERVAL_MS : false),
  });
}

export function useAdminBroadcast(id: string | undefined) {
  return useQuery({
    queryKey: adminLiveKeys.detail(id ?? ''),
    queryFn: ({ signal }) => adminLiveService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

export function useSaveBroadcast() {
  const { t } = useTranslation();

  return useApiMutation<AdminLiveBroadcast, { id: string | null; request: SaveLiveBroadcastRequest }>({
    mutationFn: ({ id, request }) => (id ? adminLiveService.update(id, request) : adminLiveService.create(request)),
    invalidate: LIVE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useBroadcastPublished() {
  const { t } = useTranslation();

  return useApiMutation<AdminLiveBroadcast, { id: string; published: boolean }>({
    mutationFn: ({ id, published }) => adminLiveService.setPublished(id, published),
    invalidate: LIVE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useBroadcastStatus() {
  const { t } = useTranslation();

  return useApiMutation<AdminLiveBroadcast, { id: string; status: BroadcastStatus }>({
    mutationFn: ({ id, status }) => adminLiveService.setStatus(id, status),
    invalidate: LIVE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useSwitchSource() {
  const { t } = useTranslation();

  return useApiMutation<AdminLiveBroadcast, { id: string; source: BroadcastSource; externalUrl: string | null }>({
    mutationFn: ({ id, source, externalUrl }) => adminLiveService.switchSource(id, source, externalUrl),
    invalidate: LIVE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useConvertRecording() {
  const { t } = useTranslation('admin');

  return useApiMutation<AdminEpisode, { id: string; podcastId: string }>({
    mutationFn: ({ id, podcastId }) => adminLiveService.convert(id, podcastId),
    invalidate: LIVE_INVALIDATIONS,
    successMessage: t('live.converted'),
  });
}

export function useDeleteRecording() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminLiveService.deleteRecording(id),
    invalidate: LIVE_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}

export function useDeleteBroadcast() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminLiveService.remove(id),
    invalidate: LIVE_INVALIDATIONS,
    deleted: (id) => [adminLiveKeys.detail(id)],
    successMessage: t('feedback.deleted'),
  });
}
