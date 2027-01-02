import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  AnnouncementReceipt,
  MemberNotification,
  NotificationListQuery,
  NotificationStatus,
  NotificationSummary,
  ReminderState,
  SendAnnouncementRequest,
} from '../types/notification.types';

export const notificationService = {
  summary(signal?: AbortSignal): Promise<NotificationSummary> {
    return http.get<NotificationSummary>('/me/notifications/summary', { signal });
  },
  list(query: NotificationListQuery, signal?: AbortSignal): Promise<PagedResult<MemberNotification>> {
    return http.get<PagedResult<MemberNotification>>('/me/notifications', { params: query, signal });
  },
  markRead(id: string): Promise<void> {
    return http.post(`/me/notifications/${id}/read`);
  },
  /** Answers with how many were unread. */
  markAllRead(): Promise<number> {
    return http.post<number>('/me/notifications/read-all');
  },
  remove(id: string): Promise<void> {
    return http.delete(`/me/notifications/${id}`);
  },
  /** Deletes the notifications that were read and answers with how many there were. */
  removeRead(): Promise<number> {
    return http.delete<number>('/me/notifications/read');
  },
  /** The upcoming broadcasts the member asked to be reminded of. */
  reminders(signal?: AbortSignal): Promise<string[]> {
    return http.get<string[]>('/me/reminders', { signal });
  },
  setReminder(broadcastId: string): Promise<ReminderState> {
    return http.put<ReminderState>(`/me/reminders/${broadcastId}`);
  },
  removeReminder(broadcastId: string): Promise<ReminderState> {
    return http.delete<ReminderState>(`/me/reminders/${broadcastId}`);
  },
};

export const adminNotificationService = {
  status(signal?: AbortSignal): Promise<NotificationStatus> {
    return http.get<NotificationStatus>('/admin/notifications/status', { signal });
  },
  announce(request: SendAnnouncementRequest): Promise<AnnouncementReceipt> {
    return http.post<AnnouncementReceipt>('/admin/notifications/announcements', request);
  },
  /** Builds the search index again from everything that is published. Answers with the number of entries. */
  rebuildSearchIndex(): Promise<number> {
    return http.post<number>('/admin/search/rebuild');
  },
};
