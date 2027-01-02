import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ContentSummary } from '@/modules/content';
import { createApiMock, finishApiMock, ok, paged, renderApp } from '@/test/harness';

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

/** Categories are known by their id, as the API gives it. */
const SEERAH = '3f2a5c1e-8b47-4d0a-9c3e-5a1b2c3d4e5f';

function lastQuery(mock: MockAdapter): Record<string, unknown> {
  return (mock.history.get.filter((request) => request.url === '/content').at(-1)?.params ?? {}) as Record<string, unknown>;
}

describe('discover page', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/categories/content').reply(200, ok([{ id: SEERAH, name: 'السيرة النبوية', slug: 'seerah' }]));
    mock.onGet('/content').reply(200, ok(paged([summary('c-1', 'درس في السيرة'), summary('c-2', 'وثائقي الحرمين', { type: 'Documentary', authorName: 'د. خالد' })], undefined, 1, 12)));
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists everything, a page at a time, with every kind of content to choose from but live broadcasts', async () => {
    finishApiMock(mock);
    renderApp('/discover');

    const results = await screen.findByRole('region', { name: 'اكتشف' });

    expect(await within(results).findByRole('link', { name: 'درس في السيرة' })).toHaveAttribute('href', '/content/c-1');
    expect(within(results).getByText('د. خالد')).toBeInTheDocument();
    expect(lastQuery(mock)).toMatchObject({ sort: 'Latest', page: 1, pageSize: 12 });
    expect(lastQuery(mock).type).toBeUndefined();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['كل الأنواع', 'فيديو', 'صوتيات', 'مقالة', 'كتاب', 'وثائقي', 'درس', 'فعالية']);
  });

  it('narrows the list by kind, category, language and order, and keeps the choice in the address', async () => {
    finishApiMock(mock);
    const { user, router } = renderApp('/discover');

    await screen.findByRole('region', { name: 'اكتشف' });

    await user.click(screen.getByRole('tab', { name: 'وثائقي' }));
    await waitFor(() => expect(lastQuery(mock)).toMatchObject({ type: 'Documentary' }));

    await waitFor(() => expect(within(screen.getByLabelText('القسم')).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(screen.getByLabelText('القسم'), SEERAH);
    await user.selectOptions(screen.getByLabelText('اللغة'), 'en');
    await user.selectOptions(screen.getByLabelText('الترتيب'), 'Popular');

    await waitFor(() => expect(lastQuery(mock)).toMatchObject({ type: 'Documentary', categoryId: SEERAH, language: 'en', sort: 'Popular', page: 1 }));

    const address = new URLSearchParams(router.state.location.search);
    expect(Object.fromEntries(address)).toMatchObject({ type: 'Documentary', section: SEERAH, language: 'en', sort: 'Popular' });
  });

  it('opens with what a section of the home page narrowed it to, and lets each of those be taken off', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/discover?station=quran-kareem&featured=true&type=Video');

    await screen.findByRole('region', { name: 'اكتشف' });
    await waitFor(() => expect(lastQuery(mock)).toMatchObject({ type: 'Video', stationSlug: 'quran-kareem', featured: true }));

    const chips = screen.getByRole('list', { name: 'تصفية حدّدها الرابط الذي جئت منه' });

    // The channel is named as the list names it, not by the word in the address.
    expect(await within(chips).findByRole('button', { name: /القناة: إقرأ للقرآن الكريم/ })).toBeInTheDocument();
    await user.click(within(chips).getByRole('button', { name: /^مميّز/ }));

    await waitFor(() => expect(lastQuery(mock).featured).toBeUndefined());
    expect(lastQuery(mock)).toMatchObject({ stationSlug: 'quran-kareem' });

    await user.click(within(screen.getByRole('list', { name: 'تصفية حدّدها الرابط الذي جئت منه' })).getByRole('button', { name: /القناة:/ }));

    await waitFor(() => expect(lastQuery(mock).stationSlug).toBeUndefined());
    expect(screen.queryByRole('list', { name: 'تصفية حدّدها الرابط الذي جئت منه' })).not.toBeInTheDocument();
  });

  it('holds the place of the category filter while the categories are on their way, so the other filters do not move', async () => {
    let answer: (() => void) | undefined;

    mock.onGet('/categories/content').reply(
      () =>
        new Promise((resolve) => {
          answer = () => resolve([200, ok([{ id: SEERAH, name: 'السيرة النبوية', slug: 'seerah' }])]);
        }),
    );
    finishApiMock(mock);
    renderApp('/discover');

    await screen.findByRole('region', { name: 'اكتشف' });
    await waitFor(() => expect(answer).toBeDefined());

    const filter = screen.getByLabelText('القسم');

    expect(within(filter).getAllByRole('option').map((option) => option.textContent)).toEqual(['الكل']);
    expect(filter.compareDocumentPosition(screen.getByLabelText('اللغة')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    answer?.();

    await waitFor(() => expect(within(screen.getByLabelText('القسم')).getAllByRole('option').map((option) => option.textContent)).toEqual(['الكل', 'السيرة النبوية']));
    // The same control all along: nothing was taken out and put back.
    expect(screen.getByLabelText('القسم')).toBe(filter);
  });

  it('leaves the category filter out once it is known that there are no categories', async () => {
    mock.onGet('/categories/content').reply(200, ok([]));
    finishApiMock(mock);
    renderApp('/discover');

    await screen.findByRole('region', { name: 'اكتشف' });
    await waitFor(() => expect(screen.queryByLabelText('القسم')).not.toBeInTheDocument());
    expect(screen.getByLabelText('اللغة')).toBeInTheDocument();
  });

  it('ignores what is not a kind, an order or a filter of this page', async () => {
    finishApiMock(mock);
    renderApp('/discover?type=LiveBroadcast&sort=Random&section=recent');

    await screen.findByRole('region', { name: 'اكتشف' });

    await waitFor(() => expect(lastQuery(mock)).toMatchObject({ sort: 'Latest' }));
    expect(lastQuery(mock).type).toBeUndefined();
    // A section that is not the id of a category would be refused by the API and leave the page with an error.
    expect(lastQuery(mock).categoryId).toBeUndefined();
    expect(screen.getByRole('tab', { name: 'كل الأنواع' })).toHaveAttribute('aria-selected', 'true');
  });
});
