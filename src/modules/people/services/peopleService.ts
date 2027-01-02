import { http } from '@/shared/api';
import type { PagedQuery, PagedResult } from '@/shared/api';

import type { AdminPerson, AdminPersonListQuery, PersonDetails, PersonListQuery, PersonSummary, SavePersonRequest } from '../types/people.types';

export const peopleService = {
  list(query: PersonListQuery, signal?: AbortSignal): Promise<PagedResult<PersonSummary>> {
    return http.get<PagedResult<PersonSummary>>('/people', { params: query, signal });
  },
  getBySlug(slug: string, signal?: AbortSignal): Promise<PersonDetails> {
    return http.get<PersonDetails>(`/people/${encodeURIComponent(slug)}`, { signal });
  },
  followed(query: PagedQuery, signal?: AbortSignal): Promise<PagedResult<PersonSummary>> {
    return http.get<PagedResult<PersonSummary>>('/me/people', { params: query, signal });
  },
};

export const adminPeopleService = {
  list(query: AdminPersonListQuery, signal?: AbortSignal): Promise<PagedResult<AdminPerson>> {
    return http.get<PagedResult<AdminPerson>>('/admin/people', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminPerson> {
    return http.get<AdminPerson>(`/admin/people/${id}`, { signal });
  },
  create(request: SavePersonRequest): Promise<AdminPerson> {
    return http.post<AdminPerson>('/admin/people', request);
  },
  update(id: string, request: SavePersonRequest): Promise<AdminPerson> {
    return http.put<AdminPerson>(`/admin/people/${id}`, request);
  },
  setVerified(id: string, verified: boolean): Promise<AdminPerson> {
    return http.post<AdminPerson>(`/admin/people/${id}/${verified ? 'verify' : 'unverify'}`);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/people/${id}`);
  },
};
