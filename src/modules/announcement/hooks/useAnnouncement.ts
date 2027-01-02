import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { homeKeys } from '@/modules/home/hooks/useHome';
import { peekEarlyHome } from '@/modules/home/services/earlyHome';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminAnnouncementService, announcementService } from '../services/announcementService';
import { cacheAnnouncement, readCachedAnnouncement } from '../services/announcementStorage';
import { takeEarlyAnnouncement } from '../services/earlyAnnouncement';
import type {
  AdminAnnouncement,
  FeedbackEntry,
  FeedbackListQuery,
  FeedbackReceipt,
  FeedbackStatus,
  SaveAnnouncementRequest,
  SubmitFeedbackRequest,
} from '../types/announcement.types';

export const announcementKeys = {
  current: (language: string) => ['announcement', language] as const,
  admin: ['admin', 'announcement'] as const,
  feedbackRoot: ['admin', 'feedback'] as const,
  feedback: (query: FeedbackListQuery) => ['admin', 'feedback', 'list', query] as const,
  feedbackSummary: ['admin', 'feedback', 'summary'] as const,
};

const FIVE_MINUTES = 5 * 60_000;

/**
 * The announcement above the main menu.
 *
 * What the API last said is kept in the browser, so a returning visitor sees the bar with the first paint and never
 * sees it jump in, and an answer of the last few minutes is not asked for again on every page. On the home page the
 * answer comes with the page itself, which `public/boot.js` asked for before the application started; on the other
 * pages that script asks for the announcement when the browser does not hold it yet. An answer that is there when the
 * application starts is in the cache before the first render (`app/firstPaint.ts`).
 */
export function useAnnouncement() {
  const { code } = useCurrentLanguage();
  const cached = readCachedAnnouncement(code);
  // The home answer that is on its way carries the announcement as it is now: it replaces what was kept, at no cost.
  const arriving = peekEarlyHome(code) !== null;

  const query = useQuery({
    queryKey: announcementKeys.current(code),
    queryFn: async ({ signal }) => {
      const home = await peekEarlyHome(code)?.catch(() => null);

      if (home && home.announcement !== undefined) {
        return home.announcement;
      }

      // The answer the script asked for is used once; if that request failed, the API is asked again here.
      return takeEarlyAnnouncement(code)?.catch(() => announcementService.get(signal)) ?? announcementService.get(signal);
    },
    staleTime: FIVE_MINUTES,
    ...(cached === undefined ? {} : { initialData: cached.announcement, initialDataUpdatedAt: arriving ? 0 : cached.at }),
  });

  useEffect(() => {
    if (query.isSuccess && query.isFetchedAfterMount) {
      cacheAnnouncement(code, query.data);
    }
  }, [query.isSuccess, query.isFetchedAfterMount, query.data, code]);

  return query;
}

export function useSubmitFeedback() {
  return useApiMutation<FeedbackReceipt, SubmitFeedbackRequest>({
    mutationFn: (request) => announcementService.submitFeedback(request),
    invalidate: [announcementKeys.feedbackRoot],
  });
}

export function useAdminAnnouncement() {
  return useQuery({ queryKey: announcementKeys.admin, queryFn: ({ signal }) => adminAnnouncementService.get(signal) });
}

export function useSaveAnnouncement() {
  const { t } = useTranslation();

  return useApiMutation<AdminAnnouncement, SaveAnnouncementRequest>({
    mutationFn: (request) => adminAnnouncementService.save(request),
    // Every language has its own copy of the public answer, and the home answer carries one too.
    invalidate: [announcementKeys.admin, ['announcement'], homeKeys.root],
    successMessage: t('feedback.saved'),
  });
}

export function useFeedbackList(query: FeedbackListQuery) {
  return useQuery({ queryKey: announcementKeys.feedback(query), queryFn: ({ signal }) => adminAnnouncementService.feedback(query, signal) });
}

export function useFeedbackSummary(enabled = true) {
  return useQuery({ queryKey: announcementKeys.feedbackSummary, queryFn: ({ signal }) => adminAnnouncementService.feedbackSummary(signal), enabled });
}

export function useSetFeedbackStatus() {
  const { t } = useTranslation();

  return useApiMutation<FeedbackEntry, { id: string; status: FeedbackStatus }>({
    mutationFn: ({ id, status }) => adminAnnouncementService.setFeedbackStatus(id, status),
    invalidate: [announcementKeys.feedbackRoot],
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteFeedback() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminAnnouncementService.removeFeedback(id),
    invalidate: [announcementKeys.feedbackRoot],
    successMessage: t('feedback.deleted'),
  });
}
