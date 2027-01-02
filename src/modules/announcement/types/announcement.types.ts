import type { PagedQuery } from '@/shared/api';
import type { Translation } from '@/shared/types/translations';

export type { Announcement } from '@/modules/home/types/home.types';

/** The text of the announcement in one language other than Arabic. */
export type TextTranslation = Translation<'text'>;

export interface AdminAnnouncement {
  id: string;
  /** In the language of the request, or the closest language that has one. */
  text: string;
  textAr: string;
  showBadge: boolean;
  showFeedback: boolean;
  isDismissible: boolean;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  /** Raised whenever the announcement is to be shown again to visitors who closed it. */
  revision: number;
  isShownNow: boolean;
  updatedAt: string | null;
  translations: TextTranslation[];
}

export interface SaveAnnouncementRequest {
  textAr: string;
  showBadge: boolean;
  showFeedback: boolean;
  isDismissible: boolean;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  showAgain: boolean;
  /** The complete set of translations: a language that is left out is removed. */
  translations: TextTranslation[];
}

export type FeedbackCategory = 'Suggestion' | 'Problem' | 'Content' | 'Other';

export const FEEDBACK_CATEGORIES: readonly FeedbackCategory[] = ['Suggestion', 'Problem', 'Content', 'Other'];

export type FeedbackStatus = 'New' | 'Reviewed' | 'Archived';

export const FEEDBACK_STATUSES: readonly FeedbackStatus[] = ['New', 'Reviewed', 'Archived'];

export function isFeedbackCategory(value: string): value is FeedbackCategory {
  return (FEEDBACK_CATEGORIES as readonly string[]).includes(value);
}

export function isFeedbackStatus(value: string): value is FeedbackStatus {
  return (FEEDBACK_STATUSES as readonly string[]).includes(value);
}

export interface SubmitFeedbackRequest {
  category: FeedbackCategory;
  message: string;
  email: string | null;
  /** The page the visitor was on, as a path of this site. */
  pagePath: string | null;
}

export interface FeedbackReceipt {
  id: string;
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  category: FeedbackCategory;
  message: string;
  email: string | null;
  pagePath: string | null;
  languageCode: string | null;
  userId: string | null;
  userName: string | null;
  status: FeedbackStatus;
  createdAt: string;
  reviewedAt: string | null;
}

export interface FeedbackListQuery extends PagedQuery {
  status?: FeedbackStatus;
  category?: FeedbackCategory;
  search?: string;
}

export interface FeedbackSummary {
  new: number;
  reviewed: number;
  archived: number;
}
