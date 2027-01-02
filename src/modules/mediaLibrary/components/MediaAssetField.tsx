import { FolderOpen, Music, Trash2, Upload, Video, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { toApiError } from '@/shared/api';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, Spinner } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import { useMediaFileMessages } from '../hooks/useMediaFileUpload';
import { useMediaAsset, useMediaLimits } from '../hooks/useMediaLibrary';
import type { MediaAsset, MediaFileType } from '../types/media.types';
import { uploadManager } from '../uploads/uploadManager';
import { useUpload } from '../uploads/useUploads';
import { formatBytes } from '../utils/imageFiles';
import { checkMediaFile, MEDIA_FILE_ACCEPT } from '../utils/mediaFiles';

import { VideoStatusBadge } from './MediaTile';

// Only people who browse the library or open a file ever need these, so they are fetched when first asked for.
const MediaPickerDialog = lazy(() => import('./MediaPickerDialog').then((module) => ({ default: module.MediaPickerDialog })));
const MediaDetailsDialog = lazy(() => import('./MediaDetailsDialog').then((module) => ({ default: module.MediaDetailsDialog })));

export interface MediaAssetFieldProps {
  label: string;
  /** Whether the field takes a video or a sound recording. */
  type: MediaFileType;
  /** The file of the library the form points at, or an empty string. */
  value: string;
  onChange: (assetId: string) => void;
  /** Told about the file that was chosen, so the form can use what is known about it. */
  onAsset?: (asset: MediaAsset) => void;
  hint?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * A video or a sound recording of the media library as the media of a form: upload it from this device (in parts,
 * so a long film survives a dropped connection) or take one that is already there. The form stores which file it
 * is, never its address, so the item follows the file when it is converted again or the storage moves.
 */
export function MediaAssetField({ label, type, value, onChange, onAsset, hint, error, disabled = false, className }: MediaAssetFieldProps) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const describeError = useErrorMessage();
  const permissions = usePermissions();
  const id = useId();
  const limits = useMediaLimits();
  const messages = useMediaFileMessages(limits);
  const fileInput = useRef<HTMLInputElement>(null);
  const asset = useMediaAsset(value || null);
  const [taskId, setTaskId] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [opening, setOpening] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const task = useUpload(taskId);

  const canUpload = permissions.has(PERMISSIONS.mediaManage) && !disabled;
  const canBrowse = permissions.has(PERMISSIONS.mediaView) && !disabled;
  const Icon = type === 'Audio' ? Music : Video;
  const uploading = task !== undefined && task.phase !== 'done' && task.phase !== 'failed' && task.phase !== 'cancelled';
  const taskPhase = task?.phase;
  const taskAssetId = task?.assetId ?? null;

  // The upload ends as a file of the library; from then on the field shows that file.
  useEffect(() => {
    if (taskPhase === 'done' && taskAssetId) {
      onChange(taskAssetId);
      setTaskId(null);
    } else if (taskPhase === 'cancelled') {
      setTaskId(null);
    }
  }, [taskPhase, taskAssetId, onChange]);

  const loaded = asset.data;
  const told = useRef<string | null>(null);

  // The form is told once per file and per state of its conversion, not every time the file is read again.
  useEffect(() => {
    const signature = loaded ? `${loaded.id}:${loaded.processingStatus}` : null;

    if (loaded && signature !== told.current) {
      told.current = signature;
      onAsset?.(loaded);
    }
  }, [loaded, onAsset]);

  const take = (file: File | undefined) => {
    if (!file || uploading) {
      return;
    }

    const refused = checkMediaFile(file, type, limits, limits.maxChunkedUploadBytes);

    if (refused) {
      setProblem(refused === 'size' ? t('media.errors.size', { size: formatBytes(limits.maxChunkedUploadBytes, i18n.language) }) : messages.forProblem(refused, type));
      return;
    }

    setProblem(null);
    setTaskId(uploadManager.add([file], type)[0] ?? null);
  };

  const onFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    event.target.value = '';
    take(file);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    if (canUpload) {
      take(event.dataTransfer.files[0]);
    }
  };

  const percent = task && task.size > 0 ? Math.floor((task.sentBytes / task.size) * 100) : 0;
  const failure = task?.phase === 'failed' && task.failure ? messages.forFailure(task.failure, type) : null;
  const message = problem ?? failure ?? error;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <span id={`${id}-label`} className="text-base font-semibold text-ink">
        {label}
      </span>

      <div
        role="group"
        aria-labelledby={`${id}-label`}
        onDragOver={(event) => {
          if (canUpload) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn('flex flex-col gap-4 rounded-2xl border-2 border-dashed p-4 transition-colors', dragging ? 'border-primary bg-primary/5' : message ? 'border-danger/60' : 'border-line')}
      >
        {value ? (
          asset.isError ? (
            <p role="alert" className="text-base font-medium text-danger">
              {toApiError(asset.error).status === 404 ? t('media.field.missing') : describeError(asset.error).message}
            </p>
          ) : loaded ? (
            <div className="flex flex-wrap items-center gap-4">
              {loaded.posterUrl ? (
                <img src={loaded.posterUrl} alt="" className="aspect-video w-36 shrink-0 rounded-xl bg-deep object-cover" />
              ) : (
                <span className="flex aspect-video w-36 shrink-0 items-center justify-center rounded-xl bg-mist text-primary">
                  <Icon aria-hidden="true" className="size-8" />
                </span>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <bdi className="truncate text-base font-bold text-ink">{loaded.fileName}</bdi>
                <span className="text-sm text-ink-muted">
                  <bdi dir="ltr">{formatDuration(loaded.durationSeconds) ?? '—'}</bdi>
                  {' · '}
                  <bdi>{formatBytes(loaded.sizeBytes, i18n.language)}</bdi>
                </span>
                {loaded.type === 'Video' ? (
                  <span>
                    <VideoStatusBadge asset={loaded} />
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="flex justify-center py-4">
              <Spinner />
            </div>
          )
        ) : uploading && task ? (
          <div className="flex flex-col gap-2">
            <p role="status" className="text-base font-semibold text-ink">
              <bdi>{task.fileName}</bdi>
              {' — '}
              {task.phase === 'finishing'
                ? t('media.uploads.finishing')
                : task.phase === 'paused'
                  ? t('media.uploads.paused', { percent: format.number(percent) })
                  : t('media.field.uploading', { percent: format.number(percent) })}
            </p>
            <progress aria-label={t('media.uploads.progressOf', { name: task.fileName })} value={percent} max={100} className="h-2 w-full overflow-hidden rounded-full accent-primary" />
            <p className="text-sm text-ink-muted">{t('media.field.uploadHint')}</p>
          </div>
        ) : (
          <p className="flex items-center gap-3 text-base text-ink-muted">
            <Icon aria-hidden="true" className="size-6 shrink-0 text-primary" />
            {canUpload ? t(type === 'Audio' ? 'media.field.emptyAudio' : 'media.field.emptyVideo') : t('media.field.emptyReadOnly')}
          </p>
        )}

        {loaded?.processingStatus === 'Processing' ? <FormNotice tone="info">{t('media.field.processing')}</FormNotice> : null}
        {loaded?.processingStatus === 'Failed' ? (
          <FormNotice tone="warning">
            {t('media.field.failed')} <bdi dir="auto">{loaded.processingError}</bdi>
          </FormNotice>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {canUpload && !uploading ? (
            <>
              <input ref={fileInput} type="file" accept={MEDIA_FILE_ACCEPT[type]} aria-label={t(type === 'Audio' ? 'media.uploadAudio' : 'media.uploadVideo')} onChange={onFileChosen} hidden />
              <Button variant={value ? 'outline' : 'primary'} size="sm" icon={<Upload aria-hidden="true" className="size-4" />} onClick={() => fileInput.current?.click()}>
                {value ? t('media.field.uploadOther') : t(type === 'Audio' ? 'media.uploadAudio' : 'media.uploadVideo')}
              </Button>
            </>
          ) : null}
          {canBrowse && !uploading ? (
            <Button variant="outline" size="sm" icon={<FolderOpen aria-hidden="true" className="size-4" />} onClick={() => setPicking(true)}>
              {t('media.field.library')}
            </Button>
          ) : null}
          {value && loaded ? (
            <Button variant="outline" size="sm" onClick={() => setOpening(true)}>
              {t('media.field.details')}
            </Button>
          ) : null}
          {value && !disabled ? (
            <Button variant="outline" size="sm" icon={<Trash2 aria-hidden="true" className="size-4" />} onClick={() => onChange('')}>
              {t('media.field.removeFile')}
            </Button>
          ) : null}
          {uploading && task ? (
            <Button variant="outline" size="sm" icon={<X aria-hidden="true" className="size-4" />} onClick={() => uploadManager.cancel(task.id)}>
              {t('common:actions.cancel')}
            </Button>
          ) : null}
          {task?.phase === 'failed' ? (
            <Button variant="outline" size="sm" onClick={() => uploadManager.resume(task.id)}>
              {t('common:actions.retry')}
            </Button>
          ) : null}
        </div>
      </div>

      {message ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {message}
        </p>
      ) : hint ? (
        <p className="text-sm text-ink-muted">{hint}</p>
      ) : null}

      {picking ? (
        <Suspense fallback={null}>
          <MediaPickerDialog
            open
            kind="General"
            type={type}
            onClose={() => setPicking(false)}
            onSelect={(chosen) => {
              setPicking(false);
              setProblem(null);
              onChange(chosen.id);
            }}
          />
        </Suspense>
      ) : null}
      {opening ? (
        <Suspense fallback={null}>
          <MediaDetailsDialog assetId={value} onClose={() => setOpening(false)} />
        </Suspense>
      ) : null}
    </div>
  );
}
