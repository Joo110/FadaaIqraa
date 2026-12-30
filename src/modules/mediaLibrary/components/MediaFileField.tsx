import { FolderOpen, Link2, Music, Trash2, Upload, Video, X } from 'lucide-react';
import { lazy, Suspense, useId, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { Button } from '@/shared/ui';
import { useToast } from '@/shared/ui/Toast';
import { cn } from '@/shared/utils/cn';
import { isHttpUrl } from '@/shared/utils/url';

import { useMediaFileUpload } from '../hooks/useMediaFileUpload';
import type { MediaAsset, MediaFileType } from '../types/media.types';
import { fileNameOf, MEDIA_FILE_ACCEPT } from '../utils/mediaFiles';

// Only people who browse the library ever open it, so it is fetched when first needed.
const MediaPickerDialog = lazy(() => import('./MediaPickerDialog').then((module) => ({ default: module.MediaPickerDialog })));

export interface MediaFileFieldProps {
  label: string;
  /** The address the form stores: of an uploaded file, or of a recording kept somewhere else. */
  value: string;
  onChange: (url: string) => void;
  onBlur?: () => void;
  /** Whether the field takes a sound recording or a video. */
  type: MediaFileType;
  /** Told about a file that was uploaded or taken from the library, so the form can use what is known about it. */
  onAsset?: (asset: MediaAsset) => void;
  error?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * The recording of an episode: upload it from the device (by choosing it or dropping it on the field), take one that
 * is already in the library, or type the address of a recording kept elsewhere. The form stores one address.
 */
export function MediaFileField({ label, value, onChange, onBlur, type, onAsset, error, disabled = false, className }: MediaFileFieldProps) {
  const { t } = useTranslation(['admin', 'common']);
  const permissions = usePermissions();
  const toast = useToast();
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useMediaFileUpload(type);
  const [picking, setPicking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showsAddress, setShowsAddress] = useState(false);

  const canUpload = permissions.has(PERMISSIONS.mediaManage) && !disabled;
  const canBrowse = permissions.has(PERMISSIONS.mediaView) && !disabled;
  // Someone who may neither upload nor browse still has the address.
  const addressVisible = showsAddress || Boolean(error) || (!canUpload && !canBrowse);
  const busy = upload.uploading;
  const message = upload.state.error ?? error;
  const Icon = type === 'Audio' ? Music : Video;
  const playable = value !== '' && isHttpUrl(value) && !value.toLowerCase().includes('.m3u8');

  const take = async (file: File | undefined) => {
    if (!file || busy) {
      return;
    }

    const asset = await upload.send(file);

    if (asset) {
      onChange(asset.url);
      onAsset?.(asset);
      toast.success(t('media.fileUploaded'));
    }
  };

  const onFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // The same file can be chosen again after a stopped upload.
    event.target.value = '';
    void take(file);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    if (canUpload) {
      void take(event.dataTransfer.files[0]);
    }
  };

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span id={`${id}-label`} className="text-sm font-semibold text-ink">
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
        className={cn('flex flex-col gap-3 rounded-2xl border border-dashed p-4 transition-colors', dragging ? 'border-primary bg-primary/5' : message ? 'border-danger' : 'border-line')}
      >
        <div className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mist text-primary">
            <Icon aria-hidden="true" className="size-6" />
          </span>
          <bdi dir="auto" className={cn('min-w-0 break-all text-base', value ? 'font-semibold text-ink' : 'text-ink-muted')}>
            {value ? fileNameOf(value) : t('media.field.noFile')}
          </bdi>
        </div>

        {playable && !busy ? (
          type === 'Audio' ? (
            <audio controls preload="none" src={value} aria-label={label} className="w-full" />
          ) : (
            <video controls preload="none" src={value} aria-label={label} className="aspect-video w-full max-w-md rounded-xl bg-black" />
          )
        ) : null}

        <div className="flex flex-wrap gap-2">
          {canUpload ? (
            <>
              <input ref={fileInput} type="file" accept={MEDIA_FILE_ACCEPT[type]} aria-label={`${label}: ${t('media.field.chooseFile')}`} onChange={onFileChosen} hidden />
              <Button variant="outline" size="sm" disabled={busy} icon={<Upload aria-hidden="true" className="size-4" />} onClick={() => fileInput.current?.click()}>
                {value ? t('media.field.changeFile') : t('media.field.chooseFile')}
              </Button>
            </>
          ) : null}
          {canBrowse ? (
            <Button variant="outline" size="sm" disabled={busy} icon={<FolderOpen aria-hidden="true" className="size-4" />} onClick={() => setPicking(true)}>
              {t('media.field.library')}
            </Button>
          ) : null}
          {canUpload || canBrowse ? (
            <Button variant="ghost" size="sm" aria-expanded={addressVisible} aria-controls={`${id}-address`} icon={<Link2 aria-hidden="true" className="size-4" />} onClick={() => setShowsAddress((current) => !current)}>
              {t('media.field.externalFile')}
            </Button>
          ) : null}
          {value && !disabled ? (
            <Button variant="ghost" size="sm" disabled={busy} icon={<Trash2 aria-hidden="true" className="size-4" />} onClick={() => onChange('')}>
              {t('media.field.removeFile')}
            </Button>
          ) : null}
        </div>

        {busy ? (
          <div className="flex flex-col gap-1">
            <span className="flex items-center justify-between gap-3 text-sm text-ink-muted">
              <span>
                {t('media.uploading')} <bdi dir="ltr">{Math.round(upload.state.progress * 100)}%</bdi>
              </span>
              <Button variant="ghost" size="sm" icon={<X aria-hidden="true" className="size-4" />} onClick={upload.cancel}>
                {t('common:actions.cancel')}
              </Button>
            </span>
            <progress aria-label={t('media.uploading')} value={Math.round(upload.state.progress * 100)} max={100} className="h-2 w-full overflow-hidden rounded-full accent-primary" />
          </div>
        ) : null}

        {canUpload ? (
          <p className="text-sm text-ink-muted">
            {t('media.fileDropHint')} · {t(type === 'Audio' ? 'media.audioFormats' : 'media.videoFormats', { size: upload.maxSize })}
          </p>
        ) : null}

        <div id={`${id}-address`} hidden={!addressVisible}>
          <input
            type="url"
            dir="ltr"
            inputMode="url"
            value={value}
            disabled={disabled || busy}
            aria-label={`${label}: ${t('media.field.externalFile')}`}
            aria-invalid={Boolean(error) || undefined}
            placeholder="https://"
            onChange={(event) => {
              upload.clearError();
              onChange(event.target.value);
            }}
            onBlur={onBlur}
            className={cn(
              'h-11 w-full rounded-xl border bg-surface px-4 text-base text-ink focus:border-primary focus:outline-none focus:ring-3 focus:ring-gold/35 disabled:bg-mist',
              error ? 'border-danger' : 'border-line',
            )}
          />
        </div>

        {message ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {message}
          </p>
        ) : null}
      </div>

      <Suspense fallback={null}>
        {picking ? (
          <MediaPickerDialog
            open
            kind="General"
            type={type}
            onClose={() => setPicking(false)}
            onSelect={(asset) => {
              setPicking(false);
              upload.clearError();
              onChange(asset.url);
              onAsset?.(asset);
            }}
          />
        ) : null}
      </Suspense>
    </div>
  );
}
