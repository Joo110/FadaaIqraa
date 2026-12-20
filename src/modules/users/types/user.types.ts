import type { PagedQuery, SortDirection } from '@/shared/api';

export const SUPER_ADMIN_ROLE = 'SuperAdmin';

export interface RoleReference {
  id: string;
  name: string;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  country: string | null;
  avatarUrl: string | null;
  preferredLanguageCode: string | null;
  isActive: boolean;
  lockoutEndsAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  roles: RoleReference[];
}

export interface UserListQuery extends PagedQuery {
  search?: string;
  role?: string;
  isActive?: boolean;
  sortBy?: 'email' | 'fullName' | 'lastLoginAt' | 'createdAt';
  sortDirection?: SortDirection;
}

export interface CreateUserRequest {
  email: string;
  fullName: string;
  password: string;
  phoneNumber: string | null;
  country: string | null;
  preferredLanguageCode: string | null;
  roleIds: string[];
}

export interface UpdateUserRequest {
  fullName: string;
  phoneNumber: string | null;
  country: string | null;
  avatarUrl: string | null;
  preferredLanguageCode: string | null;
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: string[];
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  group: string;
}

export interface CreateRoleRequest {
  name: string;
  description: string | null;
  permissionCodes: string[];
}

export interface UpdateRoleRequest {
  name: string;
  description: string | null;
}
