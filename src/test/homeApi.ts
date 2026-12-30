import type MockAdapter from 'axios-mock-adapter';

import { HOME_SECTION_KEYS } from '@/modules/home/types/home.types';
import type { AdminHeroBanner, AdminHomeRow, AdminHomeSection, HomeSectionInput, SaveHeroBannerRequest, SaveHomeRowRequest } from '@/modules/home/types/home.types';

import { fail, ok } from './harness';

export function adminBanner(id: string, overrides: Partial<AdminHeroBanner> = {}): AdminHeroBanner {
  return {
    id,
    title: `لافتة ${id}`,
    titleAr: `لافتة ${id}`,
    descriptionAr: null,
    imageUrl: null,
    stationId: null,
    stationName: null,
    stationNameAr: null,
    watchUrl: null,
    moreUrl: null,
    startsAt: null,
    endsAt: null,
    isActive: true,
    isShownNow: true,
    displayOrder: 1,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: null,
    translations: [],
    ...overrides,
  };
}

export function adminRow(id: string, overrides: Partial<AdminHomeRow> = {}): AdminHomeRow {
  return {
    id,
    title: `صف ${id}`,
    titleAr: `صف ${id}`,
    selection: 'Latest',
    contentType: null,
    stationId: null,
    stationName: null,
    itemCount: 12,
    startsAt: null,
    endsAt: null,
    isActive: true,
    isShownNow: true,
    shownItemCount: 5,
    displayOrder: 1,
    items: [],
    translations: [],
    ...overrides,
  };
}

/** The published content the dashboard can put into a row, as the content list of the dashboard answers. */
export const ROW_CONTENT = [
  { id: 'content-1', title: 'تلاوة خاشعة من الحرم', type: 'Video', status: 'Published' },
  { id: 'content-2', title: 'شرح الأربعين النووية', type: 'Audio', status: 'Published' },
  { id: 'content-3', title: 'مقال عن آداب الصيام', type: 'Article', status: 'Published' },
] as const;

export interface HomeBackend {
  banners: AdminHeroBanner[];
  sections: AdminHomeSection[];
  rows: AdminHomeRow[];
  /** What the next save of a banner is answered with, instead of storing it. */
  nextBannerError: [number, unknown] | null;
}

function shownNow(item: { startsAt: string | null; endsAt: string | null }, switchedOn: boolean): boolean {
  const now = Date.now();

  return switchedOn && (!item.startsAt || new Date(item.startsAt).getTime() <= now) && (!item.endsAt || new Date(item.endsAt).getTime() > now);
}

/** The dashboard side of the home page, in memory: banners and the list of sections. */
export function mockAdminHome(mock: MockAdapter, banners: AdminHeroBanner[] = [], rows: AdminHomeRow[] = []): HomeBackend {
  const backend: HomeBackend = {
    banners: [...banners],
    rows: [...rows],
    sections: HOME_SECTION_KEYS.map((key, index) => ({ key, displayOrder: index + 1, isEnabled: true, startsAt: null, endsAt: null, isShownNow: true })),
    nextBannerError: null,
  };

  const refused = (): [number, unknown] | null => {
    const error = backend.nextBannerError;
    backend.nextBannerError = null;

    return error;
  };
  let sequence = 0;

  const find = (url: string | undefined) => backend.banners.find((banner) => url?.endsWith(`/admin/home/banners/${banner.id}`));
  const apply = (target: AdminHeroBanner, request: SaveHeroBannerRequest): AdminHeroBanner => ({
    ...target,
    ...request,
    title: request.titleAr,
    isShownNow: shownNow(request, request.isActive),
    updatedAt: '2026-12-02T10:00:00Z',
  });

  mock.onGet('/admin/home/banners').reply(() => [200, ok([...backend.banners].sort((a, b) => a.displayOrder - b.displayOrder))]);

  mock.onPost('/admin/home/banners').reply((config) => {
    const error = refused();

    if (error) {
      return error;
    }

    sequence += 1;
    const created = apply(adminBanner(`created-${sequence}`, { displayOrder: backend.banners.length + 1 }), JSON.parse(config.data as string) as SaveHeroBannerRequest);
    backend.banners.push({ ...created, updatedAt: null });

    return [201, ok(created)];
  });

  mock.onPut('/admin/home/banners/order').reply((config) => {
    const { ids } = JSON.parse(config.data as string) as { ids: string[] };

    backend.banners = backend.banners.map((banner) => ({ ...banner, displayOrder: ids.indexOf(banner.id) + 1 }));

    return [204];
  });

  mock.onPut(/\/admin\/home\/banners\/[^/]+$/).reply((config) => {
    const target = find(config.url);

    if (!target) {
      return [404, fail('not_found', 'The banner was not found.')];
    }

    const error = refused();

    if (error) {
      return error;
    }

    const updated = apply(target, JSON.parse(config.data as string) as SaveHeroBannerRequest);
    backend.banners = backend.banners.map((banner) => (banner.id === target.id ? updated : banner));

    return [200, ok(updated)];
  });

  mock.onDelete(/\/admin\/home\/banners\/[^/]+$/).reply((config) => {
    const target = find(config.url);

    if (!target) {
      return [404, fail('not_found', 'The banner was not found.')];
    }

    backend.banners = backend.banners.filter((banner) => banner.id !== target.id);

    return [204];
  });

  mock.onGet('/admin/home/sections').reply(() => [200, ok(backend.sections)]);

  mock.onPut('/admin/home/sections').reply((config) => {
    const { items } = JSON.parse(config.data as string) as { items: HomeSectionInput[] };

    backend.sections = items.map((item, index) => ({ ...item, displayOrder: index + 1, isShownNow: shownNow(item, item.isEnabled) }));

    return [200, ok(backend.sections)];
  });

  // Rows: what the API does with a save. A row chosen by hand keeps its items; an automatic one has none of its own.
  const findRow = (url: string | undefined) => backend.rows.find((row) => url?.endsWith(`/admin/home/rows/${row.id}`));
  const applyRow = (target: AdminHomeRow, request: SaveHomeRowRequest): AdminHomeRow => {
    const items =
      request.selection === 'Manual'
        ? request.contentItemIds.map((contentItemId) => {
            const content = ROW_CONTENT.find((candidate) => candidate.id === contentItemId);

            return { contentItemId, title: content?.title ?? contentItemId, type: content?.type ?? 'Video', status: 'Published' as const, thumbnailUrl: null, isShown: true };
          })
        : [];

    return {
      ...target,
      titleAr: request.titleAr,
      title: request.titleAr,
      selection: request.selection,
      contentType: request.contentType,
      stationId: request.stationId,
      itemCount: request.itemCount,
      startsAt: request.startsAt,
      endsAt: request.endsAt,
      isActive: request.isActive,
      isShownNow: shownNow(request, request.isActive),
      shownItemCount: request.selection === 'Manual' ? Math.min(items.length, request.itemCount) : Math.min(3, request.itemCount),
      items,
      translations: request.translations,
    };
  };

  mock.onGet('/admin/home/rows').reply(() => [200, ok([...backend.rows].sort((a, b) => a.displayOrder - b.displayOrder))]);

  mock.onPost('/admin/home/rows').reply((config) => {
    sequence += 1;
    const created = applyRow(adminRow(`row-${sequence}`, { displayOrder: backend.rows.length + 1 }), JSON.parse(config.data as string) as SaveHomeRowRequest);
    backend.rows.push(created);

    return [201, ok(created)];
  });

  mock.onPut('/admin/home/rows/order').reply((config) => {
    const { ids } = JSON.parse(config.data as string) as { ids: string[] };

    backend.rows = backend.rows.map((row) => ({ ...row, displayOrder: ids.indexOf(row.id) + 1 }));

    return [204];
  });

  mock.onPut(/\/admin\/home\/rows\/[^/]+$/).reply((config) => {
    const target = findRow(config.url);

    if (!target) {
      return [404, fail('not_found', 'The row was not found.')];
    }

    const updated = applyRow(target, JSON.parse(config.data as string) as SaveHomeRowRequest);
    backend.rows = backend.rows.map((row) => (row.id === target.id ? updated : row));

    return [200, ok(updated)];
  });

  mock.onDelete(/\/admin\/home\/rows\/[^/]+$/).reply((config) => {
    const target = findRow(config.url);

    if (!target) {
      return [404, fail('not_found', 'The row was not found.')];
    }

    backend.rows = backend.rows.filter((row) => row.id !== target.id);

    return [204];
  });

  // The search of the item picker: published content whose title contains what was typed.
  mock.onGet('/admin/content').reply((config) => {
    const search = String((config.params as { search?: string } | undefined)?.search ?? '');
    const items = ROW_CONTENT.filter((content) => content.title.includes(search));

    return [200, ok({ items, page: 1, pageSize: 8, totalCount: items.length, totalPages: 1, hasPreviousPage: false, hasNextPage: false })];
  });

  return backend;
}
