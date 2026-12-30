import { FolderOpen, ImageIcon, Link2, Trash2, Upload } from 'lucide-react';
import { lazy, Suspense, useId, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { SmartImage } from '@/shared/components/SmartImage';
import { Button } from '@/shared/ui';
import { useToast } from '@/shared/ui/Toast';
import { cn } from '@/shared/utils/cn';

import { useImageUpload } from '../hooks/useImageUpload';
import type { ImageUploader, MediaKind } from '../types/media.types';
import { IMAGE_INPUT_ACCEPT, KIND_ASPECT_RATIOS, thumbnailUrl } from '../utils/imageFiles';

// Only people who upload or browse ever open these, so they are fetched when first needed.
const ImageCropDialog = lazy(() => import('./ImageCropDialog').then((module) => ({ default: module.ImageCropDialog })));
const MediaPickerDialog = lazy(() => import('./MediaPickerDialog').then((module) => ({ default: module.MediaPickerDialog })));

export interface ImageUploadFieldProps {
  label: string;
  /** The address the form stores: of an uploaded image, or of an image kept somewhere else. */
  value: string;
  onChange: (url: string) => void;
  onBlur?: () => void;
  /** What the image is for. It sets the shape offered when cropping and the size that is recommended. */
  kind: MediaKind;
  /** Width divided by height to crop to, when the kind's own shape does not suit; `null` uploads the picture as it is. */
  aspect?: number | null;
  /** The validation message of the form for this address. */
  error?: string;
  disabled?: boolean;
  className?: string;
  /**
   * Stores the picture somewhere else than the media library. With it, uploading needs no permission of the
   * dashboard: it is how a member uploads their own profile picture.
   */
  uploader?: ImageUploader;
  /** Takes the picture away when that is more than emptying the field, for example when the server has to delete it. */
  onRemove?: () => void;
}

const PREVIEW_SHAPES: Readonly<Record<MediaKind, string>> = {
  General: 'aspect-[4/3] w-40',
  Logo: 'aspect-square w-28',
  Avatar: 'aspect-square w-28 rounded-full',
  Cover: 'aspect-video w-48',
  Thumbnail: 'aspect-video w-48',
  Banner: 'aspect-[21/9] w-56',
};

/**
 * An image of a form: upload it from the device (by choosing it or dropping it on the field), crop it to the shape
 * the place needs, or take one that is already in the library. An address of an image kept elsewhere can still be
 * typed. The form keeps storing one address, exactly as it did when the field was a plain link.
 */
export function ImageUploadField({ label, value, onChange, onBlur, kind, aspect: chosenAspect, error, disabled = false, className, uploader, onRemove }: ImageUploadFieldProps) {
  const { t } = useTranslation(['admin', 'common']);
  const permissions = usePermissions();
  const toast = useToast();
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useImageUpload(kind, uploader);
  const [cropping, setCropping] = useState<File | null>(null);
  const [picking, setPicking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showsAddress, setShowsAddress] = useState(false);

  const canUpload = (Boolean(uploader) || permissions.has(PERMISSIONS.mediaManage)) && !disabled;
  const canBrowse = permissions.has(PERMISSIONS.mediaView) && !disabled;
  const aspect = chosenAspect === undefined ? KIND_ASPECT_RATIOS[kind] : chosenAspect;
  // Someone who may neither upload nor browse still has the address, as before.
  const addressVisible = showsAddress || Boolean(error) || (!canUpload && !canBrowse);
  const busy = upload.uploading;
  const message = upload.state.error ?? error;

  const send = async (image: Blob, fileName: string) => {
    const url = await upload.send(image, fileName);

    if (url) {
      onChange(url);
      toast.success(t('media.uploaded'));
    }
  };

  const take = (file: File | undefined) => {
    if (!file || busy) {
      return;
    }

    const problem = upload.check(file);

    if (problem) {
      upload.fail(problem);
    } else if (aspect) {
      upload.clearError();
      setCropping(file);
    } else {
      void send(file, file.name);
    }
  };

  const onFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    take(event.target.files?.[0]);
    // The same file can be chosen again after a cancelled crop.
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    if (canUpload) {
      take(event.dataTransfer.files[0]);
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
        className={cn(
          'flex flex-col gap-4 rounded-2xl border border-dashed p-4 transition-colors sm:flex-row sm:items-start',
          dragging ? 'border-primary bg-primary/5' : message ? 'border-danger' : 'border-line',
        )}
      >
        <SmartImage
          src={value ? thumbnailUrl(value, 320) : null}
          alt={value ? t('media.field.preview') : ''}
          fit="contain"
          className={cn('shrink-0 overflow-hidden rounded-xl bg-mist', PREVIEW_SHAPES[kind])}
          fallback={
            <span className="flex size-full flex-col items-center justify-center gap-1 text-ink-muted">
              <ImageIcon aria-hidden="true" className="size-7" />
              <span className="px-2 text-center text-xs">{t('media.field.noImage')}</span>
            </span>
          }
        />

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {canUpload ? (
              <>
                <input ref={fileInput} type="file" accept={IMAGE_INPUT_ACCEPT} aria-label={`${label}: ${t('media.field.choose')}`} onChange={onFileChosen} hidden />
                <Button variant="outline" size="sm" disabled={busy} icon={<Upload aria-hidden="true" className="size-4" />} onClick={() => fileInput.current?.click()}>
                  {value ? t('media.field.change') : t('media.field.choose')}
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
                {t('media.field.useUrl')}
              </Button>
            ) : null}
            {value && !disabled ? (
              <Button variant="ghost" size="sm" disabled={busy} icon={<Trash2 aria-hidden="true" className="size-4" />} onClick={() => (onRemove ? onRemove() : onChange(''))}>
                {t('media.field.remove')}
              </Button>
            ) : null}
          </div>

          {busy ? (
            <div className="flex flex-col gap-1">
              <span className="text-sm text-ink-muted">{t('media.uploading')}</span>
              <progress aria-label={t('media.uploading')} value={Math.round(upload.state.progress * 100)} max={100} className="h-2 w-full overflow-hidden rounded-full accent-primary" />
            </div>
          ) : null}

          {canUpload ? (
            <div className="flex flex-col gap-0.5 text-sm text-ink-muted">
              <p>
                {t('media.dropHint')} · {t('media.formats', { size: upload.maxSize })}
              </p>
              <p>{t(`media.field.recommend.${kind}`)}</p>
            </div>
          ) : null}

          <div id={`${id}-address`} hidden={!addressVisible}>
            <input
              type="url"
              dir="ltr"
              inputMode="url"
              value={value}
              disabled={disabled || busy}
              aria-label={`${label}: ${t('media.field.useUrl')}`}
              aria-invalid={Boolean(error) || undefined}
              placeholder="https://"
              onChange={(event) => onChange(event.target.value)}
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
      </div>

      <Suspense fallback={null}>
        {cropping && aspect ? (
          <ImageCropDialog
            file={cropping}
            aspect={aspect}
            onCancel={() => setCropping(null)}
            onDone={(image, fileName) => {
              setCropping(null);
              void send(image, fileName);
            }}
          />
        ) : null}

        {picking ? (
          <MediaPickerDialog
            open
            kind={kind}
            onClose={() => setPicking(false)}
            onSelect={(asset) => {
              setPicking(false);
              upload.clearError();
              onChange(asset.url);
            }}
          />
        ) : null}
      </Suspense>
    </div>
  );
}
