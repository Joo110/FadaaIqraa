import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  AdminStation,
  AdminStationListQuery,
  SaveStationCategoryRequest,
  SaveStationRequest,
  StationCategory,
  StationDetails,
  StationListQuery,
  StationOrderItem,
  StationStatus,
  StationSummary,
} from '../types/station.types';

export const stationService = {
  list(query: StationListQuery, signal?: AbortSignal): Promise<PagedResult<StationSummary>> {
    return http.get<PagedResult<StationSummary>>('/stations', { params: query, signal });
  },
  getBySlug(slug: string, signal?: AbortSignal): Promise<StationDetails> {
    return http.get<StationDetails>(`/stations/${encodeURIComponent(slug)}`, { signal });
  },
  categories(signal?: AbortSignal): Promise<StationCategory[]> {
    return http.get<StationCategory[]>('/categories/stations', { signal });
  },
};

export const adminStationService = {
  list(query: AdminStationListQuery, signal?: AbortSignal): Promise<PagedResult<AdminStation>> {
    return http.get<PagedResult<AdminStation>>('/admin/stations', { params: query, signal });
  },
  create(request: SaveStationRequest): Promise<AdminStation> {
    return http.post<AdminStation>('/admin/stations', request);
  },
  update(id: string, request: SaveStationRequest): Promise<AdminStation> {
    return http.put<AdminStation>(`/admin/stations/${id}`, request);
  },
  setVisibility(id: string, isVisible: boolean): Promise<AdminStation> {
    return http.patch<AdminStation>(`/admin/stations/${id}/visibility`, { isVisible });
  },
  setStatus(id: string, status: StationStatus): Promise<AdminStation> {
    return http.patch<AdminStation>(`/admin/stations/${id}/status`, { status });
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/stations/${id}`);
  },
  reorder(items: StationOrderItem[]): Promise<void> {
    return http.put('/admin/stations/order', { items });
  },
};

export const adminStationCategoryService = {
  list(signal?: AbortSignal): Promise<StationCategory[]> {
    return http.get<StationCategory[]>('/admin/station-categories', { signal });
  },
  create(request: SaveStationCategoryRequest): Promise<StationCategory> {
    return http.post<StationCategory>('/admin/station-categories', request);
  },
  update(id: string, request: SaveStationCategoryRequest): Promise<StationCategory> {
    return http.put<StationCategory>(`/admin/station-categories/${id}`, request);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/station-categories/${id}`);
  },
};
