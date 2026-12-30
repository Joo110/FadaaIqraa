import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { thumbnailUrl } from '@/modules/mediaLibrary';
import { useStationOptions } from '@/modules/stations/hooks/useAdminStations';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { LocalizedName, TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, Button, ConfirmDialog, DataTable, ErrorState, FilterSelect } from '@/shared/ui';
import type { Column } from '@/shared/ui';
import { translatedLanguageCodes } from '@/shared/utils/translations';

import { useAdminCategories, useDeleteCategory } from '../hooks/useAdminCategories';
import type { CategoryKind, CategoryRecord } from '../types/category.types';

import { CategoryFormDialog } from './CategoryFormDialog';
import { SuggestedStructureCard } from './SuggestedStructureCard';

const FILTER_KEYS = ['station'] as const;

type DialogState = { kind: 'create' } | { kind: 'edit'; category: CategoryRecord } | { kind: 'delete'; category: CategoryRecord } | null;

export interface CategoryManagerProps {
  kind: CategoryKind;
  title: string;
  description: string;
}

export function CategoryManager({ kind, title, description }: CategoryManagerProps) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.categoriesManage);
  const { filters, setFilter } = useListParams(FILTER_KEYS);
  const [dialog, setDialog] = useState<DialogState>(null);
  const stationFilter = kind === 'content' ? filters.station : '';
  const categories = useAdminCategories(kind, stationFilter || undefined);
  const stationOptions = useStationOptions();
  const remove = useDeleteCategory(kind);

  const stations = useMemo(() => (kind === 'content' ? (stationOptions.data ?? []) : []), [kind, stationOptions.data]);
  const stationNames = useMemo(() => new Map(stations.map((station) => [station.id, station.name])), [stations]);
  const nextDisplayOrder = Math.max(0, ...(categories.data ?? []).map((category) => category.displayOrder)) + 1;

  const columns: Column<CategoryRecord>[] = [
    {
      key: 'name',
      header: t('common:fields.name'),
      primary: true,
      cell: (row) => (
        <span className="flex items-center gap-3">
          {row.imageUrl ? <img src={thumbnailUrl(row.imageUrl, 160)} alt="" loading="lazy" decoding="async" className="size-10 shrink-0 rounded-lg object-cover" /> : null}
          <LocalizedName name={row.name} original={row.nameAr} />
        </span>
      ),
    },
    { key: 'slug', header: t('common:fields.slug'), cell: (row) => <span dir="ltr">{row.slug}</span> },
    {
      key: 'translations',
      header: t('common:translations.column'),
      cell: (row) => <TranslationBadges codes={translatedLanguageCodes(row.translations)} source="ar" />,
    },
  ];

  if (kind === 'content') {
    columns.push({
      key: 'station',
      header: t('common:fields.station'),
      cell: (row) => <span dir="auto">{row.stationId ? (stationNames.get(row.stationId) ?? t('common:state.notProvided')) : t('categories.generalSection')}</span>,
    });
  }

  if (kind === 'station') {
    columns.push({ key: 'count', header: t('categories.stationCount'), cell: (row) => format.number(row.stationCount ?? 0) });
  }

  columns.push(
    { key: 'order', header: t('common:fields.displayOrder'), cell: (row) => format.number(row.displayOrder) },
    {
      key: 'active',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={row.isActive ? 'green' : 'neutral'}>{row.isActive ? t('common:fields.active') : t('common:fields.inactive')}</Badge>,
    },
  );

  return (
    <AdminPage
      title={title}
      description={description}
      actions={
        canManage ? (
          <Button variant="primary" icon={<Plus aria-hidden="true" className="size-5" />} onClick={() => setDialog({ kind: 'create' })}>
            {t('categories.add')}
          </Button>
        ) : null
      }
    >
      {kind === 'content' ? (
        <AdminToolbar>
          <FilterSelect
            label={t('common:fields.station')}
            value={filters.station}
            onValueChange={(value) => setFilter('station', value)}
            allLabel={t('common:fields.all')}
            options={stations.map((station) => ({ value: station.id, label: station.name }))}
            className="lg:min-w-80"
          />
        </AdminToolbar>
      ) : null}

      {kind === 'station' && canManage && permissions.has(PERMISSIONS.stationsManage) ? <SuggestedStructureCard /> : null}

      {categories.isError ? (
        <ErrorState error={categories.error} onRetry={() => void categories.refetch()} />
      ) : (
        <DataTable
          caption={title}
          columns={columns}
          rows={categories.data}
          rowKey={(row) => row.id}
          loading={categories.isPending}
          emptyTitle={stationFilter ? t('common:state.emptyFiltered') : t('common:state.empty')}
          actions={
            canManage
              ? (row) => (
                  <RowActions
                    actions={[
                      { key: 'edit', label: t('common:actions.edit'), icon: <Pencil aria-hidden="true" className="size-5" />, onClick: () => setDialog({ kind: 'edit', category: row }) },
                      {
                        key: 'delete',
                        label: t('common:actions.delete'),
                        icon: <Trash2 aria-hidden="true" className="size-5" />,
                        tone: 'danger',
                        onClick: () => setDialog({ kind: 'delete', category: row }),
                      },
                    ]}
                  />
                )
              : undefined
          }
        />
      )}

      {dialog?.kind === 'create' || dialog?.kind === 'edit' ? (
        <CategoryFormDialog
          key={dialog.kind === 'edit' ? dialog.category.id : 'new'}
          kind={kind}
          category={dialog.kind === 'edit' ? dialog.category : null}
          stations={stations}
          defaultStationId={stationFilter}
          nextDisplayOrder={nextDisplayOrder}
          onClose={() => setDialog(null)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title={t('common:confirm.deleteTitle')}
        body={dialog?.kind === 'delete' ? t('common:confirm.deleteBody', { name: dialog.category.name }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind === 'delete') {
            remove.mutate(dialog.category.id, { onSettled: () => setDialog(null) });
          }
        }}
      />
    </AdminPage>
  );
}
