import type MockAdapter from 'axios-mock-adapter';

import type { HomeData, HomeLayout, HomeLayoutEntry, HomeSectionView } from '@/modules/home/types/home.types';
import { HOME_SECTION_KEYS } from '@/modules/home/types/home.types';
import type { LibraryOverview, MemberPreferences, Playlist, Recommendation } from '@/modules/member/types/member.types';
import type { MemberNotification, NotificationStatus } from '@/modules/notifications/types/notification.types';
import type { PublicSettings } from '@/modules/platform/types/platform.types';
import type { SearchResult } from '@/modules/search/types/search.types';

import { ok, paged, publicSettingsFor, requestLanguage, stations } from './harness';
import { contentSummary } from './seriesApi';

export function searchResult(overrides: Partial<SearchResult> = {}): SearchResult {
  return { query: 'القمر', content: paged([], 0, 1, 12), stations: [], courses: [], questions: [], podcasts: [], episodes: [], ...overrides };
}

export function playlist(id: string, name: string, overrides: Partial<Playlist> = {}): Playlist {
  return { id, name, itemCount: 0, covers: [], contains: null, createdAt: '2026-12-20T10:00:00Z', updatedAt: '2026-12-20T10:00:00Z', ...overrides };
}

export function libraryOverview(overrides: Partial<LibraryOverview> = {}): LibraryOverview {
  return {
    counts: { favorites: 0, watchLater: 0, history: 0, inProgress: 0, following: 0, people: 0, series: 0, playlists: 0 },
    continueWatching: [],
    watchLater: [],
    favorites: [],
    playlists: [],
    ...overrides,
  };
}

export function preferences(overrides: Partial<MemberPreferences> = {}): MemberPreferences {
  return {
    recommendations: { languages: [], categoryIds: [], useHistory: true },
    notifications: { channels: true, people: true, series: true, reminders: true, allLive: false, documentaries: false, announcements: true, applications: true, email: false },
    emailAvailable: false,
    maxLanguages: 12,
    maxInterests: 20,
    ...overrides,
  };
}

export function recommendation(id: string, title: string, reason: string, subject: string | null = null): Recommendation {
  return { content: contentSummary(id, title), reason, subject };
}

export function notification(id: string, overrides: Partial<MemberNotification> = {}): MemberNotification {
  return {
    id,
    kind: 'ChannelContent',
    subject: `مادة ${id}`,
    detail: 'إقرأ للقرآن الكريم',
    link: `/content/${id}`,
    createdAt: '2026-12-30T10:00:00Z',
    isRead: false,
    ...overrides,
  };
}

export function notificationStatus(overrides: Partial<NotificationStatus> = {}): NotificationStatus {
  return { workerEnabled: true, emailConfigured: false, sentLastDay: 0, waitingJobs: 0, failedJobs: 0, announcements: [], ...overrides };
}

export function sectionEntry(id: string, title: string, overrides: Partial<HomeSectionView> = {}): HomeLayoutEntry & { kind: 'section' } {
  return { kind: 'section', section: { id, title, style: 'Standard', kind: 'Content', personal: false, moreUrl: null, content: [], broadcasts: [], podcasts: [], episodes: [], ...overrides } };
}

export function homeLayout(entries: HomeLayoutEntry[]): HomeLayout {
  return { entries, hasMore: false, nextOffset: entries.length };
}

export function homeData(layout: HomeLayout, overrides: Partial<HomeData> = {}): HomeData {
  return {
    settings: publicSettingsFor('ar'),
    stations,
    liveStations: [],
    featuredContent: [],
    latestContent: [],
    popularContent: [],
    academies: [],
    featuredCourses: [],
    banners: [],
    sections: [...HOME_SECTION_KEYS],
    layout,
    ...overrides,
  };
}

/**
 * Answers the settings request with the themed pages that have something to show, the way the API names them. It
 * takes the place of the answer every test starts with.
 */
export function mockActiveHubs(mock: MockAdapter, hubs: string[], season: PublicSettings['season'] = null): void {
  mock.onGet('/settings').reply((config) => [200, ok({ ...publicSettingsFor(requestLanguage(config)), hubs, season })]);
}
