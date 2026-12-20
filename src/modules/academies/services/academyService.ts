import { http } from '@/shared/api';

import type { AcademyDetails, AcademySummary, AdminAcademy, SaveAcademyRequest } from '../types/academy.types';

export const academyService = {
  list(signal?: AbortSignal): Promise<AcademySummary[]> {
    return http.get<AcademySummary[]>('/academies', { signal });
  },
  getBySlug(slug: string, signal?: AbortSignal): Promise<AcademyDetails> {
    return http.get<AcademyDetails>(`/academies/${encodeURIComponent(slug)}`, { signal });
  },
};

export const adminAcademyService = {
  list(signal?: AbortSignal): Promise<AdminAcademy[]> {
    return http.get<AdminAcademy[]>('/admin/academies', { signal });
  },
  create(request: SaveAcademyRequest): Promise<AdminAcademy> {
    return http.post<AdminAcademy>('/admin/academies', request);
  },
  update(id: string, request: SaveAcademyRequest): Promise<AdminAcademy> {
    return http.put<AdminAcademy>(`/admin/academies/${id}`, request);
  },
  setVisibility(id: string, isVisible: boolean): Promise<AdminAcademy> {
    return http.patch<AdminAcademy>(`/admin/academies/${id}/visibility`, { isVisible });
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/academies/${id}`);
  },
};
