import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { sessionStore } from '@/modules/authentication';
import { changeLanguage } from '@/i18n/config';
import arAdmin from '@/i18n/locales/ar/admin.json';
import { adminStation, authResponse, createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, stations, users } from '@/test/harness';
import { mockAdminStations, mockPublicStations } from '@/test/stationApi';

describe('API error handling in the interface', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('explains a server failure in Arabic with a reference, and recovers on retry', async () => {
    let failing = true;
    mock.onGet('/stations').reply(() =>
      failing
        ? [500, fail('server_error', 'System.NullReferenceException: Object reference not set to an instance of an object.')]
        : [200, ok(paged(stations, stations.length, 1, 100))],
    );
    finishApiMock(mock);
    const { user } = renderApp('/stations');

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('حدث خطأ غير متوقع في الخادم. أعد المحاولة لاحقاً.')).toBeInTheDocument();
    expect(within(alert).getByText('trace-0001')).toBeInTheDocument();
    expect(screen.queryByText(/NullReferenceException/)).not.toBeInTheDocument();

    failing = false;
    await user.click(within(alert).getByRole('button', { name: 'إعادة المحاولة' }));

    expect(await screen.findByRole('link', { name: /إقرأ للقرآن الكريم/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('explains a lost connection', async () => {
    mock.onGet('/stations').networkError();
    finishApiMock(mock);
    renderApp('/stations');

    expect(await screen.findByText('تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.')).toBeInTheDocument();
  });

  it('shows error messages in the selected language', async () => {
    await changeLanguage('en');
    mock.onGet('/stations').networkError();
    finishApiMock(mock);
    renderApp('/stations');

    expect(await screen.findByText('Could not reach the server. Check your internet connection and try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows the not-found page for an unknown address', async () => {
    mockPublicStations(mock);
    finishApiMock(mock);
    renderApp('/no-such-page');

    expect(await screen.findByRole('heading', { level: 1, name: 'الصفحة غير موجودة' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'العودة إلى الرئيسية' })).toHaveAttribute('href', '/');
  });

  it('reports a refusal by the backend even when the button was visible', async () => {
    signInAs(mock, users.superAdmin);
    mock.onDelete('/admin/stations/station-31').reply(403, fail('forbidden', 'You do not have permission to perform this action.'));
    mockAdminStations(mock);
    finishApiMock(mock);
    const { user } = renderApp('/admin/stations');

    const table = await screen.findByRole('table');
    const row = (await within(table).findByText('إقرأ للتاريخ')).closest('tr') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'حذف' }));
    await user.click(within(screen.getByRole('dialog', { name: 'تأكيد الحذف' })).getByRole('button', { name: 'حذف' }));

    expect(await screen.findByText('ليست لديك صلاحية لتنفيذ هذا الإجراء.')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('إقرأ للتاريخ')).toBeInTheDocument();
    expect(screen.queryByText(/do not have permission/)).not.toBeInTheDocument();
  });

  it('explains a refusal only the dashboard can meet in the language of the interface, not in the words of the server', async () => {
    signInAs(mock, users.superAdmin);
    mock.onDelete('/admin/stations/station-31').reply(409, fail('upload_closed', 'The upload is no longer open. Start it again.'));
    mockAdminStations(mock);
    finishApiMock(mock);
    const { user } = renderApp('/admin/stations');

    const table = await screen.findByRole('table');
    const row = (await within(table).findByText('إقرأ للتاريخ')).closest('tr') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'حذف' }));
    await user.click(within(screen.getByRole('dialog', { name: 'تأكيد الحذف' })).getByRole('button', { name: 'حذف' }));

    expect(await screen.findByText(arAdmin.errorCodes.upload_closed)).toBeInTheDocument();
    expect(screen.queryByText(/no longer open/)).not.toBeInTheDocument();
  });

  it('renews an expired access token behind the scenes and repeats the request', async () => {
    window.sessionStorage.setItem('fadaa-iqraa.refresh-token', 'refresh-0');
    let refreshCalls = 0;
    mock.onPost('/auth/refresh').reply(() => {
      refreshCalls += 1;
      return [200, ok(authResponse(users.superAdmin, String(refreshCalls)))];
    });
    mock.onGet('/admin/station-categories').reply(200, ok([]));
    mock.onGet('/admin/dashboard/statistics').reply(404, fail('not_found', 'Not found'));
    mock.onGet('/admin/stations').reply((config) =>
      config.headers?.Authorization === 'Bearer access-2'
        ? [200, ok(paged(stations.map((item) => adminStation(item))))]
        : [401, fail('unauthorized', 'Authentication is required to access this resource.')],
    );
    finishApiMock(mock);
    renderApp('/admin/stations');

    expect(await within(await screen.findByRole('table')).findByText('إقرأ للقرآن الكريم')).toBeInTheDocument();
    expect(refreshCalls).toBe(2);
    expect(sessionStore.getSnapshot().status).toBe('authenticated');
  });

  it('returns to the sign-in page when the session can no longer be renewed', async () => {
    window.sessionStorage.setItem('fadaa-iqraa.refresh-token', 'refresh-0');
    mock.onPost('/auth/refresh').replyOnce(200, ok(authResponse(users.superAdmin)));
    mock.onPost('/auth/refresh').reply(401, fail('invalid_refresh_token', 'The refresh token is invalid or has expired.'));
    mock.onGet('/admin/station-categories').reply(200, ok([]));
    mock.onGet('/admin/dashboard/statistics').reply(404, fail('not_found', 'Not found'));
    mock.onGet('/admin/stations').reply(401, fail('unauthorized', 'Authentication is required to access this resource.'));
    finishApiMock(mock);
    const { router } = renderApp('/admin/stations');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(sessionStore.getSnapshot().status).toBe('anonymous');
    expect(window.sessionStorage.getItem('fadaa-iqraa.refresh-token')).toBeNull();
  });
});
