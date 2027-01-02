import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import arNavigation from '@/i18n/locales/ar/navigation.json';
import { HOME_SECTION_KEYS } from '@/modules/home/types/home.types';
import type { HomeData, HomeSectionView } from '@/modules/home/types/home.types';
import { createApiMock, finishApiMock, ok, paged, publicSettings, renderApp, signInAs, stations, users } from '@/test/harness';
import { contentSummary, seriesSummary } from '@/test/seriesApi';
import { mockPublicStations } from '@/test/stationApi';

import type { WatchItem } from './types/favorites.types';

const L = arCommon.library;

function watched(id: string, title: string, overrides: Partial<WatchItem> = {}): WatchItem {
  return { content: contentSummary(id, title), positionSeconds: 300, durationSeconds: 1200, isCompleted: false, watchedAt: '2027-01-01T09:00:00Z', ...overrides };
}

describe('viewing history', () => {
  let mock: MockAdapter;
  let rows: WatchItem[];

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.member);
    rows = [watched('c-1', 'تفسير سورة الكهف'), watched('c-2', 'قصة أصحاب الأخدود', { positionSeconds: 900, durationSeconds: 900, isCompleted: true, watchedAt: '2026-12-30T09:00:00Z' })];
    mock.onGet('/me/history').reply(() => [200, ok(paged(rows, undefined, 1, 24))]);
    mock.onDelete(/\/me\/history\/.+/).reply((config) => {
      rows = rows.filter((row) => !config.url?.endsWith(row.content.id));

      return [204];
    });
    mock.onDelete('/me/history').reply(() => {
      rows = [];

      return [204];
    });
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists what was watched with how far the member got, and is reached from the account menu', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/account/history');

    expect(await screen.findByRole('heading', { level: 1, name: L.historyTitle })).toBeInTheDocument();

    const started = (await screen.findByRole('link', { name: 'تفسير سورة الكهف' })).closest('li') as HTMLElement;
    const finished = screen.getByRole('link', { name: 'قصة أصحاب الأخدود' }).closest('li') as HTMLElement;

    expect(within(started).getByText('شوهد: 25٪')).toBeInTheDocument();
    expect(within(started).getByText(new RegExp(L.watchedOn))).toBeInTheDocument();
    // A finished item carries no line, only that it was watched to the end.
    expect(within(finished).queryByText(/شوهد: \d+٪/)).not.toBeInTheDocument();
    expect(within(finished).getByText(new RegExp(L.watchedFully))).toBeInTheDocument();
    expect(mock.history.get.find((request) => request.url === '/me/history')?.params).toEqual({ page: 1, pageSize: 24 });

    await user.click(screen.getByRole('button', { name: 'مكتبتي' }));
    expect(within(screen.getByRole('list', { name: 'مكتبتي' })).getByRole('link', { name: new RegExp(arNavigation.account.history) })).toHaveAttribute('href', '/account/history');
  });

  it('takes one item out, then clears the rest after a confirmation', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/account/history');

    await user.click(await screen.findByRole('button', { name: `${L.historyRemove}: تفسير سورة الكهف` }));

    await waitFor(() => expect(screen.queryByRole('link', { name: 'تفسير سورة الكهف' })).not.toBeInTheDocument());
    expect(mock.history.delete.map((request) => request.url)).toEqual(['/me/history/c-1']);
    expect(screen.getByRole('link', { name: 'قصة أصحاب الأخدود' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: L.historyClear }));

    const dialog = await screen.findByRole('dialog', { name: L.historyClear });

    expect(within(dialog).getByText(L.historyClearBody)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: L.historyClear }));

    expect(await screen.findByText(L.historyEmpty)).toBeInTheDocument();
    expect(mock.history.delete.map((request) => request.url)).toEqual(['/me/history/c-1', '/me/history']);
    // With nothing left there is nothing to clear.
    expect(screen.queryByRole('button', { name: L.historyClear })).not.toBeInTheDocument();
  });

  it('sends a visitor to sign in', async () => {
    window.sessionStorage.clear();
    finishApiMock(mock);
    const { router } = renderApp('/account/history');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});

describe('series among the favourites', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.member);
  });

  afterEach(() => {
    mock.restore();
  });

  it('saves a series from its card and lists it under its own tab', async () => {
    let saved: string[] = [];

    mock.onGet('/me/library/state').reply(() => [200, ok({ content: [], podcasts: [], episodes: [], stations: [], series: saved, following: [], favoritesLimit: 2000 })]);
    mock.onGet('/series').reply(200, ok(paged([seriesSummary('sirah', 'السيرة النبوية', { episodeCount: 4 })], undefined, 1, 24)));
    mock.onPut('/me/favorites/Series/sirah').reply(() => {
      saved = ['sirah'];

      return [200, ok({ type: 'Series', targetId: 'sirah', isFavorite: true })];
    });
    mock.onGet('/me/favorites').reply((config) => [
      200,
      ok(paged((config.params as { type?: string }).type === 'Content' ? [] : [{ id: 'f-1', type: 'Series', targetId: 'sirah', addedAt: '2027-01-01T09:00:00Z', content: null, podcast: null, episode: null, station: null, series: seriesSummary('sirah', 'السيرة النبوية') }], undefined, 1, 12)),
    ]);
    finishApiMock(mock);
    const { user, router } = renderApp('/series');

    const button = await screen.findByRole('button', { name: `${L.addFavorite}: السيرة النبوية` });

    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    await waitFor(() => expect(screen.getByRole('button', { name: `${L.removeFavorite}: السيرة النبوية` })).toHaveAttribute('aria-pressed', 'true'));

    await router.navigate('/account/favorites');
    await user.click(await screen.findByRole('tab', { name: L.tabs.Series }));

    expect(await screen.findByRole('link', { name: 'السيرة النبوية' })).toHaveAttribute('href', '/series/sirah');
    expect(mock.history.get.filter((request) => request.url === '/me/favorites').at(-1)?.params).toMatchObject({ type: 'Series' });
  });
});

describe('series and unfinished videos on the home page', () => {
  let mock: MockAdapter;

  const entry = (id: string, title: string, overrides: Partial<HomeSectionView>) => ({
    kind: 'section' as const,
    section: { id, title, style: 'Standard' as const, kind: 'Content' as const, personal: false, moreUrl: null, content: [], broadcasts: [], podcasts: [], episodes: [], ...overrides },
  });

  function home(entries: HomeData['layout']): HomeData {
    return {
      settings: publicSettings,
      stations,
      liveStations: [],
      featuredContent: [contentSummary('featured-1', 'محتوى مميز')],
      latestContent: [],
      popularContent: [],
      academies: [],
      featuredCourses: [],
      banners: [],
      sections: [...HOME_SECTION_KEYS],
      layout: entries,
    };
  }

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/questions').reply(200, ok(paged([])));
    mockPublicStations(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('draws a section of series as posters that lead to their pages', async () => {
    mock.onGet('/home').reply(
      200,
      ok(
        home({
          entries: [entry('series', 'السلاسل والبرامج', { kind: 'Series', style: 'Poster', moreUrl: '/series', series: [seriesSummary('sirah', 'السيرة النبوية', { seasonCount: 2, episodeCount: 4 })] })],
          hasMore: false,
          nextOffset: 1,
        }),
      ),
    );
    finishApiMock(mock);
    renderApp('/');

    const rail = (await screen.findByRole('heading', { name: 'السلاسل والبرامج' })).closest('section') as HTMLElement;

    expect(within(rail).getByRole('link', { name: 'السيرة النبوية' })).toHaveAttribute('href', '/series/sirah');
    expect(within(rail).getByText('المواسم: 2 · الحلقات: 4')).toBeInTheDocument();
    expect(within(rail).getByRole('link', { name: new RegExp(arCommon.actions.viewAll) })).toHaveAttribute('href', '/series');
  });

  it('fills the section of unfinished videos for a member, each with how far they got', async () => {
    signInAs(mock, users.member);
    mock.onGet('/home').reply(200, ok(home({ entries: [entry('continue', 'تابع المشاهدة', { personal: true, moreUrl: '/account/history' })], hasMore: false, nextOffset: 1 })));
    mock.onGet('/me/home/sections').reply(
      200,
      ok([
        entry('continue', 'تابع المشاهدة', {
          personal: true,
          moreUrl: '/account/history',
          content: [contentSummary('c-1', 'تفسير سورة الكهف')],
          progress: [{ contentItemId: 'c-1', positionSeconds: 600, durationSeconds: 1200 }],
        }).section,
      ]),
    );
    finishApiMock(mock);
    renderApp('/');

    const rail = (await screen.findByRole('heading', { name: 'تابع المشاهدة' })).closest('section') as HTMLElement;

    expect(within(rail).getByRole('link', { name: 'تفسير سورة الكهف' })).toHaveAttribute('href', '/content/c-1');
    expect(within(rail).getByText('شوهد: 50٪')).toBeInTheDocument();
  });
});
