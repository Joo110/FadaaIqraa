import { screen, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { primeFirstPaint } from '@/app/firstPaint';
import type { Announcement } from '@/modules/announcement/types/announcement.types';
import type { ContentSummary } from '@/modules/content';
import { createApiMock, createTestQueryClient, finishApiMock, ok, paged, publicSettings, renderApp, stations } from '@/test/harness';
import { mockPublicStations } from '@/test/stationApi';

import { HERO_MEMORY_KEY } from './services/heroMemory';
import { HOME_SECTION_KEYS } from './types/home.types';
import type { HeroBanner, HomeData } from './types/home.types';

const BAR: Announcement = { id: 'announcement-1', revision: 1, text: 'فضاء إقرأ في مرحلته التجريبية', showBadge: true, showFeedback: true, isDismissible: true };

function summary(id: string, title: string): ContentSummary {
  return {
    id,
    slug: id,
    title,
    summary: null,
    type: 'Video',
    thumbnailUrl: null,
    authorName: null,
    durationSeconds: null,
    languageCode: 'ar',
    stationId: 'station-2',
    stationSlug: 'quran-kareem',
    stationName: 'إقرأ للقرآن الكريم',
    stationNameAr: 'إقرأ للقرآن الكريم',
    stationNameEn: null,
    categoryId: null,
    categoryName: null,
    categoryNameAr: null,
    categoryNameEn: null,
    ageGroup: null,
    isFeatured: false,
    startsAt: null,
    publishedAt: '2026-12-01T10:00:00Z',
    viewCount: 0,
    displayLanguageCode: 'ar',
  };
}

function banner(layout: HeroBanner['layout']): HeroBanner {
  return { id: 'banner-1', title: 'رحلة المصحف', description: null, imageUrl: 'https://cdn.example.test/banner.jpg', stationId: null, stationSlug: null, stationName: null, isLive: false, watchUrl: '/content/mushaf', moreUrl: null, layout };
}

function homeData(overrides: Partial<HomeData> = {}): HomeData {
  return {
    settings: publicSettings,
    stations,
    liveStations: [],
    featuredContent: [],
    latestContent: [],
    popularContent: [],
    academies: [],
    featuredCourses: [],
    banners: [banner('Cinematic')],
    sections: [...HOME_SECTION_KEYS],
    layout: {
      entries: [{ kind: 'section', section: { id: 'latest', title: 'أضيف حديثاً', style: 'Standard', kind: 'Content', personal: false, moreUrl: null, content: [summary('c-1', 'درس جديد')], broadcasts: [], podcasts: [], episodes: [] } }],
      hasMore: false,
      nextOffset: 1,
    },
    announcement: BAR,
    ...overrides,
  };
}

/** An answer that is still on its way when the page is drawn. */
function answerLater(mock: MockAdapter, data: HomeData, milliseconds = 60): void {
  mock.onGet('/home').reply(() => new Promise((resolve) => window.setTimeout(() => resolve([200, ok(data)]), milliseconds)));
}

describe('first screen of the home page', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/questions').reply(200, ok(paged([])));
    mockPublicStations(mock);
  });

  afterEach(() => {
    mock.restore();
    delete window.__fadaaIqraaHome;
    delete window.__fadaaIqraaFirstPaint;
  });

  it('is drawn complete at once when the home answer was there before the application: banners, announcement, no second request', async () => {
    const data = homeData();
    const queryClient = createTestQueryClient();

    window.__fadaaIqraaHome = { language: 'ar', data: Promise.resolve(data), value: data };
    window.__fadaaIqraaFirstPaint = Promise.resolve();
    await primeFirstPaint(queryClient);
    finishApiMock(mock);
    const { container } = renderApp('/', queryClient);

    // Nothing is waited for here: this is what the first render shows.
    const carousel = screen.getByRole('region', { name: 'أبرز ما في المنصة' });

    expect(within(carousel).getByRole('heading', { level: 1, name: 'رحلة المصحف' })).toBeInTheDocument();
    expect(within(screen.getByRole('complementary', { name: 'إعلان' })).getByText(BAR.text)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(container.querySelector('[data-hero-placeholder]')).toBeNull();

    expect(await screen.findByRole('region', { name: 'أضيف حديثاً' })).toBeInTheDocument();
    expect(mock.history.get.filter((request) => request.url === '/home' || request.url === '/announcement')).toHaveLength(0);
  });

  it('holds the room of a cinematic banner while the answer is on its way, in a browser that saw one last time', async () => {
    window.localStorage.setItem(HERO_MEMORY_KEY, 'Cinematic');
    answerLater(mock, homeData());
    finishApiMock(mock);
    const { container } = renderApp('/');

    const placeholder = container.querySelector('[data-hero-placeholder]');

    expect(placeholder).not.toBeNull();
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    // The hero of a site without banners is not shown for a moment and then taken away.
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();

    expect(await screen.findByRole('region', { name: 'أبرز ما في المنصة' })).toBeInTheDocument();
    expect(container.querySelector('[data-hero-placeholder]')).toBeNull();
  });

  it.each([null, 'none', 'Split', 'something else'])('shows the hero of the site itself while the answer is on its way when the last visit left %s', async (kept) => {
    if (kept !== null) {
      window.localStorage.setItem(HERO_MEMORY_KEY, kept);
    }

    answerLater(mock, homeData({ banners: [] }));
    finishApiMock(mock);
    const { container } = renderApp('/');

    expect(container.querySelector('[data-hero-placeholder]')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();

    await screen.findByRole('region', { name: 'أضيف حديثاً' });
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it.each([
    ['Cinematic', [banner('Cinematic')]],
    ['Split', [banner('Split')]],
    ['none', []],
  ] as const)('remembers what stood at the top for the next visit: %s', async (kind, banners) => {
    window.localStorage.setItem(HERO_MEMORY_KEY, kind === 'none' ? 'Cinematic' : 'none');
    mock.onGet('/home').reply(200, ok(homeData({ banners: [...banners] })));
    finishApiMock(mock);
    renderApp('/');

    await screen.findByRole('region', { name: 'أضيف حديثاً' });
    expect(window.localStorage.getItem(HERO_MEMORY_KEY)).toBe(kind);
  });
});
