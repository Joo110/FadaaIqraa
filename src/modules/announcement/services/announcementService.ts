import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  AdminAnnouncement,
  Announcement,
  FeedbackEntry,
  FeedbackListQuery,
  FeedbackReceipt,
  FeedbackStatus,
  FeedbackSummary,
  SaveAnnouncementRequest,
  SubmitFeedbackRequest,
} from '../types/announcement.types';

export const announcementService = {
  /** The announcement that is scheduled for now, or `null`. */
  get(signal?: AbortSignal): Promise<Announcement | null> {
    return http.get<Announcement | null>('/announcement', { signal });
  },
  submitFeedback(request: SubmitFeedbackRequest): Promise<FeedbackReceipt> {
    return http.post<FeedbackReceipt>('/feedback', request);
  },
};

export const adminAnnouncementService = {
  get(signal?: AbortSignal): Promise<AdminAnnouncement> {
    return http.get<AdminAnnouncement>('/admin/announcement', { signal });
  },
  save(request: SaveAnnouncementRequest): Promise<AdminAnnouncement> {
    return http.put<AdminAnnouncement>('/admin/announcement', request);
  },
  feedback(query: FeedbackListQuery, signal?: AbortSignal): Promise<PagedResult<FeedbackEntry>> {
    return http.get<PagedResult<FeedbackEntry>>('/admin/feedback', { params: query, signal });
  },
  feedbackSummary(signal?: AbortSignal): Promise<FeedbackSummary> {
    return http.get<FeedbackSummary>('/admin/feedback/summary', { signal });
  },
  setFeedbackStatus(id: string, status: FeedbackStatus): Promise<FeedbackEntry> {
    return http.put<FeedbackEntry>(`/admin/feedback/${id}/status`, { status });
  },
  removeFeedback(id: string): Promise<void> {
    return http.delete(`/admin/feedback/${id}`);
  },
};
