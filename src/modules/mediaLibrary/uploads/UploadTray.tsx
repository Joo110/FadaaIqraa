import { ChevronDown, ChevronUp, CircleAlert, CircleCheck, Pause, Play, RotateCcw, UploadCloud, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useErrorMessage } from '@/shared/hooks/useErrorMessage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { IconButton } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import { useMediaProcessing } from '../hooks/useMediaLibrary';
import { formatBytes } from '../utils/imageFiles';

import { uploadManager } from './uploadManager';
import type { UploadTaskView } from './uploadManager';
import { useUploadEffects, useUploads } from './useUploads';

/** The reasons of the API that have a sentence of their own in the interface. */
const FAILURE_KEYS = {
  video_unreadable: 'media.errors.videoType',
  audio_unreadable: 'media.errors.audioType',
  too_many_uploads: 'media.uploads.tooMany',
  upload_closed: 'media.uploads.closed',
} as const;

function UploadRow({ task }: { task: UploadTaskView }) {
  const { t, i18n } = useTranslation('admin');
  const describeError = useErrorMessage();
  const format = useFormatters();
  const percent = task.size > 0 ? Math.floor((task.sentBytes / task.size) * 100) : 0;
  const running = task.phase === 'uploading' || task.phase === 'waiting' || task.phase === 'finishing';

  const failure = () => {
    if (!task.failure) {
      return '';
    }

    const codes = [task.failure.code, ...Object.values(task.failure.fieldErrorCodes).flat()];
    const known = codes.find((code): code is keyof typeof FAILURE_KEYS => code in FAILURE_KEYS);

    if (known) {
      return t(FAILURE_KEYS[known]);
    }

    return codes.includes('file_too_large') ? t('media.uploads.tooLarge') : describeError(task.failure).message;
  };

  const status =
    task.phase === 'waiting'
      ? t('media.uploads.waiting')
      : task.phase === 'paused'
        ? t('media.uploads.paused', { percent: format.number(percent) })
        : task.phase === 'finishing'
          ? t('media.uploads.finishing')
          : task.phase === 'done'
            ? t('media.uploads.done')
            : task.phase === 'cancelled'
              ? t('media.uploads.cancelled')
              : task.phase === 'failed'
                ? failure()
                : [
                    t('media.uploads.sent', { sent: formatBytes(task.sentBytes, i18n.language), total: formatBytes(task.size, i18n.language) }),
                    task.speed > 0 ? t('media.uploads.speed', { speed: formatBytes(task.speed, i18n.language) }) : null,
                    task.etaSeconds !== null ? t('media.uploads.remaining', { time: formatDuration(Math.max(1, task.etaSeconds)) }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

  return (
    <li className="flex flex-col gap-2 border-b border-line px-4 py-3 last:border-b-0">
      <div className="flex items-center gap-2">
        {task.phase === 'done' ? <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-primary" /> : null}
        {task.phase === 'failed' ? <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-danger" /> : null}
        <bdi className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{task.fileName}</bdi>
        {task.phase === 'uploading' || task.phase === 'waiting' ? (
          <IconButton className="size-8" label={t('media.uploads.pause', { name: task.fileName })} onClick={() => uploadManager.pause(task.id)}>
            <Pause aria-hidden="true" className="size-4" />
          </IconButton>
        ) : null}
        {task.phase === 'paused' ? (
          <IconButton className="size-8" label={t('media.uploads.resume', { name: task.fileName })} onClick={() => uploadManager.resume(task.id)}>
            <Play aria-hidden="true" className="size-4" />
          </IconButton>
        ) : null}
        {task.phase === 'failed' ? (
          <IconButton className="size-8" label={t('media.uploads.retry', { name: task.fileName })} onClick={() => uploadManager.resume(task.id)}>
            <RotateCcw aria-hidden="true" className="size-4" />
          </IconButton>
        ) : null}
        {task.phase === 'done' || task.phase === 'cancelled' || task.phase === 'failed' ? (
          <IconButton className="size-8" label={t('media.uploads.dismiss', { name: task.fileName })} onClick={() => uploadManager.dismiss(task.id)}>
            <X aria-hidden="true" className="size-4" />
          </IconButton>
        ) : (
          <IconButton className="size-8" label={t('media.uploads.cancel', { name: task.fileName })} onClick={() => uploadManager.cancel(task.id)}>
            <X aria-hidden="true" className="size-4" />
          </IconButton>
        )}
      </div>
      {running || task.phase === 'paused' ? (
        <progress aria-label={t('media.uploads.progressOf', { name: task.fileName })} value={percent} max={100} className="h-2 w-full overflow-hidden rounded-full accent-primary" />
      ) : null}
      <p role={task.phase === 'failed' ? 'alert' : undefined} className={cn('text-sm', task.phase === 'failed' ? 'font-medium text-danger' : 'text-ink-muted')}>
        {status}
        {task.resumed && running ? ` · ${t('media.uploads.resumed')}` : ''}
      </p>
    </li>
  );
}

/**
 * The uploads that are on their way, in a corner of every page of the dashboard: a large video goes on uploading
 * while the person works elsewhere. It also follows the conversion of videos, so the library shows a video as ready
 * the moment it is.
 */
export function UploadTray() {
  const { t } = useTranslation('admin');
  const format = useFormatters();
  const permissions = usePermissions();
  const tasks = useUploads();
  const processing = useMediaProcessing();
  const [collapsed, setCollapsed] = useState(false);

  useUploadEffects();

  const converting = processing.data?.processing ?? 0;

  if (!permissions.has(PERMISSIONS.mediaView) || (tasks.length === 0 && converting === 0)) {
    return null;
  }

  const active = tasks.filter((task) => task.phase === 'uploading' || task.phase === 'waiting' || task.phase === 'finishing').length;
  const title = active > 0 ? t('media.uploads.titleActive', { count: active, formatted: format.number(active) }) : tasks.length > 0 ? t('media.uploads.title') : t('media.video.converting');

  return (
    <section
      aria-label={t('media.uploads.title')}
      className="fixed end-5 bottom-24 z-[70] flex w-[min(26rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-raised max-md:bottom-[calc(9.5rem+env(safe-area-inset-bottom))] print:hidden"
    >
      <header className="flex items-center gap-2 bg-primary px-4 py-3 text-white">
        <UploadCloud aria-hidden="true" className="size-5 shrink-0" />
        <h2 role="status" className="min-w-0 flex-1 truncate text-base font-bold">
          {title}
        </h2>
        <IconButton
          tone="dark"
          className="size-8"
          label={collapsed ? t('media.uploads.expand') : t('media.uploads.collapse')}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? <ChevronUp aria-hidden="true" className="size-4" /> : <ChevronDown aria-hidden="true" className="size-4" />}
        </IconButton>
      </header>
      {collapsed ? null : (
        <>
          {tasks.length > 0 ? (
            <ul className="max-h-[50dvh] overflow-y-auto">
              {tasks.map((task) => (
                <UploadRow key={task.id} task={task} />
              ))}
            </ul>
          ) : null}
          {converting > 0 ? (
            <p className="border-t border-line bg-mist/60 px-4 py-3 text-sm text-ink">
              {t('media.video.convertingCount', { count: converting, formatted: format.number(converting) })}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
