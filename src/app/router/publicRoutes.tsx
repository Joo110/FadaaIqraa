import type { RouteObject } from 'react-router-dom';

import { loadTexts } from '@/i18n/config';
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
    const [{ StationShortcutPage }] = await Promise.all([import('@/modules/stations/pages/StationDetailsPage'), loadTexts(['stations', 'media', 'home'])]);
    return { element: <StationShortcutPage stationNumber={stationNumber} /> };
  };
}

const hubPages = () => import('@/modules/hubs/pages/HubPages');
const HUB_TEXTS = ['hubs', 'media', 'stations', 'directory', 'home'] as const;

const memberRoutes: RouteObject[] = [
  { path: '/account', lazy: page(() => import('@/modules/authentication/pages/AccountPage'), (m) => m.AccountPage, ['auth']) },
  { path: '/account/courses', lazy: page(() => import('@/modules/courses/pages/MyCoursesPage'), (m) => m.MyCoursesPage, ['academies']) },
  { path: '/account/questions', lazy: page(() => import('@/modules/questions/pages/MyQuestionsPage'), (m) => m.MyQuestionsPage, ['questions']) },
  { path: '/account/favorites', lazy: page(() => import('@/modules/favorites/pages/LibraryPages'), (m) => m.FavoritesPage, ['media', 'stations']) },
  { path: '/account/following', lazy: page(() => import('@/modules/favorites/pages/LibraryPages'), (m) => m.FollowingPage, ['media', 'stations']) },
  { path: '/account/watch-later', lazy: page(() => import('@/modules/favorites/pages/LibraryPages'), (m) => m.WatchLaterPage, ['media', 'stations']) },
  { path: '/account/history', lazy: page(() => import('@/modules/favorites/pages/LibraryPages'), (m) => m.WatchHistoryPage, ['media', 'stations']) },
  { path: '/account/library', lazy: page(() => import('@/modules/member/pages/MyLibraryPage'), (m) => m.MyLibraryPage, ['member', 'media', 'home']) },
  { path: '/account/playlists', lazy: page(() => import('@/modules/member/pages/PlaylistPages'), (m) => m.PlaylistsPage, ['member', 'media']) },
  { path: '/account/playlists/:id', lazy: page(() => import('@/modules/member/pages/PlaylistPages'), (m) => m.PlaylistPage, ['member', 'media']) },
  { path: '/account/recommendations', lazy: page(() => import('@/modules/member/pages/RecommendationsPage'), (m) => m.RecommendationsPage, ['member', 'media', 'home']) },
  { path: '/account/preferences', lazy: page(() => import('@/modules/member/pages/PreferencesPage'), (m) => m.PreferencesPage, ['member']) },
  { path: '/account/notifications', lazy: page(() => import('@/modules/notifications/pages/NotificationsPage'), (m) => m.NotificationsPage, ['member']) },
  { path: '/questions/ask', lazy: page(() => import('@/modules/questions/pages/AskQuestionPage'), (m) => m.AskQuestionPage, ['questions']) },
  { path: '/account/people', lazy: page(() => import('@/modules/people/pages/PeoplePages'), (m) => m.FollowedPeoplePage, ['directory', 'media', 'home']) },
  { path: '/account/representative', lazy: page(() => import('@/modules/representatives/pages/RepresentativeWorkspacePage'), (m) => m.RepresentativeWorkspacePage, ['directory']) },
  // A static address wins over `/representatives/:slug`, and the API never gives a profile the address "apply".
  { path: '/representatives/apply', lazy: page(() => import('@/modules/representatives/pages/ApplyRepresentativePage'), (m) => m.ApplyRepresentativePage, ['directory']) },
];

export const publicRoutes: RouteObject[] = [
  {
    element: <PublicLayout />,
    errorElement: <RouteErrorScreen />,
    hydrateFallbackElement: <SplashScreen />,
    children: [
      // The home page is where most visits start, so it ships with the application instead of in a second round of requests.
      { index: true, element: <HomePage /> },
      { path: '/stations', lazy: page(() => import('@/modules/stations/pages/StationsPage'), (m) => m.StationsPage, ['stations', 'media']) },
      { path: '/stations/:slug', lazy: page(() => import('@/modules/stations/pages/StationDetailsPage'), (m) => m.StationDetailsPage, ['stations', 'media', 'home']) },
      // The Quran page shows the surahs and the sections composed for it; while it has none, it opens the Quran channel.
      { path: '/quran', lazy: page(hubPages, (m) => m.QuranPage, HUB_TEXTS) },
      { path: '/quran/surah/:number', lazy: page(hubPages, (m) => m.SurahPage, HUB_TEXTS) },
      { path: '/knowledge', lazy: page(hubPages, (m) => m.KnowledgePage, HUB_TEXTS) },
      { path: '/hajj', lazy: page(hubPages, (m) => m.HajjPage, HUB_TEXTS) },
      { path: '/family', lazy: page(hubPages, (m) => m.FamilyPage, HUB_TEXTS) },
      { path: '/ramadan', lazy: page(hubPages, (m) => m.RamadanPage, HUB_TEXTS) },
      { path: '/sunnah', lazy: stationShortcut(5) },
      { path: '/children', lazy: stationShortcut(14) },
      { path: '/discover', lazy: page(() => import('@/modules/discover/pages/DiscoverPage'), (m) => m.DiscoverPage, ['media', 'home']) },
      { path: '/watch', lazy: page(() => import('@/modules/media/pages/MediaPages'), (m) => m.WatchPage, ['media', 'stations', 'home']) },
      { path: '/listen', lazy: page(() => import('@/modules/media/pages/MediaPages'), (m) => m.ListenPage, ['media', 'stations', 'home']) },
      { path: '/live', lazy: page(() => import('@/modules/media/pages/MediaPages'), (m) => m.LivePage, ['media', 'stations', 'home']) },
      { path: '/live/:slug', lazy: page(() => import('@/modules/live/pages/BroadcastPage'), (m) => m.BroadcastPage, ['media']) },
      { path: '/podcasts', lazy: page(() => import('@/modules/podcasts/pages/PodcastPages'), (m) => m.PodcastsPage, ['media', 'directory', 'home']) },
      { path: '/podcasts/:slug', lazy: page(() => import('@/modules/podcasts/pages/PodcastPages'), (m) => m.PodcastDetailsPage, ['media', 'directory', 'home']) },
      { path: '/episodes/:slug', lazy: page(() => import('@/modules/podcasts/pages/PodcastPages'), (m) => m.EpisodePage, ['media', 'directory', 'home']) },
      { path: '/library', lazy: page(() => import('@/modules/library/pages/LibraryPage'), (m) => m.LibraryPage, ['library', 'media', 'home']) },
      { path: '/events', lazy: page(() => import('@/modules/content/pages/EventsPage'), (m) => m.EventsPage, ['media']) },
      { path: '/content/:slug', lazy: page(() => import('@/modules/content/pages/ContentDetailsPage'), (m) => m.ContentDetailsPage, ['media', 'directory']) },
      { path: '/series', lazy: page(() => import('@/modules/series/pages/SeriesPages'), (m) => m.SeriesListPage, ['media', 'directory']) },
      { path: '/series/:slug', lazy: page(() => import('@/modules/series/pages/SeriesPages'), (m) => m.SeriesDetailsPage, ['media', 'directory']) },
      { path: '/academies', lazy: page(() => import('@/modules/academies/pages/AcademyPages'), (m) => m.AcademiesPage, ['academies']) },
      { path: '/academies/:slug', lazy: page(() => import('@/modules/academies/pages/AcademyPages'), (m) => m.AcademyDetailsPage, ['academies']) },
      { path: '/learn', lazy: page(() => import('@/modules/courses/pages/LearnPage'), (m) => m.LearnPage, ['academies']) },
      { path: '/courses/:slug', lazy: page(() => import('@/modules/courses/pages/CourseDetailsPage'), (m) => m.CourseDetailsPage, ['academies']) },
      { path: '/courses/:slug/lessons/:lessonId', lazy: page(() => import('@/modules/courses/pages/LessonPage'), (m) => m.LessonPage, ['academies']) },
      { path: '/questions', lazy: page(() => import('@/modules/questions/pages/QuestionPages'), (m) => m.QuestionsPage, ['questions']) },
      { path: '/questions/:id', lazy: page(() => import('@/modules/questions/pages/QuestionPages'), (m) => m.QuestionDetailsPage, ['questions']) },
      { path: '/countries', lazy: page(() => import('@/modules/countries/pages/CountriesPage'), (m) => m.CountriesPage, ['directory']) },
      { path: '/countries/:slug', lazy: page(() => import('@/modules/countries/pages/CountryPage'), (m) => m.CountryPage, ['directory', 'media', 'stations', 'academies', 'home']) },
      { path: '/scholars', lazy: page(() => import('@/modules/people/pages/PeoplePages'), (m) => m.PeoplePage, ['directory', 'media', 'home']) },
      { path: '/scholars/:slug', lazy: page(() => import('@/modules/people/pages/PeoplePages'), (m) => m.PersonPage, ['directory', 'media', 'home']) },
      { path: '/representatives', lazy: page(() => import('@/modules/representatives/pages/RepresentativePages'), (m) => m.RepresentativesPage, ['directory', 'media', 'home']) },
      { path: '/representatives/:slug', lazy: page(() => import('@/modules/representatives/pages/RepresentativePages'), (m) => m.RepresentativePage, ['directory', 'media', 'home']) },
      { path: '/search', lazy: page(() => import('@/modules/search/pages/SearchPage'), (m) => m.SearchPage, ['media', 'directory', 'stations', 'academies', 'questions', 'home']) },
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
      { path: '/login', lazy: page(() => import('@/modules/authentication/pages/LoginPage'), (m) => m.LoginPage, ['auth']) },
      { path: '/register', lazy: page(() => import('@/modules/authentication/pages/RegisterPage'), (m) => m.RegisterPage, ['auth']) },
    ],
  },
];
