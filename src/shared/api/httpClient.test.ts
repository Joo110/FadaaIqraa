import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { changeLanguage } from '@/i18n/config';

import { ApiError, toApiError } from './ApiError';
import { cleanParams, configureAuthHandlers, http, httpClient } from './httpClient';
import { tokenStore } from './tokenStore';

const envelope = <T>(data: T) => ({ success: true, message: null, data });
const failure = (code: string, errors: Record<string, string[]> | null = null) => ({ success: false, code, message: 'Server message', errors, traceId: 'trace-42' });

describe('API client', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(httpClient);
    tokenStore.clear();
  });

  afterEach(() => {
    mock.restore();
    configureAuthHandlers(null);
  });

  it('unwraps the response envelope and drops empty query parameters', async () => {
    mock.onGet('/stations').reply((config) => [200, envelope({ received: config.params })]);

    const result = await http.get<{ received: Record<string, unknown> }>('/stations', { params: { search: '', status: undefined, page: 2, categorySlug: 'priority' } });

    expect(result.received).toEqual({ page: 2, categorySlug: 'priority' });
    expect(cleanParams({ a: null, b: 0, c: false, d: '' })).toEqual({ b: 0, c: false });
  });

  it('sends the access token as a bearer header unless the call opts out', async () => {
    tokenStore.setTokens({ accessToken: 'access-1', refreshToken: 'refresh-1' });
    mock.onGet('/profile').reply((config) => [200, envelope(config.headers?.Authorization ?? null)]);
    mock.onPost('/auth/login').reply((config) => [200, envelope(config.headers?.Authorization ?? null)]);

    expect(await http.get('/profile')).toBe('Bearer access-1');
    expect(await http.post('/auth/login', {}, { skipAuth: true })).toBeNull();
  });

  it('tells the API which language the interface is in, and follows a change of language', async () => {
    mock.onGet('/stations').reply((config) => [200, envelope(config.headers?.['Accept-Language'] ?? null)]);

    expect(await http.get('/stations')).toBe('ar');

    await changeLanguage('fr');
    expect(await http.get('/stations')).toBe('fr');

    await changeLanguage('zh-Hant');
    expect(await http.get('/stations')).toBe('zh-TW');

    // A request that names a language itself, such as a preview of one translation, is left alone.
    const named = await httpClient.get<{ data: string }>('/stations', { headers: { 'Accept-Language': 'ur' } });
    expect(named.data.data).toBe('ur');
  });

  it('keeps the field error codes of the API next to its messages', async () => {
    mock.onPost('/admin/stations').reply(400, {
      success: false,
      code: 'validation_error',
      message: 'One or more validation errors occurred.',
      errors: { 'translations[0].name': ['The translation is too long.'] },
      errorCodes: { 'translations[0].name': ['translation_too_long'] },
      traceId: 'trace-7',
    });

    const error = toApiError(await http.post('/admin/stations', {}).catch((reason: unknown) => reason));

    expect(error.fieldErrors).toEqual({ 'translations[0].name': ['The translation is too long.'] });
    expect(error.fieldErrorCodes).toEqual({ 'translations[0].name': ['translation_too_long'] });
  });

  it('refreshes once on an expired access token and repeats the request', async () => {
    tokenStore.setTokens({ accessToken: 'stale', refreshToken: 'refresh-1' });
    const refresh = vi.fn(async () => {
      tokenStore.setTokens({ accessToken: 'fresh', refreshToken: 'refresh-2' });
      return 'fresh';
    });
    const onSessionExpired = vi.fn();
    configureAuthHandlers({ refresh, onSessionExpired });
    mock.onGet('/enrollments').reply((config) => (config.headers?.Authorization === 'Bearer fresh' ? [200, envelope('ok')] : [401, failure('unauthorized')]));

    await expect(http.get('/enrollments')).resolves.toBe('ok');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it('ends the session when the refresh token is rejected', async () => {
    tokenStore.setTokens({ accessToken: 'stale', refreshToken: 'refresh-1' });
    const onSessionExpired = vi.fn();
    configureAuthHandlers({
      refresh: async () => {
        tokenStore.clear();
        return null;
      },
      onSessionExpired,
    });
    mock.onGet('/enrollments').reply(401, failure('unauthorized'));

    await expect(http.get('/enrollments')).rejects.toMatchObject({ status: 401, code: 'unauthorized' });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when refreshing fails because the network is down', async () => {
    tokenStore.setTokens({ accessToken: 'stale', refreshToken: 'refresh-1' });
    const onSessionExpired = vi.fn();
    configureAuthHandlers({ refresh: async () => null, onSessionExpired });
    mock.onGet('/enrollments').reply(401, failure('unauthorized'));

    await expect(http.get('/enrollments')).rejects.toBeInstanceOf(ApiError);
    expect(onSessionExpired).not.toHaveBeenCalled();
    expect(tokenStore.getRefreshToken()).toBe('refresh-1');
  });

  it('does not try to refresh for wrong credentials', async () => {
    tokenStore.setTokens({ accessToken: 'access-1', refreshToken: 'refresh-1' });
    const refresh = vi.fn(async () => 'fresh');
    configureAuthHandlers({ refresh, onSessionExpired: vi.fn() });
    mock.onPost('/auth/change-password').reply(401, failure('invalid_credentials'));

    await expect(http.post('/auth/change-password', {})).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('turns server, network and timeout failures into ApiError values', async () => {
    mock.onPost('/admin/stations').reply(400, failure('validation_error', { nameAr: ["'Name Ar' must not be empty."] }));
    mock.onGet('/down').networkError();
    mock.onGet('/slow').timeout();
    mock.onGet('/plain').reply(503, 'Service Unavailable');

    const validation = await http.post('/admin/stations', {}).catch(toApiError);
    expect(validation).toMatchObject({ status: 400, code: 'validation_error', traceId: 'trace-42', hasFieldErrors: true });
    expect((validation as ApiError).fieldErrors.nameAr).toHaveLength(1);

    await expect(http.get('/down')).rejects.toMatchObject({ code: 'network_error', isNetworkFailure: true });
    await expect(http.get('/slow')).rejects.toMatchObject({ code: 'timeout', isNetworkFailure: true });
    await expect(http.get('/plain')).rejects.toMatchObject({ status: 503, code: 'server_error' });
  });

  it('reports a cancelled request without treating it as a server error', async () => {
    const controller = new AbortController();
    mock.onGet('/content').reply(() => new Promise((resolve) => setTimeout(() => resolve([200, envelope([])]), 50)));

    const pending = http.get('/content', { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toMatchObject({ code: 'cancelled', isCancelled: true });
  });
});
