import { EllipsisVertical, Pencil, Plus, ScanEye, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { languageAttributes } from '@/i18n/languages';
import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { CONTENT_STATUS_TONES } from '@/modules/content/constants/workflow';
import { CONTENT_STATUSES } from '@/modules/content/types/content.types';
import type { ContentStatus } from '@/modules/content/types/content.types';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, ConfirmDialog, DataTable, DropdownMenu, ErrorState, FilterSelect, LinkButton, Pagination, SearchInput } from '@/shared/ui';
import type { Column, MenuItem } from '@/shared/ui';

import { availableSeriesActions } from '../constants/workflow';
import { useAdminSeriesList, useDeleteSeries, useSeriesAction } from '../hooks/useAdminSeries';
import { isSeriesType, SERIES_TYPES } from '../types/series.types';
import type { AdminSeries } from '../types/series.types';

const FILTER_KEYS = ['q', 'type', 'status', 'station'] as const;

function isContentStatus(value: string): value is ContentStatus {
  return (CONTENT_STATUSES as readonly string[]).includes(value);
}

/** Every series of the platform in every publishing status, with search, filters and the publishing steps. */
export function AdminSeriesPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.contentManage);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [deleting, setDeleting] = useState<AdminSeries | null>(null);
  const stations = useStationOptions();
  const runAction = useSeriesAction();
  const remove = useDeleteSeries();

  const series = useAdminSeriesList({
    search: filters.q || undefined,
    type: isSeriesType(filters.type) ? filters.type : undefined,
    status: isContentStatus(filters.status) ? filters.status : undefined,
    stationId: filters.station || undefined,
    page,
    pageSize: 20,
  });

  const columns: Column<AdminSeries>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) => (
        <span className="flex items-start gap-2">
          {row.isFeatured ? <Star aria-label={t('common:fields.featured')} className="mt-1 size-4 shrink-0 fill-gold text-gold" /> : null}
          <Link to={`/admin/series/${row.id}`} {...languageAttributes(row.languageCode)} className="font-bold text-primary hover:underline">
            {row.title}
          </Link>
        </span>
      ),
    },
    { key: 'type', header: t('series.kind'), cell: (row) => t(`series.types.${row.type}`) },
    { key: 'station', header: t('common:fields.station'), cell: (row) => <span dir="auto">{row.stationName}</span> },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={CONTENT_STATUS_TONES[row.status]}>{t(`common:enums.contentStatus.${row.status}`)}</Badge>,
    },
    { key: 'seasons', header: t('series.seasons.heading'), cell: (row) => format.number(row.seasonCount) },
    { key: 'episodes', header: t('series.episodes.heading'), cell: (row) => format.number(row.episodeCount) },
    {
      key: 'language',
      header: t('common:fields.language'),
      cell: (row) => <TranslationBadges codes={row.translationLanguages} source={row.languageCode} />,
    },
    { key: 'publishedAt', header: t('common:fields.publishedAt'), cell: (row) => (row.publishedAt ? format.date(row.publishedAt) : t('common:state.notProvided')) },
  ];

  const menuFor = (row: AdminSeries): MenuItem[] =>
    availableSeriesActions(row.status, permissions.has).map((action) => ({
      key: action,
      label: t(`content.actions.${action}`),
      onSelect: () => runAction.mutate({ id: row.id, action }),
    }));

  return (
    <AdminPage
      title={t('nav.series')}
      description={t('series.subtitle')}
      actions={
        canManage ? (
          <LinkButton to="/admin/series/new" variant="primary" icon={<Plus aria-hidden="true" className="size-5" />}>
            {t('series.add')}
          </LinkButton>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('content.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('series.kind')}
          value={filters.type}
          onValueChange={(value) => setFilter('type', value)}
          allLabel={t('common:fields.all')}
          options={SERIES_TYPES.map((value) => ({ value, label: t(`series.types.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={(['Draft', 'Published', 'Archived'] as const).map((value) => ({ value, label: t(`common:enums.contentStatus.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.station')}
          value={filters.station}
          onValueChange={(value) => setFilter('station', value)}
          allLabel={t('common:fields.all')}
          options={(stations.data ?? []).map((station) => ({ value: station.id, label: station.name }))}
          className="lg:max-w-72"
        />
      </AdminToolbar>

      {series.isError ? (
        <ErrorState error={series.error} onRetry={() => void series.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.series')}
            columns={columns}
            rows={series.data?.items}
            rowKey={(row) => row.id}
            loading={series.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('series.empty')}
            emptyDescription={hasFilters ? undefined : t('series.emptyHint')}
            actions={(row) => {
              const menu = menuFor(row);

              return (
                <>
                  <RowActions
                    actions={[
                      {
                        key: 'open',
                        label: canManage ? t('common:actions.edit') : t('common:actions.view'),
                        icon: canManage ? <Pencil aria-hidden="true" className="size-5" /> : <ScanEye aria-hidden="true" className="size-5" />,
                        to: `/admin/series/${row.id}`,
                      },
                    ]}
                  />
                  {menu.length > 0 ? (
                    <DropdownMenu
                      label={t('content.workflowTitle')}
                      items={menu}
                      triggerClassName="inline-flex size-10 items-center justify-center rounded-full text-primary transition-colors hover:bg-mist"
                      trigger={<EllipsisVertical aria-hidden="true" className="size-5" />}
                    />
                  ) : null}
                  <RowActions
                    actions={[
                      {
                        key: 'delete',
                        label: t('common:actions.delete'),
                        icon: <Trash2 aria-hidden="true" className="size-5" />,
                        tone: 'danger',
                        hidden: !canManage,
                        onClick: () => setDeleting(row),
                      },
                    ]}
                  />
                </>
              );
            }}
          />
          {series.data ? <Pagination page={series.data.page} totalPages={series.data.totalPages} totalCount={series.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={t('common:confirm.deleteTitle')}
        body={deleting ? t('series.deleteBody', { name: deleting.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            remove.mutate(deleting.id, { onSettled: () => setDeleting(null) });
          }
        }}
      />
    </AdminPage>
  );
}
