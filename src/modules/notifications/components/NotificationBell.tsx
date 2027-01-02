import { Bell } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { useSession } from '@/modules/authentication';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { cn } from '@/shared/utils/cn';

import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotificationSummary } from '../hooks/useNotifications';

import { NotificationEntry } from './NotificationEntry';

/** How many of the latest notifications the bell lists; the rest are on the page of their own. */
const SHOWN_IN_BELL = 5;

/**
 * The bell of the header: the number of unread notifications on it, and the latest few under it. Only a signed-in
 * member has notifications, so a visitor sees no bell at all.
 */
export function NotificationBell({ className }: { className?: string }) {
  const { t } = useTranslation('common');
  const { status } = useSession();
  const format = useFormatters();
  const location = useLocation();
  const summary = useNotificationSummary();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (status !== 'authenticated') {
    return null;
  }

  const unread = summary.data?.unread ?? 0;
  const latest = (summary.data?.latest ?? []).slice(0, SHOWN_IN_BELL);

  return (
    // On a phone the panel spans the header, which is the nearest positioned box; from a tablet up it hangs from the bell.
    <div ref={container} className={cn('sm:relative', className)}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${t('a11y.notifications')}: ${format.number(unread)}`}
        title={t('a11y.notifications')}
        onClick={() => setOpen((current) => !current)}
        className="relative inline-flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
      >
        <Bell aria-hidden="true" className="size-5" />
        {unread > 0 ? (
          <span aria-hidden="true" className="absolute -end-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-live px-1 text-xs font-bold leading-5 text-white">
            {unread > 99 ? '99+' : format.number(unread)}
          </span>
        ) : null}
      </button>
      {open ? (
        <section
          id={panelId}
          aria-labelledby={titleId}
          className="absolute inset-x-3 top-full z-50 mt-2 flex max-h-[min(34rem,calc(100dvh-7rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-raised sm:inset-x-auto sm:end-0 sm:w-96"
        >
          <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 id={titleId} className="text-lg font-bold text-primary">
              {t('a11y.notifications')}
            </h2>
            {unread > 0 ? (
              <button
                type="button"
                disabled={markAll.isPending}
                onClick={() => markAll.mutate()}
                className="rounded-full px-3 py-1 text-sm font-semibold text-primary hover:bg-mist disabled:opacity-60"
              >
                {t('notifications.markAllRead')}
              </button>
            ) : null}
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {latest.length === 0 ? (
              <p className="px-3 py-6 text-center text-base text-ink-muted">{summary.isPending ? t('state.loading') : t('notifications.empty')}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {latest.map((notification) => (
                  <li key={notification.id}>
                    <NotificationEntry
                      compact
                      notification={notification}
                      onOpen={(opened) => {
                        if (!opened.isRead) {
                          markRead.mutate(opened.id);
                        }
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <footer className="border-t border-line bg-mist/50 px-4 py-3">
            <Link to="/account/notifications" className="text-base font-semibold text-primary underline-offset-4 hover:underline">
              {t('notifications.viewAll')}
            </Link>
          </footer>
        </section>
      ) : null}
    </div>
  );
}
