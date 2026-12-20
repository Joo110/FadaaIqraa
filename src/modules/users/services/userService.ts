import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type { AdminUser, CreateRoleRequest, CreateUserRequest, Permission, Role, UpdateRoleRequest, UpdateUserRequest, UserListQuery } from '../types/user.types';

export const adminUserService = {
  list(query: UserListQuery, signal?: AbortSignal): Promise<PagedResult<AdminUser>> {
    return http.get<PagedResult<AdminUser>>('/admin/users', { params: query, signal });
  },
  create(request: CreateUserRequest): Promise<AdminUser> {
    return http.post<AdminUser>('/admin/users', request);
  },
  update(id: string, request: UpdateUserRequest): Promise<AdminUser> {
    return http.put<AdminUser>(`/admin/users/${id}`, request);
  },
  setActive(id: string, isActive: boolean): Promise<AdminUser> {
    return http.post<AdminUser>(`/admin/users/${id}/${isActive ? 'activate' : 'deactivate'}`);
  },
  assignRoles(id: string, roleIds: string[]): Promise<AdminUser> {
    return http.put<AdminUser>(`/admin/users/${id}/roles`, { roleIds });
  },
  resetPassword(id: string, newPassword: string): Promise<void> {
    return http.post(`/admin/users/${id}/reset-password`, { newPassword });
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/users/${id}`);
  },
};

export const adminRoleService = {
  list(signal?: AbortSignal): Promise<Role[]> {
    return http.get<Role[]>('/admin/roles', { signal });
  },
  permissions(signal?: AbortSignal): Promise<Permission[]> {
    return http.get<Permission[]>('/admin/permissions', { signal });
  },
  create(request: CreateRoleRequest): Promise<Role> {
    return http.post<Role>('/admin/roles', request);
  },
  update(id: string, request: UpdateRoleRequest): Promise<Role> {
    return http.put<Role>(`/admin/roles/${id}`, request);
  },
  setPermissions(id: string, permissionCodes: string[]): Promise<Role> {
    return http.put<Role>(`/admin/roles/${id}/permissions`, { permissionCodes });
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/roles/${id}`);
  },
};
