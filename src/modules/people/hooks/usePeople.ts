import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/modules/authentication';
import type { PagedQuery } from '@/shared/api';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminPeopleService, peopleService } from '../services/peopleService';
import type { AdminPerson, AdminPersonListQuery, PersonListQuery, SavePersonRequest } from '../types/people.types';

export const peopleKeys = {
  root: ['people'] as const,
  list: (query: PersonListQuery) => ['people', 'list', query] as const,
  detail: (slug: string) => ['people', 'detail', slug] as const,
  followed: (query: PagedQuery) => ['me', 'people', query] as const,
};

export const adminPeopleKeys = {
  root: ['admin', 'people'] as const,
  list: (query: AdminPersonListQuery) => ['admin', 'people', 'list', query] as const,
  detail: (id: string) => ['admin', 'people', 'detail', id] as const,
};

export function usePeople(query: PersonListQuery, enabled = true) {
  return useQuery({
    queryKey: peopleKeys.list(query),
    queryFn: ({ signal }) => peopleService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePerson(slug: string | undefined) {
  return useQuery({
    queryKey: peopleKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => peopleService.getBySlug(slug ?? '', signal),
    enabled: Boolean(slug),
  });
}

export function useFollowedPeople(query: PagedQuery) {
  const { status } = useSession();

  return useQuery({
    queryKey: peopleKeys.followed(query),
    queryFn: ({ signal }) => peopleService.followed(query, signal),
    placeholderData: keepPreviousData,
    enabled: status === 'authenticated',
  });
}

export function useAdminPeople(query: AdminPersonListQuery, enabled = true) {
  return useQuery({
    queryKey: adminPeopleKeys.list(query),
    queryFn: ({ signal }) => adminPeopleService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminPerson(id: string | undefined) {
  return useQuery({
    queryKey: adminPeopleKeys.detail(id ?? ''),
    queryFn: ({ signal }) => adminPeopleService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

const PEOPLE_INVALIDATIONS = [adminPeopleKeys.root, peopleKeys.root, ['countries']] as const;

export function useSavePerson() {
  const { t } = useTranslation();

  return useApiMutation<AdminPerson, { id: string | null; request: SavePersonRequest }>({
    mutationFn: ({ id, request }) => (id ? adminPeopleService.update(id, request) : adminPeopleService.create(request)),
    invalidate: PEOPLE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

/** Shows or hides a profile from its row. The translations are not sent, so the API leaves them as they are. */
export function usePersonPublication() {
  const { t } = useTranslation();

  return useApiMutation<AdminPerson, { person: AdminPerson; isPublished: boolean }>({
    mutationFn: ({ person, isPublished }) =>
      adminPeopleService.update(person.id, {
        nameAr: person.nameAr,
        slug: person.slug,
        type: person.type,
        specializationAr: person.specializationAr,
        bioAr: person.bioAr,
        photoUrl: person.photoUrl,
        countryCode: person.countryCode,
        languages: person.languages,
        isPublished,
        isFeatured: person.isFeatured,
        displayOrder: person.displayOrder,
      }),
    invalidate: PEOPLE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useVerifyPerson() {
  const { t } = useTranslation();

  return useApiMutation<AdminPerson, { id: string; verified: boolean }>({
    mutationFn: ({ id, verified }) => adminPeopleService.setVerified(id, verified),
    invalidate: PEOPLE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeletePerson() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminPeopleService.remove(id),
    invalidate: PEOPLE_INVALIDATIONS,
    deleted: (id) => [adminPeopleKeys.detail(id)],
    successMessage: t('feedback.deleted'),
  });
}
