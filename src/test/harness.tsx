import { QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { Suspense } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

import { AppProviders } from '@/app/providers/AppProviders';
import { routes } from '@/app/router/routes';
import { APP_LANGUAGES, fallbackLanguages } from '@/i18n/languages';
import type { AuthResponse, CurrentUser } from '@/modules/authentication';
import { PERMISSIONS } from '@/modules/authentication';
import type { ContentLanguage, PublicSettings } from '@/modules/platform/types/platform.types';
import type { AdminStation, StationCategory, StationSummary } from '@/modules/stations/types/station.types';
import { httpClient } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

export const REFRESH_TOKEN_KEY = 'fadaa-iqraa.refresh-token';

export function ok<T>(data: T) {
  return { success: true, message: null, data };
}

export function fail(code: string, message: string, errors: Record<string, string[]> | null = null, errorCodes: Record<string, string[]> | null = null) {
  return { success: false, code, message, errors, errorCodes, traceId: 'trace-0001' };
}

export function paged<T>(items: T[], totalCount = items.length, page = 1, pageSize = 20): PagedResult<T> {
  const totalPages = Math.ceil(totalCount / pageSize);

  return { items, page, pageSize, totalCount, totalPages, hasPreviousPage: page > 1, hasNextPage: page < totalPages };
}

function user(overrides: Partial<CurrentUser>): CurrentUser {
  return {
    id: 'user-1',
    email: 'member@example.test',
    fullName: 'عضو اختبار',
    phoneNumber: null,
    country: null,
    avatarUrl: null,
    preferredLanguageCode: 'ar',
    createdAt: '2026-01-01T00:00:00Z',
    lastLoginAt: null,
    hasPassword: true,
    roles: ['Member'],
    permissions: [],
    ...overrides,
  };
}

export const users = {
  member: user({}),
  superAdmin: user({ id: 'user-admin', email: 'admin@example.test', fullName: 'مدير الاختبار', roles: ['SuperAdmin'], permissions: Object.values(PERMISSIONS) }),
  stationViewer: user({
    id: 'user-viewer',
    email: 'viewer@example.test',
    fullName: 'مشاهد المحطات',
    roles: ['ContentManager'],
    permissions: [PERMISSIONS.dashboardView, PERMISSIONS.stationsView, PERMISSIONS.contentView],
  }),
  specialist: user({
    id: 'user-specialist',
    email: 'specialist@example.test',
    fullName: 'مختص الاختبار',
    roles: ['Specialist'],
    permissions: [PERMISSIONS.questionsView, PERMISSIONS.questionsAnswer],
  }),
};

export function authResponse(currentUser: CurrentUser, suffix = '1'): AuthResponse {
  return {
    accessToken: `access-${suffix}`,
    accessTokenExpiresAt: '2030-01-01T00:00:00Z',
    refreshToken: `refresh-${suffix}`,
    refreshTokenExpiresAt: '2030-02-01T00:00:00Z',
    tokenType: 'Bearer',
    user: currentUser,
  };
}

/** The language a request of the interface asks for, read the way the API reads it. */
export function requestLanguage(config: { headers?: unknown }): string {
  const headers = config.headers as { get?: (name: string) => unknown } | undefined;
  const value = typeof headers?.get === 'function' ? headers.get('Accept-Language') : undefined;

  return typeof value === 'string' && value !== '' ? value.toLowerCase() : 'ar';
}

/**
 * The fallback of the API for one text: the requested language, then the languages it falls back to, ending at the
 * Arabic source. `fallbackLanguages` is the interface's copy of the server's chain, so the fixtures answer the way
 * the server does.
 */
export function resolveText(arabic: string, translations: Record<string, string | null | undefined>, language: string): string {
  for (const code of [language, ...fallbackLanguages(language).map((item) => item.toLowerCase())]) {
    const text = code === 'ar' ? arabic : translations[code];

    if (text) {
      return text;
    }
  }

  return arabic;
}

interface CategorySeed {
  id: string;
  slug: string;
  nameAr: string;
  names: Record<string, string>;
  displayOrder: number;
  stationCount: number;
}

const categorySeeds: CategorySeed[] = [
  { id: 'cat-priority', slug: 'priority', nameAr: 'محطات الأولوية', names: { en: 'Priority Stations', fr: 'Chaînes prioritaires' }, displayOrder: 1, stationCount: 2 },
  { id: 'cat-complementary', slug: 'complementary', nameAr: 'المحطات المكملة', names: { en: 'Complementary Stations' }, displayOrder: 2, stationCount: 1 },
];

/** The station categories as the API returns them for one request language. */
export function categoriesFor(language: string): StationCategory[] {
  return categorySeeds.map((seed) => ({
    id: seed.id,
    name: resolveText(seed.nameAr, seed.names, language),
    nameAr: seed.nameAr,
    nameEn: seed.names.en ?? null,
    slug: seed.slug,
    description: null,
    imageUrl: null,
    displayOrder: seed.displayOrder,
    isActive: true,
    stationCount: seed.stationCount,
    translations: Object.entries(seed.names).map(([languageCode, name]) => ({ languageCode, name, description: null })),
  }));
}

export const categories: StationCategory[] = categoriesFor('ar');

/** The name of a station category for one request language. */
export function categoryName(categoryId: string, language: string): string {
  return categoriesFor(language).find((category) => category.id === categoryId)?.name ?? '';
}

interface StationSeed {
  number: number;
  slug: string;
  nameAr: string;
  names: Record<string, string>;
  categoryId: string;
  categorySlug: string;
}

/** Only the second station has a French name: the others show how a missing translation falls back. */
const stationSeeds: StationSeed[] = [
  { number: 1, slug: 'fadaa-iqraa-main', nameAr: 'فضاء إقرأ الخيرية الرئيسية', names: { en: 'Fadaa Iqraa Main Channel' }, categoryId: 'cat-priority', categorySlug: 'priority' },
  { number: 2, slug: 'quran-kareem', nameAr: 'إقرأ للقرآن الكريم', names: { en: 'Iqraa Quran Kareem', fr: 'Iqraa Saint Coran' }, categoryId: 'cat-priority', categorySlug: 'priority' },
  { number: 31, slug: 'history', nameAr: 'إقرأ للتاريخ', names: { en: 'Iqraa History' }, categoryId: 'cat-complementary', categorySlug: 'complementary' },
];

const SPECIALIZATION_AR = 'اختصاص المحطة';
const SPECIALIZATIONS: Record<string, string> = { en: 'Station focus' };

/** The public station list as the API returns it for one request language. */
export function stationsFor(language: string): StationSummary[] {
  return stationSeeds.map((seed) => ({
    id: `station-${seed.number}`,
    number: seed.number,
    slug: seed.slug,
    name: resolveText(seed.nameAr, seed.names, language),
    specialization: resolveText(SPECIALIZATION_AR, SPECIALIZATIONS, language),
    nameAr: seed.nameAr,
    nameEn: seed.names.en ?? null,
    specializationAr: SPECIALIZATION_AR,
    specializationEn: SPECIALIZATIONS.en ?? null,
    logoUrl: null,
    coverImageUrl: null,
    status: 'Planned',
    hasLiveStream: false,
    categoryId: seed.categoryId,
    categorySlug: seed.categorySlug,
    displayOrder: seed.number,
    parentStationId: null,
    parentSlug: null,
    subchannelCount: 0,
    followersCount: 0,
  }));
}

export const stations: StationSummary[] = stationsFor('ar');

/** A station as the dashboard stores it: the Arabic source and one translation per other language. */
export function adminStation(source: StationSummary, overrides: Partial<AdminStation> = {}): AdminStation {
  const seed = stationSeeds.find((item) => item.slug === source.slug);

  return {
    id: source.id,
    number: source.number,
    slug: source.slug,
    name: source.nameAr,
    specialization: source.specializationAr,
    nameAr: source.nameAr,
    nameEn: source.nameEn,
    specializationAr: source.specializationAr,
    specializationEn: source.specializationEn,
    descriptionAr: null,
    descriptionEn: null,
    logoUrl: null,
    coverImageUrl: null,
    liveStreamUrl: null,
    status: source.status,
    isVisible: true,
    categoryId: source.categoryId,
    categoryName: categoryName(source.categoryId, 'ar'),
    categoryNameAr: categoryName(source.categoryId, 'ar'),
    displayOrder: source.displayOrder,
    contentCount: 0,
    parentStationId: null,
    parentName: null,
    parentNameAr: null,
    subchannelCount: 0,
    links: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: null,
    translations: Object.entries(seed?.names ?? {}).map(([languageCode, name]) => ({
      languageCode,
      name,
      specialization: SPECIALIZATIONS[languageCode] ?? null,
      description: null,
    })),
    ...overrides,
  };
}

/** A dashboard station with the fields the API resolves per request: its name, focus and category name. */
export function localizeAdminStation(row: AdminStation, language: string): AdminStation {
  const texts = (field: 'name' | 'specialization') => Object.fromEntries(row.translations.map((translation) => [translation.languageCode, translation[field]]));

  return {
    ...row,
    name: resolveText(row.nameAr, texts('name'), language),
    specialization: resolveText(row.specializationAr, texts('specialization'), language),
    categoryName: categoryName(row.categoryId, language),
  };
}

/** Every interface language, active, the way a freshly seeded server reports them. */
export const serverLanguages: ContentLanguage[] = APP_LANGUAGES.map((language, index) => ({
  id: `lang-${language.backendCode}`,
  code: language.backendCode,
  name: language.name,
  nativeName: language.nativeName,
  isRightToLeft: language.dir === 'rtl',
  isActive: true,
  isDefault: language.code === 'ar',
  displayOrder: index + 1,
}));

const SETTING_VALUES: Record<string, string> = {
  'platform.name.ar': 'فضاء إقرأ الخيرية',
  'platform.slogan.ar': 'من مكة المكرمة إلى كل بيت في العالم',
};

/** The public settings as the API returns them for one request language. */
export function publicSettingsFor(language: string, languages: ContentLanguage[] = serverLanguages): PublicSettings {
  return {
    values: SETTING_VALUES,
    localized: { 'platform.name': SETTING_VALUES['platform.name.ar'] ?? null, 'platform.slogan': SETTING_VALUES['platform.slogan.ar'] ?? null },
    languageCode: language,
    defaultLanguage: languages[0] as ContentLanguage,
    supportedLanguages: languages,
  };
}

export const publicSettings: PublicSettings = publicSettingsFor('ar');

export function createApiMock(): MockAdapter {
  const mock = new MockAdapter(httpClient);

  mock.onGet('/settings').reply((config) => [200, ok(publicSettingsFor(requestLanguage(config)))]);
  mock.onGet('/categories/stations').reply((config) => [200, ok(categoriesFor(requestLanguage(config)))]);
  // A server without Google or Apple credentials, and a member who saved nothing: what most tests start from.
  mock.onGet('/auth/external/options').reply(200, ok({ providers: [] }));
  mock.onGet('/me/library/state').reply(200, ok({ content: [], podcasts: [], episodes: [], stations: [], following: [], favoritesLimit: 2000 }));
  // A member without notifications or reminders: the bell of the header asks on every page once someone is signed in.
  mock.onGet('/me/notifications/summary').reply(200, ok({ unread: 0, latest: [] }));
  mock.onGet('/me/reminders').reply(200, ok([]));
  // No video is being converted: the dashboard asks on every page, and only a test about conversion answers otherwise.
  mock.onGet('/admin/media/processing').reply(200, ok({ enabled: true, processing: 0, failed: 0, items: [] }));

  return mock;
}

export function finishApiMock(mock: MockAdapter): void {
  mock.onAny().reply(404, fail('not_found', 'The requested resource was not found.'));
}

export function signInAs(mock: MockAdapter, currentUser: CurrentUser): void {
  window.sessionStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-0');
  mock.onPost('/auth/refresh').reply(200, ok(authResponse(currentUser)));
}

/** The cache of a test: nothing is retried and nothing counts as fresh unless a query says so itself. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: 0, refetchOnWindowFocus: false }, mutations: { retry: false } },
  });
}

/** Renders the application at `path`; `queryClient` is for a test that fills the cache before the first render. */
export function renderApp(path: string, queryClient: QueryClient = createTestQueryClient()) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });

  const view = render(
    <Suspense fallback={<p>loading</p>}>
      <AppProviders queryClient={queryClient}>
        <RouterProvider router={router} />
      </AppProviders>
    </Suspense>,
  );

  return { ...view, router, queryClient, user: userEvent.setup() };
}
