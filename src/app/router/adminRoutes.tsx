import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';

import { loadTexts } from '@/i18n/config';
import { PERMISSIONS, RequirePermission } from '@/modules/authentication';
import type { PermissionCode } from '@/modules/authentication';
import { RouteErrorScreen } from '@/shared/components/ErrorBoundary';
import { SplashScreen } from '@/shared/components/SplashScreen';
import { NotFoundScreen } from '@/shared/components/StatusScreen';

import { AdminIndex } from './AdminIndex';
import { page } from './lazyRoute';
import type { LazyRoute } from './lazyRoute';

// The shell of the dashboard is downloaded when someone who may use it opens it, not by every visitor of the site.
// Its texts, the largest group of all, travel at the same time instead of after it.
const AdminLayout = lazy(() => Promise.all([import('@/layouts/AdminLayout'), loadTexts(['admin'])]).then(([module]) => ({ default: module.AdminLayout })));

function guarded(anyOf: readonly PermissionCode[], children: Array<{ path: string; lazy: LazyRoute }>): RouteObject {
  return { element: <RequirePermission anyOf={anyOf} />, children };
}

const categoryPages = () => import('@/modules/categories/pages/CategoryPages');
const contentEditor = () => import('@/modules/content/pages/AdminContentEditorPage');
const courseEditor = () => import('@/modules/courses/pages/AdminCourseEditorPage');
const seriesEditor = () => import('@/modules/series/pages/AdminSeriesEditorPage');
const podcastPages = () => import('@/modules/podcasts/pages/AdminPodcastPages');

export const adminRoutes: RouteObject[] = [
  {
    path: '/admin',
    element: (
      <RequirePermission>
        <Suspense fallback={<SplashScreen />}>
          <AdminLayout />
        </Suspense>
      </RequirePermission>
    ),
    errorElement: <RouteErrorScreen />,
    hydrateFallbackElement: <SplashScreen />,
    children: [
      { index: true, element: <AdminIndex /> },
      guarded([PERMISSIONS.dashboardView], [{ path: 'analytics', lazy: page(() => import('@/modules/dashboard/pages/AnalyticsPage'), (m) => m.AnalyticsPage) }]),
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
          { path: 'library', lazy: page(() => import('@/modules/content/pages/AdminContentPage'), (m) => m.AdminLibraryPage) },
          { path: 'content/:id', lazy: page(contentEditor, (m) => m.AdminContentEditPage) },
          { path: 'editorial', lazy: page(() => import('@/modules/content/pages/AdminEditorialPage'), (m) => m.AdminEditorialPage) },
        ],
      ),
      guarded([PERMISSIONS.contentManage], [{ path: 'content/new', lazy: page(contentEditor, (m) => m.AdminContentCreatePage) }]),
      guarded(
        [PERMISSIONS.contentView],
        [
          { path: 'series', lazy: page(() => import('@/modules/series/pages/AdminSeriesPage'), (m) => m.AdminSeriesPage) },
          { path: 'series/:id', lazy: page(seriesEditor, (m) => m.AdminSeriesEditPage) },
        ],
      ),
      guarded([PERMISSIONS.contentManage], [{ path: 'series/new', lazy: page(seriesEditor, (m) => m.AdminSeriesCreatePage) }]),
      guarded([PERMISSIONS.mediaView], [{ path: 'media', lazy: page(() => import('@/modules/mediaLibrary/pages/AdminMediaPage'), (m) => m.AdminMediaPage) }]),
      guarded(
        [PERMISSIONS.podcastsView],
        [
          { path: 'podcasts', lazy: page(podcastPages, (m) => m.AdminPodcastsPage) },
          { path: 'podcasts/:id', lazy: page(podcastPages, (m) => m.AdminPodcastPage) },
          { path: 'podcast-categories', lazy: page(podcastPages, (m) => m.AdminPodcastCategoriesPage) },
        ],
      ),
      guarded([PERMISSIONS.liveView], [{ path: 'live', lazy: page(() => import('@/modules/live/pages/AdminLivePage'), (m) => m.AdminLivePage) }]),
      // The studio sends the camera of this device, so it takes the permission to go on air, not only to look.
      guarded([PERMISSIONS.liveBroadcast], [{ path: 'live/:id/studio', lazy: page(() => import('@/modules/live/pages/LiveStudioPage'), (m) => m.LiveStudioPage) }]),
      guarded([PERMISSIONS.assistantView], [{ path: 'assistant', lazy: page(() => import('@/modules/assistant/AdminAssistantPage'), (m) => m.AdminAssistantPage) }]),
      guarded([PERMISSIONS.academiesView], [{ path: 'academies', lazy: page(() => import('@/modules/academies/pages/AdminAcademiesPage'), (m) => m.AdminAcademiesPage) }]),
      guarded(
        [PERMISSIONS.coursesView],
        [
          { path: 'courses', lazy: page(() => import('@/modules/courses/pages/AdminCoursesPage'), (m) => m.AdminCoursesPage) },
          { path: 'courses/:id', lazy: page(courseEditor, (m) => m.AdminCourseEditPage) },
          { path: 'lessons', lazy: page(() => import('@/modules/courses/pages/AdminLessonsPage'), (m) => m.AdminLessonsPage) },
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
      guarded([PERMISSIONS.countriesView], [{ path: 'countries', lazy: page(() => import('@/modules/countries/pages/AdminCountriesPage'), (m) => m.AdminCountriesPage) }]),
      guarded([PERMISSIONS.peopleView], [{ path: 'people', lazy: page(() => import('@/modules/people/pages/AdminPeoplePage'), (m) => m.AdminPeoplePage) }]),
      guarded(
        [PERMISSIONS.representativesView],
        [{ path: 'representatives', lazy: page(() => import('@/modules/representatives/pages/AdminRepresentativesPage'), (m) => m.AdminRepresentativesPage) }],
      ),
      guarded([PERMISSIONS.usersView], [{ path: 'users', lazy: page(() => import('@/modules/users/pages/AdminUsersPage'), (m) => m.AdminUsersPage) }]),
      guarded([PERMISSIONS.rolesView], [{ path: 'roles', lazy: page(() => import('@/modules/users/pages/AdminRolesPage'), (m) => m.AdminRolesPage) }]),
      guarded([PERMISSIONS.settingsView], [{ path: 'home', lazy: page(() => import('@/modules/home/pages/AdminHomePage'), (m) => m.AdminHomePage) }]),
      guarded([PERMISSIONS.settingsView], [{ path: 'announcement', lazy: page(() => import('@/modules/announcement/pages/AdminAnnouncementPage'), (m) => m.AdminAnnouncementPage) }]),
      guarded([PERMISSIONS.feedbackView], [{ path: 'feedback', lazy: page(() => import('@/modules/announcement/pages/AdminFeedbackPage'), (m) => m.AdminFeedbackPage) }]),
      guarded(
        [PERMISSIONS.notificationsSend],
        [{ path: 'notifications', lazy: page(() => import('@/modules/notifications/pages/AdminNotificationsPage'), (m) => m.AdminNotificationsPage) }],
      ),
      guarded([PERMISSIONS.settingsView], [{ path: 'settings', lazy: page(() => import('@/modules/platform/pages/AdminSettingsPage'), (m) => m.AdminSettingsPage) }]),
      guarded([PERMISSIONS.languagesManage], [{ path: 'languages', lazy: page(() => import('@/modules/platform/pages/AdminLanguagesPage'), (m) => m.AdminLanguagesPage) }]),
      { path: '*', element: <NotFoundScreen /> },
    ],
  },
];
