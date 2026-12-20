import type { RouteObject } from 'react-router-dom';

import { AdminLayout } from '@/layouts/AdminLayout';
import { PERMISSIONS, RequirePermission } from '@/modules/authentication';
import type { PermissionCode } from '@/modules/authentication';
import { RouteErrorScreen } from '@/shared/components/ErrorBoundary';
import { SplashScreen } from '@/shared/components/SplashScreen';
import { NotFoundScreen } from '@/shared/components/StatusScreen';

import { AdminIndex } from './AdminIndex';
import { page } from './lazyRoute';
import type { LazyRoute } from './lazyRoute';

function guarded(anyOf: readonly PermissionCode[], children: Array<{ path: string; lazy: LazyRoute }>): RouteObject {
  return { element: <RequirePermission anyOf={anyOf} />, children };
}

const categoryPages = () => import('@/modules/categories/pages/CategoryPages');
const contentEditor = () => import('@/modules/content/pages/AdminContentEditorPage');
const courseEditor = () => import('@/modules/courses/pages/AdminCourseEditorPage');

export const adminRoutes: RouteObject[] = [
  {
    path: '/admin',
    element: (
      <RequirePermission>
        <AdminLayout />
      </RequirePermission>
    ),
    errorElement: <RouteErrorScreen />,
    hydrateFallbackElement: <SplashScreen />,
    children: [
      { index: true, element: <AdminIndex /> },
      guarded([PERMISSIONS.dashboardActivity], [{ path: 'activity', lazy: page(() => import('@/modules/dashboard/pages/ActivityPage'), (m) => m.ActivityPage) }]),
      guarded([PERMISSIONS.stationsView], [{ path: 'stations', lazy: page(() => import('@/modules/stations/pages/AdminStationsPage'), (m) => m.AdminStationsPage) }]),
      guarded(
        [PERMISSIONS.categoriesView],
        [
          { path: 'station-categories', lazy: page(categoryPages, (m) => m.AdminStationCategoriesPage) },
          { path: 'content-categories', lazy: page(categoryPages, (m) => m.AdminContentCategoriesPage) },
          { path: 'question-categories', lazy: page(categoryPages, (m) => m.AdminQuestionCategoriesPage) },
        ],
      ),
      guarded(
        [PERMISSIONS.contentView],
        [
          { path: 'content', lazy: page(() => import('@/modules/content/pages/AdminContentPage'), (m) => m.AdminContentPage) },
          { path: 'content/:id', lazy: page(contentEditor, (m) => m.AdminContentEditPage) },
        ],
      ),
      guarded([PERMISSIONS.contentManage], [{ path: 'content/new', lazy: page(contentEditor, (m) => m.AdminContentCreatePage) }]),
      guarded([PERMISSIONS.academiesView], [{ path: 'academies', lazy: page(() => import('@/modules/academies/pages/AdminAcademiesPage'), (m) => m.AdminAcademiesPage) }]),
      guarded(
        [PERMISSIONS.coursesView],
        [
          { path: 'courses', lazy: page(() => import('@/modules/courses/pages/AdminCoursesPage'), (m) => m.AdminCoursesPage) },
          { path: 'courses/:id', lazy: page(courseEditor, (m) => m.AdminCourseEditPage) },
        ],
      ),
      guarded([PERMISSIONS.coursesManage], [{ path: 'courses/new', lazy: page(courseEditor, (m) => m.AdminCourseCreatePage) }]),
      guarded([PERMISSIONS.enrollmentsView], [{ path: 'enrollments', lazy: page(() => import('@/modules/courses/pages/AdminEnrollmentsPage'), (m) => m.AdminEnrollmentsPage) }]),
      guarded(
        [PERMISSIONS.questionsView],
        [
          { path: 'questions', lazy: page(() => import('@/modules/questions/pages/AdminQuestionsPage'), (m) => m.AdminQuestionsPage) },
          { path: 'questions/:id', lazy: page(() => import('@/modules/questions/pages/AdminQuestionPage'), (m) => m.AdminQuestionPage) },
        ],
      ),
      guarded([PERMISSIONS.usersView], [{ path: 'users', lazy: page(() => import('@/modules/users/pages/AdminUsersPage'), (m) => m.AdminUsersPage) }]),
      guarded([PERMISSIONS.rolesView], [{ path: 'roles', lazy: page(() => import('@/modules/users/pages/AdminRolesPage'), (m) => m.AdminRolesPage) }]),
      guarded([PERMISSIONS.settingsView], [{ path: 'settings', lazy: page(() => import('@/modules/platform/pages/AdminSettingsPage'), (m) => m.AdminSettingsPage) }]),
      guarded([PERMISSIONS.languagesManage], [{ path: 'languages', lazy: page(() => import('@/modules/platform/pages/AdminLanguagesPage'), (m) => m.AdminLanguagesPage) }]),
      { path: '*', element: <NotFoundScreen /> },
    ],
  },
];
