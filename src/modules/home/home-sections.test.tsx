import { act, render, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AppProviders } from '@/app/providers/AppProviders';
import type { ContentSummary } from '@/modules/content';
import { createApiMock, fail, finishApiMock, ok, paged, publicSettings, renderApp, signInAs, stations, users } from '@/test/harness';
import { broadcast, episode, podcast } from '@/test/podcastApi';
import { mockPublicStations } from '@/test/stationApi';

import { HeroBanners } from './components/HeroBanners';
import { HOME_SECTION_KEYS } from './types/home.types';
import type { HeroBanner, HomeData, HomeLayout, HomeLayoutEntry, HomeSectionView } from './types/home.types';

function summary(id: string, title: string, overrides: Partial<ContentSummary> = {}): ContentSummary {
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
    ...overrides,
  };
}

function section(id: string, title: string, overrides: Partial<HomeSectionView> = {}): HomeLayoutEntry {
  return { kind: 'section', section: { id, title, style: 'Standard', kind: 'Content', personal: false, moreUrl: null, content: [], broadcasts: [], podcasts: [], episodes: [], ...overrides } };
}

const block = (key: string): HomeLayoutEntry => ({ kind: 'block', key });

function homeData(layout: HomeLayout, overrides: Partial<HomeData> = {}): HomeData {
  return {
    settings: publicSettings,
    stations,
    liveStations: [],
    featuredContent: [summary('featured-1', 'محتوى مميز')],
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

function titles(region: HTMLElement): (string | null)[] {
  return within(region)
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('heading').textContent);
}

describe('home page as one order of blocks and sections', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/questions').reply(200, ok(paged([])));
    mockPublicStations(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('draws the sections between the blocks in the order of the API, each with the cards of its style', async () => {
    mock.onGet('/home').reply(
      200,
      ok(
        homeData({
          entries: [
            section('trending', 'الرائج الآن', {
              style: 'Ranked',
              moreUrl: '/discover?sort=Popular',
              content: [summary('t-1', 'الأول مشاهدة', { viewCount: 1200 }), summary('t-2', 'الثاني مشاهدة', { languageCode: 'en', displayLanguageCode: 'en', durationSeconds: 754 })],
            }),
            block('content'),
            section('posters', 'وثائقيات', { style: 'Poster', moreUrl: 'https://elsewhere.example/all', content: [summary('d-1', 'وثائقي الحرمين', { type: 'Documentary' })] }),
            block('stations'),
          ],
          hasMore: false,
          nextOffset: 4,
        }),
      ),
    );
    finishApiMock(mock);
    renderApp('/');

    const trending = await screen.findByRole('region', { name: 'الرائج الآن' });
    const posters = screen.getByRole('region', { name: 'وثائقيات' });
    const showcase = screen.getByText('محتوى مميز');

    expect(titles(trending)).toEqual(['الأول مشاهدة', 'الثاني مشاهدة']);
    // A ranked list says the place of every card.
    expect(within(trending).getByText('المرتبة 1')).toHaveClass('sr-only');
    expect(within(trending).getByText('المرتبة 2')).toHaveClass('sr-only');
    // The figure itself is for the eye only; no label stands on an element that may not carry one.
    expect(within(trending).getByText('1', { selector: 'span' })).toHaveAttribute('aria-hidden', 'true');
    expect(trending.querySelector('span[aria-label]')).toBeNull();
    // The language of a card is named when it is not the language of the page, and so is its length.
    expect(within(trending).getByTitle('لغة المحتوى')).toHaveTextContent('en');
    expect(within(trending).getByText('12:34')).toBeInTheDocument();
    expect(within(trending).getByRole('link', { name: 'عرض الكل' })).toHaveAttribute('href', '/discover?sort=Popular');

    // Only a page of this site is offered as "view all".
    expect(within(posters).queryByRole('link', { name: 'عرض الكل' })).not.toBeInTheDocument();
    expect(within(posters).getByRole('link', { name: 'وثائقي الحرمين' })).toHaveAttribute('href', '/content/d-1');

    expect(trending.compareDocumentPosition(showcase) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(showcase.compareDocumentPosition(posters) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(posters.compareDocumentPosition(screen.getAllByText('إقرأ للقرآن الكريم').at(-1) as HTMLElement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Everything arrived with the page, so nothing more is asked for.
    expect(mock.history.get.some((request) => request.url === '/home/sections')).toBe(false);
    expect(mock.history.get.some((request) => request.url === '/me/home/sections')).toBe(false);
  });

  it('lists broadcasts, podcasts and episodes with their own cards', async () => {
    mock.onGet('/home').reply(
      200,
      ok(
        homeData({
          entries: [
            section('live', 'يبث الآن', { kind: 'Broadcast', moreUrl: '/live', broadcasts: [broadcast('b-1', { title: 'درس الفجر', slug: 'fajr-lesson', status: 'Live' })] }),
            section('shows', 'برامج البودكاست', { kind: 'Podcast', moreUrl: '/podcasts', podcasts: [podcast('p-1', { title: 'حوارات الإيمان', slug: 'iman-talks' })] }),
            section('episodes', 'أحدث الحلقات', { kind: 'Episode', episodes: [episode('e-1', { title: 'الحلقة الأولى', slug: 'episode-one' })] }),
          ],
          hasMore: false,
          nextOffset: 3,
        }),
      ),
    );
    finishApiMock(mock);
    renderApp('/');

    const live = await screen.findByRole('region', { name: 'يبث الآن' });

    expect(within(live).getByRole('link', { name: 'درس الفجر' })).toHaveAttribute('href', '/live/fajr-lesson');
    expect(within(live).getByRole('link', { name: 'عرض الكل' })).toHaveAttribute('href', '/live');
    expect(within(screen.getByRole('region', { name: 'برامج البودكاست' })).getByRole('link', { name: 'حوارات الإيمان' })).toHaveAttribute('href', '/podcasts/iman-talks');
    expect(within(screen.getByRole('region', { name: 'أحدث الحلقات' })).getByRole('link', { name: 'الحلقة الأولى' })).toHaveAttribute('href', '/episodes/episode-one');
  });

  it('asks for the next part of the page from where the first one stopped, until there is no more', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ entries: [section('first', 'القسم الأول', { content: [summary('a-1', 'عنصر أول')] })], hasMore: true, nextOffset: 4 })));
    mock.onGet('/home/sections').reply((config) => {
      const offset = Number((config.params as { offset: number }).offset);

      return offset === 4
        ? [200, ok({ entries: [section('second', 'القسم الثاني', { content: [summary('b-1', 'عنصر ثان')] })], hasMore: true, nextOffset: 10 })]
        : [200, ok({ entries: [section('third', 'القسم الثالث', { content: [summary('c-1', 'عنصر ثالث')] }), section('hollow', 'قسم بلا عناصر')], hasMore: false, nextOffset: 16 })];
    });
    finishApiMock(mock);
    renderApp('/');

    expect(await screen.findByRole('region', { name: 'القسم الأول' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'القسم الثاني' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'القسم الثالث' })).toBeInTheDocument();

    expect(mock.history.get.filter((request) => request.url === '/home/sections').map((request) => (request.params as { offset: number }).offset)).toEqual([4, 10]);
    // A section that arrived with nothing in it draws nothing.
    expect(screen.queryByText('قسم بلا عناصر')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'عرض أقسام أخرى' })).not.toBeInTheDocument();
  });

  it('says so when the next part cannot be fetched, and tries again on request', async () => {
    let refuse = true;

    mock.onGet('/home').reply(200, ok(homeData({ entries: [section('first', 'القسم الأول', { content: [summary('a-1', 'عنصر أول')] })], hasMore: true, nextOffset: 4 })));
    mock.onGet('/home/sections').reply(() => {
      if (refuse) {
        return [500, fail('server_error', 'An unexpected error occurred.')];
      }

      return [200, ok({ entries: [section('second', 'القسم الثاني', { content: [summary('b-1', 'عنصر ثان')] })], hasMore: false, nextOffset: 10 })];
    });
    finishApiMock(mock);
    const { user } = renderApp('/');

    await screen.findByRole('region', { name: 'القسم الأول' });
    const retry = await screen.findByRole('button', { name: 'إعادة المحاولة' });

    // The part that is there stays, and the failure is not repeated by itself.
    expect(screen.getByRole('region', { name: 'القسم الأول' })).toBeInTheDocument();
    expect(mock.history.get.filter((request) => request.url === '/home/sections')).toHaveLength(1);

    refuse = false;
    await user.click(retry);

    expect(await screen.findByRole('region', { name: 'القسم الثاني' })).toBeInTheDocument();
  });

  it('leaves the personal sections out for a visitor without asking for them', async () => {
    mock.onGet('/home').reply(
      200,
      ok(homeData({ entries: [section('mine', 'مفضلتي', { personal: true }), section('all', 'للجميع', { content: [summary('a-1', 'عنصر عام')] })], hasMore: false, nextOffset: 2 })),
    );
    finishApiMock(mock);
    renderApp('/');

    await screen.findByRole('region', { name: 'للجميع' });

    expect(screen.queryByRole('region', { name: 'مفضلتي' })).not.toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/me/home/sections')).toBe(false);
  });

  it('fills the personal sections for a member, in the place the page gives them', async () => {
    signInAs(mock, users.member);
    mock.onGet('/home').reply(
      200,
      ok(
        homeData({
          entries: [section('mine', 'مفضلتي', { personal: true }), section('later', 'المشاهدة لاحقاً', { personal: true }), section('all', 'للجميع', { content: [summary('a-1', 'عنصر عام')] })],
          hasMore: false,
          nextOffset: 3,
        }),
      ),
    );
    // The member saved favorites and nothing for later: the API sends only the section that has something in it.
    mock.onGet('/me/home/sections').reply(200, ok([(section('mine', 'مفضلتي', { personal: true, moreUrl: '/account/favorites', content: [summary('f-1', 'تلاوة محفوظة')] }) as { section: HomeSectionView }).section]));
    finishApiMock(mock);
    renderApp('/');

    const mine = await screen.findByRole('region', { name: 'مفضلتي' });

    expect(titles(mine)).toEqual(['تلاوة محفوظة']);
    expect(within(mine).getByRole('link', { name: 'عرض الكل' })).toHaveAttribute('href', '/account/favorites');
    expect(mine.compareDocumentPosition(screen.getByRole('region', { name: 'للجميع' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'المشاهدة لاحقاً' })).not.toBeInTheDocument();
  });

  it('adds a tab for the country the visitor chose, and asks for its content only when the tab is opened', async () => {
    window.localStorage.setItem('fadaa.country', 'EG');
    mock.onGet('/home').reply(200, ok(homeData({ entries: [block('content')], hasMore: false, nextOffset: 1 })));
    mock.onGet('/content').reply((config) => [200, ok(paged((config.params as { country?: string }).country === 'EG' ? [summary('from-egypt', 'درس من القاهرة')] : []))]);
    finishApiMock(mock);
    const { user } = renderApp('/');

    const tabs = await screen.findByRole('tablist', { name: 'أقسام المحتوى' });
    const tab = within(tabs).getByRole('tab', { name: 'من مصر' });

    // Nothing was asked about the country, not even its name: that comes from the browser.
    expect(mock.history.get.filter((request) => request.url === '/content' && (request.params as { country?: string }).country)).toHaveLength(0);
    expect(mock.history.get.map((request) => request.url)).not.toContain('/countries');

    await user.click(tab);

    expect(await screen.findByRole('heading', { name: 'درس من القاهرة' })).toBeInTheDocument();
    expect(mock.history.get.filter((request) => request.url === '/content').at(-1)?.params).toMatchObject({ country: 'EG', sort: 'Latest' });
    expect(screen.getByRole('link', { name: 'افتح صفحة البلد' })).toHaveAttribute('href', '/countries/EG');
  });

  it('has no such tab for a visitor who did not choose a country', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ entries: [block('content')], hasMore: false, nextOffset: 1 })));
    finishApiMock(mock);
    renderApp('/');

    const tabs = await screen.findByRole('tablist', { name: 'أقسام المحتوى' });

    expect(within(tabs).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['مميّز', 'الأحدث', 'الأكثر مشاهدة', 'المرئيات', 'الصوتيات', 'المقالات', 'الدروس', 'الوثائقيات']);
  });

  it('keeps the page of an API from before the sections as it was', async () => {
    mock.onGet('/home').reply(200, ok({ ...homeData({ entries: [], hasMore: false, nextOffset: 0 }), layout: undefined, rows: [{ id: 'row-1', title: 'مختارات رمضان', items: [summary('picked-1', 'تلاوة مختارة')] }] }));
    finishApiMock(mock);
    renderApp('/');

    expect(await screen.findByRole('region', { name: 'مختارات رمضان' })).toBeInTheDocument();
    expect(screen.getByText('محتوى مميز')).toBeInTheDocument();
  });
});

function banner(id: string, overrides: Partial<HeroBanner> = {}): HeroBanner {
  return { id, title: `لافتة ${id}`, description: null, imageUrl: null, stationId: null, stationSlug: null, stationName: null, isLive: false, watchUrl: null, moreUrl: null, ...overrides };
}

const DOCUMENTARY = banner('documentary', {
  title: 'رحلة المصحف',
  description: 'وثائقي عن كتابة المصحف الشريف',
  layout: 'Cinematic',
  imageUrl: 'https://cdn.example.test/media/2026/12/wide/o-1600x900.webp',
  mobileImageUrl: 'https://cdn.example.test/media/2026/12/tall/o-800x1000.webp',
  previewVideoUrl: 'https://cdn.example.test/previews/mushaf.mp4',
  watchUrl: '/content/mushaf-journey',
  content: summary('content-mushaf', 'رحلة المصحف', {
    slug: 'mushaf-journey',
    type: 'Documentary',
    categoryName: 'وثائقيات',
    authorName: 'د. عبد الله',
    durationSeconds: 3125,
    languageCode: 'ar',
  }),
});

function mockScreen(matches: (query: string) => boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: matches(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }));
}

function renderHero(banners: HeroBanner[]) {
  const mock = createApiMock();
  finishApiMock(mock);

  const view = render(
    <AppProviders>
      <MemoryRouter>
        <HeroBanners banners={banners} />
      </MemoryRouter>
    </AppProviders>,
  );

  return { ...view, mock };
}

describe('cinematic banner', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows what it features: its kind, category, presenter, length and language, and the ways to keep it', async () => {
    mockScreen(() => false);
    const { mock } = renderHero([DOCUMENTARY]);
    const carousel = await screen.findByRole('region', { name: 'أبرز ما في المنصة' });

    expect(within(carousel).getByRole('heading', { level: 1, name: 'رحلة المصحف' })).toBeInTheDocument();
    expect(within(carousel).getByText('وثائقي عن كتابة المصحف الشريف')).toBeInTheDocument();
    expect(within(carousel).getByText('وثائقي')).toBeInTheDocument();
    expect(within(carousel).getByText('وثائقيات')).toBeInTheDocument();
    expect(within(carousel).getByText('د. عبد الله')).toBeInTheDocument();
    expect(within(carousel).getByText('52:05')).toBeInTheDocument();
    expect(within(carousel).getByText('AR')).toBeInTheDocument();
    expect(within(carousel).getByRole('link', { name: 'شاهد الآن' })).toHaveAttribute('href', '/content/mushaf-journey');
    // The page of the item is where "watch now" already leads, so there is no second button to the same place.
    expect(within(carousel).queryByRole('link', { name: 'اعرف المزيد' })).not.toBeInTheDocument();
    expect(within(carousel).getByRole('button', { name: 'إضافة إلى المفضلة: رحلة المصحف' })).toBeInTheDocument();
    expect(within(carousel).getByRole('button', { name: 'المشاهدة لاحقاً: رحلة المصحف' })).toBeInTheDocument();

    mock.restore();
  });

  it('uses the picture made for phones on a narrow screen and the wide one elsewhere', async () => {
    mockScreen((query) => query.includes('max-width: 767px'));
    const narrow = renderHero([DOCUMENTARY]);

    await screen.findByRole('region', { name: 'أبرز ما في المنصة' });
    expect(narrow.container.querySelector('img')?.getAttribute('src')).toContain('/tall/');
    narrow.mock.restore();
    narrow.unmount();

    mockScreen(() => false);
    const wide = renderHero([DOCUMENTARY]);

    await screen.findByRole('region', { name: 'أبرز ما في المنصة' });
    expect(wide.container.querySelector('img')?.getAttribute('src')).toContain('/wide/');
    wide.mock.restore();
  });

  it('fetches the preview video only on a wide screen, and only after the banner has been shown for a moment', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockScreen((query) => query.includes('min-width: 1024px'));
    const { container, mock } = renderHero([DOCUMENTARY]);

    await screen.findByRole('region', { name: 'أبرز ما في المنصة' });
    // Opening the page fetches no video.
    expect(container.querySelector('video')).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    const video = container.querySelector('video');

    expect(video).not.toBeNull();
    expect(video).toHaveAttribute('src', 'https://cdn.example.test/previews/mushaf.mp4');
    expect(video?.muted).toBe(true);
    expect(video).toHaveAttribute('aria-hidden', 'true');

    mock.restore();
  });

  it('never fetches the preview on a phone, for a visitor who asked for less motion, or for one who saves data', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const wait = async () =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
      });

    mockScreen(() => false);
    const phone = renderHero([DOCUMENTARY]);
    await wait();
    expect(phone.container.querySelector('video')).toBeNull();
    phone.mock.restore();
    phone.unmount();

    mockScreen((query) => query.includes('min-width: 1024px') || query.includes('prefers-reduced-motion'));
    const calm = renderHero([DOCUMENTARY]);
    await wait();
    expect(calm.container.querySelector('video')).toBeNull();
    calm.mock.restore();
    calm.unmount();

    mockScreen((query) => query.includes('min-width: 1024px'));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator) as Navigator, { connection: { saveData: true } }));
    const thrifty = renderHero([DOCUMENTARY]);
    await wait();
    expect(thrifty.container.querySelector('video')).toBeNull();
    thrifty.mock.restore();
  });

  it('keeps the classic layout of a banner from before the cinematic one', async () => {
    mockScreen(() => false);
    const { container, mock } = renderHero([banner('classic', { title: 'ختمة رمضان', imageUrl: 'https://cdn.example.test/media/2026/12/abc/o-1600x900.webp', watchUrl: '/stations/quran-kareem' })]);

    await screen.findByRole('heading', { level: 1, name: 'ختمة رمضان' });
    // The framed picture of the classic layout, not a picture that fills the hero.
    expect(container.querySelector('img')?.closest('.rounded-3xl')).not.toBeNull();
    await waitFor(() => expect(screen.getByRole('link', { name: 'شاهد الآن' })).toHaveAttribute('href', '/stations/quran-kareem'));

    mock.restore();
  });
});
