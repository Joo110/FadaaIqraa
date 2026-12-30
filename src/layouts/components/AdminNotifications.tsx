import { Bell } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { useDashboardStatistics } from '@/modules/dashboard/hooks/useDashboard';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { DropdownMenu } from '@/shared/ui/DropdownMenu';
import type { MenuItem } from '@/shared/ui/DropdownMenu';

export function AdminNotifications() {
  const { t } = useTranslation(['admin', 'common']);
  const permissions = usePermissions();
  const format = useFormatters();
  const statistics = useDashboardStatistics();

  if (!permissions.has(PERMISSIONS.dashboardView) || !statistics.data) {
    return null;
  }

  const { content, questions } = statistics.data;
  const items: MenuItem[] = [];
  let total = 0;

  if (permissions.has(PERMISSIONS.contentView) && content.inReview > 0) {
    total += content.inReview;
    items.push({ key: 'review', label: t('shell.pendingReview', { count: content.inReview }), to: '/admin/content?status=InReview' });
  }

  if (permissions.has(PERMISSIONS.questionsView)) {
    if (questions.pending > 0) {
      total += questions.pending;
      items.push({ key: 'pending', label: t('shell.pendingQuestions', { count: questions.pending }), to: '/admin/questions?status=Pending' });
    }

    if (questions.underReview > 0) {
      total += questions.underReview;
      items.push({ key: 'underReview', label: t('shell.underReviewQuestions', { count: questions.underReview }), to: '/admin/questions?status=UnderReview' });
    }

    if (questions.answered > 0) {
      total += questions.answered;
      items.push({ key: 'answered', label: t('shell.answeredQuestions', { count: questions.answered }), to: '/admin/questions?status=Answered' });
    }
  }

  return (
    <DropdownMenu
      label={`${t('common:a11y.notifications')}: ${format.number(total)}`}
      items={items}
      triggerClassName="relative inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-primary transition-colors hover:border-primary"
      trigger={
        <>
          <Bell aria-hidden="true" className="size-5" />
          {total > 0 ? (
            <span aria-hidden="true" className="absolute -end-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-live px-1 text-xs font-bold leading-5 text-white">
              {total > 99 ? '99+' : format.number(total)}
            </span>
          ) : null}
        </>
      }
      header={
        <div className="mb-1 border-b border-line px-3 pb-2 pt-1">
          <p className="text-base font-bold text-primary">{t('shell.pendingTitle')}</p>
          {items.length === 0 ? <p className="pt-1 text-sm text-ink-muted">{t('shell.nothingPending')}</p> : null}
        </div>
      }
    />
  );
}
