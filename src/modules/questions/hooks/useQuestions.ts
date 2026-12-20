import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { questionService } from '../services/questionService';
import type { MyQuestion, PublishedQuestionsQuery, SubmitQuestionRequest } from '../types/question.types';

export const questionKeys = {
  root: ['questions'] as const,
  list: (query: PublishedQuestionsQuery) => ['questions', 'list', query] as const,
  detail: (id: string) => ['questions', 'detail', id] as const,
  categories: ['questions', 'categories'] as const,
  mine: ['me', 'questions'] as const,
  mineList: (page: number) => ['me', 'questions', page] as const,
};

export function usePublishedQuestions(query: PublishedQuestionsQuery) {
  return useQuery({
    queryKey: questionKeys.list(query),
    queryFn: ({ signal }) => questionService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePublishedQuestion(id: string | undefined) {
  return useQuery({
    queryKey: questionKeys.detail(id ?? ''),
    queryFn: ({ signal }) => questionService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

export function useQuestionCategories() {
  return useQuery({
    queryKey: questionKeys.categories,
    queryFn: ({ signal }) => questionService.categories(signal),
    staleTime: 5 * 60_000,
  });
}

export function useMyQuestions(page: number) {
  return useQuery({
    queryKey: questionKeys.mineList(page),
    queryFn: ({ signal }) => questionService.mine({ page, pageSize: 10 }, signal),
    placeholderData: keepPreviousData,
  });
}

export function useSubmitQuestion() {
  const { t } = useTranslation('questions');

  return useApiMutation<MyQuestion, SubmitQuestionRequest>({
    mutationFn: (request) => questionService.submit(request),
    invalidate: [questionKeys.mine],
    successMessage: t('form.submitted'),
  });
}
