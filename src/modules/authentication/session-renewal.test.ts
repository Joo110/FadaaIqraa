import { waitFor } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { tokenStore } from '@/shared/api';
import { authResponse, createApiMock, fail, finishApiMock, ok, REFRESH_TOKEN_KEY, users } from '@/test/harness';

import { bootstrapSession, refreshSession, SESSION_CHANNEL, sessionStore, watchSessionCopies } from './store/sessionStore';

function storedToken(): string | null {
  return window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

describe('renewing the session', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    window.sessionStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-0');
  });

  afterEach(() => {
    mock.restore();
  });

  it('stores the new pair when the API accepts the token', async () => {
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '1')));
    finishApiMock(mock);

    await bootstrapSession();

    expect(sessionStore.getSnapshot().status).toBe('authenticated');
    expect(storedToken()).toBe('refresh-1');
    expect(tokenStore.getAccessToken()).toBe('access-1');
    expect(JSON.parse(mock.history.post[0]?.data as string)).toEqual({ refreshToken: 'refresh-0' });
  });

  it.each([
    [401, 'invalid_refresh_token'],
    [403, 'account_inactive'],
    [400, 'validation_error'],
  ])('gives the token up when the API refuses it (%i %s)', async (status, code) => {
    mock.onPost('/auth/refresh').reply(status, fail(code, 'Refused.'));
    finishApiMock(mock);

    await bootstrapSession();

    expect(sessionStore.getSnapshot().status).toBe('anonymous');
    expect(storedToken()).toBeNull();
  });

  it.each([
    [429, 'too_many_requests'],
    [409, 'concurrency_conflict'],
    [500, 'server_error'],
    [503, 'server_error'],
  ])('keeps the token when the answer says nothing about it (%i %s)', async (status, code) => {
    mock.onPost('/auth/refresh').reply(status, fail(code, 'Not now.'));
    finishApiMock(mock);

    await bootstrapSession();

    expect(sessionStore.getSnapshot().status).toBe('anonymous');
    expect(storedToken()).toBe('refresh-0');

    mock.resetHandlers();
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '2')));

    expect(await refreshSession()).toBe('access-2');
    expect(sessionStore.getSnapshot().status).toBe('authenticated');
    expect(storedToken()).toBe('refresh-2');
  });

  it('keeps the token when the API cannot be reached', async () => {
    mock.onPost('/auth/refresh').networkError();

    await bootstrapSession();

    expect(sessionStore.getSnapshot().status).toBe('anonymous');
    expect(storedToken()).toBe('refresh-0');
  });

  it('sends one request when several parts of the page ask at the same time', async () => {
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '1')));

    const answers = await Promise.all([refreshSession(), refreshSession(), refreshSession()]);

    expect(answers).toEqual(['access-1', 'access-1', 'access-1']);
    expect(mock.history.post).toHaveLength(1);
  });
});

describe('tabs that share one session', () => {
  let mock: MockAdapter;
  let stopWatching: () => void;
  let otherTab: BroadcastChannel;
  let heard: unknown[];

  beforeEach(() => {
    mock = createApiMock();
    window.sessionStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-0');
    stopWatching = watchSessionCopies();
    otherTab = new BroadcastChannel(SESSION_CHANNEL);
    heard = [];
    otherTab.addEventListener('message', (event) => heard.push((event as MessageEvent).data));
  });

  afterEach(() => {
    stopWatching();
    otherTab.close();
    mock.restore();
  });

  it('tells the other tabs which token replaced the one they copied', async () => {
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '1')));

    await refreshSession();

    await waitFor(() => expect(heard).toEqual([{ previous: 'refresh-0', next: 'refresh-1' }]));
  });

  it('takes over the newer token of a copy and keeps its own access token', async () => {
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '1')));
    await refreshSession();

    otherTab.postMessage({ previous: 'refresh-1', next: 'refresh-9' });

    await waitFor(() => expect(storedToken()).toBe('refresh-9'));
    expect(tokenStore.getAccessToken()).toBe('access-1');
    expect(sessionStore.getSnapshot().status).toBe('authenticated');
  });

  it('ignores the notices of another session', async () => {
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '1')));
    await refreshSession();

    otherTab.postMessage({ previous: 'refresh-of-someone-else', next: 'refresh-9' });
    otherTab.postMessage({ previous: 'refresh-of-someone-else', next: null });
    otherTab.postMessage('not a notice');
    otherTab.postMessage({ previous: 'refresh-1', next: 'refresh-2' });

    await waitFor(() => expect(storedToken()).toBe('refresh-2'));
    expect(sessionStore.getSnapshot().status).toBe('authenticated');
  });

  it('signs out when a copy signs out, and says so to its own copies', async () => {
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '1')));
    await refreshSession();
    await waitFor(() => expect(heard).toHaveLength(1));

    otherTab.postMessage({ previous: 'refresh-1', next: null });

    await waitFor(() => expect(sessionStore.getSnapshot().status).toBe('anonymous'));
    expect(sessionStore.getSnapshot().expired).toBe(true);
    expect(storedToken()).toBeNull();
    expect(tokenStore.getAccessToken()).toBeNull();
  });

  it('announces its own sign-out', async () => {
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '1')));
    await refreshSession();

    sessionStore.end();

    await waitFor(() => expect(heard).toEqual([{ previous: 'refresh-0', next: 'refresh-1' }, { previous: 'refresh-1', next: null }]));
  });

  it('stays silent once it has stopped watching', async () => {
    mock.onPost('/auth/refresh').reply(200, ok(authResponse(users.member, '1')));
    stopWatching();

    await refreshSession();
    otherTab.postMessage({ previous: 'refresh-1', next: 'refresh-9' });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(heard).toEqual([]);
    expect(storedToken()).toBe('refresh-1');
  });
});
