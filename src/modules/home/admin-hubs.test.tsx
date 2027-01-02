import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import { createApiMock, finishApiMock, ok, renderApp, serverLanguages, signInAs, users } from '@/test/harness';
import { adminRow, HOME_CATEGORIES, HOME_PODCAST_CATEGORIES, HOME_TEMPLATES } from '@/test/homeApi';
import { mockMedia } from '@/test/mediaApi';
import { mockAdminStations } from '@/test/stationApi';

import type { AdminHomeRow, CreateFromTemplateRequest, SaveHomeRowRequest } from './types/home.types';

const H = arAdmin.home;

function body<T>(request: { data?: unknown } | undefined): T {
  return JSON.parse(String(request?.data ?? '{}')) as T;
}

/** The sections of every page, kept apart by the page they are on, the way the API keeps them. */
function mockRows(mock: MockAdapter, rows: AdminHomeRow[]): { rows: AdminHomeRow[] } {
  const backend = { rows: [...rows] };
  let sequence = 0;

  mock.onGet('/admin/home/rows').reply((config) => {
    const page = (config.params as { page?: string } | undefined)?.page ?? 'home';

    return [200, ok(backend.rows.filter((row) => (row.page ?? 'home') === page).sort((first, second) => first.displayOrder - second.displayOrder))];
  });
  mock.onGet('/admin/home/section-templates').reply(200, ok(HOME_TEMPLATES.map((template) => ({ ...template, alreadyAdded: template.key === 'featured' }))));
  mock.onPost('/admin/home/rows/from-template').reply((config) => {
    const request = body<CreateFromTemplateRequest>(config);
    const template = HOME_TEMPLATES.find((candidate) => candidate.key === request.key);

    sequence += 1;

    const created = adminRow(`made-${sequence}`, { title: template?.title ?? '', titleAr: template?.title ?? '', selection: template?.selection ?? 'Latest', page: request.page ?? 'home', displayOrder: 50 + sequence, shownItemCount: 2 });

    backend.rows.push(created);

    return [201, ok(created)];
  });
  mock.onPost('/admin/home/rows').reply((config) => {
    const request = body<SaveHomeRowRequest>(config);

    sequence += 1;

    const created = adminRow(`made-${sequence}`, { title: request.titleAr, titleAr: request.titleAr, selection: request.selection, page: request.page ?? 'home', displayOrder: 50 + sequence });

    backend.rows.push(created);

    return [201, ok(created)];
  });
  mock.onPut('/admin/home/rows/order').reply((config) => {
    const { ids } = body<{ ids: string[] }>(config);

    backend.rows = backend.rows.map((row) => (ids.includes(row.id) ? { ...row, displayOrder: ids.indexOf(row.id) + 1 } : row));

    return [204];
  });

  return backend;
}

describe('themed pages in the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
    mockAdminStations(mock);
    mockMedia(mock, []);
    mock.onGet('/admin/languages').reply(200, ok(serverLanguages));
    mock.onGet('/categories/content').reply(200, ok(HOME_CATEGORIES));
    mock.onGet('/podcast-categories').reply(200, ok(HOME_PODCAST_CATEGORIES));
  });

  afterEach(() => {
    mock.restore();
  });

  it('are composed one at a time: the page is chosen by a tab and kept in the address', async () => {
    mockRows(mock, [
      adminRow('home-row', { title: 'للصفحة الرئيسية' }),
      adminRow('q1', { title: 'أحدث التلاوات', titleAr: 'أحدث التلاوات', page: 'quran', displayOrder: 1, shownItemCount: 4 }),
      adminRow('q2', { title: 'تفسير', titleAr: 'تفسير', page: 'quran', displayOrder: 2, shownItemCount: 0 }),
    ]);
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/home?page=quran');

    const tabs = within(await screen.findByRole('tablist', { name: H.pages.label }));

    expect(tabs.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(Object.values(H.pages.names));
    expect(tabs.getByRole('tab', { name: H.pages.names.quran })).toHaveAttribute('aria-selected', 'true');

    const listElement = await screen.findByRole('list', { name: H.hub.title });
    const list = within(listElement);
    // The lines of the list itself: a line holds smaller lists of its own (the languages it is translated into).
    const lines = () => Array.from(listElement.children) as HTMLElement[];

    expect(lines().map((item) => within(item).getAllByText(/^(أحدث التلاوات|تفسير)$/)[0]?.textContent)).toEqual(['أحدث التلاوات', 'تفسير']);
    expect(list.queryByText('للصفحة الرئيسية')).not.toBeInTheDocument();
    // A section with nothing to show is left out of the page, and the dashboard says so.
    expect(within(lines()[1] as HTMLElement).getByText(H.rows.emptyNow)).toBeInTheDocument();
    expect(within(lines()[0] as HTMLElement).queryByText(H.rows.emptyNow)).not.toBeInTheDocument();
    expect(screen.getByText(H.hub.quranHint)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: H.hub.open })).toHaveAttribute('href', '/quran');
    expect((mock.history.get.find((request) => request.url === '/admin/home/rows')?.params as { page?: string }).page).toBe('quran');

    await user.click(within(lines()[0] as HTMLElement).getByRole('button', { name: arAdmin.stations.moveDown }));

    await waitFor(() => expect(body<{ ids: string[] }>(mock.history.put.find((request) => request.url === '/admin/home/rows/order')).ids).toEqual(['q2', 'q1']));

    await user.click(tabs.getByRole('tab', { name: H.pages.names.ramadan }));

    await waitFor(() => expect(router.state.location.search).toBe('?page=ramadan'));
    expect(await screen.findByText(H.hub.empty)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: H.hub.seasonSettings })).toHaveAttribute('href', '/admin/settings?group=season');

    await user.click(tabs.getByRole('tab', { name: H.pages.names.home }));

    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('take sections from the templates that suit every visitor, and place them on the page that is open', async () => {
    mockRows(mock, []);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home?page=family');

    await user.click(await screen.findByRole('button', { name: H.layout.addSection }));

    const dialog = within(await screen.findByRole('dialog', { name: H.templates.title }));

    await dialog.findByText('الرائج الآن');
    // What is filled for one member belongs to the home page only.
    expect(dialog.queryByText('مفضلتي')).not.toBeInTheDocument();
    // What the home page already has says nothing about this page.
    expect(dialog.queryByText(H.templates.added)).not.toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: `${H.templates.add}: الرائج الآن` }));

    await waitFor(() => expect(mock.history.post.some((request) => request.url === '/admin/home/rows/from-template')).toBe(true));
    expect(body<CreateFromTemplateRequest>(mock.history.post.find((request) => request.url === '/admin/home/rows/from-template'))).toMatchObject({ key: 'trending', page: 'family' });

    // The dialog stays open so that several sections can be added in a row; its own button closes it.
    await user.click(dialog.getAllByRole('button', { name: arCommon.actions.close }).at(-1) as HTMLElement);

    expect(await within(await screen.findByRole('list', { name: H.hub.title })).findByText('الرائج الآن')).toBeInTheDocument();
  });

  it('offer no rule that is filled per person when a section is written by hand', async () => {
    mockRows(mock, []);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home?page=hajj');

    await user.click(await screen.findByRole('button', { name: H.layout.addSection }));
    await user.click(within(await screen.findByRole('dialog', { name: H.templates.title })).getByRole('button', { name: H.templates.custom }));

    const dialog = within(await screen.findByRole('dialog', { name: H.layout.addSection }));
    const rules = within(dialog.getByLabelText(H.rows.selection))
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'));

    expect(rules).toContain('Latest');
    expect(rules).toContain('Series');
    expect(rules).not.toContain('Favorites');
    expect(rules).not.toContain('Recommended');
    expect(rules).not.toContain('FromCountry');
    expect(rules).not.toContain('ContinueWatching');

    await user.type(dialog.getByRole('textbox', { name: new RegExp(`^${arCommon.fields.title}`) }), 'مناسك الحج');
    await user.click(dialog.getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(mock.history.post.some((request) => request.url === '/admin/home/rows')).toBe(true));
    expect(body<SaveHomeRowRequest>(mock.history.post.find((request) => request.url === '/admin/home/rows'))).toMatchObject({ titleAr: 'مناسك الحج', selection: 'Latest', page: 'hajj' });
  });
});
