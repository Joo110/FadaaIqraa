import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { adminStation, createApiMock, finishApiMock, ok, paged, renderApp, signInAs, stations, users } from '@/test/harness';

import { safeReturnUrl } from './components/RouteGuards';

describe('protected routes and admin permissions', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/stations').reply(200, ok(paged(stations)));
  });

  afterEach(() => {
    mock.restore();
  });

  it('sends an anonymous visitor from the dashboard to the sign-in page', async () => {
    finishApiMock(mock);
    const { router } = renderApp('/admin/stations?status=Live');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe(`?returnUrl=${encodeURIComponent('/admin/stations?status=Live')}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url?.startsWith('/admin'))).toBe(false);
  });

  it('never renders the dashboard for a regular member', async () => {
    signInAs(mock, users.member);
    finishApiMock(mock);
    renderApp('/admin');

    expect(await screen.findByRole('heading', { level: 1, name: 'الدخول غير مصرّح' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'أقسام لوحة التحكم' })).not.toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url?.startsWith('/admin'))).toBe(false);
  });

  it('does not offer the dashboard link to a regular member', async () => {
    signInAs(mock, users.member);
    finishApiMock(mock);
    const { user } = renderApp('/stations');

    await user.click(await screen.findByRole('button', { name: 'قائمة الحساب' }));

    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'حسابي' })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: 'لوحة التحكم' })).not.toBeInTheDocument();
  });

  it('shows staff only the sections their permissions allow', async () => {
    signInAs(mock, users.stationViewer);
    mock.onGet('/admin/dashboard/statistics').reply(404);
    mock.onGet('/admin/stations').reply(200, ok(paged(stations.map((item) => adminStation(item)))));
    finishApiMock(mock);
    renderApp('/admin/stations');

    const sidebar = await screen.findByRole('navigation', { name: 'أقسام لوحة التحكم' });
    expect(within(sidebar).getByRole('link', { name: 'المحطات' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'المحتوى' })).toBeInTheDocument();
    expect(within(sidebar).queryByRole('link', { name: 'المستخدمون' })).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole('link', { name: 'الإعدادات' })).not.toBeInTheDocument();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('إقرأ للقرآن الكريم')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة محطة' })).not.toBeInTheDocument();
    expect(within(table).queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
    expect(within(table).queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
  });

  it('blocks a staff page that the user has no permission for, even by direct address', async () => {
    signInAs(mock, users.stationViewer);
    mock.onGet('/admin/dashboard/statistics').reply(404);
    finishApiMock(mock);
    renderApp('/admin/users');

    expect(await screen.findByRole('heading', { level: 1, name: 'الدخول غير مصرّح' })).toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/admin/users')).toBe(false);
  });

  it('takes staff without the dashboard permission to their first allowed section', async () => {
    signInAs(mock, users.specialist);
    mock.onGet('/admin/questions').reply(200, ok(paged([])));
    mock.onGet('/categories/questions').reply(200, ok([]));
    finishApiMock(mock);
    const { router } = renderApp('/admin');

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/questions'));
    expect(await screen.findByRole('heading', { level: 1, name: 'الأسئلة' })).toBeInTheDocument();
  });

  it('accepts only same-site return addresses', () => {
    expect(safeReturnUrl('/account/courses')).toBe('/account/courses');
    expect(safeReturnUrl('https://evil.example')).toBe('/');
    expect(safeReturnUrl('//evil.example')).toBe('/');
    expect(safeReturnUrl('/\\evil.example')).toBe('/');
    expect(safeReturnUrl(null, '/admin')).toBe('/admin');
  });
});
