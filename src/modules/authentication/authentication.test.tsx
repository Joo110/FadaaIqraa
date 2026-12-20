import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { tokenStore } from '@/shared/api';
import { authResponse, createApiMock, fail, finishApiMock, ok, paged, REFRESH_TOKEN_KEY, renderApp, signInAs, stations, users } from '@/test/harness';

import { sessionStore } from './store/sessionStore';

function passwordInputs(): HTMLInputElement[] {
  return [...document.querySelectorAll<HTMLInputElement>('input[autocomplete="current-password"], input[autocomplete="new-password"]')];
}

describe('authentication flows', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/stations').reply(200, ok(paged(stations)));
  });

  afterEach(() => {
    mock.restore();
  });

  it('shows required-field messages in Arabic before calling the server', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/login');

    await user.click(await screen.findByRole('button', { name: 'دخول' }));

    expect(await screen.findAllByText('هذا الحقل مطلوب')).toHaveLength(2);
    expect(mock.history.post.filter((request) => request.url === '/auth/login')).toHaveLength(0);
  });

  it('signs in, keeps the access token in memory only and returns to the requested page', async () => {
    mock.onPost('/auth/login').reply(200, ok(authResponse(users.member)));
    mock.onGet('/questions/mine').reply(200, ok(paged([])));
    finishApiMock(mock);
    const { user, router } = renderApp('/login?returnUrl=%2Faccount%2Fquestions');

    await user.type(await screen.findByLabelText(/البريد الإلكتروني/), 'member@example.test');
    await user.type(passwordInputs()[0] as HTMLInputElement, 'Member#12345');
    await user.click(screen.getByRole('button', { name: 'دخول' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/account/questions'));
    expect(await screen.findByRole('heading', { level: 1, name: 'أسئلتي' })).toBeInTheDocument();
    expect(JSON.parse(mock.history.post.find((request) => request.url === '/auth/login')?.data as string)).toEqual({ email: 'member@example.test', password: 'Member#12345' });
    expect(tokenStore.getAccessToken()).toBe('access-1');
    expect(window.sessionStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-1');
    expect(window.localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('access-1');
  });

  it('explains wrong credentials in Arabic without exposing the server text', async () => {
    mock.onPost('/auth/login').reply(401, fail('invalid_credentials', 'The email address or password is incorrect.'));
    finishApiMock(mock);
    const { user } = renderApp('/login');

    await user.type(await screen.findByLabelText(/البريد الإلكتروني/), 'member@example.test');
    await user.type(passwordInputs()[0] as HTMLInputElement, 'Wrong#12345');
    await user.click(screen.getByRole('button', { name: 'دخول' }));

    expect(await screen.findByText('البريد الإلكتروني أو كلمة المرور غير صحيحة.')).toBeInTheDocument();
    expect(screen.queryByText(/incorrect/i)).not.toBeInTheDocument();
    expect(sessionStore.getSnapshot().status).toBe('anonymous');
  });

  it('rejects a weak password and mismatched confirmation on registration', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/register');

    await user.type(await screen.findByLabelText(/الاسم الكامل/), 'مستخدم جديد');
    await user.type(screen.getByLabelText(/البريد الإلكتروني/), 'new@example.test');
    await user.type(passwordInputs()[0] as HTMLInputElement, 'weak');
    await user.type(passwordInputs()[1] as HTMLInputElement, 'different');
    await user.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));

    expect(await screen.findByText(/كلمة المرور من 8 أحرف على الأقل/)).toBeInTheDocument();
    expect(screen.getByText('كلمتا المرور غير متطابقتين')).toBeInTheDocument();
    expect(mock.history.post.filter((request) => request.url === '/auth/register')).toHaveLength(0);
  });

  it('registers a new account and reports an email that is already taken', async () => {
    mock.onPost('/auth/register').replyOnce(409, fail('email_taken', 'An account with this email address already exists.'));
    mock.onPost('/auth/register').reply(201, ok(authResponse(users.member)));
    finishApiMock(mock);
    const { user, router } = renderApp('/register');

    await user.type(await screen.findByLabelText(/الاسم الكامل/), 'مستخدم جديد');
    await user.type(screen.getByLabelText(/البريد الإلكتروني/), 'new@example.test');
    await user.type(passwordInputs()[0] as HTMLInputElement, 'NewUser#12345');
    await user.type(passwordInputs()[1] as HTMLInputElement, 'NewUser#12345');
    await user.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));

    expect(await screen.findByText('هذا البريد الإلكتروني مسجّل من قبل.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(sessionStore.getSnapshot().user?.email).toBe('member@example.test');
  });

  it('restores the session from the refresh token and signs out through the API', async () => {
    signInAs(mock, users.member);
    mock.onPost('/auth/logout').reply(204);
    mock.onGet('/home').reply(404, fail('not_found', 'Not found'));
    finishApiMock(mock);
    const { user } = renderApp('/account');

    expect(await screen.findByRole('heading', { level: 1, name: 'عضو اختبار' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'قائمة الحساب' }));
    await user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'تسجيل الخروج' }));

    await waitFor(() => expect(sessionStore.getSnapshot().status).toBe('anonymous'));
    expect(JSON.parse(mock.history.post.find((request) => request.url === '/auth/logout')?.data as string)).toEqual({ refreshToken: 'refresh-1' });
    expect(window.sessionStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
    expect(tokenStore.getAccessToken()).toBeNull();
  });

  it('drops a refresh token that the server no longer accepts', async () => {
    window.sessionStorage.setItem(REFRESH_TOKEN_KEY, 'revoked');
    mock.onPost('/auth/refresh').reply(401, fail('invalid_refresh_token', 'The refresh token is invalid or has expired.'));
    finishApiMock(mock);
    const { router } = renderApp('/account');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe('?returnUrl=%2Faccount');
    expect(window.sessionStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull();
  });
});
