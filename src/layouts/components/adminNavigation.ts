import {
  BellRing,
  BookOpenText,
  ChartColumn,
  CircleHelp,
  Clapperboard,
  ClipboardCheck,
  ClipboardList,
  FolderTree,
  Globe2,
  GraduationCap,
  History,
  Images,
  LayoutTemplate,
  Languages,
  LayoutDashboard,
  LibraryBig,
  ListMusic,
  ListTree,
  ListVideo,
  Megaphone,
  MessageSquareText,
  MonitorPlay,
  Podcast,
  Radio,
  Settings,
  ShieldCheck,
  Sparkles,
  Tags,
  TvMinimal,
  UserRoundCheck,
  Users,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { PERMISSIONS } from '@/modules/authentication';
import type { PermissionCode } from '@/modules/authentication';

export type AdminNavKey =
  | 'dashboard'
  | 'analytics'
  | 'activity'
  | 'stations'
  | 'stationCategories'
  | 'content'
  | 'editorial'
  | 'series'
  | 'library'
  | 'media'
  | 'podcasts'
  | 'podcastCategories'
  | 'live'
  | 'assistant'
  | 'home'
  | 'announcement'
  | 'feedback'
  | 'notifications'
  | 'contentCategories'
  | 'academies'
  | 'courses'
  | 'lessons'
  | 'enrollments'
  | 'questions'
  | 'questionCategories'
  | 'countries'
  | 'people'
  | 'representatives'
  | 'users'
  | 'roles'
  | 'settings'
  | 'languages';

export type AdminNavGroupKey = 'overview' | 'broadcast' | 'directory' | 'learning' | 'community' | 'administration';

export interface AdminNavEntry {
  key: AdminNavKey;
  to: string;
  icon: LucideIcon;
  anyOf: readonly PermissionCode[];
}

export interface AdminNavGroup {
  group: AdminNavGroupKey;
  items: readonly AdminNavEntry[];
}

export const ADMIN_HOME_PATH = '/admin';

export const ADMIN_NAVIGATION: readonly AdminNavGroup[] = [
  {
    group: 'overview',
    items: [
      { key: 'dashboard', to: ADMIN_HOME_PATH, icon: LayoutDashboard, anyOf: [PERMISSIONS.dashboardView] },
      { key: 'analytics', to: '/admin/analytics', icon: ChartColumn, anyOf: [PERMISSIONS.dashboardView] },
      { key: 'activity', to: '/admin/activity', icon: History, anyOf: [PERMISSIONS.dashboardActivity] },
    ],
  },
  {
    group: 'broadcast',
    items: [
      { key: 'stations', to: '/admin/stations', icon: TvMinimal, anyOf: [PERMISSIONS.stationsView] },
      { key: 'stationCategories', to: '/admin/station-categories', icon: FolderTree, anyOf: [PERMISSIONS.categoriesView] },
      { key: 'content', to: '/admin/content', icon: Clapperboard, anyOf: [PERMISSIONS.contentView] },
      { key: 'editorial', to: '/admin/editorial', icon: ClipboardCheck, anyOf: [PERMISSIONS.contentView] },
      { key: 'series', to: '/admin/series', icon: MonitorPlay, anyOf: [PERMISSIONS.contentView] },
      { key: 'library', to: '/admin/library', icon: LibraryBig, anyOf: [PERMISSIONS.contentView] },
      { key: 'contentCategories', to: '/admin/content-categories', icon: Tags, anyOf: [PERMISSIONS.categoriesView] },
      { key: 'media', to: '/admin/media', icon: Images, anyOf: [PERMISSIONS.mediaView] },
      { key: 'podcasts', to: '/admin/podcasts', icon: Podcast, anyOf: [PERMISSIONS.podcastsView] },
      { key: 'podcastCategories', to: '/admin/podcast-categories', icon: ListMusic, anyOf: [PERMISSIONS.podcastsView] },
      { key: 'live', to: '/admin/live', icon: Radio, anyOf: [PERMISSIONS.liveView] },
    ],
  },
  {
    group: 'directory',
    items: [
      { key: 'countries', to: '/admin/countries', icon: Globe2, anyOf: [PERMISSIONS.countriesView] },
      { key: 'people', to: '/admin/people', icon: UsersRound, anyOf: [PERMISSIONS.peopleView] },
      { key: 'representatives', to: '/admin/representatives', icon: UserRoundCheck, anyOf: [PERMISSIONS.representativesView] },
    ],
  },
  {
    group: 'learning',
    items: [
      { key: 'academies', to: '/admin/academies', icon: GraduationCap, anyOf: [PERMISSIONS.academiesView] },
      { key: 'courses', to: '/admin/courses', icon: BookOpenText, anyOf: [PERMISSIONS.coursesView] },
      { key: 'lessons', to: '/admin/lessons', icon: ListVideo, anyOf: [PERMISSIONS.coursesView] },
      { key: 'enrollments', to: '/admin/enrollments', icon: ClipboardList, anyOf: [PERMISSIONS.enrollmentsView] },
    ],
  },
  {
    group: 'community',
    items: [
      { key: 'questions', to: '/admin/questions', icon: CircleHelp, anyOf: [PERMISSIONS.questionsView] },
      { key: 'questionCategories', to: '/admin/question-categories', icon: ListTree, anyOf: [PERMISSIONS.categoriesView] },
      { key: 'assistant', to: '/admin/assistant', icon: Sparkles, anyOf: [PERMISSIONS.assistantView] },
      { key: 'feedback', to: '/admin/feedback', icon: MessageSquareText, anyOf: [PERMISSIONS.feedbackView] },
      { key: 'notifications', to: '/admin/notifications', icon: BellRing, anyOf: [PERMISSIONS.notificationsSend] },
    ],
  },
  {
    group: 'administration',
    items: [
      { key: 'users', to: '/admin/users', icon: Users, anyOf: [PERMISSIONS.usersView] },
      { key: 'roles', to: '/admin/roles', icon: ShieldCheck, anyOf: [PERMISSIONS.rolesView] },
      { key: 'home', to: '/admin/home', icon: LayoutTemplate, anyOf: [PERMISSIONS.settingsView] },
      { key: 'announcement', to: '/admin/announcement', icon: Megaphone, anyOf: [PERMISSIONS.settingsView] },
      { key: 'settings', to: '/admin/settings', icon: Settings, anyOf: [PERMISSIONS.settingsView] },
      { key: 'languages', to: '/admin/languages', icon: Languages, anyOf: [PERMISSIONS.languagesManage] },
    ],
  },
];

export function permittedNavigation(hasAny: (codes: readonly string[]) => boolean): AdminNavGroup[] {
  return ADMIN_NAVIGATION.map((group) => ({ group: group.group, items: group.items.filter((item) => hasAny(item.anyOf)) })).filter(
    (group) => group.items.length > 0,
  );
}

export function firstPermittedPath(hasAny: (codes: readonly string[]) => boolean): string | null {
  return permittedNavigation(hasAny)[0]?.items[0]?.to ?? null;
}

export function isNavEntryActive(entry: AdminNavEntry, pathname: string): boolean {
  if (entry.to === ADMIN_HOME_PATH) {
    return pathname === ADMIN_HOME_PATH || pathname === `${ADMIN_HOME_PATH}/`;
  }

  return pathname === entry.to || pathname.startsWith(`${entry.to}/`);
}

export function findActiveEntry(pathname: string): AdminNavEntry | undefined {
  return ADMIN_NAVIGATION.flatMap((group) => group.items).find((entry) => isNavEntryActive(entry, pathname));
}
