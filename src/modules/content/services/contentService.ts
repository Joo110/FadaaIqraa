import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  AdminContent,
  AdminContentListQuery,
  ContentCategory,
  ContentDetails,
  ContentListQuery,
  ContentReviewEntry,
  ContentSummary,
  ContentWorkflowAction,
  EditorialSummary,
  SaveContentCategoryRequest,
  SaveContentRequest,
} from '../types/content.types';

export const contentService = {
  list(query: ContentListQuery, signal?: AbortSignal): Promise<PagedResult<ContentSummary>> {
    return http.get<PagedResult<ContentSummary>>('/content', { params: query, signal });
  },
  getBySlug(slug: string, signal?: AbortSignal): Promise<ContentDetails> {
    return http.get<ContentDetails>(`/content/${encodeURIComponent(slug)}`, { signal });
  },
  related(slug: string, limit: number, signal?: AbortSignal): Promise<ContentSummary[]> {
    return http.get<ContentSummary[]>(`/content/${encodeURIComponent(slug)}/related`, { params: { limit }, signal });
  },
  categories(stationId: string | undefined, signal?: AbortSignal): Promise<ContentCategory[]> {
    return http.get<ContentCategory[]>('/categories/content', { params: { stationId }, signal });
  },
};

export const adminContentService = {
  list(query: AdminContentListQuery, signal?: AbortSignal): Promise<PagedResult<AdminContent>> {
    return http.get<PagedResult<AdminContent>>('/admin/content', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminContent> {
    return http.get<AdminContent>(`/admin/content/${id}`, { signal });
  },
  create(request: SaveContentRequest): Promise<AdminContent> {
    return http.post<AdminContent>('/admin/content', request);
  },
  update(id: string, request: SaveContentRequest): Promise<AdminContent> {
    return http.put<AdminContent>(`/admin/content/${id}`, request);
  },
  /** Takes an editorial step. A reviewer's approval or request for changes carries a note. */
  runAction(id: string, action: ContentWorkflowAction, note?: string | null): Promise<AdminContent> {
    if (action === 'approve' || action === 'requestChanges') {
      return http.post<AdminContent>(`/admin/content/${id}/${action === 'approve' ? 'approve' : 'request-changes'}`, { note: note?.trim() || null });
    }

    return http.post<AdminContent>(`/admin/content/${id}/${action}`);
  },
  /** Every editorial step of an item with who took it, newest first. */
  history(id: string, signal?: AbortSignal): Promise<ContentReviewEntry[]> {
    return http.get<ContentReviewEntry[]>(`/admin/content/${id}/history`, { signal });
  },
  editorialSummary(signal?: AbortSignal): Promise<EditorialSummary> {
    return http.get<EditorialSummary>('/admin/editorial/summary', { signal });
  },
  setFeatured(id: string, isFeatured: boolean): Promise<AdminContent> {
    return http.patch<AdminContent>(`/admin/content/${id}/featured`, { isFeatured });
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/content/${id}`);
  },
};

export const adminContentCategoryService = {
  list(stationId: string | undefined, signal?: AbortSignal): Promise<ContentCategory[]> {
    return http.get<ContentCategory[]>('/admin/content-categories', { params: { stationId }, signal });
  },
  create(request: SaveContentCategoryRequest): Promise<ContentCategory> {
    return http.post<ContentCategory>('/admin/content-categories', request);
  },
  update(id: string, request: SaveContentCategoryRequest): Promise<ContentCategory> {
    return http.put<ContentCategory>(`/admin/content-categories/${id}`, request);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/content-categories/${id}`);
  },
};
