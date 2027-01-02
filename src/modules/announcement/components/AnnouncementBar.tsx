import { MessageSquareText, X } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/shared/utils/cn';

import { useAnnouncement } from '../hooks/useAnnouncement';
import { isDismissed, rememberDismissal } from '../services/announcementStorage';

// The form is opened by few visitors, so its code is fetched when the button is pressed.
const FeedbackDialog = lazy(() => import('./FeedbackDialog').then((module) => ({ default: module.FeedbackDialog })));

export interface AnnouncementLineProps {
  text: string;
  showBadge: boolean;
  showFeedback: boolean;
  isDismissible: boolean;
  onFeedback?: () => void;
  onDismiss?: () => void;
}

/** The line itself, without what decides whether it is shown: the bar of the site and its preview in the dashboard. */
export function AnnouncementLine({ text, showBadge, showFeedback, isDismissible, onFeedback, onDismiss }: AnnouncementLineProps) {
  const { t } = useTranslation('common');
  // A long text is cut to keep the bar slim; a press on it shows the rest, and another one folds it again.
  const [open, setOpen] = useState(false);

  return (
    <aside aria-label={t('announcement.label')} className="border-b border-gold/25 bg-deep-raised text-white">
      <div className="container-page flex items-center gap-2 py-1.5 sm:gap-3">
        {/* The mark sits in the first line of the text, so on a phone the text has the whole width under it. */}
        <p
          title={text}
          onClick={() => setOpen((value) => !value)}
          className={cn('min-w-0 flex-1 text-xs leading-5 text-on-deep-muted sm:text-sm sm:leading-6', open ? null : 'line-clamp-2')}
        >
          {showBadge ? (
            // Lower than a line of the text, so the mark does not push the lines apart.
            <span className="me-2 inline-block rounded-full border border-gold/70 px-2 align-middle text-xs font-bold leading-4 text-gold-on-primary">{t('announcement.beta')}</span>
          ) : null}
          <span dir="auto">{text}</span>
        </p>
        {showFeedback ? (
          <button
            type="button"
            onClick={onFeedback}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/35 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:border-gold hover:bg-white/10 sm:px-3 sm:text-sm"
          >
            <MessageSquareText aria-hidden="true" className="size-4" />
            <span className="max-sm:sr-only">{t('announcement.feedback')}</span>
          </button>
        ) : null}
        {isDismissible ? (
          <button
            type="button"
            aria-label={t('announcement.dismiss')}
            title={t('announcement.dismiss')}
            onClick={onDismiss}
            className="-me-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
    </aside>
  );
}

/**
 * The announcement above the main menu: one slim line with a mark, the text an administrator wrote, a way to
 * answer and a way to close it. A visitor who closed it does not see it again until it is changed for everyone.
 */
export function AnnouncementBar() {
  const { data: announcement } = useAnnouncement();
  // The identity of the announcement that was closed in this visit, so a newer one is shown again at once.
  const [closed, setClosed] = useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const identity = announcement ? `${announcement.id}:${announcement.revision}` : null;
  const shown = announcement && closed !== identity && !isDismissed(announcement) ? announcement : null;

  return (
    <>
      {shown ? (
        <AnnouncementLine
          text={shown.text}
          showBadge={shown.showBadge}
          showFeedback={shown.showFeedback}
          isDismissible={shown.isDismissible}
          onFeedback={() => setFeedbackOpen(true)}
          onDismiss={() => {
            rememberDismissal(shown);
            setClosed(identity);
          }}
        />
      ) : null}
      {feedbackOpen ? (
        <Suspense fallback={null}>
          <FeedbackDialog onClose={() => setFeedbackOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}
