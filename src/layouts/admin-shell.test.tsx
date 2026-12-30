import { render, screen, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { i18n } from '@/i18n/config';
import { AdminPage } from '@/shared/components/admin/AdminPage';
import { AdminTrailProvider } from '@/shared/components/admin/AdminTrail';
import { createApiMock, finishApiMock, renderApp, signInAs, users } from '@/test/harness';
import { mockAdminStations } from '@/test/stationApi';

const SIDEBAR_STORAGE_KEY = 'fadaa-iqraa.admin-sidebar';

describe('dashboard shell', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
    mockAdminStations(mock);
    finishApiMock(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('shows where a section page sits, with a way back to the dashboard', async () => {
    renderApp('/admin/stations');

    const trail = await screen.findByRole('navigation', { name: 'مسار التنقل' });

    expect(within(trail).getByRole('link', { name: 'لوحة التحكم' })).toHaveAttribute('href', '/admin');
    expect(within(trail).getByText('المحطات')).toHaveAttribute('aria-current', 'page');
  });

  it('collapses the sidebar to icons, keeps every section reachable by name and remembers the choice', async () => {
    const first = renderApp('/admin/stations');

    const collapse = await screen.findByRole('button', { name: 'طي القائمة الجانبية' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');

    await first.user.click(collapse);

    const expand = screen.getByRole('button', { name: 'توسيع القائمة الجانبية' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(window.localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe('collapsed');

    const sidebar = screen.getAllByRole('navigation', { name: 'أقسام لوحة التحكم' })[0] as HTMLElement;
    const users_ = within(sidebar).getByRole('link', { name: 'المستخدمون' });
    expect(users_).toHaveAttribute('href', '/admin/users');
    expect(users_).toHaveAttribute('title', 'المستخدمون');

    first.unmount();
    renderApp('/admin/stations');

    expect(await screen.findByRole('button', { name: 'توسيع القائمة الجانبية' })).toBeInTheDocument();
  });
});

describe('dashboard breadcrumbs', () => {
  function renderPage(nested: boolean) {
    return render(
      <MemoryRouter>
        <I18nextProvider i18n={i18n}>
          <AdminTrailProvider value={{ home: { label: 'لوحة التحكم', to: '/admin' }, section: { label: 'المحتوى', to: '/admin/content' }, nested }}>
            <AdminPage title="إضافة محتوى">
              <p>نموذج</p>
            </AdminPage>
          </AdminTrailProvider>
        </I18nextProvider>
      </MemoryRouter>,
    );
  }

  it('adds the page itself after its section when the page is inside one', () => {
    renderPage(true);
    const trail = screen.getByRole('navigation', { name: 'مسار التنقل' });

    expect(within(trail).getByRole('link', { name: 'لوحة التحكم' })).toHaveAttribute('href', '/admin');
    expect(within(trail).getByRole('link', { name: 'المحتوى' })).toHaveAttribute('href', '/admin/content');
    expect(within(trail).getByText('إضافة محتوى')).toHaveAttribute('aria-current', 'page');
  });

  it('ends at the section on the section page', () => {
    renderPage(false);
    const trail = screen.getByRole('navigation', { name: 'مسار التنقل' });

    expect(within(trail).queryByRole('link', { name: 'المحتوى' })).not.toBeInTheDocument();
    expect(within(trail).getByText('المحتوى')).toHaveAttribute('aria-current', 'page');
  });

  it('shows no trail outside the dashboard layout', () => {
    render(
      <MemoryRouter>
        <I18nextProvider i18n={i18n}>
          <AdminPage title="صفحة">
            <p>محتوى</p>
          </AdminPage>
        </I18nextProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByRole('navigation', { name: 'مسار التنقل' })).not.toBeInTheDocument();
  });
});
