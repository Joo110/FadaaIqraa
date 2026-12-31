import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { categoriesFor, createApiMock, fail, finishApiMock, ok, paged, renderApp } from '@/test/harness';
import { mockPublicStations } from '@/test/stationApi';

import type { StationDetails } from './types/station.types';

function stationDetails(overrides: Partial<StationDetails> = {}): StationDetails {
  return {
    id: 'station-2',
    number: 2,
    slug: 'quran-kareem',
    name: 'إقرأ للقرآن الكريم',
    specialization: 'تلاوات وتفسير',
    description: null,
    nameAr: 'إقرأ للقرآن الكريم',
    nameEn: 'Iqraa Quran Kareem',
    specializationAr: 'تلاوات وتفسير',
    specializationEn: 'Recitation and tafsir',
    descriptionAr: null,
    descriptionEn: null,
    logoUrl: null,
    coverImageUrl: null,
    liveStreamUrl: null,
    status: 'Planned',
    categoryId: 'cat-priority',
    categorySlug: 'priority',
    categoryName: 'محطات الأولوية',
    categoryNameAr: 'محطات الأولوية',
    categoryNameEn: 'Priority Stations',
    displayOrder: 2,
    publishedContentCount: 0,
    sections: [],
    parentStationId: null,
    parent: null,
    subchannels: [],
    links: [],
    totalViews: 0,
    followersCount: 0,
    languages: [],
    ...overrides,
  };
}

function stationRequests(mock: MockAdapter): Record<string, unknown>[] {
  return mock.history.get.filter((entry) => entry.url === '/stations').map((entry) => entry.params as Record<string, unknown>);
}

describe('public stations and category filtering', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('groups the stations of the API under their categories', async () => {
    mockPublicStations(mock);
    finishApiMock(mock);
    renderApp('/stations');

    const priority = (await screen.findByRole('heading', { level: 2, name: 'محطات الأولوية' })).closest('section') as HTMLElement;
    const complementary = screen.getByRole('heading', { level: 2, name: 'المحطات المكملة' }).closest('section') as HTMLElement;

    expect(within(priority).getByText('عدد المحطات: 2')).toBeInTheDocument();
    expect(within(priority).getByRole('link', { name: /إقرأ للقرآن الكريم/ })).toHaveAttribute('href', '/stations/quran-kareem');
    expect(within(complementary).getByRole('link', { name: /إقرأ للتاريخ/ })).toBeInTheDocument();
    expect(within(complementary).queryByText('إقرأ للقرآن الكريم')).not.toBeInTheDocument();
    expect(screen.queryByText('محطات تبث الآن')).not.toBeInTheDocument();
  });

  it('offers no tab for a category that holds no station, unless the address asks for it', async () => {
    const empty = { ...categoriesFor('ar')[0], id: 'cat-empty', slug: 'empty-category', name: 'تصنيف بلا محطات', nameAr: 'تصنيف بلا محطات', stationCount: 0 };
    mock.onGet('/categories/stations').reply(200, ok([...categoriesFor('ar'), empty]));
    mockPublicStations(mock);
    finishApiMock(mock);
    const first = renderApp('/stations');

    const tabs = await screen.findByRole('tablist');
    expect(await within(tabs).findByRole('tab', { name: 'محطات الأولوية' })).toBeInTheDocument();
    expect(within(tabs).queryByRole('tab', { name: 'تصنيف بلا محطات' })).not.toBeInTheDocument();

    first.unmount();
    renderApp('/stations?category=empty-category');

    expect(await within(await screen.findByRole('tablist')).findByRole('tab', { name: 'تصنيف بلا محطات' })).toHaveAttribute('aria-selected', 'true');
  });

  it('filters by category through the API and keeps the choice in the address', async () => {
    mockPublicStations(mock);
    finishApiMock(mock);
    const { user, router } = renderApp('/stations');

    const tabs = await screen.findByRole('tablist', { name: 'تصنيف المحطات' });
    await user.click(await within(tabs).findByRole('tab', { name: 'المحطات المكملة' }));

    await waitFor(() => expect(screen.queryByRole('link', { name: /إقرأ للقرآن الكريم/ })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: /إقرأ للتاريخ/ })).toBeInTheDocument();
    expect(within(tabs).getByRole('tab', { name: 'المحطات المكملة' })).toHaveAttribute('aria-selected', 'true');
    expect(router.state.location.search).toBe('?category=complementary');
    expect(stationRequests(mock)).toContainEqual({ categorySlug: 'complementary', topLevelOnly: true, pageSize: 100 });

    await user.click(within(tabs).getByRole('tab', { name: 'كل التصنيفات' }));
    expect(await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ })).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('applies a category taken from the address on first load', async () => {
    mockPublicStations(mock);
    finishApiMock(mock);
    renderApp('/stations?category=priority');

    expect(await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /إقرأ للتاريخ/ })).not.toBeInTheDocument();
    expect(stationRequests(mock)).toContainEqual({ categorySlug: 'priority', topLevelOnly: true, pageSize: 100 });
    expect(screen.getByRole('tab', { name: 'محطات الأولوية' })).toHaveAttribute('aria-selected', 'true');
  });

  it('searches after a short pause and shows an empty state for no matches', async () => {
    mockPublicStations(mock);
    finishApiMock(mock);
    const { user } = renderApp('/stations');

    await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ });
    await user.type(screen.getByLabelText('ابحث عن محطة'), 'history');

    await waitFor(() => expect(screen.queryByRole('link', { name: /إقرأ للقرآن الكريم/ })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: /إقرأ للتاريخ/ })).toBeInTheDocument();
    expect(stationRequests(mock).filter((params) => typeof params.search === 'string')).toEqual([{ search: 'history', pageSize: 100 }]);

    await user.selectOptions(screen.getByLabelText('حالة الانطلاق'), 'Live');
    expect(await screen.findByText('لا توجد محطات مطابقة')).toBeInTheDocument();
    expect(stationRequests(mock)).toContainEqual({ search: 'history', status: 'Live', pageSize: 100 });
  });

  it('never presents a station without a stream source as a live broadcast', async () => {
    mockPublicStations(mock);
    mock.onGet('/stations/quran-kareem').reply(200, ok(stationDetails({ status: 'Live' })));
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/categories/content').reply(200, ok([]));
    finishApiMock(mock);
    const { container } = renderApp('/stations/quran-kareem');

    expect(await screen.findByRole('heading', { level: 1, name: 'إقرأ للقرآن الكريم' })).toBeInTheDocument();
    expect(screen.getByText('لم يُضبط مصدر البث بعد')).toBeInTheDocument();
    expect(container.querySelector('video, audio, iframe')).toBeNull();
    expect(screen.queryByText('مباشر')).not.toBeInTheDocument();
    expect(screen.getAllByText('منطلقة').length).toBeGreaterThan(0);
  });

  it('shows a player only for the stream address stored in the backend', async () => {
    mockPublicStations(mock);
    mock.onGet('/stations/quran-kareem').reply(200, ok(stationDetails({ status: 'Live', liveStreamUrl: 'https://streams.example.test/quran/live.mp4' })));
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/categories/content').reply(200, ok([]));
    finishApiMock(mock);
    const { container } = renderApp('/stations/quran-kareem');

    await screen.findByRole('heading', { level: 1, name: 'إقرأ للقرآن الكريم' });

    await waitFor(() => expect(container.querySelector('video')).not.toBeNull());
    expect(container.querySelector('video')?.getAttribute('src')).toBe('https://streams.example.test/quran/live.mp4');
    expect(screen.queryByText('لم يُضبط مصدر البث بعد')).not.toBeInTheDocument();
  });

  it('shows the not-found page for an unknown station', async () => {
    mockPublicStations(mock);
    mock.onGet('/stations/missing').reply(404, fail('not_found', "Station 'missing' was not found."));
    finishApiMock(mock);
    renderApp('/stations/missing');

    expect(await screen.findByRole('heading', { level: 1, name: 'الصفحة غير موجودة' })).toBeInTheDocument();
    expect(screen.queryByText(/was not found/)).not.toBeInTheDocument();
  });
});
