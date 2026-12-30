import type MockAdapter from 'axios-mock-adapter';

import type { AdminStation, SaveStationRequest, StationSummary } from '@/modules/stations/types/station.types';

import { adminStation, categoriesFor, categoryName, fail, localizeAdminStation, ok, paged, requestLanguage, stations as seedStations, stationsFor } from './harness';

type Params = Record<string, string | number | boolean | undefined>;

/** The search of the API looks at the Arabic source, every translation and the slug. */
function matchesSearch(station: { name: string; nameAr: string; nameEn: string | null; slug: string }, search: unknown): boolean {
  if (typeof search !== 'string' || search.length === 0) {
    return true;
  }

  const term = search.toLowerCase();

  return [station.name, station.nameAr, station.nameEn ?? '', station.slug].some((text) => text.toLowerCase().includes(term));
}

export function mockPublicStations(mock: MockAdapter): void {
  mock.onGet('/stations').reply((config) => {
    const params = (config.params ?? {}) as Params;
    const items = stationsFor(requestLanguage(config)).filter(
      (station) =>
        matchesSearch(station, params.search) &&
        (params.categorySlug === undefined || station.categorySlug === params.categorySlug) &&
        (params.status === undefined || station.status === params.status) &&
        (params.topLevelOnly !== true || station.parentStationId === null),
    );

    return [200, ok(paged(items, items.length, 1, 100))];
  });
}

export interface StationBackend {
  rows: AdminStation[];
  blockDeleteFor: Set<string>;
  nextSaveError: [number, unknown] | null;
}

export function mockAdminStations(mock: MockAdapter): StationBackend {
  const backend: StationBackend = { rows: seedStations.map((station) => adminStation(station)), blockDeleteFor: new Set(), nextSaveError: null };
  let sequence = 100;

  const find = (url: string | undefined) => backend.rows.find((row) => url?.includes(`/admin/stations/${row.id}`));
  const notFound = (): [number, unknown] => [404, fail('not_found', 'Station was not found.')];

  // What the API does with a save: the Arabic source goes to the station, the list replaces every translation, and
  // the English fields of older clients mirror the English translation.
  const apply = (target: AdminStation, request: SaveStationRequest): AdminStation => {
    const english = request.translations.find((translation) => translation.languageCode === 'en');

    const parent = backend.rows.find((row) => row.id === request.parentStationId) ?? null;
    // A subchannel belongs to the category of its main channel, whatever the request says.
    const categoryId = parent?.categoryId ?? request.categoryId;

    return {
      ...target,
      ...request,
      categoryId,
      name: request.nameAr,
      specialization: request.specializationAr,
      nameEn: english?.name ?? null,
      specializationEn: english?.specialization ?? null,
      descriptionEn: english?.description ?? null,
      categoryName: categoryName(categoryId, 'ar'),
      categoryNameAr: categoryName(categoryId, 'ar'),
      parentStationId: parent?.id ?? null,
      parentName: parent?.name ?? null,
      parentNameAr: parent?.nameAr ?? null,
      updatedAt: '2026-06-01T00:00:00Z',
    };
  };

  /** The counts and names the API works out from the other stations. */
  const withFamily = (row: AdminStation): AdminStation => {
    const parent = backend.rows.find((candidate) => candidate.id === row.parentStationId) ?? null;

    return { ...row, parentName: parent?.name ?? null, parentNameAr: parent?.nameAr ?? null, subchannelCount: backend.rows.filter((candidate) => candidate.parentStationId === row.id).length };
  };

  const conflict = (request: SaveStationRequest, ownId: string | null): [number, unknown] | null => {
    if (backend.nextSaveError) {
      const rejected = backend.nextSaveError;
      backend.nextSaveError = null;

      return rejected;
    }

    if (backend.rows.some((row) => row.id !== ownId && row.number === request.number)) {
      return [409, fail('station_number_taken', `A station with number ${request.number} already exists.`)];
    }

    if (backend.rows.some((row) => row.id !== ownId && row.slug === request.slug)) {
      return [409, fail('slug_taken', `The slug '${request.slug}' is already in use.`)];
    }

    return null;
  };

  mock.onGet('/admin/station-categories').reply((config) => [200, ok(categoriesFor(requestLanguage(config)))]);
  mock.onGet('/admin/dashboard/statistics').reply(404, fail('not_found', 'Not found'));

  mock.onGet('/admin/stations').reply((config) => {
    const params = (config.params ?? {}) as Params;
    let items = backend.rows
      .map((row) => localizeAdminStation(withFamily(row), requestLanguage(config)))
      .filter(
        (row) =>
          matchesSearch(row, params.search) &&
          (params.categoryId === undefined || row.categoryId === params.categoryId) &&
          (params.status === undefined || row.status === params.status) &&
          (params.isVisible === undefined || row.isVisible === params.isVisible) &&
          (params.parentId === undefined || row.parentStationId === params.parentId) &&
          (params.topLevelOnly !== true || row.parentStationId === null),
      );

    if (params.sortBy === 'number') {
      items = [...items].sort((a, b) => (params.sortDirection === 'Desc' ? b.number - a.number : a.number - b.number));
    } else if (params.sortBy === undefined) {
      items = [...items].sort((a, b) => a.displayOrder - b.displayOrder || a.number - b.number);
    }

    const pageSize = typeof params.pageSize === 'number' ? params.pageSize : 20;

    return [200, ok(paged(items.slice(0, pageSize), items.length, 1, pageSize))];
  });

  mock.onPost('/admin/stations').reply((config) => {
    const request = JSON.parse(config.data as string) as SaveStationRequest;
    const rejected = conflict(request, null);

    if (rejected) {
      return rejected;
    }

    sequence += 1;
    const created = apply(
      { ...adminStation(seedStations[0] as StationSummary), id: `station-${sequence}`, contentCount: 0, createdAt: '2026-06-01T00:00:00Z' },
      request,
    );
    backend.rows.push({ ...created, updatedAt: null });

    return [201, ok(created)];
  });

  mock.onPut('/admin/stations/order').reply((config) => {
    const { items } = JSON.parse(config.data as string) as { items: Array<{ id: string; displayOrder: number }> };

    backend.rows = backend.rows.map((row) => ({ ...row, displayOrder: items.find((item) => item.id === row.id)?.displayOrder ?? row.displayOrder }));

    return [204];
  });

  mock.onPut(/\/admin\/stations\/[^/]+$/).reply((config) => {
    const target = find(config.url);

    if (!target) {
      return notFound();
    }

    const request = JSON.parse(config.data as string) as SaveStationRequest;
    const rejected = conflict(request, target.id);

    if (rejected) {
      return rejected;
    }

    const updated = apply(target, request);
    backend.rows = backend.rows.map((row) => (row.id === target.id ? updated : row));

    return [200, ok(updated)];
  });

  mock.onPatch(/\/admin\/stations\/[^/]+\/visibility$/).reply((config) => {
    const target = find(config.url);

    if (!target) {
      return notFound();
    }

    const updated = { ...target, isVisible: (JSON.parse(config.data as string) as { isVisible: boolean }).isVisible };
    backend.rows = backend.rows.map((row) => (row.id === target.id ? updated : row));

    return [200, ok(updated)];
  });

  mock.onPatch(/\/admin\/stations\/[^/]+\/status$/).reply((config) => {
    const target = find(config.url);

    if (!target) {
      return notFound();
    }

    const updated = { ...target, status: (JSON.parse(config.data as string) as { status: AdminStation['status'] }).status };
    backend.rows = backend.rows.map((row) => (row.id === target.id ? updated : row));

    return [200, ok(updated)];
  });

  mock.onDelete(/\/admin\/stations\/[^/]+$/).reply((config) => {
    const target = find(config.url);

    if (!target) {
      return notFound();
    }

    if (backend.blockDeleteFor.has(target.id)) {
      return [409, fail('station_has_content', 'The station cannot be deleted because it has content.')];
    }

    if (backend.rows.some((row) => row.parentStationId === target.id)) {
      return [409, fail('station_has_subchannels', 'The station still has subchannels.')];
    }

    backend.rows = backend.rows.filter((row) => row.id !== target.id);

    return [204];
  });

  return backend;
}
