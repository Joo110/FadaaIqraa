import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { authService, PERMISSIONS, sessionStore, usePermissions, useSession } from '@/modules/authentication';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminRepresentativeService, representativeService, submissionService } from '../services/representativeService';
import type {
  AdminApplication,
  AdminApplicationListQuery,
  AdminRepresentative,
  AdminRepresentativeListQuery,
  ApplyRepresentativeRequest,
  ApproveApplicationRequest,
  MyRepresentativeState,
  RepresentativeListQuery,
  SaveRepresentativeRequest,
  SaveSubmissionRequest,
  Submission,
  SubmissionListQuery,
} from '../types/representative.types';

export const representativeKeys = {
  root: ['representatives'] as const,
  list: (query: RepresentativeListQuery) => ['representatives', 'list', query] as const,
  detail: (slug: string) => ['representatives', 'detail', slug] as const,
  mine: ['me', 'representative'] as const,
  submissions: (query: SubmissionListQuery) => ['me', 'representative', 'submissions', query] as const,
  submission: (id: string) => ['me', 'representative', 'submission', id] as const,
};

export const adminRepresentativeKeys = {
  root: ['admin', 'representatives'] as const,
  applications: (query: AdminApplicationListQuery) => ['admin', 'representatives', 'applications', query] as const,
  list: (query: AdminRepresentativeListQuery) => ['admin', 'representatives', 'list', query] as const,
};

export function useRepresentatives(query: RepresentativeListQuery, enabled = true) {
  return useQuery({
    queryKey: representativeKeys.list(query),
    queryFn: ({ signal }) => representativeService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRepresentative(slug: string | undefined) {
  return useQuery({
    queryKey: representativeKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => representativeService.getBySlug(slug ?? '', signal),
    enabled: Boolean(slug),
  });
}

/** Where the signed-in member stands: the application, the representative profile, whether applying is possible. */
export function useMyRepresentative() {
  const { status } = useSession();

  return useQuery({
    queryKey: representativeKeys.mine,
    queryFn: ({ signal }) => representativeService.mine(signal),
    enabled: status === 'authenticated',
  });
}

export function useApply() {
  const { t } = useTranslation('directory');

  return useApiMutation<MyRepresentativeState, ApplyRepresentativeRequest>({
    mutationFn: (request) => representativeService.apply(request),
    invalidate: [representativeKeys.mine],
    successMessage: t('representatives.apply.sent'),
  });
}

export function useWithdrawApplication() {
  const { t } = useTranslation('directory');

  return useApiMutation<MyRepresentativeState>({
    mutationFn: () => representativeService.withdrawApplication(),
    invalidate: [representativeKeys.mine],
    successMessage: t('representatives.apply.withdrawn'),
  });
}

export function useSubmissions(query: SubmissionListQuery) {
  const permissions = usePermissions();

  return useQuery({
    queryKey: representativeKeys.submissions(query),
    queryFn: ({ signal }) => submissionService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled: permissions.has(PERMISSIONS.representativesSubmit),
  });
}

const SUBMISSION_INVALIDATIONS = [representativeKeys.mine] as const;

export function useSaveSubmission() {
  const { t } = useTranslation();

  return useApiMutation<Submission, { id: string | null; request: SaveSubmissionRequest }>({
    mutationFn: ({ id, request }) => (id ? submissionService.update(id, request) : submissionService.create(request)),
    invalidate: SUBMISSION_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useSubmissionAction() {
  const { t } = useTranslation('directory');

  return useApiMutation<Submission, { id: string; action: 'submit' | 'withdraw' }>({
    mutationFn: ({ id, action }) => (action === 'submit' ? submissionService.submit(id) : submissionService.withdraw(id)),
    invalidate: SUBMISSION_INVALIDATIONS,
    successMessage: t('representatives.workspace.statusChanged'),
  });
}

export function useDeleteSubmission() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => submissionService.remove(id),
    invalidate: SUBMISSION_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}

/**
 * A representative whose account was approved or suspended while the page was open still holds the old rights in
 * this browser. Reading the session again brings them in line with the server.
 */
export function syncSessionWithRepresentative(): void {
  void authService
    .getProfile()
    .then((user) => sessionStore.updateUser(user))
    .catch(() => undefined);
}

export function useAdminApplications(query: AdminApplicationListQuery) {
  return useQuery({
    queryKey: adminRepresentativeKeys.applications(query),
    queryFn: ({ signal }) => adminRepresentativeService.applications(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAdminRepresentatives(query: AdminRepresentativeListQuery) {
  return useQuery({
    queryKey: adminRepresentativeKeys.list(query),
    queryFn: ({ signal }) => adminRepresentativeService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

const ADMIN_INVALIDATIONS = [adminRepresentativeKeys.root, representativeKeys.root, ['countries']] as const;

export function useReviewApplication() {
  const { t } = useTranslation();

  return useApiMutation<AdminApplication, { id: string; decision: 'review' | 'reject'; note: string | null }>({
    mutationFn: ({ id, decision, note }) => (decision === 'review' ? adminRepresentativeService.review(id, note) : adminRepresentativeService.reject(id, note)),
    invalidate: ADMIN_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useApproveApplication() {
  const { t } = useTranslation();

  return useApiMutation<AdminRepresentative, { id: string; request: ApproveApplicationRequest }>({
    mutationFn: ({ id, request }) => adminRepresentativeService.approve(id, request),
    invalidate: ADMIN_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useSaveRepresentative() {
  const { t } = useTranslation();

  return useApiMutation<AdminRepresentative, { id: string | null; request: SaveRepresentativeRequest }>({
    mutationFn: ({ id, request }) => (id ? adminRepresentativeService.update(id, request) : adminRepresentativeService.create(request)),
    invalidate: ADMIN_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useSuspendRepresentative() {
  const { t } = useTranslation();

  return useApiMutation<AdminRepresentative, { id: string; suspended: boolean }>({
    mutationFn: ({ id, suspended }) => adminRepresentativeService.setSuspended(id, suspended),
    invalidate: ADMIN_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteRepresentative() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminRepresentativeService.remove(id),
    invalidate: ADMIN_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}
