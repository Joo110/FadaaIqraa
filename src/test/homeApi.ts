import type MockAdapter from 'axios-mock-adapter';

import { HOME_SECTION_KEYS } from '@/modules/home/types/home.types';
import type {
  AdminHeroBanner,
  AdminHomeLayout,
  AdminHomeLayoutEntry,
  AdminHomeRow,
  AdminHomeSection,
  CreateFromTemplateRequest,
  HomeLayoutOrderEntry,
  HomeSectionInput,
  HomeSectionTemplate,
  SaveHeroBannerRequest,
  SaveHomeRowRequest,
} from '@/modules/home/types/home.types';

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
    layout: 'Split',
    mobileImageUrl: null,
    previewVideoUrl: null,
    contentItemId: null,
    contentTitle: null,
    liveBroadcastId: null,
    broadcastTitle: null,
    targetLanguages: [],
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
    style: 'Standard',
    itemKind: 'Content',
    isPersonal: false,
    categoryId: null,
    categoryName: null,
    contentLanguage: null,
    ageGroup: null,
    childrenOnly: false,
    rightsType: null,
    minDurationSeconds: null,
    maxDurationSeconds: null,
    periodDays: null,
    podcastCategoryId: null,
    podcastCategoryName: null,
    targetLanguages: [],
    templateKey: null,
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

/** The content categories, podcast categories and broadcasts the editors of the home page choose from. */
export const HOME_CATEGORIES = [
  { id: 'category-quran', name: 'القرآن الكريم', slug: 'quran' },
  { id: 'category-seerah', name: 'السيرة النبوية', slug: 'seerah' },
] as const;

export const HOME_PODCAST_CATEGORIES = [{ id: 'podcast-category-1', name: 'حوارات', slug: 'talks' }] as const;

export const HOME_BROADCASTS = [{ id: 'broadcast-1', slug: 'friday-khutbah', title: 'خطبة الجمعة من المسجد الحرام', status: 'Scheduled' }] as const;

/** The section templates the API offers: its own list is longer, the shapes are the same. */
export const HOME_TEMPLATES: readonly Omit<HomeSectionTemplate, 'alreadyAdded'>[] = [
  { key: 'featured', group: 'discovery', title: 'مختارات مميزة', selection: 'Featured', style: 'Featured', itemKind: 'Content', isPersonal: false, itemCount: 10, needs: null, recommended: true },
  { key: 'trending', group: 'discovery', title: 'الرائج الآن', selection: 'Trending', style: 'Cinematic', itemKind: 'Content', isPersonal: false, itemCount: 12, needs: null, recommended: true },
  { key: 'live-now', group: 'live', title: 'يبث الآن', selection: 'LiveNow', style: 'Standard', itemKind: 'Broadcast', isPersonal: false, itemCount: 12, needs: null, recommended: true },
  { key: 'favorites', group: 'personal', title: 'مفضلتي', selection: 'Favorites', style: 'Standard', itemKind: 'Content', isPersonal: true, itemCount: 12, needs: null, recommended: true },
  { key: 'ramadan', group: 'seasonal', title: 'مختارات رمضان', selection: 'Manual', style: 'Poster', itemKind: 'Content', isPersonal: false, itemCount: 12, needs: 'items', recommended: false },
  { key: 'category', group: 'custom', title: 'من تصنيف تختاره', selection: 'Latest', style: 'Standard', itemKind: 'Content', isPersonal: false, itemCount: 12, needs: 'category', recommended: false },
];

export interface HomeBackend {
  banners: AdminHeroBanner[];
  sections: AdminHomeSection[];
  rows: AdminHomeRow[];
  /** The lines of the page in the order visitors get them: `block:<key>` or `section:<id>`. */
  order: string[];
  maxSections: number;
  autoFeaturedHero: boolean;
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
    order: [...HOME_SECTION_KEYS.map((key) => `block:${key}`), ...[...rows].sort((a, b) => a.displayOrder - b.displayOrder).map((row) => `section:${row.id}`)],
    maxSections: 12,
    autoFeaturedHero: false,
    nextBannerError: null,
  };

  // One order for blocks and sections, as the API keeps it: a line that is not in the list yet goes to the end.
  const layout = (): AdminHomeLayout => {
    const entries = backend.order.flatMap((key, index): AdminHomeLayoutEntry[] => {
      const block = backend.sections.find((section) => `block:${section.key}` === key);
      const row = backend.rows.find((candidate) => `section:${candidate.id}` === key);

      return block ? [{ kind: 'block', block: { ...block, displayOrder: index + 1 }, row: null }] : row ? [{ kind: 'section', block: null, row: { ...row, displayOrder: index + 1 } }] : [];
    });

    return {
      entries,
      maxSections: backend.maxSections,
      autoFeaturedHero: backend.autoFeaturedHero,
      bannerCount: backend.banners.length,
      shownBannerCount: backend.banners.filter((banner) => banner.isShownNow).length,
    };
  };

  /** Puts the lines of one kind into a new order among themselves; the places the other kind holds stay theirs. */
  const reorderWithin = (prefix: 'block:' | 'section:', keys: string[]) => {
    const queue = [...keys];

    backend.order = backend.order.map((key) => (key.startsWith(prefix) ? (queue.shift() ?? key) : key));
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
    reorderWithin(
      'block:',
      items.map((item) => `block:${item.key}`),
    );

    return [200, ok(backend.sections)];
  });

  mock.onGet('/admin/home/layout').reply(() => [200, ok(layout())]);

  mock.onPut('/admin/home/layout/order').reply((config) => {
    const { entries } = JSON.parse(config.data as string) as { entries: HomeLayoutOrderEntry[] };

    backend.order = entries.map((entry) => (entry.kind === 'block' ? `block:${entry.key}` : `section:${entry.id}`));

    return [200, ok(layout())];
  });

  const templates = (): HomeSectionTemplate[] => HOME_TEMPLATES.map((template) => ({ ...template, alreadyAdded: backend.rows.some((row) => row.templateKey === template.key) }));

  const fromTemplate = (template: Omit<HomeSectionTemplate, 'alreadyAdded'>, request: Partial<CreateFromTemplateRequest> = {}): AdminHomeRow => {
    sequence += 1;

    const category = HOME_CATEGORIES.find((candidate) => candidate.id === request.categoryId);

    return adminRow(`row-${sequence}`, {
      title: category ? category.name : template.title,
      titleAr: category ? category.name : template.title,
      selection: template.selection,
      style: template.style,
      itemKind: template.itemKind,
      isPersonal: template.isPersonal,
      itemCount: template.itemCount,
      categoryId: category?.id ?? null,
      categoryName: category?.name ?? null,
      templateKey: template.key,
      shownItemCount: template.selection === 'Manual' || template.isPersonal ? 0 : 3,
    });
  };

  mock.onGet('/admin/home/section-templates').reply(() => [200, ok(templates())]);

  mock.onPost('/admin/home/rows/from-template').reply((config) => {
    const request = JSON.parse(config.data as string) as CreateFromTemplateRequest;
    const template = HOME_TEMPLATES.find((candidate) => candidate.key === request.key);

    if (!template) {
      return [404, fail('not_found', 'The template was not found.')];
    }

    const created = fromTemplate(template, request);
    backend.rows.push(created);
    backend.order.push(`section:${created.id}`);

    return [201, ok(created)];
  });

  // The recommended sections go above everything else, and the ones that are already there are skipped.
  mock.onPost('/admin/home/layout/recommended').reply(() => {
    const created = HOME_TEMPLATES.filter((template) => template.recommended && !backend.rows.some((row) => row.templateKey === template.key)).map((template) => fromTemplate(template));

    backend.rows.push(...created);
    backend.order = [...created.map((row) => `section:${row.id}`), ...backend.order];

    return [200, ok(created)];
  });

  mock.onPut('/admin/settings').reply((config) => {
    const { settings } = JSON.parse(config.data as string) as { settings: { key: string; value: string | null }[] };

    for (const setting of settings) {
      if (setting.key === 'homepage.maxSections') {
        backend.maxSections = Number(setting.value);
      } else if (setting.key === 'homepage.autoFeaturedHero') {
        backend.autoFeaturedHero = setting.value === 'true';
      }
    }

    return [200, ok([])];
  });

  mock.onGet('/categories/content').reply(200, ok(HOME_CATEGORIES));
  mock.onGet('/podcast-categories').reply(200, ok(HOME_PODCAST_CATEGORIES));
  mock.onGet('/live-broadcasts').reply(200, ok({ items: HOME_BROADCASTS, page: 1, pageSize: 50, totalCount: HOME_BROADCASTS.length, totalPages: 1, hasPreviousPage: false, hasNextPage: false }));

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

    const personal = request.selection === 'Favorites' || request.selection === 'FollowedChannels' || request.selection === 'WatchLater';

    return {
      ...target,
      titleAr: request.titleAr,
      title: request.titleAr,
      selection: request.selection,
      contentType: request.contentType,
      stationId: request.stationId,
      style: request.style,
      isPersonal: personal,
      categoryId: request.categoryId,
      categoryName: HOME_CATEGORIES.find((category) => category.id === request.categoryId)?.name ?? null,
      contentLanguage: request.contentLanguage,
      ageGroup: request.ageGroup,
      childrenOnly: request.childrenOnly,
      rightsType: request.rightsType,
      minDurationSeconds: request.minDurationSeconds,
      maxDurationSeconds: request.maxDurationSeconds,
      periodDays: request.periodDays,
      podcastCategoryId: request.podcastCategoryId,
      podcastCategoryName: HOME_PODCAST_CATEGORIES.find((category) => category.id === request.podcastCategoryId)?.name ?? null,
      targetLanguages: request.targetLanguages,
      itemCount: request.itemCount,
      startsAt: request.startsAt,
      endsAt: request.endsAt,
      isActive: request.isActive,
      isShownNow: shownNow(request, request.isActive),
      shownItemCount: request.selection === 'Manual' ? Math.min(items.length, request.itemCount) : personal ? 0 : Math.min(3, request.itemCount),
      items,
      translations: request.translations,
    };
  };

  mock.onGet('/admin/home/rows').reply(() => [200, ok([...backend.rows].sort((a, b) => a.displayOrder - b.displayOrder))]);

  mock.onPost('/admin/home/rows').reply((config) => {
    sequence += 1;
    const created = applyRow(adminRow(`row-${sequence}`, { displayOrder: backend.rows.length + 1 }), JSON.parse(config.data as string) as SaveHomeRowRequest);
    backend.rows.push(created);
    backend.order.push(`section:${created.id}`);

    return [201, ok(created)];
  });

  mock.onPut('/admin/home/rows/order').reply((config) => {
    const { ids } = JSON.parse(config.data as string) as { ids: string[] };

    backend.rows = backend.rows.map((row) => ({ ...row, displayOrder: ids.indexOf(row.id) + 1 }));
    reorderWithin(
      'section:',
      ids.map((id) => `section:${id}`),
    );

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
    backend.order = backend.order.filter((key) => key !== `section:${target.id}`);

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
