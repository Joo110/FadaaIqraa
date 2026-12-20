import type { PagedQuery } from '@/shared/api';
import type { NameTranslation, QuestionTranslation } from '@/shared/types/translations';

export type QuestionStatus = 'Pending' | 'UnderReview' | 'Answered' | 'Published' | 'Rejected';

export const QUESTION_STATUSES: readonly QuestionStatus[] = ['Pending', 'UnderReview', 'Answered', 'Published', 'Rejected'];

export interface QuestionCategory {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string | null;
  slug: string;
  displayOrder: number;
  isActive: boolean;
  translations?: NameTranslation[] | null;
}

export interface SaveQuestionCategoryRequest {
  nameAr: string;
  slug: string;
  displayOrder: number;
  isActive: boolean;
  translations: NameTranslation[];
}

export interface PublishedQuestion {
  id: string;
  subject: string;
  body: string;
  categoryId: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string | null;
  languageCode: string;
  /** The language the text is shown in: the requested one, or the closest that has a translation. */
  displayLanguageCode: string;
  answerBody: string;
  answerReferences: string | null;
  answeredAt: string;
  publishedAt: string | null;
}

export interface PublishedQuestionsQuery extends PagedQuery {
  categoryId?: string;
  categorySlug?: string;
  language?: string;
  search?: string;
}

export interface Answer {
  body: string;
  references: string | null;
  answeredAt: string;
  revisedAt: string | null;
}

export interface MyQuestion {
  id: string;
  subject: string;
  body: string;
  status: QuestionStatus;
  categoryId: string | null;
  categoryName: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string | null;
  languageCode: string;
  rejectionReason: string | null;
  createdAt: string;
  answer: Answer | null;
}

export interface SubmitQuestionRequest {
  subject: string;
  body: string;
  categoryId: string | null;
  languageCode: string | null;
}

export interface AdminQuestion {
  id: string;
  subject: string;
  body: string;
  status: QuestionStatus;
  categoryId: string | null;
  categoryName: string | null;
  categoryNameAr: string | null;
  languageId: string;
  languageCode: string;
  askedByUserId: string;
  askedByFullName: string;
  askedByEmail: string;
  assignedToUserId: string | null;
  assignedToFullName: string | null;
  rejectionReason: string | null;
  createdAt: string;
  publishedAt: string | null;
  answer: Answer | null;
  answeredByFullName: string | null;
  translationLanguages: string[];
  /** Sent with a single question, not with the list. */
  translations?: QuestionTranslation[] | null;
}

export interface AdminQuestionListQuery extends PagedQuery {
  status?: QuestionStatus | '';
  categoryId?: string;
  assignedToMe?: boolean;
  search?: string;
}
