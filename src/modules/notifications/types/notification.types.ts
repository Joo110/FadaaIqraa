import type { PagedQuery } from '@/shared/api';

export type NotificationKind =
  | 'NewEpisode'
  | 'ChannelContent'
  | 'PersonContent'
  | 'LiveScheduled'
  | 'LiveStarted'
  | 'NewDocumentary'
  | 'Announcement'
  | 'ApplicationUpdate';

export const NOTIFICATION_KINDS: readonly NotificationKind[] = [
  'NewEpisode',
  'ChannelContent',
  'PersonContent',
  'LiveScheduled',
  'LiveStarted',
  'NewDocumentary',
  'Announcement',
  'ApplicationUpdate',
];

/** One notification of the signed-in member. */
export interface MemberNotification {
  id: string;
  kind: NotificationKind;
  /** The title of what the notification is about; for an application, the name of its new status. */
  subject: string;
  /** What the subject belongs to (a series, a channel, a scholar), the text of an announcement or a reviewer's note. */
  detail: string | null;
  /** A path of this site, or nothing when the notification leads nowhere. */
  link: string | null;
  createdAt: string;
  isRead: boolean;
}

/** What the bell shows: how many are unread and the latest few. */
export interface NotificationSummary {
  unread: number;
  latest: MemberNotification[];
}

export interface NotificationListQuery extends PagedQuery {
  unread?: boolean;
}

export interface ReminderState {
  broadcastId: string;
  isSet: boolean;
}

export type AnnouncementJobStatus = 'Queued' | 'Running' | 'Succeeded' | 'Failed';

export interface SentAnnouncement {
  jobId: string;
  title: string;
  body: string | null;
  link: string | null;
  createdAt: string;
  status: AnnouncementJobStatus | string;
  recipients: number;
}

/** What the dashboard shows about notifications: whether they can be delivered, and what was sent lately. */
export interface NotificationStatus {
  /** Whether the background worker that delivers notifications runs in this installation. */
  workerEnabled: boolean;
  /** Whether the server has an e-mail account to send from. */
  emailConfigured: boolean;
  sentLastDay: number;
  waitingJobs: number;
  failedJobs: number;
  announcements: SentAnnouncement[];
}

export interface SendAnnouncementRequest {
  title: string;
  body: string | null;
  /** A path of this site, starting with a slash. */
  link: string | null;
}

export interface AnnouncementReceipt {
  jobId: string;
  /** How many members want announcements at the time it was queued. */
  recipients: number;
}

export const ANNOUNCEMENT_TITLE_LENGTH = 300;
export const ANNOUNCEMENT_BODY_LENGTH = 500;
export const ANNOUNCEMENT_LINK_LENGTH = 400;
