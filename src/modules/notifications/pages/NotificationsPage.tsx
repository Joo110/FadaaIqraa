import { BellOff, Check, CheckCheck, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { Button, ConfirmDialog, EmptyState, IconButton, LinkButton, Pagination, Tabs } from '@/shared/ui';
import type { TabItem } from '@/shared/ui';

import { NotificationEntry } from '../components/NotificationEntry';
import { useDeleteNotifications, useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useNotificationSummary } from '../hooks/useNotifications';

type NotificationTab = 'all' | 'unread';

/** Every notification of the member, newest first. They can be marked as read, deleted one by one, or cleared once read. */
export function NotificationsPage() {
  const { t } = useTranslation(['member', 'navigation', 'common']);
  const [tab, setTab] = useState<NotificationTab>('all');
  const [page, setPage] = useState(1);
  const [clearing, setClearing] = useState(false);
  const summary = useNotificationSummary();
  const list = useNotifications(page, tab === 'unread');
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const remove = useDeleteNotifications();
  const unread = summary.data?.unread ?? 0;
  const emptiedPage = list.data !== undefined && !list.isPlaceholderData && list.data.items.length === 0 && page > 1;

  // Deleting or reading the last entry of a later page leaves that page empty; the page before it is shown instead.
  useEffect(() => {
    if (emptiedPage) {
      setPage((current) => Math.max(1, current - 1));
    }
  }, [emptiedPage]);

  const tabs: TabItem<NotificationTab>[] = [
    { id: 'all', label: t('notifications.tabs.all') },
    { id: 'unread', label: t('notifications.tabs.unread') },
  ];

  return (
    <>
      <Seo title={t('notifications.title')} noIndex />
      <PageHero
        title={t('notifications.title')}
        subtitle={t('notifications.subtitle')}
        breadcrumbs={[{ label: t('navigation:account.profile'), to: '/account' }, { label: t('notifications.title') }]}
        actions={
          <>
            {unread > 0 ? (
              <Button variant="gold" loading={markAll.isPending} icon={<CheckCheck aria-hidden="true" className="size-5" />} onClick={() => markAll.mutate()}>
                {t('common:notifications.markAllRead')}
              </Button>
            ) : null}
            <Button variant="outlineLight" icon={<Trash2 aria-hidden="true" className="size-5" />} onClick={() => setClearing(true)}>
              {t('notifications.deleteRead')}
            </Button>
            <LinkButton to="/account/preferences" variant="outlineLight" icon={<SlidersHorizontal aria-hidden="true" className="size-5" />}>
              {t('notifications.settings')}
            </LinkButton>
          </>
        }
      />
      <div className="container-page max-w-4xl py-10 sm:py-14">
        <Tabs
          label={t('notifications.title')}
          tabs={tabs}
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPage(1);
          }}
          className="mb-8"
        />
        <QueryState
          query={list}
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              icon={<BellOff aria-hidden="true" className="size-10" />}
              title={tab === 'unread' ? t('notifications.noUnread') : t('common:notifications.empty')}
              description={tab === 'unread' ? undefined : t('notifications.emptyHint')}
            />
          }
        >
          {(data) => (
            <>
              <ul aria-label={t('notifications.title')} className="flex flex-col gap-3">
                {data.items.map((notification) => (
                  <li key={notification.id}>
                    <NotificationEntry
                      notification={notification}
                      onOpen={(opened) => {
                        if (!opened.isRead) {
                          markRead.mutate(opened.id);
                        }
                      }}
                      actions={
                        <>
                          {notification.isRead ? null : (
                            <IconButton label={`${t('notifications.markRead')}: ${notification.subject}`} disabled={markRead.isPending} onClick={() => markRead.mutate(notification.id)}>
                              <Check aria-hidden="true" className="size-5" />
                            </IconButton>
                          )}
                          <IconButton
                            tone="danger"
                            label={`${t('common:actions.delete')}: ${notification.subject}`}
                            disabled={remove.isPending}
                            onClick={() => remove.mutate(notification.id)}
                          >
                            <X aria-hidden="true" className="size-5" />
                          </IconButton>
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} className="mt-10" />
            </>
          )}
        </QueryState>
      </div>
      <ConfirmDialog
        open={clearing}
        title={t('notifications.deleteRead')}
        body={t('notifications.deleteReadBody')}
        confirmLabel={t('notifications.deleteRead')}
        loading={remove.isPending}
        onCancel={() => setClearing(false)}
        onConfirm={() =>
          remove.mutate(null, {
            onSettled: () => {
              setClearing(false);
              setPage(1);
            },
          })
        }
      />
    </>
  );
}
