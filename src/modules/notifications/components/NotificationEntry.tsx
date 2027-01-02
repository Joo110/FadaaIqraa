import { CalendarClock, Clapperboard, ListVideo, Megaphone, Radio, ShieldCheck, TvMinimal, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useFormatters } from '@/shared/hooks/useFormatters';
import { cn } from '@/shared/utils/cn';
import { isSitePath } from '@/shared/utils/url';

import type { MemberNotification, NotificationKind } from '../types/notification.types';

const KIND_ICONS: Readonly<Record<NotificationKind, LucideIcon>> = {
  NewEpisode: ListVideo,
  ChannelContent: TvMinimal,
  PersonContent: UserRound,
  LiveScheduled: CalendarClock,
  LiveStarted: Radio,
  NewDocumentary: Clapperboard,
  Announcement: Megaphone,
  ApplicationUpdate: ShieldCheck,
};

/** The kinds whose detail names where the item comes from: a series, a channel or a scholar. */
const NAMED_KINDS: ReadonlySet<string> = new Set<NotificationKind>(['NewEpisode', 'ChannelContent', 'PersonContent', 'NewDocumentary']);

/** The answers a representative application can get; its notification carries one of them as its subject. */
const APPLICATION_STATUSES = ['Pending', 'UnderReview', 'Approved', 'Rejected', 'Suspended'] as const;

type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

function isApplicationStatus(value: string): value is ApplicationStatus {
  return (APPLICATION_STATUSES as readonly string[]).includes(value);
}

export interface NotificationText {
  /** What kind of news it is, with the series, channel or scholar it comes from. */
  caption: string;
  title: string;
  /** The text of an announcement or the note of a reviewer. */
  body: string | null;
}

/** Puts a notification into the words of the interface: the API sends what it is about, not a sentence. */
export function useNotificationText(): (notification: MemberNotification) => NotificationText {
  const { t } = useTranslation('common');

  return (notification) => {
    const known = notification.kind in KIND_ICONS;
    const kind = known ? t(`notifications.kinds.${notification.kind}`) : t('notifications.kinds.Announcement');
    const detail = notification.detail?.trim() || null;

    if (notification.kind === 'ApplicationUpdate') {
      return {
        caption: kind,
        title: isApplicationStatus(notification.subject) ? t(`notifications.application.${notification.subject}`) : t('notifications.application.other'),
        body: detail,
      };
    }

    if (NAMED_KINDS.has(notification.kind)) {
      return { caption: detail ? `${kind} · ${detail}` : kind, title: notification.subject, body: null };
    }

    return { caption: kind, title: notification.subject, body: detail };
  };
}

export interface NotificationEntryProps {
  notification: MemberNotification;
  /** Called when the notification is opened, before the page changes. */
  onOpen?: (notification: MemberNotification) => void;
  /** Buttons shown at the end of the entry. */
  actions?: ReactNode;
  /** The short form of the bell: one line of body and no room for actions. */
  compact?: boolean;
}

/** One notification: what kind of news it is, what it is about, when it came, and a dot while it is unread. */
export function NotificationEntry({ notification, onOpen, actions, compact = false }: NotificationEntryProps) {
  const { t } = useTranslation('common');
  const format = useFormatters();
  const describe = useNotificationText();
  const text = describe(notification);
  const Icon = KIND_ICONS[notification.kind] ?? Megaphone;
  const link = notification.link && isSitePath(notification.link) ? notification.link : null;
  const unread = !notification.isRead;

  const title = (
    <span className={cn('text-base leading-7 text-ink', unread ? 'font-bold' : 'font-semibold', compact && 'line-clamp-2')}>
      <bdi>{text.title}</bdi>
    </span>
  );

  return (
    <div className={cn('relative flex items-start gap-3 rounded-2xl p-3', unread ? 'bg-mist' : 'bg-surface', !compact && 'border border-line')}>
      <span className={cn('mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full', unread ? 'bg-primary text-white dark:bg-primary-soft' : 'bg-mist text-primary')}>
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-ink-muted">
          <bdi>{text.caption}</bdi>
        </span>
        {link ? (
          <Link to={link} onClick={() => onOpen?.(notification)} className="rounded-md underline-offset-4 after:absolute after:inset-0 after:rounded-2xl hover:underline">
            {title}
          </Link>
        ) : (
          title
        )}
        {text.body ? (
          <p className={cn('text-base text-ink-muted', compact && 'line-clamp-2')}>
            <bdi>{text.body}</bdi>
          </p>
        ) : null}
        <span className="text-sm text-ink-muted">
          {unread ? <span className="sr-only">{t('notifications.unread')} · </span> : null}
          <time dateTime={notification.createdAt} title={format.dateTime(notification.createdAt)}>
            {format.ago(notification.createdAt)}
          </time>
        </span>
      </div>
      {unread ? <span aria-hidden="true" className="mt-2 size-2.5 shrink-0 rounded-full bg-live" /> : null}
      {actions ? <div className="relative z-10 flex shrink-0 items-center gap-1">{actions}</div> : null}
    </div>
  );
}
