import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { mediaService } from '../services/mediaService';
import type { MediaAsset, MediaListQuery, UpdateMediaRequest, UploadMediaFileInput, UploadMediaInput } from '../types/media.types';
import { FALLBACK_LIMITS } from '../utils/imageFiles';

export const mediaKeys = {
  root: ['admin', 'media'] as const,
  list: (query: MediaListQuery) => ['admin', 'media', 'list', query] as const,
  detail: (id: string) => ['admin', 'media', 'detail', id] as const,
  limits: ['admin', 'media', 'limits'] as const,
};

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
