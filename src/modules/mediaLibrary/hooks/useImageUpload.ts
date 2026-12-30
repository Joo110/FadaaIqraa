import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { toApiError } from '@/shared/api';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';

import type { ImageLimits, ImageUploader, MediaKind } from '../types/media.types';
import { checkImageFile, FALLBACK_LIMITS, formatBytes } from '../utils/imageFiles';
import { useMediaLimits, useUploadMedia } from './useMediaLibrary';

export interface UploadState {
  /** The name of the file on its way, or `null` when nothing is being uploaded. */
  fileName: string | null;
  /** 0 to 1. */
  progress: number;
  error: string | null;
}

const IDLE: UploadState = { fileName: null, progress: 0, error: null };

/** The reasons the API gives for refusing a file, and the message of the interface for each. */
const SERVER_REASONS: Readonly<Record<string, 'type' | 'size' | 'unreadable' | 'tooManyPixels'>> = {
  image_unreadable: 'unreadable',
  image_too_large: 'tooManyPixels',
  file_too_large: 'size',
  file_required: 'unreadable',
};

/** Turns a refused file into a sentence: the browser's own check first, then whatever the API answered. */
export function useUploadMessages(limits: ImageLimits) {
  const { t, i18n } = useTranslation('admin');
  const describeError = useErrorMessage();
  const maxSize = formatBytes(limits.maxUploadBytes, i18n.language);

  const forProblem = useCallback(
    (problem: 'type' | 'size' | 'unreadable' | 'tooManyPixels') => t(`media.errors.${problem}`, { size: maxSize }),
    [t, maxSize],
  );

  const forFailure = useCallback(
    (error: unknown) => {
      const apiError = toApiError(error);
      const reason = (apiError.fieldErrorCodes.file ?? []).map((code) => SERVER_REASONS[code]).find(Boolean);

      return reason ? forProblem(reason) : describeError(apiError).message;
    },
    [describeError, forProblem],
  );

  return { forProblem, forFailure, maxSize };
}

/**
 * Uploads one image at a time and reports how far it is, for a field or a button that takes a single picture.
 * The picture goes to the media library unless `uploader` names another way to store it.
 */
export function useImageUpload(kind: MediaKind, uploader?: ImageUploader) {
  const libraryLimits = useMediaLimits();
  const limits: ImageLimits = uploader ? (uploader.limits ?? FALLBACK_LIMITS) : libraryLimits;
  const messages = useUploadMessages(limits);
  const upload = useUploadMedia();
  const [state, setState] = useState<UploadState>(IDLE);

  /** `null` when the file may be sent, otherwise the reason it may not. */
  const check = useCallback(
    (file: File): string | null => {
      const problem = checkImageFile(file, limits);

      return problem ? messages.forProblem(problem) : null;
    },
    [limits, messages],
  );

  /** Resolves with the address of the stored picture, or `null` when it was refused (the reason is then in `state.error`). */
  const send = useCallback(
    async (image: Blob, fileName: string, altText?: string | null): Promise<string | null> => {
      setState({ fileName, progress: 0, error: null });

      const onProgress = (progress: number) => setState((current) => (current.fileName === fileName ? { ...current, progress } : current));

      try {
        const url = uploader
          ? await uploader.send({ file: image, fileName, onProgress })
          : (await upload.mutateAsync({ file: image, fileName, kind, altText, onProgress })).url;

        setState(IDLE);

        return url;
      } catch (error) {
        setState({ fileName: null, progress: 0, error: messages.forFailure(error) });

        return null;
      }
    },
    [kind, messages, upload, uploader],
  );

  const fail = useCallback((error: string) => setState({ fileName: null, progress: 0, error }), []);
  const clearError = useCallback(() => setState((current) => (current.error ? IDLE : current)), []);

  return { state, limits, maxSize: messages.maxSize, check, send, fail, clearError, uploading: state.fileName !== null };
}
