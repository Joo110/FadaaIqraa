import { act, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAuth from '@/i18n/locales/ar/auth.json';
import arCommon from '@/i18n/locales/ar/common.json';
import { authResponse, createApiMock, fail, finishApiMock, ok, renderApp, signInAs, users } from '@/test/harness';

import type { AppleClientConfiguration, GoogleIdConfiguration } from './services/providerSdk';
import type { ExternalAuthOptions, LoginMethods } from './types/auth.types';

const S = arAuth.social;
const M = arAuth.methods;

const BOTH: ExternalAuthOptions = {
  providers: [
    { provider: 'Google', enabled: true, clientId: 'google-client', redirectUri: null },
    { provider: 'Apple', enabled: true, clientId: 'org.example.web', redirectUri: 'https://www.example.test/login' },
  ],
};

const GOOGLE_ONLY: ExternalAuthOptions = {
  providers: [
    { provider: 'Google', enabled: true, clientId: 'google-client', redirectUri: null },
    { provider: 'Apple', enabled: false, clientId: null, redirectUri: null },
  ],
};

interface Providers {
  google: GoogleIdConfiguration | null;
  apple: AppleClientConfiguration | null;
}

/** Stands in for the scripts of Google and Apple: the same calls, and a plain button in place of theirs. */
function installProviders(): Providers {
  const seen: Providers = { google: null, apple: null };

  window.google = {
    accounts: {
      id: {
        initialize: (configuration) => {
          seen.google = configuration;
        },
        renderButton: (parent) => {
          const button = document.createElement('button');

          button.type = 'button';
          button.textContent = 'Continue with Google';
          button.onclick = () => seen.google?.callback({ credential: 'google-token' });
          parent.appendChild(button);
        },
        cancel: () => undefined,
      },
    },
  };

  window.AppleID = {
    auth: {
      init: (configuration) => {
        seen.apple = configuration;
      },
      renderButton: () => {
        const button = document.createElement('button');

        button.type = 'button';
        button.textContent = 'Continue with Apple';
        document.getElementById('appleid-signin')?.replaceChildren(button);
      },
    },
  };

  return seen;
}

function body(mock: MockAdapter, url: string): unknown {
  const request = mock.history.post.filter((entry) => entry.url === url).at(-1);

  return request ? JSON.parse(request.data as string) : null;
}

function challenges(mock: MockAdapter) {
  let count = 0;

  mock.onPost('/auth/external/challenge').reply(() => {
    count += 1;

    return [200, ok({ nonce: `nonce-${count}`, expiresAt: new Date(Date.now() + 10 * 60_000).toISOString() })];
  });
}

describe('signing in with Google and Apple', () => {
  let mock: MockAdapter;
  let providers: Providers;

  beforeEach(() => {
    mock = createApiMock();
    providers = installProviders();
  });

  afterEach(() => {
    mock.restore();
    delete window.google;
    delete window.AppleID;
  });

  it('offers nothing when the server has no provider set up, and asks for no challenge', async () => {
    finishApiMock(mock);
    renderApp('/login');

    expect(await screen.findByRole('heading', { level: 1, name: arAuth.login.title })).toBeInTheDocument();
    await waitFor(() => expect(mock.history.get.some((request) => request.url === '/auth/external/options')).toBe(true));
    expect(screen.queryByText(S.divider)).not.toBeInTheDocument();
    expect(mock.history.post.filter((request) => request.url === '/auth/external/challenge')).toHaveLength(0);
    expect(providers.google).toBeNull();
  });

  it('signs in with Google: the token goes to the server with the challenge it answers', async () => {
    mock.onGet('/auth/external/options').reply(200, ok(GOOGLE_ONLY));
    challenges(mock);
    mock.onPost('/auth/external/sign-in').reply(200, ok({ ...authResponse(users.member), isNewAccount: false }));
    finishApiMock(mock);

    const { user, router } = renderApp('/login?returnUrl=%2Faccount%2Ffavorites');

    await user.click(await screen.findByRole('button', { name: 'Continue with Google' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/account/favorites'));
    expect(providers.google).toMatchObject({ client_id: 'google-client', nonce: 'nonce-1', ux_mode: 'popup', auto_select: false });
    expect(body(mock, '/auth/external/sign-in')).toEqual({ provider: 'Google', identityToken: 'google-token', nonce: 'nonce-1', fullName: null, preferredLanguageCode: 'ar' });
    expect(screen.queryByRole('button', { name: 'Continue with Apple' })).not.toBeInTheDocument();
  });

  it('is on the registration page as well', async () => {
    mock.onGet('/auth/external/options').reply(200, ok(BOTH));
    challenges(mock);
    finishApiMock(mock);
    renderApp('/register');

    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Continue with Apple' })).toBeInTheDocument();
    expect(screen.getByText(S.notice)).toBeInTheDocument();
  });

  it('explains what to do when the email address already belongs to an account, and takes a new challenge', async () => {
    mock.onGet('/auth/external/options').reply(200, ok(GOOGLE_ONLY));
    challenges(mock);
    mock.onPost('/auth/external/sign-in').reply(409, fail('account_link_required', 'An account with this email address already exists.'));
    finishApiMock(mock);

    const { user, router } = renderApp('/login');

    await user.click(await screen.findByRole('button', { name: 'Continue with Google' }));

    expect(await screen.findByText(arCommon.errors.account_link_required)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    await waitFor(() => expect(providers.google?.nonce).toBe('nonce-2'));
  });

  it('signs in with Apple and passes on the name Apple gives only once', async () => {
    mock.onGet('/auth/external/options').reply(200, ok(BOTH));
    challenges(mock);
    mock.onPost('/auth/external/sign-in').reply(200, ok({ ...authResponse(users.member), isNewAccount: true }));
    finishApiMock(mock);

    const { router } = renderApp('/login');

    await screen.findByRole('button', { name: 'Continue with Apple' });
    expect(providers.apple).toMatchObject({ clientId: 'org.example.web', redirectURI: 'https://www.example.test/login', scope: 'name email', usePopup: true });

    const { nonce, state } = providers.apple as AppleClientConfiguration;

    act(() => {
      document.dispatchEvent(
        new CustomEvent('AppleIDSignInOnSuccess', {
          detail: { authorization: { id_token: 'apple-token', state, code: 'code' }, user: { name: { firstName: 'عمر', lastName: 'علي' } } },
        }),
      );
    });

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(body(mock, '/auth/external/sign-in')).toEqual({ provider: 'Apple', identityToken: 'apple-token', nonce, fullName: 'عمر علي', preferredLanguageCode: 'ar' });
  });

  it('says nothing when the person closes the window of Apple, and explains a blocked window', async () => {
    mock.onGet('/auth/external/options').reply(200, ok(BOTH));
    challenges(mock);
    finishApiMock(mock);
    renderApp('/login');

    await screen.findByRole('button', { name: 'Continue with Apple' });

    act(() => {
      document.dispatchEvent(new CustomEvent('AppleIDSignInOnFailure', { detail: { error: 'popup_closed_by_user' } }));
    });

    expect(screen.queryByText(S.failed)).not.toBeInTheDocument();
    expect(mock.history.post.some((request) => request.url === '/auth/external/sign-in')).toBe(false);

    act(() => {
      document.dispatchEvent(new CustomEvent('AppleIDSignInOnFailure', { detail: { error: 'popup_blocked_by_browser' } }));
    });

    expect(await screen.findByText(S.popupBlocked)).toBeInTheDocument();
  });

  it('refuses an answer of Apple that does not carry the state of this page', async () => {
    mock.onGet('/auth/external/options').reply(200, ok(BOTH));
    challenges(mock);
    finishApiMock(mock);
    renderApp('/login');

    await screen.findByRole('button', { name: 'Continue with Apple' });

    act(() => {
      document.dispatchEvent(new CustomEvent('AppleIDSignInOnSuccess', { detail: { authorization: { id_token: 'apple-token', state: 'someone-else' } } }));
    });

    expect(await screen.findByText(S.failed)).toBeInTheDocument();
    expect(mock.history.post.some((request) => request.url === '/auth/external/sign-in')).toBe(false);
  });
});

describe('sign-in methods on the account page', () => {
  let mock: MockAdapter;
  let providers: Providers;

  beforeEach(() => {
    mock = createApiMock();
    providers = installProviders();
    challenges(mock);
    mock.onGet('/auth/external/options').reply(200, ok(BOTH));
  });

  afterEach(() => {
    mock.restore();
    delete window.google;
    delete window.AppleID;
  });

  function methods(overrides: Partial<LoginMethods> = {}): LoginMethods {
    return { hasPassword: true, emailVerified: false, logins: [], ...overrides };
  }

  const appleLogin = { provider: 'Apple' as const, email: 'x1@privaterelay.appleid.com', isPrivateEmail: true, linkedAt: '2026-12-01T10:00:00Z', lastUsedAt: '2026-12-20T10:00:00Z' };

  it('links Google to the account the member is signed in to', async () => {
    signInAs(mock, users.member);
    mock.onGet('/auth/external/logins').reply(200, ok(methods({ logins: [appleLogin] })));
    mock.onPost('/auth/external/link').reply(
      200,
      ok(methods({ logins: [appleLogin, { provider: 'Google', email: 'member@example.test', isPrivateEmail: false, linkedAt: '2026-12-30T10:00:00Z', lastUsedAt: '2026-12-30T10:00:00Z' }] })),
    );
    finishApiMock(mock);

    const { user } = renderApp('/account');
    const section = within((await screen.findByRole('heading', { level: 2, name: M.title })).closest('section') as HTMLElement);

    expect(await section.findByText('x1@privaterelay.appleid.com')).toBeInTheDocument();
    expect(section.getByText(M.privateEmail)).toBeInTheDocument();
    expect(section.queryByRole('button', { name: 'Continue with Apple' })).not.toBeInTheDocument();

    await user.click(await section.findByRole('button', { name: 'Continue with Google' }));

    expect(await section.findByText('member@example.test')).toBeInTheDocument();
    expect(body(mock, '/auth/external/link')).toEqual({ provider: 'Google', identityToken: 'google-token', nonce: 'nonce-1' });
    expect(section.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument();
  });

  it('unlinks after a confirmation, and shows why the last way in cannot be removed', async () => {
    signInAs(mock, { ...users.member, hasPassword: false });
    mock.onGet('/auth/external/logins').reply(200, ok(methods({ hasPassword: false, logins: [appleLogin] })));
    mock.onDelete('/auth/external/logins/Apple').reply(409, fail('last_login_method', 'This is the only way to sign in to the account.'));
    finishApiMock(mock);

    const { user } = renderApp('/account');
    const section = within((await screen.findByRole('heading', { level: 2, name: M.title })).closest('section') as HTMLElement);

    await user.click(await section.findByRole('button', { name: M.unlink }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: M.unlink }));

    expect(await screen.findByText(arCommon.errors.last_login_method)).toBeInTheDocument();
    expect(section.getByText('x1@privaterelay.appleid.com')).toBeInTheDocument();
  });

  it('lets a member without a password set one, after a fresh confirmation by the linked provider', async () => {
    signInAs(mock, { ...users.member, hasPassword: false });
    mock.onGet('/auth/external/logins').reply(
      200,
      ok(methods({ hasPassword: false, logins: [{ provider: 'Google', email: 'member@example.test', isPrivateEmail: false, linkedAt: '2026-12-01T10:00:00Z', lastUsedAt: '2026-12-20T10:00:00Z' }] })),
    );
    mock.onPost('/auth/external/password').reply(204);
    finishApiMock(mock);

    const { user, router } = renderApp('/account');
    const section = within((await screen.findByRole('heading', { level: 2, name: M.title })).closest('section') as HTMLElement);

    expect(await section.findByText(M.setPasswordHint)).toBeInTheDocument();
    // An account without a password has nothing to change: the form that asks for the current one is not there.
    expect(screen.queryByRole('heading', { level: 2, name: arAuth.account.securityTitle })).not.toBeInTheDocument();
    // The provider is asked only once the new password is acceptable.
    expect(section.queryByRole('button', { name: 'Continue with Google' })).not.toBeInTheDocument();

    await user.type(section.getByLabelText(new RegExp(arAuth.fields.newPassword)), 'Strong#Pass1');
    await user.type(section.getByLabelText(new RegExp(arAuth.fields.confirmPassword)), 'Strong#Pass1');
    await user.click(section.getByRole('button', { name: M.continue }));
    const google = await section.findByRole('button', { name: 'Continue with Google' });
    // Every button answers a challenge of its own: the one of Apple, offered for linking, is not the one used here.
    const nonce = providers.google?.nonce;

    expect(nonce).toMatch(/^nonce-\d$/);
    expect(nonce).not.toBe(providers.apple?.nonce);
    await user.click(google);

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(body(mock, '/auth/external/password')).toEqual({ provider: 'Google', identityToken: 'google-token', nonce, newPassword: 'Strong#Pass1' });
  });
});
