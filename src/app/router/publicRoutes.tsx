import type { RouteObject } from 'react-router-dom';

import { AuthLayout } from '@/layouts/AuthLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { GuestOnly, RequireAuth } from '@/modules/authentication';
import { HomePage } from '@/modules/home/pages/HomePage';
import { RouteErrorScreen } from '@/shared/components/ErrorBoundary';
import { SplashScreen } from '@/shared/components/SplashScreen';
import { NotFoundScreen } from '@/shared/components/StatusScreen';

import { page } from './lazyRoute';
import type { LazyRoute } from './lazyRoute';

function stationShortcut(stationNumber: number): LazyRoute {
  return async () => {
    const { StationShortcutPage } = await import('@/modules/stations/pages/StationDetailsPage');
    return { element: <StationShortcutPage stationNumber={stationNumber} /> };
  };
}

const memberRoutes: RouteObject[] = [
  { path: '/account', lazy: page(() => import('@/modules/authentication/pages/AccountPage'), (m) => m.AccountPage) },
  { path: '/account/courses', lazy: page(() => import('@/modules/courses/pages/MyCoursesPage'), (m) => m.MyCoursesPage) },
  { path: '/account/questions', lazy: page(() => import('@/modules/questions/pages/MyQuestionsPage'), (m) => m.MyQuestionsPage) },
  { path: '/account/favorites', lazy: page(() => import('@/modules/favorites/pages/LibraryPages'), (m) => m.FavoritesPage) },
  { path: '/account/following', lazy: page(() => import('@/modules/favorites/pages/LibraryPages'), (m) => m.FollowingPage) },
  { path: '/questions/ask', lazy: page(() => import('@/modules/questions/pages/AskQuestionPage'), (m) => m.AskQuestionPage) },
];

export const publicRoutes: RouteObject[] = [
  {
    element: <PublicLayout />,
    errorElement: <RouteErrorScreen />,
    hydrateFallbackElement: <SplashScreen />,
    children: [
      // The home page is where most visits start, so it ships with the application instead of in a second round of requests.
      { index: true, element: <HomePage /> },
      { path: '/stations', lazy: page(() => import('@/modules/stations/pages/StationsPage'), (m) => m.StationsPage) },
      { path: '/stations/:slug', lazy: page(() => import('@/modules/stations/pages/StationDetailsPage'), (m) => m.StationDetailsPage) },
      { path: '/quran', lazy: stationShortcut(2) },
      { path: '/sunnah', lazy: stationShortcut(5) },
      { path: '/children', lazy: stationShortcut(14) },
      { path: '/watch', lazy: page(() => import('@/modules/media/pages/MediaPages'), (m) => m.WatchPage) },
      { path: '/listen', lazy: page(() => import('@/modules/media/pages/MediaPages'), (m) => m.ListenPage) },
      { path: '/live', lazy: page(() => import('@/modules/media/pages/MediaPages'), (m) => m.LivePage) },
      { path: '/live/:slug', lazy: page(() => import('@/modules/live/pages/BroadcastPage'), (m) => m.BroadcastPage) },
      { path: '/podcasts', lazy: page(() => import('@/modules/podcasts/pages/PodcastPages'), (m) => m.PodcastsPage) },
      { path: '/podcasts/:slug', lazy: page(() => import('@/modules/podcasts/pages/PodcastPages'), (m) => m.PodcastDetailsPage) },
      { path: '/episodes/:slug', lazy: page(() => import('@/modules/podcasts/pages/PodcastPages'), (m) => m.EpisodePage) },
      { path: '/library', lazy: page(() => import('@/modules/library/pages/LibraryPage'), (m) => m.LibraryPage) },
      { path: '/events', lazy: page(() => import('@/modules/content/pages/EventsPage'), (m) => m.EventsPage) },
      { path: '/content/:slug', lazy: page(() => import('@/modules/content/pages/ContentDetailsPage'), (m) => m.ContentDetailsPage) },
      { path: '/academies', lazy: page(() => import('@/modules/academies/pages/AcademyPages'), (m) => m.AcademiesPage) },
      { path: '/academies/:slug', lazy: page(() => import('@/modules/academies/pages/AcademyPages'), (m) => m.AcademyDetailsPage) },
      { path: '/learn', lazy: page(() => import('@/modules/courses/pages/LearnPage'), (m) => m.LearnPage) },
      { path: '/courses/:slug', lazy: page(() => import('@/modules/courses/pages/CourseDetailsPage'), (m) => m.CourseDetailsPage) },
      { path: '/courses/:slug/lessons/:lessonId', lazy: page(() => import('@/modules/courses/pages/LessonPage'), (m) => m.LessonPage) },
      { path: '/questions', lazy: page(() => import('@/modules/questions/pages/QuestionPages'), (m) => m.QuestionsPage) },
      { path: '/questions/:id', lazy: page(() => import('@/modules/questions/pages/QuestionPages'), (m) => m.QuestionDetailsPage) },
      { path: '/search', lazy: page(() => import('@/modules/search/pages/SearchPage'), (m) => m.SearchPage) },
      { element: <RequireAuth />, children: memberRoutes },
      { path: '*', element: <NotFoundScreen /> },
    ],
  },
  {
    element: (
      <GuestOnly>
        <AuthLayout />
      </GuestOnly>
    ),
    errorElement: <RouteErrorScreen />,
    hydrateFallbackElement: <SplashScreen />,
    children: [
      { path: '/login', lazy: page(() => import('@/modules/authentication/pages/LoginPage'), (m) => m.LoginPage) },
      { path: '/register', lazy: page(() => import('@/modules/authentication/pages/RegisterPage'), (m) => m.RegisterPage) },
    ],
  },
];
