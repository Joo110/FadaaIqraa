import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import { searchResult } from '@/test/discoveryApi';
import { createApiMock, finishApiMock, ok, paged, renderApp } from '@/test/harness';
import { contentSummary } from '@/test/seriesApi';

import { highlightParts, searchWords } from '@/shared/utils/highlight';

const S = arCommon.search;
const RECENT_KEY = 'fadaa-iqraa.recent-searches';

function searchRequests(mock: MockAdapter): Array<Record<string, unknown>> {
  return mock.history.get.filter((request) => request.url === '/search').map((request) => request.params as Record<string, unknown>);
}

describe('search: filters, corrections and suggestions', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('sends every chosen filter with the search and keeps it in the address', async () => {
    mock.onGet('/search').reply(200, ok(searchResult({ content: paged([contentSummary('c1', 'تفسير سورة القمر')], 1, 1, 12), types: [{ type: 'Video', count: 1 }] })));
    finishApiMock(mock);
    const { user, router } = renderApp(`/search?q=${encodeURIComponent('القمر')}`);

    await screen.findByRole('link', { name: 'تفسير سورة القمر' });
    await user.selectOptions(screen.getByLabelText(S.filters.duration), 'Long');
    await user.selectOptions(screen.getByLabelText(S.filters.sort), 'Popular');

    await waitFor(() => expect(searchRequests(mock).at(-1)).toMatchObject({ q: 'القمر', duration: 'Long', sort: 'Popular', page: 1 }));
    expect(new URLSearchParams(router.state.location.search).get('duration')).toBe('Long');
    expect(new URLSearchParams(router.state.location.search).get('sort')).toBe('Popular');
    expect(screen.getByText(S.filters.contentOnly)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: S.filters.clear }));

    await waitFor(() => expect(new URLSearchParams(router.state.location.search).get('duration')).toBeNull());
    // The order is not a filter of the items: clearing the filters leaves it as chosen.
    expect(new URLSearchParams(router.state.location.search).get('sort')).toBe('Popular');
  });

  it('counts the matches of each type and narrows to one when it is pressed', async () => {
    mock.onGet('/search').reply(
      200,
      ok(
        searchResult({
          content: paged([contentSummary('c1', 'القمر في القرآن'), contentSummary('c2', 'منازل القمر', { type: 'Article' })], 2, 1, 12),
          types: [
            { type: 'Video', count: 1 },
            { type: 'Article', count: 1 },
          ],
        }),
      ),
    );
    finishApiMock(mock);
    const { user } = renderApp('/search?q=القمر');

    const chips = within(await screen.findByRole('group', { name: S.filters.type }));

    expect(chips.getByRole('button', { name: `${S.filters.allTypes} (2)` })).toHaveAttribute('aria-pressed', 'true');

    await user.click(chips.getByRole('button', { name: `${arCommon.enums.contentType.Article} (1)` }));

    await waitFor(() => expect(searchRequests(mock).at(-1)).toMatchObject({ type: 'Article' }));
  });

  it('says which word it searched for instead, and searches for the typed one when asked', async () => {
    mock.onGet('/search').reply((config) => {
      const exact = (config.params as { exact?: boolean }).exact === true;

      return [200, ok(exact ? searchResult({ query: 'القمرر' }) : searchResult({ query: 'القمر', correctedFrom: 'القمرر', content: paged([contentSummary('c1', 'سورة القمر')], 1, 1, 12), types: [{ type: 'Video', count: 1 }] }))];
    });
    finishApiMock(mock);
    const { user } = renderApp(`/search?q=${encodeURIComponent('القمرر')}`);

    await user.click(await screen.findByRole('button', { name: S.searchInstead.replace('{{query}}', 'القمرر') }));

    await waitFor(() => expect(searchRequests(mock).at(-1)).toMatchObject({ q: 'القمرر', exact: true }));
    expect(await screen.findByText(S.emptyTitle)).toBeInTheDocument();
  });

  it('marks the words of the query in the titles it found, however they were written', async () => {
    mock.onGet('/search').reply(200, ok(searchResult({ query: 'القران', content: paged([contentSummary('c1', 'تلاوة من القُرْآن الكريم')], 1, 1, 12), types: [{ type: 'Video', count: 1 }] })));
    finishApiMock(mock);
    renderApp(`/search?q=${encodeURIComponent('القران')}`);

    const link = await screen.findByRole('link', { name: 'تلاوة من القُرْآن الكريم' });

    expect(link.querySelector('mark')).toHaveTextContent('القُرْآن');
  });

  it('folds letters the way the server does before it compares two texts', () => {
    expect(searchWords('  القُرْآن   الكريم، القرآن ')).toEqual(['القران', 'الكريم']);
    expect(searchWords('Écoute ١٢٣')).toEqual(['ecoute', '123']);
    expect(highlightParts('سورة البقرة', searchWords('بقره'))).toEqual([
      { text: 'سورة ال', match: false },
      { text: 'بقرة', match: true },
    ]);
    expect(highlightParts('لا شيء', searchWords('قمر'))).toEqual([{ text: 'لا شيء', match: false }]);
  });

  it('offers titles while the visitor types and opens the one that is chosen with the keyboard', async () => {
    mock.onGet('/search/suggest').reply(
      200,
      ok([
        { id: 's-1', kind: 'Series', title: 'قصص الأنبياء', slug: 'prophets', contentType: null, imageUrl: null },
        { id: 'cat-1', kind: 'Category', title: 'القصص', slug: 'stories', contentType: null, imageUrl: null },
      ]),
    );
    mock.onGet('/search/trending').reply(200, ok([]));
    finishApiMock(mock);
    const { user, router } = renderApp('/search');

    const box = await within(await screen.findByRole('main')).findByRole('combobox');

    await user.type(box, 'قصص');

    const list = await screen.findAllByRole('listbox', { name: S.suggestions });
    const options = await within(list[list.length - 1] as HTMLElement).findAllByRole('option');

    await waitFor(() => expect(within(list[list.length - 1] as HTMLElement).getAllByRole('option')).toHaveLength(3));
    expect(options[0]).toHaveTextContent('قصص');
    expect((mock.history.get.find((request) => request.url === '/search/suggest')?.params as { q?: string }).q).toBe('قصص');

    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe('/discover?section=cat-1'));
  });

  it('remembers on this device what was searched for and lets it be forgotten', async () => {
    mock.onGet('/search').reply(200, ok(searchResult()));
    mock.onGet('/search/trending').reply(200, ok([{ term: 'رمضان' }]));
    finishApiMock(mock);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(['الحج']));
    const { user, router } = renderApp('/search');

    const recent = within(await screen.findByRole('region', { name: S.recent }));

    expect(recent.getByRole('button', { name: 'الحج' })).toBeInTheDocument();
    await user.click(within(await screen.findByRole('region', { name: S.trending })).getByRole('button', { name: 'رمضان' }));

    await waitFor(() => expect(router.state.location.search).toBe(`?q=${encodeURIComponent('رمضان')}`));
    expect(mock.history.get.some((request) => request.url === '/search' && (request.params as { q?: string }).q === 'رمضان')).toBe(true);

    await router.navigate('/search');
    await user.click(await screen.findByRole('button', { name: S.forget.replace('{{query}}', 'الحج') }));

    await waitFor(() => expect(screen.queryByRole('button', { name: 'الحج' })).not.toBeInTheDocument());
    expect(JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]')).not.toContain('الحج');
  });
});
