import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/modules/authentication';
import { useSignInFirst } from '@/modules/favorites/hooks/useLibrary';
import { toApiError } from '@/shared/api';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useToast } from '@/shared/ui/Toast';

import { adminNotificationService, notificationService } from '../services/notificationService';
import type { AnnouncementReceipt, NotificationSummary, SendAnnouncementRequest } from '../types/notification.types';

export const NOTIFICATIONS_PAGE_SIZE = 20;

/** How often the bell asks whether something new arrived while the page stays open. */
const SUMMARY_INTERVAL_MS = 60_000;

export const notificationKeys = {
  root: ['me', 'notifications'] as const,
  summary: ['me', 'notifications', 'summary'] as const,
  list: (page: number, unread: boolean) => ['me', 'notifications', 'list', page, unread] as const,
  reminders: ['me', 'reminders'] as const,
  adminStatus: ['admin', 'notifications', 'status'] as const,
};

/**
 * The number of unread notifications and the latest few, for the bell. It is asked for again every minute while the
 * page is in front and when the visitor comes back to it; a page in the background asks for nothing.
 */
export function useNotificationSummary() {
  const { status } = useSession();

  return useQuery({
    queryKey: notificationKeys.summary,
    queryFn: ({ signal }) => notificationService.summary(signal),
    enabled: status === 'authenticated',
    staleTime: SUMMARY_INTERVAL_MS / 2,
    refetchInterval: SUMMARY_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useNotifications(page: number, unreadOnly: boolean) {
  return useQuery({
    queryKey: notificationKeys.list(page, unreadOnly),
    queryFn: ({ signal }) => notificationService.list({ page, pageSize: NOTIFICATIONS_PAGE_SIZE, unread: unreadOnly ? true : undefined }, signal),
    placeholderData: keepPreviousData,
  });
}

/**
 * Marks one notification as read. The bell is corrected at once, so opening a notification from it does not leave
 * the number behind; a failure is not reported, because the notification simply stays unread.
 */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationService.markRead(id),
    onMutate: (id) => {
      queryClient.setQueryData<NotificationSummary>(notificationKeys.summary, (summary) => {
        const entry = summary?.latest.find((notification) => notification.id === id);

        if (!summary || !entry || entry.isRead) {
          return summary;
        }

        return {
          unread: Math.max(0, summary.unread - 1),
          latest: summary.latest.map((notification) => (notification.id === id ? { ...notification, isRead: true } : notification)),
        };
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.root });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const { t } = useTranslation('common');

  return useApiMutation<number>({
    mutationFn: () => notificationService.markAllRead(),
    invalidate: [notificationKeys.root],
    successMessage: t('notifications.allRead'),
  });
}

/** Deletes one notification, or every notification that was read when no one is named. */
export function useDeleteNotifications() {
  const { t } = useTranslation('common');
  const toast = useToast();

  return useApiMutation<number | void, string | null>({
    mutationFn: (id) => (id ? notificationService.remove(id) : notificationService.removeRead()),
    invalidate: [notificationKeys.root],
    onSuccess: (_result, id) => toast.success(t(id ? 'notifications.deleted' : 'notifications.readDeleted')),
  });
}

/** The upcoming broadcasts the member asked to be reminded of. Visitors have none, so nothing is asked for them. */
export function useReminders(enabled = true) {
  const { status } = useSession();

  return useQuery({
    queryKey: notificationKeys.reminders,
    queryFn: ({ signal }) => notificationService.reminders(signal),
    enabled: enabled && status === 'authenticated',
    staleTime: 5 * 60_000,
  });
}

export interface ReminderControl {
  isSet: boolean;
  pending: boolean;
  toggle: () => void;
}

/** Whether the member asked to be reminded of a broadcast, and the switch for it. A visitor is sent to sign in first. */
export function useReminder(broadcastId: string): ReminderControl {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const toast = useToast();
  const signInFirst = useSignInFirst();
  const { data } = useReminders();
  const isSet = data?.includes(broadcastId) ?? false;

  const mutation = useMutation({
    mutationFn: (next: boolean) => (next ? notificationService.setReminder(broadcastId) : notificationService.removeReminder(broadcastId)),
    onError: (error) => {
      toast.apiError(toApiError(error));
      void queryClient.invalidateQueries({ queryKey: notificationKeys.reminders });
    },
    onSuccess: (state) => {
      queryClient.setQueryData<string[]>(notificationKeys.reminders, (ids) => {
        const without = (ids ?? []).filter((id) => id !== state.broadcastId);

        return state.isSet ? [...without, state.broadcastId] : without;
      });
      toast.success(t(state.isSet ? 'notifications.reminderSet' : 'notifications.reminderRemoved'));
    },
  });

  const toggle = useCallback(() => {
    if (!signInFirst() && !mutation.isPending) {
      mutation.mutate(!isSet);
    }
  }, [signInFirst, mutation, isSet]);

  return { isSet, pending: mutation.isPending, toggle };
}

export function useNotificationStatus() {
  return useQuery({
    queryKey: notificationKeys.adminStatus,
    queryFn: ({ signal }) => adminNotificationService.status(signal),
  });
}

export function useSendAnnouncement() {
  return useApiMutation<AnnouncementReceipt, SendAnnouncementRequest>({
    mutationFn: (request) => adminNotificationService.announce(request),
    invalidate: [notificationKeys.adminStatus],
    notifyError: false,
  });
}

export function useRebuildSearchIndex() {
  return useApiMutation<number>({
    mutationFn: () => adminNotificationService.rebuildSearchIndex(),
  });
}
