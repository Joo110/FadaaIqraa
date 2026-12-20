import { Eye, EyeOff, Pencil, Plus, Radio, RadioTower, ScanEye, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName, TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, ErrorState, FilterSelect, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { StationDetailsDialog, StationStreamBadge } from '../components/StationDetailsDialog';
import { StationFormDialog } from '../components/StationFormDialog';
import { useAdminStationCategories, useAdminStations, useDeleteStation, useStationStatus, useStationVisibility } from '../hooks/useAdminStations';
import { useStationCategories } from '../hooks/useStations';
import { STATION_STATUSES } from '../types/station.types';
import type { AdminStation, AdminStationListQuery, StationStatus } from '../types/station.types';

const FILTER_KEYS = ['q', 'category', 'status', 'visible', 'sort'] as const;

type SortKey = 'number' | 'name' | 'newest';

const SORTS: Record<SortKey, Pick<AdminStationListQuery, 'sortBy' | 'sortDirection'>> = {
  number: { sortBy: 'number', sortDirection: 'Asc' },
  name: { sortBy: 'name', sortDirection: 'Asc' },
  newest: { sortBy: 'createdAt', sortDirection: 'Desc' },
};

function isSortKey(value: string): value is SortKey {
  return value in SORTS;
}

function isStationStatus(value: string): value is StationStatus {
  return (STATION_STATUSES as readonly string[]).includes(value);
}

type DialogState = { kind: 'create' } | { kind: 'edit'; station: AdminStation } | { kind: 'view'; station: AdminStation } | { kind: 'delete'; station: AdminStation } | null;

export function AdminStationsPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.stationsManage);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [dialog, setDialog] = useState<DialogState>(null);

  const sort = isSortKey(filters.sort) ? SORTS[filters.sort] : {};
  const stations = useAdminStations({
    search: filters.q || undefined,
    categoryId: filters.category || undefined,
    status: isStationStatus(filters.status) ? filters.status : undefined,
    isVisible: filters.visible === 'true' ? true : filters.visible === 'false' ? false : undefined,
    ...sort,
    page,
    pageSize: 20,
  });
  const highestNumber = useAdminStations({ sortBy: 'number', sortDirection: 'Desc', pageSize: 1 });
  const adminCategories = useAdminStationCategories(permissions.has(PERMISSIONS.categoriesView));
  const publicCategories = useStationCategories();
  const categories = adminCategories.data ?? publicCategories.data ?? [];
  const remove = useDeleteStation();
  const visibility = useStationVisibility();
  const status = useStationStatus();
  const suggestedNumber = (highestNumber.data?.items[0]?.number ?? 0) + 1;

  const columns: Column<AdminStation>[] = [
    {
      key: 'name',
      header: t('common:fields.name'),
      primary: true,
      cell: (row) => (
        <span className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-mist px-2 text-sm font-bold text-primary" title={t('common:fields.number')}>
            {format.number(row.number)}
          </span>
          <span className="min-w-0">
            <LocalizedName name={row.name} original={row.nameAr} />
          </span>
        </span>
      ),
    },
    { key: 'category', header: t('common:fields.category'), cell: (row) => <span dir="auto">{row.categoryName}</span> },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={row.status === 'Live' ? 'green' : 'gold'}>{t(`common:enums.stationStatus.${row.status}`)}</Badge>,
    },
    { key: 'stream', header: t('stations.stream'), cell: (row) => <StationStreamBadge station={row} /> },
    {
      key: 'translations',
      header: t('common:translations.column'),
      cell: (row) => <TranslationBadges codes={translatedLanguageCodes(row.translations)} source="ar" />,
    },
    {
      key: 'visibility',
      header: t('common:fields.visibility'),
      cell: (row) => <Badge tone={row.isVisible ? 'green' : 'neutral'}>{row.isVisible ? t('common:fields.visible') : t('common:fields.hidden')}</Badge>,
    },
    { key: 'content', header: t('stations.contentCount'), cell: (row) => format.number(row.contentCount) },
  ];

  return (
    <AdminPage
      title={t('nav.stations')}
      description={t('stations.subtitle')}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('stations.add')}
          </Button>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('stations.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.category')}
          value={filters.category}
          onValueChange={(value) => setFilter('category', value)}
          allLabel={t('common:fields.all')}
          options={categories.map((category) => ({ value: category.id, label: category.name }))}
        />
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={STATION_STATUSES.map((value) => ({ value, label: t(`common:enums.stationStatus.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.visibility')}
          value={filters.visible}
          onValueChange={(value) => setFilter('visible', value)}
          allLabel={t('common:fields.all')}
          options={[
            { value: 'true', label: t('common:fields.visible') },
            { value: 'false', label: t('common:fields.hidden') },
          ]}
        />
        <FilterSelect
          label={t('stations.sortLabel')}
          value={filters.sort}
          onValueChange={(value) => setFilter('sort', value)}
          allLabel={t('stations.sort.displayOrder')}
          options={[
            { value: 'number', label: t('stations.sort.number') },
            { value: 'name', label: t('stations.sort.name') },
            { value: 'newest', label: t('stations.sort.newest') },
          ]}
        />
      </AdminToolbar>

      {stations.isError ? (
        <ErrorState error={stations.error} onRetry={() => void stations.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.stations')}
            columns={columns}
            rows={stations.data?.items}
            rowKey={(row) => row.id}
            loading={stations.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('common:state.empty')}
            actions={(row) => (
              <RowActions
                actions={[
                  { key: 'view', label: t('common:actions.view'), icon: <ScanEye aria-hidden="true" className="size-5" />, onClick: () => setDialog({ kind: 'view', station: row }) },
                  {
                    key: 'edit',
                    label: t('common:actions.edit'),
                    icon: <Pencil aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    onClick: () => setDialog({ kind: 'edit', station: row }),
                  },
                  {
                    key: 'visibility',
                    label: row.isVisible ? t('common:actions.hide') : t('common:actions.show'),
                    icon: row.isVisible ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    disabled: visibility.isPending,
                    onClick: () => visibility.mutate({ id: row.id, isVisible: !row.isVisible }),
                  },
                  {
                    key: 'status',
                    label: row.status === 'Live' ? t('stations.markPlanned') : t('stations.markLive'),
                    icon: row.status === 'Live' ? <Radio aria-hidden="true" className="size-5" /> : <RadioTower aria-hidden="true" className="size-5" />,
                    hidden: !canManage,
                    disabled: status.isPending,
                    onClick: () => status.mutate({ id: row.id, status: row.status === 'Live' ? 'Planned' : 'Live' }),
                  },
                  {
                    key: 'delete',
                    label: t('common:actions.delete'),
                    icon: <Trash2 aria-hidden="true" className="size-5" />,
                    tone: 'danger',
                    hidden: !canManage,
                    onClick: () => setDialog({ kind: 'delete', station: row }),
                  },
                ]}
              />
            )}
          />
          {stations.data ? (
            <Pagination page={stations.data.page} totalPages={stations.data.totalPages} totalCount={stations.data.totalCount} onPageChange={setPage} />
          ) : null}
        </>
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <StationFormDialog
          key={dialog.kind === 'edit' ? dialog.station.id : 'new'}
          station={dialog.kind === 'edit' ? dialog.station : null}
          categories={categories}
          suggestedNumber={suggestedNumber}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'view' ? <StationDetailsDialog station={dialog.station} onClose={() => setDialog(null)} /> : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.station.name }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.station.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
