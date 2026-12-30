import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { toApiError } from '@/shared/api';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';

import type { MediaAsset, MediaFileType, MediaLimits } from '../types/media.types';
import { formatBytes } from '../utils/imageFiles';
import { checkMediaFile, readMediaDuration } from '../utils/mediaFiles';
import type { UploadState } from './useImageUpload';
import { useMediaLimits, useUploadMediaFile } from './useMediaLibrary';

const IDLE: UploadState = { fileName: null, progress: 0, error: null };

type Reason = 'type' | 'size';

/** The reasons the API gives for refusing an audio or video file, and the message of the interface for each. */
const SERVER_REASONS: Readonly<Record<string, Reason>> = {
  audio_unreadable: 'type',
  video_unreadable: 'type',
  type_invalid: 'type',
  file_required: 'type',
  file_too_large: 'size',
};

/** Turns a refused audio or video file into a sentence: the browser's own check first, then whatever the API answered. */
export function useMediaFileMessages(limits: MediaLimits) {
  const { t, i18n } = useTranslation('admin');
  const describeError = useErrorMessage();
  const maxSize = formatBytes(limits.maxFileUploadBytes, i18n.language);

  const forProblem = useCallback(
    (problem: Reason, type: MediaFileType) => (problem === 'size' ? t('media.errors.size', { size: maxSize }) : t(type === 'Audio' ? 'media.errors.audioType' : 'media.errors.videoType')),
    [t, maxSize],
  );

  const forFailure = useCallback(
    (error: unknown, type: MediaFileType) => {
      const apiError = toApiError(error);
      const reason = [...(apiError.fieldErrorCodes.file ?? []), ...(apiError.fieldErrorCodes.type ?? [])].map((code) => SERVER_REASONS[code]).find(Boolean);

      return reason ? forProblem(reason, type) : describeError(apiError).message;
    },
    [describeError, forProblem],
  );

  return { forProblem, forFailure, maxSize };
}

/** Uploads one audio or video file at a time, reports how far it is and lets the person stop it. */
export function useMediaFileUpload(type: MediaFileType) {
  const limits = useMediaLimits();
  const messages = useMediaFileMessages(limits);
  const upload = useUploadMediaFile();
  const [state, setState] = useState<UploadState>(IDLE);
  const abort = useRef<AbortController | null>(null);

  /** Resolves with the stored file, or `null` when it was refused or stopped (a refusal leaves its reason in `state.error`). */
  const send = useCallback(
    async (file: File): Promise<MediaAsset | null> => {
      const problem = checkMediaFile(file, type, limits);

      if (problem) {
        setState({ fileName: null, progress: 0, error: messages.forProblem(problem, type) });
        return null;
      }

      const controller = new AbortController();

      abort.current = controller;
      setState({ fileName: file.name, progress: 0, error: null });

      try {
        const durationSeconds = await readMediaDuration(file, type);
        const asset = await upload.mutateAsync({
          file,
          type,
          durationSeconds,
          signal: controller.signal,
          onProgress: (progress) => setState((current) => (current.fileName === file.name ? { ...current, progress } : current)),
        });

        setState(IDLE);

        return asset;
      } catch (error) {
        setState(controller.signal.aborted ? IDLE : { fileName: null, progress: 0, error: messages.forFailure(error, type) });

        return null;
      } finally {
        abort.current = null;
      }
    },
    [limits, messages, type, upload],
  );

  const cancel = useCallback(() => abort.current?.abort(), []);
  const clearError = useCallback(() => setState((current) => (current.error ? IDLE : current)), []);

  return { state, maxSize: messages.maxSize, send, cancel, clearError, uploading: state.fileName !== null };
}
