import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { mediaService } from '../services/mediaService';
import type { AddTextTrackInput, MediaAsset, MediaListQuery, MediaTextTrack, UpdateMediaRequest, UploadMediaFileInput, UploadMediaInput } from '../types/media.types';
import { FALLBACK_LIMITS } from '../utils/imageFiles';

export const mediaKeys = {
  root: ['admin', 'media'] as const,
  list: (query: MediaListQuery) => ['admin', 'media', 'list', query] as const,
  detail: (id: string) => ['admin', 'media', 'detail', id] as const,
  limits: ['admin', 'media', 'limits'] as const,
  processing: ['admin', 'media', 'processing'] as const,
};

/** How often the conversion of videos is looked at while one is running. */
const PROCESSING_POLL_MS = 4000;

/**
 * Replacing an image changes the address every place that shows it has stored, so everything that may show an image
 * is read again.
 */
const REPLACE_INVALIDATIONS = [mediaKeys.root, ['admin'], ['stations'], ['academies'], ['content'], ['courses'], ['home'], ['search'], ['me'], ['platform', 'settings'], ['podcasts'], ['live']] as const;

export function useMediaList(query: MediaListQuery, enabled = true) {
  return useQuery({
    queryKey: mediaKeys.list(query),
    queryFn: ({ signal }) => mediaService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useMediaAsset(id: string | null) {
  return useQuery({
    queryKey: mediaKeys.detail(id ?? ''),
    queryFn: ({ signal }) => mediaService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

/** The upload limits of the server. Until they arrive, and for users who may not ask, the usual limits apply. */
export function useMediaLimits() {
  const permissions = usePermissions();
  const limits = useQuery({
    queryKey: mediaKeys.limits,
    queryFn: ({ signal }) => mediaService.limits(signal),
    enabled: permissions.has(PERMISSIONS.mediaView),
    staleTime: 10 * 60_000,
  });

  // A server that does not say what it takes as audio and video is assumed to take the usual formats.
  return useMemo(() => ({ ...FALLBACK_LIMITS, ...limits.data }), [limits.data]);
}

export function useUploadMedia() {
  return useApiMutation<MediaAsset, UploadMediaInput>({
    mutationFn: (input) => mediaService.upload(input),
    invalidate: [mediaKeys.root],
    notifyError: false,
  });
}

/** Uploads an audio or video file. The caller shows the reason when it is refused. */
export function useUploadMediaFile() {
  return useApiMutation<MediaAsset, UploadMediaFileInput>({
    mutationFn: (input) => mediaService.uploadFile(input),
    invalidate: [mediaKeys.root],
    notifyError: false,
  });
}

export function useUpdateMedia() {
  const { t } = useTranslation();

  return useApiMutation<MediaAsset, { id: string; request: UpdateMediaRequest }>({
    mutationFn: ({ id, request }) => mediaService.update(id, request),
    invalidate: [mediaKeys.root],
    successMessage: t('feedback.saved'),
  });
}

export function useReplaceMedia() {
  const { t } = useTranslation('admin');

  return useApiMutation<MediaAsset, { id: string } & Pick<UploadMediaInput, 'file' | 'fileName' | 'onProgress'>>({
    mutationFn: ({ id, ...input }) => mediaService.replace(id, input),
    invalidate: REPLACE_INVALIDATIONS,
    successMessage: t('media.replaced'),
    // The dialog shows the reason next to the image.
    notifyError: false,
  });
}

export function useDeleteMedia() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => mediaService.remove(id),
    invalidate: [mediaKeys.root],
    deleted: (id) => [mediaKeys.detail(id)],
    successMessage: t('feedback.deleted'),
  });
}

/**
 * Follows the conversion of videos. While one is running the server is asked every few seconds; when a video leaves
 * the list (ready or failed) everything that shows files of the library is read again, so tiles, details and forms
 * show the new state without being reloaded. Nothing is asked for while nothing is being converted.
 */
export function useMediaProcessing(enabled = true) {
  const permissions = usePermissions();
  const queryClient = useQueryClient();
  const previous = useRef<Map<string, string> | null>(null);

  const overview = useQuery({
    queryKey: mediaKeys.processing,
    queryFn: ({ signal }) => mediaService.processing(signal),
    enabled: enabled && permissions.has(PERMISSIONS.mediaView),
    refetchInterval: (query) => ((query.state.data?.processing ?? 0) > 0 ? PROCESSING_POLL_MS : false),
  });

  useEffect(() => {
    if (!overview.data) {
      return;
    }

    const current = new Map(overview.data.items.map((item) => [item.id, item.status]));
    const before = previous.current;

    previous.current = current;

    if (before === null) {
      return;
    }

    const changed = [...before].some(([id, status]) => current.get(id) !== status) || [...current.keys()].some((id) => !before.has(id));

    if (changed) {
      void queryClient.invalidateQueries({ queryKey: mediaKeys.root, predicate: (query) => query.queryKey[2] !== 'processing' && query.queryKey[2] !== 'limits' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'content'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'series'] });
    }
  }, [overview.data, queryClient]);

  return overview;
}

export function useReprocessMedia() {
  const { t } = useTranslation('admin');

  return useApiMutation<MediaAsset, string>({
    mutationFn: (id) => mediaService.reprocess(id),
    invalidate: [mediaKeys.root],
    successMessage: t('media.video.requeued'),
  });
}

export function useSetMediaPoster() {
  const { t } = useTranslation();

  return useApiMutation<MediaAsset, { id: string; still: number }>({
    mutationFn: ({ id, still }) => mediaService.setPoster(id, still),
    invalidate: [mediaKeys.root],
    successMessage: t('feedback.saved'),
  });
}

/** Adds a subtitle file to a video. The dialog shows the reason when it is refused. */
export function useAddTextTrack() {
  const { t } = useTranslation();

  return useApiMutation<MediaTextTrack, { id: string; input: AddTextTrackInput }>({
    mutationFn: ({ id, input }) => mediaService.addTextTrack(id, input),
    invalidate: [mediaKeys.root],
    successMessage: t('feedback.saved'),
    notifyError: false,
  });
}

export function useRemoveTextTrack() {
  const { t } = useTranslation();

  return useApiMutation<void, { id: string; trackId: string }>({
    mutationFn: ({ id, trackId }) => mediaService.removeTextTrack(id, trackId),
    invalidate: [mediaKeys.root],
    successMessage: t('feedback.deleted'),
  });
}
