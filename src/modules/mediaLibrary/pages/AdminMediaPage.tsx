import { CircleAlert, CircleCheck, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Button, CardGridSkeleton, EmptyState, ErrorState, FilterSelect, Pagination, SearchInput } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';

import { MediaDetailsDialog } from '../components/MediaDetailsDialog';
import { MediaTile, MediaTileList } from '../components/MediaTile';
import { useUploadMessages } from '../hooks/useImageUpload';
import { useMediaFileMessages } from '../hooks/useMediaFileUpload';
import { useMediaLimits, useMediaList, useUploadMedia } from '../hooks/useMediaLibrary';
import { isMediaKind, isMediaType, MEDIA_KINDS, MEDIA_TYPES } from '../types/media.types';
import type { MediaFileType, MediaType } from '../types/media.types';
import { uploadManager } from '../uploads/uploadManager';
import { checkImageFile, formatBytes, IMAGE_INPUT_ACCEPT } from '../utils/imageFiles';
import { checkMediaFile, MEDIA_FILE_ACCEPT } from '../utils/mediaFiles';

const FILTER_KEYS = ['q', 'kind', 'usage', 'type'] as const;
const PAGE_SIZE = 24;

interface UploadRow {
  id: number;
  name: string;
  progress: number;
  status: 'waiting' | 'uploading' | 'done' | 'failed';
  message?: string;
}

/**
 * The media library: every image, sound recording and video uploaded to the platform, with search, filters and
 * paging. Several files of the type on show can be uploaded at once, by choosing them or by dropping them on the
 * page; they are sent one after another. Sound recordings and videos travel in parts (see `UploadTray`), so a file
 * of several gigabytes survives a dropped connection and the page may be left while it uploads.
 */
export function AdminMediaPage() {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.mediaManage);
  const { filters, page, setFilter, setPage } = useListParams(FILTER_KEYS);
  const limits = useMediaLimits();
  const messages = useUploadMessages(limits);
  const fileMessages = useMediaFileMessages(limits);
  const upload = useUploadMedia();
  const type: MediaType = isMediaType(filters.type) ? filters.type : 'Image';
  const pictures = type === 'Image';
  const fileInput = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const images = useMediaList({
    search: filters.q || undefined,
    kind: pictures && isMediaKind(filters.kind) ? filters.kind : undefined,
    type: pictures ? undefined : type,
    unused: filters.usage === 'unused' ? true : filters.usage === 'used' ? false : undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const patch = (id: number, change: Partial<UploadRow>) => setRows((current) => current.map((row) => (row.id === id ? { ...row, ...change } : row)));

  /**
   * Sound recordings and videos are sent in parts by the uploads of the dashboard, which go on while the person
   * works elsewhere. Only the files that are refused before anything is sent are listed here.
   */
  const uploadFiles = (files: File[], fileType: MediaFileType) => {
    const accepted: File[] = [];
    const refused: UploadRow[] = [];

    for (const file of files) {
      const problem = checkMediaFile(file, fileType, limits, limits.maxChunkedUploadBytes);

      if (problem) {
        refused.push({
          id: (sequence.current += 1),
          name: file.name,
          progress: 0,
          status: 'failed',
          message: problem === 'size' ? t('media.errors.size', { size: formatBytes(limits.maxChunkedUploadBytes, i18n.language) }) : fileMessages.forProblem(problem, fileType),
        });
      } else {
        accepted.push(file);
      }
    }

    setRows(refused);

    if (accepted.length > 0) {
      uploadManager.add(accepted, fileType);
    }
  };

  const uploadAll = async (files: File[]) => {
    if (files.length === 0 || busy) {
      return;
    }

    if (type !== 'Image') {
      uploadFiles(files, type);
      return;
    }

    const queued = files.map((file) => ({ file, row: { id: (sequence.current += 1), name: file.name, progress: 0, status: 'waiting' } satisfies UploadRow }));

    setRows(queued.map((entry) => entry.row));
    setBusy(true);

    for (const { file, row } of queued) {
      const onProgress = (progress: number) => patch(row.id, { progress });

      const problem = checkImageFile(file, limits);

      if (problem) {
        patch(row.id, { status: 'failed', message: messages.forProblem(problem) });
        continue;
      }

      patch(row.id, { status: 'uploading' });

      try {
        await upload.mutateAsync({ file, fileName: file.name, kind: isMediaKind(filters.kind) ? filters.kind : 'General', onProgress });
        patch(row.id, { status: 'done', progress: 1 });
      } catch (error) {
        patch(row.id, { status: 'failed', message: messages.forFailure(error) });
      }
    }

    setBusy(false);
  };

  const onFilesChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    void uploadAll(files);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    if (canManage) {
      void uploadAll(Array.from(event.dataTransfer.files));
    }
  };

  const done = rows.filter((row) => row.status === 'done').length;
  const uploadLabel = pictures ? t('media.upload') : type === 'Audio' ? t('media.uploadAudio') : t('media.uploadVideo');
  const formats = pictures
    ? t('media.formats', { size: messages.maxSize })
    : t(type === 'Audio' ? 'media.audioFormats' : 'media.videoFormats', { size: formatBytes(limits.maxChunkedUploadBytes, i18n.language) });

  return (
    <AdminPage
      title={t('nav.media')}
      description={t('media.subtitle')}
      actions={
        canManage ? (
          <>
            <input ref={fileInput} type="file" multiple accept={type === 'Image' ? IMAGE_INPUT_ACCEPT : MEDIA_FILE_ACCEPT[type]} aria-label={uploadLabel} onChange={onFilesChosen} hidden />
            <Button variant="primary" loading={busy} icon={<Upload aria-hidden="true" className="size-5" />} onClick={() => fileInput.current?.click()}>
              {uploadLabel}
            </Button>
          </>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('media.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('media.fileType')}
          value={type}
          onValueChange={(value) => setFilter('type', value === 'Image' ? '' : value)}
          options={MEDIA_TYPES.map((value) => ({ value, label: t(`media.types.${value}`) }))}
        />
        {pictures ? (
          <FilterSelect
            label={t('media.kind')}
            value={filters.kind}
            onValueChange={(value) => setFilter('kind', value)}
            allLabel={t('common:fields.all')}
            options={MEDIA_KINDS.map((value) => ({ value, label: t(`media.kinds.${value}`) }))}
          />
        ) : null}
        <FilterSelect
          label={t('media.usage')}
          value={filters.usage}
          onValueChange={(value) => setFilter('usage', value)}
          allLabel={t('common:fields.all')}
          options={[
            { value: 'used', label: t('media.used') },
            { value: 'unused', label: t('media.unused') },
          ]}
        />
      </AdminToolbar>

      <div
        onDragOver={(event) => {
          if (canManage) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn('flex flex-col gap-5 rounded-3xl border-2 border-dashed p-1 transition-colors', dragging ? 'border-primary bg-primary/5' : 'border-transparent')}
      >
        {canManage ? (
          <p className="text-sm text-ink-muted">
            {pictures ? (dragging ? t('media.dropActive') : t('media.dropHint')) : t('media.fileDropHint')} · {formats}
            {type === 'Video' ? ` · ${limits.videoProcessing ? t('media.video.conversionHint', { height: format.number(limits.maxVideoHeight) }) : t('media.video.noConversionHint')}` : ''}
          </p>
        ) : null}

        {rows.length > 0 ? (
          <section aria-label={uploadLabel} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 shadow-card">
            <p role="status" className="text-base font-semibold text-ink">
              {busy ? t('media.uploading') : t('media.uploadProgress', { done: format.number(done), total: format.number(rows.length) })}
            </p>
            <ul className="flex flex-col gap-2">
              {rows.map((row) => (
                <li key={row.id} className="flex flex-col gap-1 text-sm">
                  <span className="flex items-center gap-2">
                    {row.status === 'done' ? <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-primary" /> : null}
                    {row.status === 'failed' ? <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-danger" /> : null}
                    <bdi className="min-w-0 truncate font-semibold text-ink">{row.name}</bdi>
                  </span>
                  {row.status === 'uploading' || row.status === 'waiting' ? (
                    <progress aria-label={row.name} value={Math.round(row.progress * 100)} max={100} className="h-2 w-full overflow-hidden rounded-full accent-primary" />
                  ) : null}
                  {row.status === 'failed' ? (
                    <span role="alert" className="font-medium text-danger">
                      {t('media.uploadFailed', { name: row.name })} — {row.message}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {images.isError ? (
          <ErrorState error={images.error} onRetry={() => void images.refetch()} />
        ) : images.isPending ? (
          <CardGridSkeleton count={8} />
        ) : images.data.items.length === 0 ? (
          <EmptyState
            title={filters.q || filters.kind || filters.usage ? t('common:state.emptyFiltered') : pictures ? t('media.empty') : t('media.emptyFiles')}
            description={filters.q || filters.kind || filters.usage ? undefined : pictures ? t('media.emptyHint') : t('media.emptyFilesHint')}
          />
        ) : (
          <>
            <MediaTileList label={t('nav.media')}>
              {images.data.items.map((asset) => (
                <MediaTile key={asset.id} asset={asset} onOpen={(item) => setOpenId(item.id)} actionLabel={t('media.open')} />
              ))}
            </MediaTileList>
            <Pagination page={images.data.page} totalPages={images.data.totalPages} totalCount={images.data.totalCount} onPageChange={setPage} />
          </>
        )}
      </div>

      <MediaDetailsDialog assetId={openId} onClose={() => setOpenId(null)} />
    </AdminPage>
  );
}
