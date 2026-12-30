import { useQuery } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { adminContentCategoryService } from '@/modules/content';
import { adminQuestionCategoryService } from '@/modules/questions/services/questionService';
import { adminStationCategoryService } from '@/modules/stations/services/stationService';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import type { CategoryKind, CategoryRecord, SaveCategoryInput } from '../types/category.types';

interface CategoryGateway {
  list: (stationId: string | undefined, signal?: AbortSignal) => Promise<CategoryRecord[]>;
  create: (input: SaveCategoryInput) => Promise<CategoryRecord>;
  update: (id: string, input: SaveCategoryInput) => Promise<CategoryRecord>;
  remove: (id: string) => Promise<void>;
  invalidate: readonly QueryKey[];
}

const GATEWAYS: Record<CategoryKind, CategoryGateway> = {
  station: {
    list: (_stationId, signal) => adminStationCategoryService.list(signal),
    create: ({ stationId: _stationId, ...request }) => adminStationCategoryService.create(request),
    update: (id, { stationId: _stationId, ...request }) => adminStationCategoryService.update(id, request),
    remove: (id) => adminStationCategoryService.remove(id),
    invalidate: [['admin', 'station-categories'], ['admin', 'stations'], ['stations']],
  },
  content: {
    list: (stationId, signal) => adminContentCategoryService.list(stationId, signal),
    create: ({ imageUrl: _imageUrl, ...request }) => adminContentCategoryService.create(request),
    update: (id, { imageUrl: _imageUrl, ...request }) => adminContentCategoryService.update(id, request),
    remove: (id) => adminContentCategoryService.remove(id),
    invalidate: [['admin', 'content-categories'], ['content', 'categories'], ['stations']],
  },
  question: {
    list: (_stationId, signal) => adminQuestionCategoryService.list(signal),
    create: ({ stationId: _stationId, description: _description, imageUrl: _imageUrl, ...request }) => adminQuestionCategoryService.create(request),
    update: (id, { stationId: _stationId, description: _description, imageUrl: _imageUrl, ...request }) => adminQuestionCategoryService.update(id, request),
    remove: (id) => adminQuestionCategoryService.remove(id),
    invalidate: [['admin', 'question-categories'], ['questions', 'categories']],
  },
};

const LIST_KEYS: Record<CategoryKind, string> = {
  station: 'station-categories',
  content: 'content-categories',
  question: 'question-categories',
};

export function useAdminCategories(kind: CategoryKind, stationId?: string, enabled = true) {
  return useQuery({
    queryKey: ['admin', LIST_KEYS[kind], 'list', stationId ?? 'all'] as const,
    queryFn: ({ signal }) => GATEWAYS[kind].list(stationId, signal),
    enabled,
  });
}

export function useSaveCategory(kind: CategoryKind) {
  const { t } = useTranslation();
  const gateway = GATEWAYS[kind];

  return useApiMutation<CategoryRecord, { id: string | null; input: SaveCategoryInput }>({
    mutationFn: ({ id, input }) => (id ? gateway.update(id, input) : gateway.create(input)),
    invalidate: gateway.invalidate,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteCategory(kind: CategoryKind) {
  const { t } = useTranslation();
  const gateway = GATEWAYS[kind];

  return useApiMutation<void, string>({
    mutationFn: (id) => gateway.remove(id),
    invalidate: gateway.invalidate,
    successMessage: t('feedback.deleted'),
  });
}
