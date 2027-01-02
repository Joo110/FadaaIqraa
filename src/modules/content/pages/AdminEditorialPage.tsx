import { BadgeCheck, CalendarClock, CircleCheck, ClipboardCheck, FilePen, MessageSquareWarning, Pencil, Star, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminCard, AdminPage } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, DataTable, ErrorState, Pagination, Skeleton } from '@/shared/ui';
import type { Column } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';

import { ReviewNoteDialog } from '../components/ReviewNoteDialog';
import { useAdminContentList, useContentAction, useEditorialSummary } from '../hooks/useAdminContent';
import type { AdminContent, ContentStatus } from '../types/content.types';

const QUEUE_PAGE_SIZE = 10;

interface Tile {
  key: 'inReview' | 'approved' | 'scheduled' | 'drafts' | 'featured';
  icon: ReactNode;
  to?: string;
}

const TILES: readonly Tile[] = [
  { key: 'inReview', icon: <ClipboardCheck aria-hidden="true" className="size-6" />, to: '/admin/content?status=InReview' },
  { key: 'approved', icon: <BadgeCheck aria-hidden="true" className="size-6" />, to: '/admin/content?status=Approved' },
  { key: 'scheduled', icon: <CalendarClock aria-hidden="true" className="size-6" /> },
  { key: 'drafts', icon: <FilePen aria-hidden="true" className="size-6" />, to: '/admin/content?status=Draft' },
  { key: 'featured', icon: <Star aria-hidden="true" className="size-6" />, to: '/admin/content?status=Published&featured=true' },
];

type Review = { action: 'approve' | 'requestChanges'; item: AdminContent } | null;

/** The items in one editorial status, oldest first, with the decisions the signed-in person may take on them. */
function Queue({ status, title, empty }: { status: Extract<ContentStatus, 'InReview' | 'Approved'>; title: string; empty: string }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const runAction = useContentAction();
  const [page, setPage] = useState(1);
  const [review, setReview] = useState<Review>(null);
  const list = useAdminContentList({ status, sort: 'Oldest', page, pageSize: QUEUE_PAGE_SIZE });
  const canReview = permissions.has(PERMISSIONS.contentReview);
  const canPublish = permissions.has(PERMISSIONS.contentPublish);

  const columns: Column<AdminContent>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) => (
        <span className="flex max-w-xl flex-col gap-1">
          <Link to={`/admin/content/${row.id}`} dir="auto" className="font-bold text-primary hover:underline">
            {row.title}
          </Link>
          {row.representativeName ? <span className="text-sm font-normal text-ink-muted">{t('content.fromRepresentative', { name: row.representativeName })}</span> : null}
        </span>
      ),
    },
    { key: 'type', header: t('common:fields.type'), cell: (row) => <Badge tone="neutral">{t(`common:enums.contentType.${row.type}`)}</Badge> },
    { key: 'station', header: t('common:fields.station'), cell: (row) => <span dir="auto">{row.stationName}</span> },
    { key: 'updatedAt', header: t('common:fields.updatedAt'), cell: (row) => format.dateTime(row.updatedAt ?? row.createdAt) },
  ];

  return (
    <AdminCard title={title}>
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <>
          <DataTable
            caption={title}
            columns={columns}
            rows={list.data?.items}
            rowKey={(row) => row.id}
            loading={list.isPending}
            emptyTitle={empty}
            actions={(row) => (
              <RowActions
                actions={[
                  { key: 'open', label: `${t('common:actions.edit')}: ${row.title}`, icon: <Pencil aria-hidden="true" className="size-5" />, to: `/admin/content/${row.id}` },
                  {
                    key: 'approve',
                    label: `${t('content.actions.approve')}: ${row.title}`,
                    icon: <BadgeCheck aria-hidden="true" className="size-5" />,
                    hidden: status !== 'InReview' || !canReview,
                    disabled: runAction.isPending,
                    onClick: () => setReview({ action: 'approve', item: row }),
                  },
                  {
                    key: 'requestChanges',
                    label: `${t('content.actions.requestChanges')}: ${row.title}`,
                    icon: <MessageSquareWarning aria-hidden="true" className="size-5" />,
                    hidden: !canReview,
                    disabled: runAction.isPending,
                    onClick: () => setReview({ action: 'requestChanges', item: row }),
                  },
                  {
                    key: 'publish',
                    label: `${t('content.actions.publish')}: ${row.title}`,
                    icon: <CircleCheck aria-hidden="true" className="size-5" />,
                    hidden: status !== 'Approved' || !canPublish,
                    disabled: runAction.isPending,
                    onClick: () => runAction.mutate({ id: row.id, action: 'publish' }),
                  },
                  {
                    key: 'return',
                    label: `${t('content.actions.return')}: ${row.title}`,
                    icon: <Undo2 aria-hidden="true" className="size-5 rtl:-scale-x-100" />,
                    hidden: !canPublish || canReview,
                    disabled: runAction.isPending,
                    onClick: () => runAction.mutate({ id: row.id, action: 'return' }),
                  },
                ]}
              />
            )}
          />
          {list.data ? <Pagination page={list.data.page} totalPages={list.data.totalPages} totalCount={list.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}
      {review ? (
        <ReviewNoteDialog
          action={review.action}
          name={review.item.title}
          pending={runAction.isPending}
          onClose={() => setReview(null)}
          onConfirm={(note) => runAction.mutate({ id: review.item.id, action: review.action, note }, { onSuccess: () => setReview(null) })}
        />
      ) : null}
    </AdminCard>
  );
}

/**
 * Where content stands editorially: how much waits at each step, what is waiting for a reviewer, and what a
 * reviewer approved that is still to be published.
 */
export function AdminEditorialPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const summary = useEditorialSummary();

  return (
    <AdminPage title={t('nav.editorial')} description={t('editorial.subtitle')}>
      {summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <>
          <ul aria-label={t('editorial.summary')} className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {TILES.map((tile) => {
              const body = (
                <>
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-gold">{tile.icon}</span>
                  {summary.data ? <span className="text-3xl font-bold text-primary">{format.number(summary.data[tile.key])}</span> : <Skeleton className="h-9 w-16" />}
                  <span className="text-base font-semibold text-ink-muted">{t(`editorial.counts.${tile.key}`)}</span>
                </>
              );
              const classes = 'flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface p-5 shadow-card';

              return (
                <li key={tile.key}>
                  {tile.to ? (
                    <Link to={tile.to} className={cn(classes, 'transition-shadow hover:border-gold hover:shadow-raised')}>
                      {body}
                    </Link>
                  ) : (
                    <div className={classes}>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
          {summary.data ? (
            <p className="rounded-2xl border border-line bg-mist/60 p-4 text-base text-ink">
              {t(summary.data.requireApproval ? 'editorial.approvalOn' : 'editorial.approvalOff')}{' '}
              {permissions.has(PERMISSIONS.settingsView) ? (
                <Link to="/admin/settings?group=editorial" className="font-semibold text-primary underline-offset-4 hover:underline">
                  {t('editorial.changeSetting')}
                </Link>
              ) : null}
            </p>
          ) : null}
        </>
      )}
      <Queue status="InReview" title={t('editorial.queue')} empty={t('editorial.queueEmpty')} />
      <Queue status="Approved" title={t('editorial.approvedQueue')} empty={t('editorial.approvedEmpty')} />
    </AdminPage>
  );
}
