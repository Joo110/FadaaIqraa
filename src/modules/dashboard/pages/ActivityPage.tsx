import { useTranslation } from 'react-i18next';

import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { DataTable, ErrorState, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { useActivityLog } from '../hooks/useDashboard';
import type { ActivityLogEntry } from '../types/dashboard.types';

const FILTER_KEYS = ['action', 'entity'] as const;

export function ActivityPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const activity = useActivityLog({ action: filters.action || undefined, entityType: filters.entity || undefined, page, pageSize: 25 });

  const columns: Column<ActivityLogEntry>[] = [
    { key: 'details', header: t('activity.details'), primary: true, cell: (row) => <span dir="auto">{row.description}</span> },
    { key: 'time', header: t('activity.time'), cell: (row) => format.dateTime(row.occurredAt) },
    { key: 'user', header: t('activity.user'), cell: (row) => <span dir="auto">{row.userName ?? t('activity.system')}</span> },
    {
      key: 'action',
      header: t('activity.action'),
      cell: (row) => (
        <code dir="ltr" className="rounded-md bg-mist px-2 py-0.5 text-sm text-primary">
          {row.action}
        </code>
      ),
    },
    { key: 'entity', header: t('activity.entity'), cell: (row) => <span dir="ltr">{row.entityType}</span> },
  ];

  return (
    <AdminPage title={t('nav.activity')} description={t('activity.subtitle')}>
      <AdminToolbar>
        <SearchInput value={filters.action} onSearch={(value) => setFilter('action', value)} label={t('activity.actionFilter')} className="lg:max-w-sm" />
        <SearchInput value={filters.entity} onSearch={(value) => setFilter('entity', value)} label={t('activity.entityFilter')} className="lg:max-w-sm" />
      </AdminToolbar>
      {activity.isError ? (
        <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.activity')}
            columns={columns}
            rows={activity.data?.items}
            rowKey={(row) => row.id}
            loading={activity.isPending}
            emptyTitle={hasFilters ? t('activity.empty') : t('common:state.empty')}
          />
          {activity.data ? (
            <Pagination page={activity.data.page} totalPages={activity.data.totalPages} totalCount={activity.data.totalCount} onPageChange={setPage} />
          ) : null}
        </>
      )}
    </AdminPage>
  );
}
