import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import type { ContentSummary } from '@/modules/content';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, stations, users } from '@/test/harness';
import { episode, hub, podcast } from '@/test/podcastApi';

import type { FavoriteItem, LibraryState } from './types/favorites.types';

const L = arCommon.library;

function content(id: string, title: string): ContentSummary {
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

function state(overrides: Partial<LibraryState> = {}): LibraryState {
  return { content: [], podcasts: [], episodes: [], stations: [], following: [], favoritesLimit: 2000, ...overrides };
}

function favorite(id: string, item: Partial<FavoriteItem>): FavoriteItem {
  return { id, type: 'Content', targetId: id, addedAt: '2026-12-20T10:00:00Z', content: null, podcast: null, episode: null, station: null, ...item };
}

describe('favorites and followed channels', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('sends a visitor who presses the heart to the sign-in page, and back to where they were', async () => {
    mock.onGet('/podcast-hub').reply(200, ok(hub({ latestEpisodes: [episode('e1')], podcasts: [podcast('p1')], podcastCount: 1 })));
    finishApiMock(mock);

    const { user, router } = renderApp('/podcasts');
    const heart = await screen.findByRole('button', { name: `${L.addFavorite}: حلقة e1` });

    expect(heart).toHaveAttribute('aria-pressed', 'false');

    await user.click(heart);

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe(`?returnUrl=${encodeURIComponent('/podcasts')}`);
    expect(mock.history.put).toHaveLength(0);
  });

  it('shows on a card what the member saved, and saves and removes with one press', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/library/state').reply(200, ok(state({ episodes: ['e1'] })));
    mock.onGet('/podcast-hub').reply(200, ok(hub({ latestEpisodes: [episode('e1')], podcasts: [podcast('p1')], podcastCount: 1 })));
    mock.onPut('/me/favorites/Podcast/p1').reply(200, ok({ type: 'Podcast', targetId: 'p1', isFavorite: true }));
    mock.onDelete('/me/favorites/Episode/e1').reply(200, ok({ type: 'Episode', targetId: 'e1', isFavorite: false }));
    finishApiMock(mock);

    const { user } = renderApp('/podcasts');
    const saved = await screen.findByRole('button', { name: `${L.removeFavorite}: حلقة e1` });

    expect(saved).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: `${L.addFavorite}: برنامج p1` }));

    expect(await screen.findByRole('button', { name: `${L.removeFavorite}: برنامج p1` })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText(L.saved)).toBeInTheDocument();
    expect(mock.history.put.map((request) => request.url)).toEqual(['/me/favorites/Podcast/p1']);

    await user.click(saved);

    expect(await screen.findByRole('button', { name: `${L.addFavorite}: حلقة e1` })).toHaveAttribute('aria-pressed', 'false');
    expect(mock.history.delete.map((request) => request.url)).toEqual(['/me/favorites/Episode/e1']);
  });

  it('puts the heart back when the server refuses, and says why', async () => {
    signInAs(mock, users.member);
    mock.onGet('/podcast-hub').reply(200, ok(hub({ podcasts: [podcast('p1')], podcastCount: 1 })));
    mock.onPut('/me/favorites/Podcast/p1').reply(409, fail('favorites_limit_reached', 'A member can keep at most 2000 favorites.'));
    finishApiMock(mock);

    const { user } = renderApp('/podcasts');

    await user.click(await screen.findByRole('button', { name: `${L.addFavorite}: برنامج p1` }));

    expect(await screen.findByText(arCommon.errors.favorites_limit_reached)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `${L.addFavorite}: برنامج p1` })).toHaveAttribute('aria-pressed', 'false');
  });

  it('lists the favorites of every kind and filters them by kind', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/library/state').reply(200, ok(state({ content: ['c1'], podcasts: ['p1'], stations: [stations[1].id] })));
    mock.onGet('/me/favorites').reply((config) => {
      const all = [
        favorite('f1', { type: 'Content', targetId: 'c1', content: content('c1', 'درس التفسير') }),
        favorite('f2', { type: 'Podcast', targetId: 'p1', podcast: podcast('p1') }),
        favorite('f3', { type: 'Station', targetId: stations[1].id, station: stations[1] }),
      ];
      const type = (config.params as { type?: string } | undefined)?.type;

      return [200, ok(paged(all.filter((item) => !type || item.type === type), undefined, 1, 12))];
    });
    finishApiMock(mock);

    const { user } = renderApp('/account/favorites');
    const main = within(await screen.findByRole('main'));

    expect(await main.findByRole('link', { name: 'درس التفسير' })).toHaveAttribute('href', '/content/c1');
    expect(main.getByRole('link', { name: 'برنامج p1' })).toBeInTheDocument();
    expect(main.getByRole('link', { name: stations[1].name })).toBeInTheDocument();

    await user.click(main.getByRole('tab', { name: L.tabs.Podcast }));

    await waitFor(() => expect(main.queryByRole('link', { name: 'درس التفسير' })).not.toBeInTheDocument());
    expect(main.getByRole('link', { name: 'برنامج p1' })).toBeInTheDocument();
    expect(mock.history.get.filter((request) => request.url === '/me/favorites').at(-1)?.params).toMatchObject({ type: 'Podcast', page: 1 });
  });

  it('says so when nothing was saved', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/favorites').reply(200, ok(paged([], 0, 1, 12)));
    finishApiMock(mock);
    renderApp('/account/favorites');

    expect(await screen.findByText(L.favoritesEmpty)).toBeInTheDocument();
  });

  it('does not show the pages of a member to a visitor', async () => {
    finishApiMock(mock);

    const { router } = renderApp('/account/following');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(mock.history.get.some((request) => request.url?.startsWith('/me/'))).toBe(false);
  });

  it('shows the followed channels with their latest content', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/library/state').reply(200, ok(state({ following: [stations[1].id] })));
    mock.onGet('/me/following').reply(200, ok([stations[1]]));
    mock.onGet('/me/following/feed').reply(200, ok(paged([content('c9', 'تلاوة جديدة')], 1, 1, 12)));
    finishApiMock(mock);

    renderApp('/account/following');

    const main = within(await screen.findByRole('main'));

    expect(await main.findByRole('heading', { level: 2, name: L.followedChannels })).toBeInTheDocument();
    expect(main.getByRole('link', { name: stations[1].name })).toBeInTheDocument();
    expect(await main.findByRole('link', { name: 'تلاوة جديدة' })).toHaveAttribute('href', '/content/c9');
  });
});
