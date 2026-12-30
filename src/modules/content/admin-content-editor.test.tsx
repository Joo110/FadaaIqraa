import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApiMock, fail, finishApiMock, ok, paged, renderApp, serverLanguages, signInAs, users } from '@/test/harness';
import { mockAdminStations } from '@/test/stationApi';

import type { AdminContent, SaveContentRequest } from './types/content.types';

const CONTENT_ID = 'content-1';
/** What the API builds from an Arabic title: letters of any script are kept. */
const ARABIC_SLUG = 'مقالة-عن-التجويد';

function article(overrides: Partial<AdminContent> = {}): AdminContent {
  return {
    id: CONTENT_ID,
    slug: ARABIC_SLUG,
    title: 'مقالة عن التجويد',
    summary: null,
    body: 'نص المقالة.',
    type: 'Article',
    status: 'Draft',
    stationId: 'station-2',
    stationName: 'إقرأ للقرآن الكريم',
    stationNameAr: 'إقرأ للقرآن الكريم',
    categoryId: null,
    categoryName: null,
    categoryNameAr: null,
    academyId: null,
    academyName: null,
    academyNameAr: null,
    languageId: 'lang-ar',
    languageCode: 'ar',
    thumbnailUrl: null,
    mediaUrl: null,
    durationSeconds: null,
    authorName: null,
    startsAt: null,
    endsAt: null,
    location: null,
    rightsType: 'OriginalProduction',
    licenseReference: null,
    ageGroup: null,
    isFeatured: false,
    displayOrder: 0,
    publishedAt: null,
    viewCount: 0,
    metaTitle: null,
    metaDescription: null,
    metaKeywords: null,
    createdAt: '2026-03-01T00:00:00Z',
    updatedAt: null,
    translationLanguages: [],
    translations: [],
    ...overrides,
  };
}

interface ContentBackend {
  item: AdminContent | null;
}

function mockContentEditor(mock: MockAdapter): ContentBackend {
  const backend: ContentBackend = { item: article() };

  mockAdminStations(mock);
  mock.onGet('/languages').reply(200, ok(serverLanguages));
  mock.onGet('/admin/languages').reply(200, ok(serverLanguages));
  mock.onGet('/academies').reply(200, ok([]));
  mock.onGet('/categories/content').reply(200, ok([]));
  mock.onGet('/admin/content').reply(() => [200, ok(paged(backend.item ? [backend.item] : []))]);
  mock.onGet(`/admin/content/${CONTENT_ID}`).reply(() => (backend.item ? [200, ok(backend.item)] : [404, fail('not_found', 'Content was not found.')]));
  mock.onPut(`/admin/content/${CONTENT_ID}`).reply((config) => {
    const request = JSON.parse(config.data as string) as SaveContentRequest;

    backend.item = { ...(backend.item as AdminContent), title: request.title, slug: request.slug ?? ARABIC_SLUG, body: request.body, updatedAt: '2026-03-02T00:00:00Z' };

    return [200, ok(backend.item)];
  });
  mock.onDelete(`/admin/content/${CONTENT_ID}`).reply(() => {
    backend.item = null;

    return [204];
  });

  return backend;
}

describe('content editor', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
  });

  afterEach(() => {
    mock.restore();
  });

  it('saves an item whose address the API built from an Arabic title', async () => {
    mockContentEditor(mock);
    finishApiMock(mock);
    const { user } = renderApp(`/admin/content/${CONTENT_ID}`);
    const main = within(await screen.findByRole('main'));

    const title = await main.findByRole('textbox', { name: /^العنوان( \*)?$/ });
    expect(main.getByLabelText('المعرّف في الرابط')).toHaveValue(ARABIC_SLUG);

    await user.clear(title);
    await user.type(title, 'مقالة عن أحكام التجويد');
    await user.click(main.getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    const sent = JSON.parse(mock.history.put[0]?.data as string) as SaveContentRequest;
    expect(sent.slug).toBe(ARABIC_SLUG);
    expect(sent.title).toBe('مقالة عن أحكام التجويد');
    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect(main.queryByText('استخدم أحرفاً لاتينية صغيرة وأرقاماً وشرطات مفردة فقط')).not.toBeInTheDocument();
  });

  it('sends a typed address as it is, for the API to normalise', async () => {
    mockContentEditor(mock);
    finishApiMock(mock);
    const { user } = renderApp(`/admin/content/${CONTENT_ID}`);
    const main = within(await screen.findByRole('main'));

    const slug = await main.findByLabelText('المعرّف في الرابط');
    await user.clear(slug);
    await user.type(slug, 'Tajweed Rules 2026');
    await user.click(main.getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect((JSON.parse(mock.history.put[0]?.data as string) as SaveContentRequest).slug).toBe('Tajweed Rules 2026');
  });

  it('lets an Arabic address read in its own direction and keeps it within the length the API stores', async () => {
    mockContentEditor(mock);
    finishApiMock(mock);
    renderApp(`/admin/content/${CONTENT_ID}`);
    const main = within(await screen.findByRole('main'));

    const slug = await main.findByLabelText('المعرّف في الرابط');

    expect(slug).toHaveAttribute('dir', 'auto');
    expect(slug).toHaveAttribute('maxlength', '200');
  });

  it('does not ask the API again for an item it has just deleted', async () => {
    mockContentEditor(mock);
    finishApiMock(mock);
    const { user, router } = renderApp(`/admin/content/${CONTENT_ID}`);
    const main = within(await screen.findByRole('main'));

    await main.findByRole('textbox', { name: /^العنوان( \*)?$/ });
    const readsBefore = mock.history.get.filter((entry) => entry.url === `/admin/content/${CONTENT_ID}`).length;

    await user.click(main.getByRole('button', { name: 'حذف' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'حذف' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/content'));
    expect(await screen.findByText('تم الحذف بنجاح')).toBeInTheDocument();
    await screen.findByRole('heading', { level: 1, name: 'المحتوى' });
    await waitFor(() => expect(mock.history.get.filter((entry) => entry.url === '/admin/content').length).toBeGreaterThan(0));

    expect(mock.history.delete.map((entry) => entry.url)).toEqual([`/admin/content/${CONTENT_ID}`]);
    expect(mock.history.get.filter((entry) => entry.url === `/admin/content/${CONTENT_ID}`)).toHaveLength(readsBefore);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
