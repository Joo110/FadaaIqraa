import { EllipsisVertical, ExternalLink, Pencil, Plus, Trash2, Video } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { thumbnailUrl } from '@/modules/mediaLibrary';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, DropdownMenu, ErrorState, FilterSelect, LinkButton, Pagination, SearchInput } from '@/shared/ui';
import type { BadgeTone, Column, MenuItem } from '@/shared/ui';
import { formatDuration } from '@/shared/utils/format';

import { BroadcastDialog, ConvertRecordingDialog, ProviderName, SwitchSourceDialog } from '../components/BroadcastDialogs';
import { useAdminBroadcasts, useBroadcastPublished, useBroadcastStatus, useDeleteBroadcast, useDeleteRecording } from '../hooks/useAdminLive';
import { BROADCAST_SOURCES, BROADCAST_STATUSES, isBroadcastSource, isBroadcastStatus } from '../types/live.types';
import type { AdminLiveBroadcast, BroadcastStatus } from '../types/live.types';

const FILTER_KEYS = ['q', 'status', 'source'] as const;
const STATUS_TONES: Readonly<Record<BroadcastStatus, BadgeTone>> = { Scheduled: 'amber', Live: 'live', Ended: 'neutral' };

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; broadcast: AdminLiveBroadcast }
  | { kind: 'source'; broadcast: AdminLiveBroadcast }
  | { kind: 'convert'; broadcast: AdminLiveBroadcast }
  | { kind: 'deleteRecording'; broadcast: AdminLiveBroadcast }
  | { kind: 'delete'; broadcast: AdminLiveBroadcast }
  | null;

/**
 * Every live broadcast: those from the studio camera and those that show an external stream. From here a broadcast
 * is scheduled, published, opened in the studio, and its recording turned into a podcast episode.
 */
export function AdminLivePage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.liveManage);
  const canBroadcast = permissions.has(PERMISSIONS.liveBroadcast);
  const canConvert = permissions.has(PERMISSIONS.podcastsManage);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [dialog, setDialog] = useState<DialogState>(null);
  const publish = useBroadcastPublished();
  const setStatus = useBroadcastStatus();
  const removeRecording = useDeleteRecording();
  const remove = useDeleteBroadcast();

  const broadcasts = useAdminBroadcasts({
    search: filters.q || undefined,
    status: isBroadcastStatus(filters.status) ? filters.status : undefined,
    source: isBroadcastSource(filters.source) ? filters.source : undefined,
    page,
    pageSize: 20,
  });

  const columns: Column<AdminLiveBroadcast>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) => (
        <span className="flex items-center gap-3">
          {row.thumbnailUrl ? <img src={thumbnailUrl(row.thumbnailUrl, 160)} alt="" loading="lazy" decoding="async" className="h-10 w-16 shrink-0 rounded-lg object-cover" /> : null}
          <LocalizedName name={row.title} original={row.titleAr} />
        </span>
      ),
    },
    {
      key: 'source',
      header: t('live.source'),
      cell: (row) => (
        <span className="flex flex-col">
          <span>{t(`live.sources.${row.source}`)}</span>
          {row.source === 'External' && row.provider ? (
            <span className="text-sm text-ink-muted">
              <ProviderName provider={row.provider} />
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => (
        <span className="flex flex-col items-start gap-1">
          <Badge tone={STATUS_TONES[row.status]}>{t(`live.statuses.${row.status}`)}</Badge>
          {row.status === 'Live' && row.source === 'Camera' ? <span className="text-sm text-ink-muted">{row.hasSignal ? t('live.signalOn') : t('live.signalOff')}</span> : null}
        </span>
      ),
    },
    {
      key: 'visibility',
      header: t('common:fields.visibility'),
      cell: (row) => <Badge tone={row.isPublished ? 'green' : 'neutral'}>{row.isPublished ? t('common:fields.visible') : t('common:fields.hidden')}</Badge>,
    },
    {
      key: 'time',
      header: t('common:fields.startsAt'),
      cell: (row) => {
        const time = row.startedAt ?? row.scheduledStartAt;

        return time ? format.dateTime(time) : t('common:state.notProvided');
      },
    },
    {
      key: 'viewers',
      header: t('live.viewers'),
      cell: (row) => (row.status === 'Live' ? format.number(row.viewers) : row.peakViewers > 0 ? format.number(row.peakViewers) : '—'),
    },
    {
      key: 'recording',
      header: t('live.recording'),
      cell: (row) =>
        row.recordingUrl || row.recordingDurationSeconds ? (
          <span className="flex flex-col items-start gap-1">
            <bdi dir="ltr">{formatDuration(row.recordingDurationSeconds) ?? '—'}</bdi>
            {row.episodeId ? <Badge tone="green">{t('media.usageTypes.PodcastEpisode')}</Badge> : null}
          </span>
        ) : (
          '—'
        ),
    },
  ];

  const menuFor = (row: AdminLiveBroadcast): MenuItem[] => {
    const items: MenuItem[] = [];

    if (canManage) {
      items.push({
        key: 'publish',
        label: row.isPublished ? t('common:actions.hide') : t('common:actions.show'),
        onSelect: () => publish.mutate({ id: row.id, published: !row.isPublished }),
      });

      if (row.source === 'External') {
        if (row.status !== 'Live' && !row.recordingUrl) {
          items.push({ key: 'live', label: t('live.setLive'), onSelect: () => setStatus.mutate({ id: row.id, status: 'Live' }) });
        }

        if (row.status === 'Live') {
          items.push({ key: 'end', label: t('live.setEnded'), onSelect: () => setStatus.mutate({ id: row.id, status: 'Ended' }) });
        }

        if (row.status !== 'Scheduled' && !row.recordingUrl) {
          items.push({ key: 'scheduled', label: t('live.setScheduled'), onSelect: () => setStatus.mutate({ id: row.id, status: 'Scheduled' }) });
        }
      }

      if (row.status !== 'Ended') {
        items.push({ key: 'source', label: t('live.switchSource'), onSelect: () => setDialog({ kind: 'source', broadcast: row }) });
      }
    }

    if (row.status === 'Ended' && row.recordingUrl) {
      if (row.episodeId && row.episodePodcastId) {
        items.push({ key: 'episode', label: t('live.openEpisode'), to: `/admin/podcasts/${row.episodePodcastId}` });
      } else if (canConvert) {
        items.push({ key: 'convert', label: t('live.convert'), onSelect: () => setDialog({ kind: 'convert', broadcast: row }) });
      }

      if (canManage && !row.episodeId) {
        items.push({ key: 'deleteRecording', label: t('live.deleteRecording'), tone: 'danger', onSelect: () => setDialog({ kind: 'deleteRecording', broadcast: row }) });
      }
    }

    return items;
  };

  return (
    <AdminPage
      title={t('nav.live')}
      description={t('live.subtitle')}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('live.add')}
          </Button>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('live.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={BROADCAST_STATUSES.map((value) => ({ value, label: t(`live.statuses.${value}`) }))}
        />
        <FilterSelect
          label={t('live.source')}
          value={filters.source}
          onValueChange={(value) => setFilter('source', value)}
          allLabel={t('common:fields.all')}
          options={BROADCAST_SOURCES.map((value) => ({ value, label: t(`live.sources.${value}`) }))}
        />
      </AdminToolbar>

      {broadcasts.isError ? (
        <ErrorState error={broadcasts.error} onRetry={() => void broadcasts.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.live')}
            columns={columns}
            rows={broadcasts.data?.items}
            rowKey={(row) => row.id}
            loading={broadcasts.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('live.empty')}
            emptyDescription={hasFilters ? undefined : t('live.emptyHint')}
            actions={(row) => {
              const menu = menuFor(row);

              return (
                <>
                  {canBroadcast && row.source === 'Camera' && row.status !== 'Ended' ? (
                    <LinkButton to={`/admin/live/${row.id}/studio`} variant={row.status === 'Live' ? 'primary' : 'outline'} size="sm" icon={<Video aria-hidden="true" className="size-4" />}>
                      {t('live.openStudio')}
                    </LinkButton>
                  ) : null}
                  <RowActions
                    actions={[
                      { key: 'view', label: `${t('live.publicPage')}: ${row.title}`, icon: <ExternalLink aria-hidden="true" className="size-5" />, hidden: !row.isPublished, to: `/live/${encodeURIComponent(row.slug)}` },
                      { key: 'edit', label: `${t('common:actions.edit')}: ${row.title}`, icon: <Pencil aria-hidden="true" className="size-5" />, hidden: !canManage, onClick: () => setDialog({ kind: 'edit', broadcast: row }) },
                    ]}
                  />
                  {menu.length > 0 ? (
                    <DropdownMenu
                      label={`${t('content.workflowTitle')}: ${row.title}`}
                      items={menu}
                      triggerClassName="inline-flex size-10 items-center justify-center rounded-full text-primary transition-colors hover:bg-mist"
                      trigger={<EllipsisVertical aria-hidden="true" className="size-5" />}
                    />
                  ) : null}
                  <RowActions
                    actions={[
                      {
                        key: 'delete',
                        label: `${t('common:actions.delete')}: ${row.title}`,
                        icon: <Trash2 aria-hidden="true" className="size-5" />,
                        tone: 'danger',
                        hidden: !canManage,
                        disabled: row.status === 'Live',
                        onClick: () => setDialog({ kind: 'delete', broadcast: row }),
                      },
                    ]}
                  />
                </>
              );
            }}
          />
          {broadcasts.data ? <Pagination page={broadcasts.data.page} totalPages={broadcasts.data.totalPages} totalCount={broadcasts.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <BroadcastDialog key={dialog.kind === 'edit' ? dialog.broadcast.id : 'new'} broadcast={dialog.kind === 'edit' ? dialog.broadcast : null} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.kind === 'source' ? <SwitchSourceDialog key={dialog.broadcast.id} broadcast={dialog.broadcast} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'convert' ? <ConvertRecordingDialog key={dialog.broadcast.id} broadcast={dialog.broadcast} onClose={() => setDialog(null)} /> : null}
      <ConfirmDialog
        open={dialog?.kind === 'deleteRecording'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'deleteRecording' ? t('live.deleteRecordingBody', { name: dialog.broadcast.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={removeRecording.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'deleteRecording') {
            removeRecording.mutate(dialog.broadcast.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.broadcast.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.broadcast.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
