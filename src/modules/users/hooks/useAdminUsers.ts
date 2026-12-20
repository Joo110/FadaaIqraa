import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { MAX_PAGE_SIZE } from '@/shared/api';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminRoleService, adminUserService } from '../services/userService';
import type { AdminUser, CreateRoleRequest, CreateUserRequest, Role, UpdateRoleRequest, UpdateUserRequest, UserListQuery } from '../types/user.types';

export const adminUserKeys = {
  root: ['admin', 'users'] as const,
  list: (query: UserListQuery) => ['admin', 'users', 'list', query] as const,
  roles: ['admin', 'roles'] as const,
  permissions: ['admin', 'permissions'] as const,
};

const USER_INVALIDATIONS = [adminUserKeys.root, adminUserKeys.roles, ['admin', 'dashboard']] as const;
const ROLE_INVALIDATIONS = [adminUserKeys.roles, adminUserKeys.root] as const;

export function useAdminUsers(query: UserListQuery, enabled = true) {
  return useQuery({
    queryKey: adminUserKeys.list(query),
    queryFn: ({ signal }) => adminUserService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRoles() {
  const permissions = usePermissions();

  return useQuery({
    queryKey: adminUserKeys.roles,
    queryFn: ({ signal }) => adminRoleService.list(signal),
    enabled: permissions.has(PERMISSIONS.rolesView),
  });
}

export function usePermissionCatalog() {
  return useQuery({
    queryKey: adminUserKeys.permissions,
    queryFn: ({ signal }) => adminRoleService.permissions(signal),
    staleTime: 10 * 60_000,
  });
}

export function useAnswererCandidates(enabled: boolean) {
  const permissions = usePermissions();
  const canListUsers = permissions.has(PERMISSIONS.usersView);
  const users = useAdminUsers({ isActive: true, pageSize: MAX_PAGE_SIZE, sortBy: 'fullName', sortDirection: 'Asc' }, enabled && canListUsers);
  const roles = useRoles();

  const answerRoles = roles.data ? new Set(roles.data.filter((role) => role.permissions.includes(PERMISSIONS.questionsAnswer)).map((role) => role.id)) : null;
  const candidates = (users.data?.items ?? []).filter((user) => !answerRoles || user.roles.some((role) => answerRoles.has(role.id)));

  return { canListUsers, isPending: canListUsers && users.isPending, candidates };
}

export function useCreateUser() {
  const { t } = useTranslation();

  return useApiMutation<AdminUser, CreateUserRequest>({
    mutationFn: (request) => adminUserService.create(request),
    invalidate: USER_INVALIDATIONS,
    successMessage: t('feedback.created'),
  });
}

export function useUpdateUser() {
  const { t } = useTranslation();

  return useApiMutation<AdminUser, { id: string; request: UpdateUserRequest }>({
    mutationFn: ({ id, request }) => adminUserService.update(id, request),
    invalidate: USER_INVALIDATIONS,
    successMessage: t('feedback.updated'),
  });
}

export function useUserActivation() {
  const { t } = useTranslation();

  return useApiMutation<AdminUser, { id: string; isActive: boolean }>({
    mutationFn: ({ id, isActive }) => adminUserService.setActive(id, isActive),
    invalidate: USER_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useAssignRoles() {
  const { t } = useTranslation();

  return useApiMutation<AdminUser, { id: string; roleIds: string[] }>({
    mutationFn: ({ id, roleIds }) => adminUserService.assignRoles(id, roleIds),
    invalidate: USER_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useResetPassword(successMessage: string) {
  return useApiMutation<void, { id: string; newPassword: string }>({
    mutationFn: ({ id, newPassword }) => adminUserService.resetPassword(id, newPassword),
    successMessage,
  });
}

export function useDeleteUser() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminUserService.remove(id),
    invalidate: USER_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}

export function useSaveRole() {
  const { t } = useTranslation();

  return useApiMutation<Role, { id: string | null; details: UpdateRoleRequest; permissionCodes: string[] | null }>({
    mutationFn: async ({ id, details, permissionCodes }) => {
      if (!id) {
        const request: CreateRoleRequest = { ...details, permissionCodes: permissionCodes ?? [] };
        return adminRoleService.create(request);
      }

      const updated = await adminRoleService.update(id, details);
      return permissionCodes ? adminRoleService.setPermissions(id, permissionCodes) : updated;
    },
    invalidate: ROLE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteRole() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminRoleService.remove(id),
    invalidate: ROLE_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}
