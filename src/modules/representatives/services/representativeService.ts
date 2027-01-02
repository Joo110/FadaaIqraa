import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  AdminApplication,
  AdminApplicationListQuery,
  AdminRepresentative,
  AdminRepresentativeListQuery,
  ApplyRepresentativeRequest,
  ApproveApplicationRequest,
  MyRepresentativeState,
  RepresentativeDetails,
  RepresentativeListQuery,
  RepresentativeSummary,
  SaveRepresentativeRequest,
  SaveSubmissionRequest,
  Submission,
  SubmissionListQuery,
} from '../types/representative.types';

export const representativeService = {
  list(query: RepresentativeListQuery, signal?: AbortSignal): Promise<PagedResult<RepresentativeSummary>> {
    return http.get<PagedResult<RepresentativeSummary>>('/representatives', { params: query, signal });
  },
  getBySlug(slug: string, signal?: AbortSignal): Promise<RepresentativeDetails> {
    return http.get<RepresentativeDetails>(`/representatives/${encodeURIComponent(slug)}`, { signal });
  },
  mine(signal?: AbortSignal): Promise<MyRepresentativeState> {
    return http.get<MyRepresentativeState>('/me/representative', { signal });
  },
  apply(request: ApplyRepresentativeRequest): Promise<MyRepresentativeState> {
    return http.post<MyRepresentativeState>('/me/representative/application', request);
  },
  withdrawApplication(): Promise<MyRepresentativeState> {
    return http.delete<MyRepresentativeState>('/me/representative/application');
  },
};

export const submissionService = {
  list(query: SubmissionListQuery, signal?: AbortSignal): Promise<PagedResult<Submission>> {
    return http.get<PagedResult<Submission>>('/me/representative/submissions', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<Submission> {
    return http.get<Submission>(`/me/representative/submissions/${id}`, { signal });
  },
  create(request: SaveSubmissionRequest): Promise<Submission> {
    return http.post<Submission>('/me/representative/submissions', request);
  },
  update(id: string, request: SaveSubmissionRequest): Promise<Submission> {
    return http.put<Submission>(`/me/representative/submissions/${id}`, request);
  },
  submit(id: string): Promise<Submission> {
    return http.post<Submission>(`/me/representative/submissions/${id}/submit`);
  },
  withdraw(id: string): Promise<Submission> {
    return http.post<Submission>(`/me/representative/submissions/${id}/withdraw`);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/me/representative/submissions/${id}`);
  },
};

export const adminRepresentativeService = {
  applications(query: AdminApplicationListQuery, signal?: AbortSignal): Promise<PagedResult<AdminApplication>> {
    return http.get<PagedResult<AdminApplication>>('/admin/representatives/applications', { params: query, signal });
  },
  application(id: string, signal?: AbortSignal): Promise<AdminApplication> {
    return http.get<AdminApplication>(`/admin/representatives/applications/${id}`, { signal });
  },
  review(id: string, note: string | null): Promise<AdminApplication> {
    return http.post<AdminApplication>(`/admin/representatives/applications/${id}/review`, { note });
  },
  reject(id: string, note: string | null): Promise<AdminApplication> {
    return http.post<AdminApplication>(`/admin/representatives/applications/${id}/reject`, { note });
  },
  approve(id: string, request: ApproveApplicationRequest): Promise<AdminRepresentative> {
    return http.post<AdminRepresentative>(`/admin/representatives/applications/${id}/approve`, request);
  },
  list(query: AdminRepresentativeListQuery, signal?: AbortSignal): Promise<PagedResult<AdminRepresentative>> {
    return http.get<PagedResult<AdminRepresentative>>('/admin/representatives', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminRepresentative> {
    return http.get<AdminRepresentative>(`/admin/representatives/${id}`, { signal });
  },
  create(request: SaveRepresentativeRequest): Promise<AdminRepresentative> {
    return http.post<AdminRepresentative>('/admin/representatives', request);
  },
  update(id: string, request: SaveRepresentativeRequest): Promise<AdminRepresentative> {
    return http.put<AdminRepresentative>(`/admin/representatives/${id}`, request);
  },
  setSuspended(id: string, suspended: boolean): Promise<AdminRepresentative> {
    return http.post<AdminRepresentative>(`/admin/representatives/${id}/${suspended ? 'suspend' : 'reinstate'}`);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/representatives/${id}`);
  },
};
