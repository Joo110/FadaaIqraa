import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import type { ContentSummary } from '@/modules/content';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';

import type { LibraryState } from './types/favorites.types';

const L = arCommon.library;

function content(id: string, title: string, overrides: Partial<ContentSummary> = {}): ContentSummary {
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

function state(overrides: Partial<LibraryState> = {}): LibraryState {
  return { content: [], podcasts: [], episodes: [], stations: [], following: [], favoritesLimit: 2000, watchLater: [], watchLaterLimit: 1000, ...overrides };
}

describe('watch later', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/categories/content').reply(200, ok([]));
    mock.onGet('/content').reply(200, ok(paged([content('c1', 'درس التفسير'), content('c2', 'مقال عن الصيام', { type: 'Article' })], undefined, 1, 12)));
  });

  afterEach(() => {
    mock.restore();
  });

  it('is offered on what can be watched or heard later, and not on something to read', async () => {
    finishApiMock(mock);
    renderApp('/discover');

    expect(await screen.findByRole('button', { name: `${L.watchLater}: درس التفسير` })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: `${L.watchLater}: مقال عن الصيام` })).not.toBeInTheDocument();
    // An article can still be kept as a favorite.
    expect(screen.getByRole('button', { name: `${L.addFavorite}: مقال عن الصيام` })).toBeInTheDocument();
  });

  it('sends a visitor to sign in first, and back to where they were', async () => {
    finishApiMock(mock);
    const { user, router } = renderApp('/discover');

    await user.click(await screen.findByRole('button', { name: `${L.watchLater}: درس التفسير` }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe(`?returnUrl=${encodeURIComponent('/discover')}`);
    expect(mock.history.put).toHaveLength(0);
  });

  it('saves and removes with one press, and shows on the card what is saved', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/library/state').reply(200, ok(state()));
    mock.onPut('/me/watch-later/c1').reply(200, ok({ contentItemId: 'c1', isSaved: true }));
    mock.onDelete('/me/watch-later/c1').reply(200, ok({ contentItemId: 'c1', isSaved: false }));
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await user.click(await screen.findByRole('button', { name: `${L.watchLater}: درس التفسير` }));

    const saved = await screen.findByRole('button', { name: `${L.removeFromLater}: درس التفسير` });
    expect(saved).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText(L.savedForLater)).toBeInTheDocument();
    expect(mock.history.put.map((request) => request.url)).toEqual(['/me/watch-later/c1']);

    await user.click(saved);

    expect(await screen.findByRole('button', { name: `${L.watchLater}: درس التفسير` })).toHaveAttribute('aria-pressed', 'false');
    expect(await screen.findByText(L.removedFromLater)).toBeInTheDocument();
    expect(mock.history.delete.map((request) => request.url)).toEqual(['/me/watch-later/c1']);
  });

  it('puts the mark back when the server refuses, and says why', async () => {
    signInAs(mock, users.member);
    mock.onPut('/me/watch-later/c1').reply(409, fail('watch_later_limit_reached', 'A member can keep at most 1000 items to watch later.'));
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await user.click(await screen.findByRole('button', { name: `${L.watchLater}: درس التفسير` }));

    expect(await screen.findByText(arCommon.errors.watch_later_limit_reached)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `${L.watchLater}: درس التفسير` })).toHaveAttribute('aria-pressed', 'false');
  });

  it('lists what the member saved, newest first as the API sends it, and takes an item off the list', async () => {
    let saved = [content('c1', 'درس التفسير'), content('c3', 'تلاوة الفجر', { type: 'Audio' })];

    signInAs(mock, users.member);
    mock.onGet('/me/library/state').reply(() => [200, ok(state({ watchLater: saved.map((item) => item.id) }))]);
    mock.onGet('/me/watch-later').reply(() => [200, ok(paged(saved, undefined, 1, 12))]);
    mock.onDelete('/me/watch-later/c3').reply(() => {
      saved = saved.filter((item) => item.id !== 'c3');

      return [200, ok({ contentItemId: 'c3', isSaved: false })];
    });
    finishApiMock(mock);
    const { user } = renderApp('/account/watch-later');

    const main = within(await screen.findByRole('main'));

    expect(await main.findByRole('heading', { level: 1, name: L.watchLaterTitle })).toBeInTheDocument();
    expect(await main.findByRole('link', { name: 'درس التفسير' })).toHaveAttribute('href', '/content/c1');
    expect(main.getByRole('link', { name: 'تلاوة الفجر' })).toBeInTheDocument();
    expect(mock.history.get.filter((request) => request.url === '/me/watch-later').at(-1)?.params).toMatchObject({ page: 1, pageSize: 12 });

    // The button says "remove" once the member's library state has arrived, which may be after the list.
    await user.click(await main.findByRole('button', { name: `${L.removeFromLater}: تلاوة الفجر` }));

    await waitFor(() => expect(main.queryByRole('link', { name: 'تلاوة الفجر' })).not.toBeInTheDocument());
    expect(main.getByRole('link', { name: 'درس التفسير' })).toBeInTheDocument();
  });

  it('says so when nothing is saved, and points at the catalogue', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/watch-later').reply(200, ok(paged([], undefined, 1, 12)));
    finishApiMock(mock);
    renderApp('/account/watch-later');

    expect(await screen.findByText(L.watchLaterEmpty)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: L.browse })).toHaveAttribute('href', '/discover');
  });

  it('is a page for members: a visitor is asked to sign in', async () => {
    finishApiMock(mock);
    const { router } = renderApp('/account/watch-later');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(mock.history.get.some((request) => request.url === '/me/watch-later')).toBe(false);
  });

  it('is one of the entries of the account menu', async () => {
    signInAs(mock, users.member);
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await screen.findByRole('region', { name: 'اكتشف' });
    await user.click(await screen.findByRole('button', { name: arCommon.a11y.userMenu }));

    expect(await screen.findByRole('menuitem', { name: arCommon.library.watchLaterTitle })).toHaveAttribute('href', '/account/watch-later');
  });
});
