import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSIONS } from '@/modules/authentication';
import type { AdminStation, SaveStationCategoryRequest, SaveStationRequest, StationCategory } from '@/modules/stations/types/station.types';
import { adminStation, categories as seedCategories, createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, stations as seedStations, users } from '@/test/harness';

import { SUGGESTED_STATION_CATEGORIES } from './constants/suggestedStationCategories';
import { buildStructurePlan } from './services/stationStructureService';

interface StructureBackend {
  categories: StationCategory[];
  stations: AdminStation[];
  failCategoryAt: number | null;
}

function mockStructureApi(mock: MockAdapter): StructureBackend {
  const backend: StructureBackend = {
    categories: seedCategories.map((category) => ({ ...category })),
    stations: [
      ...seedStations.map((station) => adminStation(station)),
      adminStation({ ...(seedStations[0] as (typeof seedStations)[number]), id: 'station-77', number: 77, slug: 'local-channel', nameAr: 'قناة مضافة لاحقا', nameEn: 'Later Channel' }),
    ],
    failCategoryAt: null,
  };
  let created = 0;

  mock.onGet('/admin/station-categories').reply(() => [200, ok(backend.categories)]);
  mock.onPost('/admin/station-categories').reply((config) => {
    created += 1;

    if (backend.failCategoryAt === created) {
      return [500, fail('server_error', 'An unexpected error occurred.')];
    }

    const request = JSON.parse(config.data as string) as SaveStationCategoryRequest;
    const category: StationCategory = {
      id: `cat-${request.slug}`,
      ...request,
      name: request.nameAr,
      nameEn: request.translations.find((translation) => translation.languageCode === 'en')?.name ?? null,
      stationCount: 0,
    };
    backend.categories.push(category);

    return [201, ok(category)];
  });
  mock.onGet('/admin/stations').reply(() => [200, ok(paged(backend.stations, backend.stations.length, 1, 100))]);
  mock.onPut(/\/admin\/stations\/[^/]+$/).reply((config) => {
    const id = (config.url ?? '').split('/').pop();
    const request = JSON.parse(config.data as string) as SaveStationRequest;
    const target = backend.stations.find((station) => station.id === id);

    if (!target) {
      return [404, fail('not_found', 'Station was not found.')];
    }

    const categoryNameAr = backend.categories.find((category) => category.id === request.categoryId)?.nameAr ?? '';
    const updated: AdminStation = { ...target, ...request, categoryName: categoryNameAr, categoryNameAr };
    backend.stations = backend.stations.map((station) => (station.id === id ? updated : station));

    return [200, ok(updated)];
  });

  return backend;
}

function putBodies(mock: MockAdapter): Array<{ url: string; body: SaveStationRequest }> {
  return mock.history.put.map((entry) => ({ url: entry.url ?? '', body: JSON.parse(entry.data as string) as SaveStationRequest }));
}

describe('suggested station category structure', () => {
  it('places each of the forty stations in exactly one of the eleven suggested categories', () => {
    const numbers = SUGGESTED_STATION_CATEGORIES.flatMap((category) => category.stationNumbers).sort((a, b) => a - b);

    expect(SUGGESTED_STATION_CATEGORIES).toHaveLength(11);
    expect(numbers).toEqual(Array.from({ length: 40 }, (_, index) => index + 1));
    expect(new Set(SUGGESTED_STATION_CATEGORIES.map((category) => category.slug)).size).toBe(11);
  });

  it('plans only the missing categories and the stations that are not yet in place', () => {
    const quran = SUGGESTED_STATION_CATEGORIES.find((category) => category.stationNumbers.includes(2));
    const existing: StationCategory = { id: 'cat-quran', name: 'اسم معدل', nameAr: 'اسم معدل', nameEn: null, slug: quran?.slug ?? '', description: null, imageUrl: null, displayOrder: 7, isActive: true, stationCount: 1 };
    const stations = seedStations.map((station) => adminStation(station, station.number === 2 ? { categoryId: 'cat-quran' } : {}));
    const plan = buildStructurePlan([...seedCategories, existing], stations);

    expect(plan.categoriesToCreate).toBe(10);
    expect(plan.stationsToMove).toBe(2);
    expect(plan.nextDisplayOrder).toBe(8);
    expect(plan.groups.find((group) => group.suggestion.slug === quran?.slug)?.moves).toEqual([]);
    expect(plan.groups.flatMap((group) => group.moves.map((station) => station.number)).sort((a, b) => a - b)).toEqual([1, 31]);
  });
});

describe('suggested structure on the station categories page', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('shows what will change and lists every channel under its suggested category', async () => {
    signInAs(mock, users.superAdmin);
    mockStructureApi(mock);
    finishApiMock(mock);
    const { user } = renderApp('/admin/station-categories');

    expect(await screen.findByText('تصنيفات ستُضاف: 11 · محطات ستُنقل: 3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'مراجعة المقترح' }));

    const dialog = screen.getByRole('dialog', { name: 'هيكل تصنيفات مقترح' });
    const quran = within(dialog).getByRole('heading', { level: 3, name: 'القرآن الكريم وعلومه' }).closest('li') as HTMLElement;
    const history = within(dialog).getByRole('heading', { level: 3, name: 'التاريخ والحضارة' }).closest('li') as HTMLElement;

    expect(within(dialog).getAllByRole('heading', { level: 3 })).toHaveLength(11);
    expect(within(quran).getByText('إقرأ للقرآن الكريم')).toBeInTheDocument();
    expect(within(quran).getByText('جديد')).toBeInTheDocument();
    expect(within(history).getByText('إقرأ للتاريخ')).toBeInTheDocument();
    expect(within(dialog).queryByText('قناة مضافة لاحقا')).not.toBeInTheDocument();
    expect(mock.history.post.filter((entry) => entry.url === '/admin/station-categories')).toHaveLength(0);
    expect(mock.history.put).toHaveLength(0);
  });

  it('creates the categories and moves the channels through the API, leaving other fields and other channels alone', async () => {
    signInAs(mock, users.superAdmin);
    const backend = mockStructureApi(mock);
    finishApiMock(mock);
    const { user } = renderApp('/admin/station-categories');

    await user.click(await screen.findByRole('button', { name: 'مراجعة المقترح' }));
    await user.click(within(screen.getByRole('dialog', { name: 'هيكل تصنيفات مقترح' })).getByRole('button', { name: 'تطبيق المقترح' }));

    expect(await screen.findByText('تم تطبيق هيكل التصنيفات المقترح')).toBeInTheDocument();

    const createdCategories = mock.history.post.filter((entry) => entry.url === '/admin/station-categories').map((entry) => JSON.parse(entry.data as string) as SaveStationCategoryRequest);
    expect(createdCategories.map((category) => category.slug)).toEqual(SUGGESTED_STATION_CATEGORIES.map((category) => category.slug));
    expect(createdCategories[0]).toEqual({
      nameAr: 'القرآن الكريم وعلومه',
      slug: 'quran-and-its-sciences',
      description: null,
      imageUrl: null,
      displayOrder: 3,
      isActive: true,
      translations: [{ languageCode: 'en', name: 'The Quran and Its Sciences', description: null }],
    });

    const moves = putBodies(mock);
    expect(moves.map((move) => move.url).sort()).toEqual(['/admin/stations/station-1', '/admin/stations/station-2', '/admin/stations/station-31']);
    expect(moves.find((move) => move.url.endsWith('/station-2'))?.body).toEqual({
      number: 2,
      slug: 'quran-kareem',
      nameAr: 'إقرأ للقرآن الكريم',
      specializationAr: 'اختصاص المحطة',
      descriptionAr: null,
      translations: [
        { languageCode: 'en', name: 'Iqraa Quran Kareem', specialization: 'Station focus', description: null },
        { languageCode: 'fr', name: 'Iqraa Saint Coran', specialization: null, description: null },
      ],
      logoUrl: null,
      coverImageUrl: null,
      liveStreamUrl: null,
      categoryId: 'cat-quran-and-its-sciences',
      status: 'Planned',
      isVisible: true,
      displayOrder: 2,
      parentStationId: null,
      links: [],
    });
    expect(backend.stations.find((station) => station.id === 'station-77')?.categoryId).toBe('cat-priority');
    expect(backend.categories.map((category) => category.slug)).toEqual(['priority', 'complementary', ...SUGGESTED_STATION_CATEGORIES.map((category) => category.slug)]);

    await waitFor(() => expect(screen.queryByRole('button', { name: 'مراجعة المقترح' })).not.toBeInTheDocument());
    expect(await within(screen.getByRole('table')).findByText('القرآن الكريم وعلومه')).toBeInTheDocument();
  });

  it('stops at the first failure, reports it and shows what is still left to do', async () => {
    signInAs(mock, users.superAdmin);
    const backend = mockStructureApi(mock);
    backend.failCategoryAt = 3;
    finishApiMock(mock);
    const { user } = renderApp('/admin/station-categories');

    await user.click(await screen.findByRole('button', { name: 'مراجعة المقترح' }));
    await user.click(within(screen.getByRole('dialog', { name: 'هيكل تصنيفات مقترح' })).getByRole('button', { name: 'تطبيق المقترح' }));

    expect((await screen.findAllByText('تصنيفات ستُضاف: 9 · محطات ستُنقل: 2')).length).toBeGreaterThan(0);
    expect(screen.getByRole('dialog', { name: 'هيكل تصنيفات مقترح' })).toBeInTheDocument();
    expect(screen.queryByText('تم تطبيق هيكل التصنيفات المقترح')).not.toBeInTheDocument();
    expect(mock.history.post.filter((entry) => entry.url === '/admin/station-categories')).toHaveLength(3);
    expect(backend.categories).toHaveLength(4);
    expect(putBodies(mock).map((move) => move.url)).toEqual(['/admin/stations/station-2']);
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
  });

  it('is not offered without permission to manage both categories and stations', async () => {
    signInAs(mock, { ...users.stationViewer, permissions: [PERMISSIONS.categoriesView, PERMISSIONS.categoriesManage, PERMISSIONS.stationsView] });
    mockStructureApi(mock);
    finishApiMock(mock);
    renderApp('/admin/station-categories');

    expect(await within(await screen.findByRole('table')).findByText('محطات الأولوية')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'مراجعة المقترح' })).not.toBeInTheDocument();
    expect(screen.queryByText('هيكل تصنيفات مقترح')).not.toBeInTheDocument();
  });
});
