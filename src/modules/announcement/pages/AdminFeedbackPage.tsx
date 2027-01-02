import { Archive, CircleCheck, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, ConfirmDialog, DataTable, ErrorState, FilterSelect, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';
import type { BadgeTone } from '@/shared/ui/Badge';

import { useDeleteFeedback, useFeedbackList, useFeedbackSummary, useSetFeedbackStatus } from '../hooks/useAnnouncement';
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, isFeedbackCategory, isFeedbackStatus } from '../types/announcement.types';
import type { FeedbackEntry, FeedbackStatus } from '../types/announcement.types';

const FILTER_KEYS = ['status', 'category', 'q'] as const;
const PAGE_SIZE = 20;

const STATUS_TONES: Readonly<Record<FeedbackStatus, BadgeTone>> = { New: 'gold', Reviewed: 'green', Archived: 'neutral' };

/** What visitors and members wrote through the feedback button of the announcement bar. */
export function AdminFeedbackPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.feedbackManage);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [deleting, setDeleting] = useState<FeedbackEntry | null>(null);
  const summary = useFeedbackSummary();
  const setStatus = useSetFeedbackStatus();
  const remove = useDeleteFeedback();
  const list = useFeedbackList({
    status: isFeedbackStatus(filters.status) ? filters.status : undefined,
    category: isFeedbackCategory(filters.category) ? filters.category : undefined,
    search: filters.q || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const columns: Column<FeedbackEntry>[] = [
    {
      key: 'message',
      header: t('feedback.message'),
      primary: true,
      cell: (row) => (
        <span className="flex max-w-xl flex-col gap-2">
          <span dir="auto" className="whitespace-pre-wrap break-words text-base font-normal text-ink">
            {row.message}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{t(`common:announcement.categories.${row.category}`)}</Badge>
            {row.languageCode ? <Badge tone="neutral">{row.languageCode.toUpperCase()}</Badge> : null}
          </span>
        </span>
      ),
    },
    {
      key: 'from',
      header: t('feedback.from'),
      cell: (row) => (
        <span className="flex flex-col">
          <span>{row.userName ? <bdi>{row.userName}</bdi> : t('feedback.visitor')}</span>
          {row.email ? (
            <a href={`mailto:${row.email}`} dir="ltr" className="text-sm text-primary hover:underline">
              {row.email}
            </a>
          ) : null}
        </span>
      ),
    },
    {
      key: 'page',
      header: t('feedback.page'),
      cell: (row) =>
        row.pagePath ? (
          <span dir="ltr" className="break-all text-sm text-ink-muted">
            {row.pagePath}
          </span>
        ) : (
          '—'
        ),
    },
    { key: 'status', header: t('common:fields.status'), cell: (row) => <Badge tone={STATUS_TONES[row.status]}>{t(`feedback.statuses.${row.status}`)}</Badge> },
    { key: 'received', header: t('feedback.received'), cell: (row) => format.dateTime(row.createdAt) },
  ];

  return (
    <AdminPage title={t('nav.feedback')} description={t('feedback.subtitle')}>
      {summary.data ? (
        <p role="status" className="text-base font-semibold text-ink">
          {t('feedback.counts', { new: format.number(summary.data.new), reviewed: format.number(summary.data.reviewed), archived: format.number(summary.data.archived) })}
        </p>
      ) : null}
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('feedback.search')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={FEEDBACK_STATUSES.map((value) => ({ value, label: t(`feedback.statuses.${value}`) }))}
        />
        <FilterSelect
          label={t('common:announcement.category')}
          value={filters.category}
          onValueChange={(value) => setFilter('category', value)}
          allLabel={t('common:fields.all')}
          options={FEEDBACK_CATEGORIES.map((value) => ({ value, label: t(`common:announcement.categories.${value}`) }))}
        />
      </AdminToolbar>
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.feedback')}
            columns={columns}
            rows={list.data?.items}
            rowKey={(row) => row.id}
            loading={list.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('feedback.empty')}
            actions={
              canManage
                ? (row) => (
                    <RowActions
                      actions={[
                        {
                          key: 'reviewed',
                          label: t('feedback.markReviewed'),
                          icon: <CircleCheck aria-hidden="true" className="size-5" />,
                          hidden: row.status === 'Reviewed',
                          disabled: setStatus.isPending,
                          onClick: () => setStatus.mutate({ id: row.id, status: 'Reviewed' }),
                        },
                        {
                          key: 'new',
                          label: t('feedback.markNew'),
                          icon: <RotateCcw aria-hidden="true" className="size-5" />,
                          hidden: row.status === 'New',
                          disabled: setStatus.isPending,
                          onClick: () => setStatus.mutate({ id: row.id, status: 'New' }),
                        },
                        {
                          key: 'archive',
                          label: t('feedback.archive'),
                          icon: <Archive aria-hidden="true" className="size-5" />,
                          hidden: row.status === 'Archived',
                          disabled: setStatus.isPending,
                          onClick: () => setStatus.mutate({ id: row.id, status: 'Archived' }),
                        },
                        { key: 'delete', label: t('common:actions.delete'), icon: <Trash2 aria-hidden="true" className="size-5" />, tone: 'danger', onClick: () => setDeleting(row) },
                      ]}
                    />
                  )
                : undefined
            }
          />
          {list.data ? <Pagination page={list.data.page} totalPages={list.data.totalPages} totalCount={list.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={t('common:confirm.deleteTitle')}
        body={deleting ? t('common:confirm.deleteBody', { name: t(`common:announcement.categories.${deleting.category}`) }) : ''}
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
