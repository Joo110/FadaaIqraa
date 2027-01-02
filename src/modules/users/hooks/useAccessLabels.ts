import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { Permission } from '../types/user.types';

const SYSTEM_ROLES = ['SuperAdmin', 'Admin', 'ContentManager', 'AcademyManager', 'Specialist', 'Member', 'Representative', 'Reviewer'] as const;

type SystemRole = (typeof SYSTEM_ROLES)[number];

const PERMISSION_KEYS = [
  'dashboard_view',
  'dashboard_activity',
  'users_view',
  'users_manage',
  'roles_view',
  'roles_manage',
  'stations_view',
  'stations_manage',
  'categories_view',
  'categories_manage',
  'content_view',
  'content_manage',
  'content_publish',
  'academies_view',
  'academies_manage',
  'courses_view',
  'courses_manage',
  'courses_publish',
  'enrollments_view',
  'questions_view',
  'questions_manage',
  'questions_answer',
  'questions_publish',
  'languages_manage',
  'settings_view',
  'settings_manage',
  'media_view',
  'media_manage',
  'podcasts_view',
  'podcasts_manage',
  'podcasts_publish',
  'live_view',
  'live_manage',
  'live_broadcast',
  'live_moderate',
  'assistant_view',
  'assistant_manage',
  'feedback_view',
  'feedback_manage',
  'countries_view',
  'countries_manage',
  'people_view',
  'people_manage',
  'people_verify',
  'representatives_view',
  'representatives_manage',
  'representatives_submit',
  'content_review',
  'notifications_send',
] as const;

type PermissionKey = (typeof PERMISSION_KEYS)[number];

const PERMISSION_GROUPS = [
  'Dashboard',
  'Users',
  'Roles',
  'Stations',
  'Categories',
  'Content',
  'Academies',
  'Courses',
  'Enrollments',
  'Questions',
  'Languages',
  'Settings',
  'Media',
  'Podcasts',
  'Live',
  'Assistant',
  'Feedback',
  'Countries',
  'People',
  'Representatives',
  'Notifications',
] as const;

type PermissionGroup = (typeof PERMISSION_GROUPS)[number];

function isSystemRole(name: string): name is SystemRole {
  return (SYSTEM_ROLES as readonly string[]).includes(name);
}

function isPermissionKey(key: string): key is PermissionKey {
  return (PERMISSION_KEYS as readonly string[]).includes(key);
}

function isPermissionGroup(group: string): group is PermissionGroup {
  return (PERMISSION_GROUPS as readonly string[]).includes(group);
}

export function useRoleLabel(): (roleName: string) => string {
  const { t } = useTranslation('admin');

  return useCallback((roleName: string) => (isSystemRole(roleName) ? t(`roles.names.${roleName}`) : roleName), [t]);
}

export function usePermissionLabels() {
  const { t } = useTranslation('admin');

  const permissionLabel = useCallback(
    (permission: Pick<Permission, 'code' | 'name'>) => {
      const key = permission.code.replace('.', '_');
      return isPermissionKey(key) ? t(`roles.permissionNames.${key}`) : permission.name;
    },
    [t],
  );

  const groupLabel = useCallback((group: string) => (isPermissionGroup(group) ? t(`roles.groups.${group}`) : group), [t]);

  return { permissionLabel, groupLabel };
}
