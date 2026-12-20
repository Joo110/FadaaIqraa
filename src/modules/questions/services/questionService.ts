import { http } from '@/shared/api';
import type { PagedQuery, PagedResult } from '@/shared/api';
import type { QuestionTranslation } from '@/shared/types/translations';

import type {
  AdminQuestion,
  AdminQuestionListQuery,
  MyQuestion,
  PublishedQuestion,
  PublishedQuestionsQuery,
  QuestionCategory,
  SaveQuestionCategoryRequest,
  SubmitQuestionRequest,
} from '../types/question.types';

export const questionService = {
  list(query: PublishedQuestionsQuery, signal?: AbortSignal): Promise<PagedResult<PublishedQuestion>> {
    return http.get<PagedResult<PublishedQuestion>>('/questions', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<PublishedQuestion> {
    return http.get<PublishedQuestion>(`/questions/${id}`, { signal });
  },
  categories(signal?: AbortSignal): Promise<QuestionCategory[]> {
    return http.get<QuestionCategory[]>('/categories/questions', { signal });
  },
  submit(request: SubmitQuestionRequest): Promise<MyQuestion> {
    return http.post<MyQuestion>('/questions', request);
  },
  mine(query: PagedQuery, signal?: AbortSignal): Promise<PagedResult<MyQuestion>> {
    return http.get<PagedResult<MyQuestion>>('/questions/mine', { params: query, signal });
  },
};

export const adminQuestionService = {
  list(query: AdminQuestionListQuery, signal?: AbortSignal): Promise<PagedResult<AdminQuestion>> {
    return http.get<PagedResult<AdminQuestion>>('/admin/questions', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminQuestion> {
    return http.get<AdminQuestion>(`/admin/questions/${id}`, { signal });
  },
  classify(id: string, request: { categoryId: string | null; languageCode: string }): Promise<AdminQuestion> {
    return http.put<AdminQuestion>(`/admin/questions/${id}/classification`, request);
  },
  assign(id: string, userId: string): Promise<AdminQuestion> {
    return http.put<AdminQuestion>(`/admin/questions/${id}/assignment`, { userId });
  },
  answer(id: string, request: { body: string; references: string | null }): Promise<AdminQuestion> {
    return http.put<AdminQuestion>(`/admin/questions/${id}/answer`, request);
  },
  setPublished(id: string, published: boolean): Promise<AdminQuestion> {
    return http.post<AdminQuestion>(`/admin/questions/${id}/${published ? 'publish' : 'unpublish'}`);
  },
  /** Replaces every stored translation of the question and its answer. */
  saveTranslations(id: string, translations: QuestionTranslation[]): Promise<AdminQuestion> {
    return http.put<AdminQuestion>(`/admin/questions/${id}/translations`, { translations });
  },
  reject(id: string, reason: string): Promise<AdminQuestion> {
    return http.post<AdminQuestion>(`/admin/questions/${id}/reject`, { reason });
  },
};

export const adminQuestionCategoryService = {
  list(signal?: AbortSignal): Promise<QuestionCategory[]> {
    return http.get<QuestionCategory[]>('/admin/question-categories', { signal });
  },
  create(request: SaveQuestionCategoryRequest): Promise<QuestionCategory> {
    return http.post<QuestionCategory>('/admin/question-categories', request);
  },
  update(id: string, request: SaveQuestionCategoryRequest): Promise<QuestionCategory> {
    return http.put<QuestionCategory>(`/admin/question-categories/${id}`, request);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/question-categories/${id}`);
  },
};
