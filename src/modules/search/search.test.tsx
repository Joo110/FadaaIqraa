import { screen, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import arMedia from '@/i18n/locales/ar/media.json';
import { createApiMock, finishApiMock, ok, paged, renderApp, stations } from '@/test/harness';
import { episode, podcast } from '@/test/podcastApi';

import type { SearchResult } from './types/search.types';

const S = arCommon.search;
const P = arMedia.podcasts;

function result(overrides: Partial<SearchResult> = {}): SearchResult {
  return { query: 'القمر', content: paged([], 0, 1, 12), stations: [], courses: [], questions: [], podcasts: [], episodes: [], ...overrides };
}

/** The headings of the result groups, leaving out those of the footer. */
function groups(): string[] {
  return within(screen.getByRole('main'))
    .queryAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent ?? '');
}

describe('search of the whole site', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists the podcasts and the episodes that match, each leading to its own page', async () => {
    mock.onGet('/search').reply(
      200,
      ok(result({ podcasts: [podcast('p1', { title: 'مجالس القمر' })], episodes: [episode('e1', { title: 'حلقة القمر الأولى' }), episode('e2', { title: 'حلقة القمر الثانية', mediaType: 'Video' })] })),
    );
    finishApiMock(mock);
    renderApp(`/search?q=${encodeURIComponent('القمر')}`);

    expect(await screen.findByRole('link', { name: 'مجالس القمر' })).toHaveAttribute('href', '/podcasts/podcast-p1');
    expect(screen.getByRole('link', { name: 'حلقة القمر الأولى' })).toHaveAttribute('href', '/episodes/episode-e1');
    expect(screen.getByRole('link', { name: 'حلقة القمر الثانية' })).toHaveAttribute('href', '/episodes/episode-e2');
    expect(groups()).toEqual([P.title, P.episodes]);
    expect(screen.queryByText(S.emptyTitle)).not.toBeInTheDocument();
    expect((mock.history.get.find((request) => request.url === '/search')?.params as { q?: string }).q).toBe('القمر');
  });

  it('shows podcasts next to the other kinds of result, after them', async () => {
    mock.onGet('/search').reply(200, ok(result({ stations: stations.slice(0, 1), podcasts: [podcast('p1')], episodes: [episode('e1')] })));
    finishApiMock(mock);
    renderApp('/search?q=abc');

    expect(await screen.findByRole('link', { name: 'برنامج p1' })).toBeInTheDocument();
    expect(groups()).toEqual([S.stations, P.title, P.episodes]);
  });

  it('says that nothing matches only when no kind of result does, podcasts included', async () => {
    mock.onGet('/search').reply(200, ok(result()));
    finishApiMock(mock);
    renderApp('/search?q=abc');

    expect(await screen.findByText(S.emptyTitle)).toBeInTheDocument();
    expect(groups()).toEqual([]);
  });

  it('still works with an API that does not answer with podcasts yet', async () => {
    const { podcasts: _podcasts, episodes: _episodes, ...older } = result({ stations: stations.slice(0, 1) });

    mock.onGet('/search').reply(200, ok(older));
    finishApiMock(mock);
    renderApp('/search?q=abc');

    expect(await screen.findByRole('heading', { level: 2, name: S.stations })).toBeInTheDocument();
    expect(groups()).toEqual([S.stations]);
  });
});
