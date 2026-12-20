import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';
import type { QuestionTranslation } from '@/shared/types/translations';
import type { BadgeTone } from '@/shared/ui';

import { adminQuestionService } from '../services/questionService';
import type { AdminQuestion, AdminQuestionListQuery, QuestionStatus } from '../types/question.types';

export const QUESTION_STATUS_TONES: Record<QuestionStatus, BadgeTone> = {
  Pending: 'amber',
  UnderReview: 'gold',
  Answered: 'neutral',
  Published: 'green',
  Rejected: 'red',
};

export const adminQuestionKeys = {
  root: ['admin', 'questions'] as const,
  list: (query: AdminQuestionListQuery) => ['admin', 'questions', 'list', query] as const,
  detail: (id: string) => ['admin', 'questions', 'detail', id] as const,
};

const QUESTION_INVALIDATIONS = [adminQuestionKeys.root, ['questions'], ['search'], ['admin', 'dashboard']] as const;

export function useAdminQuestions(query: AdminQuestionListQuery) {
  return useQuery({
    queryKey: adminQuestionKeys.list(query),
    queryFn: ({ signal }) => adminQuestionService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminQuestion(id: string | undefined) {
  return useQuery({
    queryKey: adminQuestionKeys.detail(id ?? ''),
    queryFn: ({ signal }) => adminQuestionService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

function useQuestionMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<AdminQuestion>, successMessage?: string) {
  const { t } = useTranslation();

  return useApiMutation<AdminQuestion, TVariables>({
    mutationFn,
    invalidate: QUESTION_INVALIDATIONS,
    successMessage: successMessage ?? t('feedback.done'),
  });
}

export function useClassifyQuestion(id: string) {
  return useQuestionMutation((request: { categoryId: string | null; languageCode: string }) => adminQuestionService.classify(id, request));
}

export function useAssignQuestion(id: string) {
  return useQuestionMutation((userId: string) => adminQuestionService.assign(id, userId));
}

export function useAnswerQuestion(id: string) {
  const { t } = useTranslation();

  return useQuestionMutation((request: { body: string; references: string | null }) => adminQuestionService.answer(id, request), t('feedback.saved'));
}

export function useSaveQuestionTranslations(id: string) {
  const { t } = useTranslation();

  return useQuestionMutation((translations: QuestionTranslation[]) => adminQuestionService.saveTranslations(id, translations), t('feedback.saved'));
}

export function useQuestionPublication(id: string) {
  return useQuestionMutation((published: boolean) => adminQuestionService.setPublished(id, published));
}

export function useRejectQuestion(id: string) {
  return useQuestionMutation((reason: string) => adminQuestionService.reject(id, reason));
}
