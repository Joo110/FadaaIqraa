import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { changeLanguage } from '@/i18n/config';
import trAdmin from '@/i18n/locales/tr/admin.json';
import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { mockAdminStations } from '@/test/stationApi';

function contentRequests(mock: MockAdapter): Record<string, unknown>[] {
  return mock.history.get.filter((entry) => entry.url === '/admin/content').map((entry) => entry.params as Record<string, unknown>);
}

describe('digital library section of the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mockAdminStations(mock);
    mock.onGet('/admin/content').reply(200, ok(paged([])));
  });

  afterEach(() => {
    mock.restore();
  });

  it('is listed among the dashboard sections', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/stations');

    const sidebar = await screen.findByRole('navigation', { name: 'أقسام لوحة التحكم' });

    expect(within(sidebar).getByRole('link', { name: 'المكتبة الرقمية' })).toHaveAttribute('href', '/admin/library');
  });

  it('carries its name in another interface language', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    await changeLanguage('tr');
    renderApp('/admin/library');

    expect(await screen.findByRole('heading', { level: 1, name: trAdmin.nav.library })).toBeInTheDocument();

    const sidebar = screen.getAllByRole('navigation', { name: trAdmin.shell.sidebarLabel })[0] as HTMLElement;
    expect(within(sidebar).getByRole('link', { name: trAdmin.nav.library })).toHaveAttribute('aria-current', 'page');
  });

  it('manages library items through the content API, limited to books and articles', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/library');

    expect(await screen.findByRole('heading', { level: 1, name: 'المكتبة الرقمية' })).toBeInTheDocument();
    await waitFor(() => expect(contentRequests(mock)).toContainEqual({ type: 'Book', page: 1, pageSize: 20 }));

    const typeFilter = screen.getByLabelText('النوع');
    expect(within(typeFilter).getAllByRole('option').map((option) => option.textContent)).toEqual(['كتاب', 'مقالة']);
    expect(typeFilter).toHaveValue('Book');
    expect(screen.getByRole('link', { name: 'إضافة محتوى' })).toHaveAttribute('href', '/admin/content/new?type=Book');

    await user.selectOptions(typeFilter, 'Article');

    await waitFor(() => expect(contentRequests(mock)).toContainEqual({ type: 'Article', page: 1, pageSize: 20 }));
    expect(router.state.location.search).toBe('?type=Article');
    expect(screen.getByRole('link', { name: 'إضافة محتوى' })).toHaveAttribute('href', '/admin/content/new?type=Article');
    expect(contentRequests(mock).every((params) => params.type === 'Book' || params.type === 'Article')).toBe(true);
  });

  it('ignores a type in the address that the library does not hold', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/library?type=Video');

    await screen.findByRole('heading', { level: 1, name: 'المكتبة الرقمية' });

    await waitFor(() => expect(contentRequests(mock)).toContainEqual({ type: 'Book', page: 1, pageSize: 20 }));
    expect(contentRequests(mock).some((params) => params.type === 'Video')).toBe(false);
  });

  it('keeps the full content list unchanged, with every type and an "all" choice', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/content');

    await screen.findByRole('heading', { level: 1, name: 'المحتوى' });

    const typeFilter = screen.getByLabelText('النوع');
    expect(within(typeFilter).getAllByRole('option')).toHaveLength(9);
    expect(typeFilter).toHaveValue('');
    await waitFor(() => expect(contentRequests(mock)).toContainEqual({ page: 1, pageSize: 20 }));
  });

  it('starts a new library item with the chosen type', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/content/new?type=Book');

    await screen.findByRole('heading', { level: 1, name: 'إضافة محتوى' });

    expect(within(screen.getByRole('main')).getByLabelText(/^النوع/)).toHaveValue('Book');
  });

  it('offers no "add" to a user who may only view content', async () => {
    signInAs(mock, { ...users.stationViewer, permissions: [PERMISSIONS.contentView] });
    finishApiMock(mock);
    renderApp('/admin/library');

    await screen.findByRole('heading', { level: 1, name: 'المكتبة الرقمية' });

    expect(screen.queryByRole('link', { name: 'إضافة محتوى' })).not.toBeInTheDocument();
  });

  it('is closed to a user without the content permission', async () => {
    signInAs(mock, { ...users.stationViewer, permissions: [PERMISSIONS.stationsView] });
    finishApiMock(mock);
    renderApp('/admin/library');

    expect(await screen.findByRole('heading', { level: 1, name: 'الدخول غير مصرّح' })).toBeInTheDocument();
    expect(contentRequests(mock)).toHaveLength(0);
  });
});
