import { Copy, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { DetailList } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { VideoPlayer } from '@/shared/components/media/VideoPlayer';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Button, ConfirmDialog, Dialog, DialogBody, DialogFooter, ErrorState, SelectField, Spinner, TextField } from '@/shared/ui';
import { useToast } from '@/shared/ui/Toast';
import { formatDuration } from '@/shared/utils/format';
import { FIELD_LIMITS } from '@/shared/utils/validation';

import { useUploadMessages } from '../hooks/useImageUpload';
import { useDeleteMedia, useMediaAsset, useMediaLimits, useReplaceMedia, useUpdateMedia } from '../hooks/useMediaLibrary';
import { isMediaKind, MEDIA_KINDS } from '../types/media.types';
import type { MediaAssetDetails, MediaKind, MediaUsage } from '../types/media.types';
import { checkImageFile, formatBytes, IMAGE_INPUT_ACCEPT } from '../utils/imageFiles';

import { VideoAssetPanel } from './VideoAssetPanel';

const ALT_TEXT_LIMIT = FIELD_LIMITS.reference;

/** Where in the dashboard the record that shows an image can be opened, when the person may open it. */
function usagePath(usage: MediaUsage): string | null {
  switch (usage.entityType) {
    case 'Station':
      return `/admin/stations?q=${encodeURIComponent(usage.name)}`;
    case 'Academy':
      return '/admin/academies';
    case 'ContentItem':
      return usage.entityId ? `/admin/content/${usage.entityId}` : null;
    case 'Course':
      return usage.entityId ? `/admin/courses/${usage.entityId}` : null;
    case 'User':
      return `/admin/users?q=${encodeURIComponent(usage.name)}`;
    case 'HeroBanner':
      return '/admin/home';
    case 'StationCategory':
      return '/admin/station-categories';
    case 'PlatformSetting':
      return '/admin/settings';
    case 'Podcast':
      return usage.entityId ? `/admin/podcasts/${usage.entityId}` : '/admin/podcasts';
    case 'PodcastEpisode':
      return '/admin/podcasts';
    case 'LiveBroadcast':
      return '/admin/live';
    case 'Series':
      return usage.entityId ? `/admin/series/${usage.entityId}` : '/admin/series';
    default:
      return null;
  }
}

function Details({ asset, onClose }: { asset: MediaAssetDetails; onClose: () => void }) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const toast = useToast();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.mediaManage);
  const limits = useMediaLimits();
  const messages = useUploadMessages(limits);
  const update = useUpdateMedia();
  const replace = useReplaceMedia();
  const remove = useDeleteMedia();
  const fileInput = useRef<HTMLInputElement>(null);
  const [altText, setAltText] = useState(asset.altText ?? '');
  const [kind, setKind] = useState<MediaKind>(asset.kind);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [replaceError, setReplaceError] = useState<string | null>(null);

  useEffect(() => {
    setAltText(asset.altText ?? '');
    setKind(asset.kind);
  }, [asset.altText, asset.kind]);

  const changed = altText.trim() !== (asset.altText ?? '') || kind !== asset.kind;
  const inUse = asset.usageCount > 0;
  const pictures = asset.type === 'Image';

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(asset.url);
      toast.success(t('media.copied'));
    } catch {
      window.prompt(t('media.copyUrl'), asset.url);
    }
  };

  const onReplacement = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    const problem = checkImageFile(file, limits);

    if (problem) {
      setReplaceError(messages.forProblem(problem));
      return;
    }

    setReplaceError(null);
    replace.mutate({ id: asset.id, file, fileName: file.name }, { onError: (error) => setReplaceError(messages.forFailure(error)) });
  };

  return (
    <>
      <DialogBody className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          {asset.type === 'Image' ? (
            <div className="overflow-hidden rounded-2xl bg-mist">
              <img src={asset.url} alt={asset.altText ?? ''} width={asset.width} height={asset.height} className="mx-auto max-h-[50dvh] w-auto max-w-full object-contain" />
            </div>
          ) : asset.type === 'Audio' ? (
            <audio controls preload="metadata" src={asset.url} aria-label={asset.fileName} className="w-full" />
          ) : asset.streamUrl ? (
            <VideoPlayer url={asset.streamUrl} title={asset.fileName} poster={asset.posterUrl} />
          ) : (
            <video controls preload="metadata" src={asset.url} aria-label={asset.fileName} className="aspect-video w-full rounded-2xl bg-black" />
          )}
          <DetailList
            items={[
              ...(pictures
                ? [
                    { label: t('media.dimensions'), value: <bdi dir="ltr">{`${format.number(asset.width)} × ${format.number(asset.height)}`}</bdi> },
                    { label: t('media.fileSize'), value: formatBytes(asset.sizeBytes, i18n.language) },
                    { label: t('media.totalSize'), value: formatBytes(asset.totalSizeBytes, i18n.language) },
                    {
                      label: t('media.sizes'),
                      value: <bdi dir="ltr">{asset.variants.length > 0 ? asset.variants.map((variant) => format.number(variant.width)).join(' · ') : '—'}</bdi>,
                    },
                  ]
                : [
                    { label: t('media.fileType'), value: <bdi dir="ltr">{asset.contentType}</bdi> },
                    { label: t('media.fileSize'), value: formatBytes(asset.sizeBytes, i18n.language) },
                    { label: t('media.duration'), value: <bdi dir="ltr">{formatDuration(asset.durationSeconds) ?? '—'}</bdi> },
                    ...(asset.type === 'Video' && asset.width > 0
                      ? [{ label: t('media.dimensions'), value: <bdi dir="ltr">{`${format.number(asset.width)} × ${format.number(asset.height)}`}</bdi> }]
                      : []),
                  ]),
              { label: t('media.uploadedAt'), value: format.dateTime(asset.createdAt) },
              { label: t('media.uploadedBy'), value: <bdi>{asset.uploadedByName ?? t('common:state.notProvided')}</bdi> },
            ]}
          />
          {asset.type === 'Video' ? <VideoAssetPanel asset={asset} canManage={canManage} /> : null}
        </div>

        <div className="flex flex-col gap-5">
          <TextField
            label={pictures ? t('media.altText') : t('common:fields.description')}
            hint={pictures ? t('media.altHint') : undefined}
            value={altText}
            maxLength={ALT_TEXT_LIMIT}
            disabled={!canManage}
            onChange={(event) => setAltText(event.target.value)}
          />
          {pictures ? (
            <SelectField
              label={t('media.kind')}
              value={kind}
              disabled={!canManage}
              onChange={(event) => {
                if (isMediaKind(event.target.value)) {
                  setKind(event.target.value);
                }
              }}
              options={MEDIA_KINDS.map((value) => ({ value, label: t(`media.kinds.${value}`) }))}
            />
          ) : null}
          {canManage ? (
            <Button
              variant="primary"
              className="self-start"
              disabled={!changed}
              loading={update.isPending}
              onClick={() => update.mutate({ id: asset.id, request: { altText: altText.trim() || null, kind } })}
            >
              {t('common:actions.save')}
            </Button>
          ) : null}

          <section aria-labelledby="media-usage-heading" className="flex flex-col gap-3 border-t border-line pt-5">
            <h3 id="media-usage-heading" className="text-lg font-bold text-primary">
              {t('media.whereUsed')}
            </h3>
            {asset.usages.length === 0 ? (
              <p className="text-base text-ink-muted">{t('media.notUsedAnywhere')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {asset.usages.map((usage) => {
                  const path = usagePath(usage);
                  const name = usage.entityType === 'PlatformSetting' ? t('media.usageTypes.PlatformSetting') : usage.name;

                  return (
                    <li key={`${usage.entityType}-${usage.entityId ?? usage.name}-${usage.field}`} className="flex flex-wrap items-baseline gap-x-2 text-base">
                      {/* A station category is named by the title its page has in the dashboard. */}
                      <span className="text-sm font-semibold text-ink-muted">
                        {usage.entityType === 'StationCategory' ? t('nav.stationCategories') : t(`media.usageTypes.${usage.entityType}`)}
                      </span>
                      {path ? (
                        <Link to={path} dir="auto" className="font-semibold text-primary hover:underline">
                          {name}
                        </Link>
                      ) : (
                        <bdi className="font-semibold text-ink">{name}</bdi>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {replaceError ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {replaceError}
            </p>
          ) : null}
          {canManage && inUse ? <FormNotice tone="info">{pictures ? t('media.deleteInUse') : t('media.fileDeleteInUse')}</FormNotice> : null}
        </div>
      </DialogBody>

      <DialogFooter>
        <Button variant="outline" icon={<Copy aria-hidden="true" className="size-4" />} onClick={() => void copyAddress()}>
          {t('media.copyUrl')}
        </Button>
        {canManage ? (
          <>
            {pictures ? (
              <>
                <input ref={fileInput} type="file" accept={IMAGE_INPUT_ACCEPT} aria-label={t('media.replace')} onChange={onReplacement} hidden />
                <Button variant="outline" title={t('media.replaceHint')} loading={replace.isPending} icon={<RefreshCw aria-hidden="true" className="size-4" />} onClick={() => fileInput.current?.click()}>
                  {t('media.replace')}
                </Button>
              </>
            ) : null}
            <Button variant="danger" disabled={inUse} icon={<Trash2 aria-hidden="true" className="size-4" />} onClick={() => setConfirmDelete(true)}>
              {t('common:actions.delete')}
            </Button>
          </>
        ) : null}
      </DialogFooter>

      <ConfirmDialog
        open={confirmDelete}
        title={t('common:confirm.deleteTitle')}
        body={t('common:confirm.deleteBody', { name: asset.fileName })}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(asset.id, { onSuccess: onClose, onSettled: () => setConfirmDelete(false) })}
      />
    </>
  );
}

export interface MediaDetailsDialogProps {
  /** The image to show, or `null` when the dialog is closed. */
  assetId: string | null;
  onClose: () => void;
}

/** Everything about one image: what it is, where it is shown, and the changes its manager may make. */
export function MediaDetailsDialog({ assetId, onClose }: MediaDetailsDialogProps) {
  const { t } = useTranslation('admin');
  const asset = useMediaAsset(assetId);

  return (
    <Dialog open={assetId !== null} onClose={onClose} title={asset.data && asset.data.type !== 'Image' ? t('media.fileDetails') : t('media.details')} description={asset.data?.fileName} size="xl">
      {asset.isError ? (
        <DialogBody>
          <ErrorState error={asset.error} onRetry={() => void asset.refetch()} />
        </DialogBody>
      ) : asset.data ? (
        <Details asset={asset.data} onClose={onClose} />
      ) : (
        <DialogBody className="flex justify-center py-12">
          <Spinner />
        </DialogBody>
      )}
    </Dialog>
  );
}
