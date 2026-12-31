import { http } from '@/shared/api';

import type { AuthResponse, ExternalAuthOptions, ExternalChallenge, ExternalProvider, ExternalSignInRequest, LoginMethods, ProviderProof, SetPasswordRequest } from '../types/auth.types';

const anonymous = { skipAuth: true, skipAuthRefresh: true } as const;

export const externalAuthService = {
  options(signal?: AbortSignal): Promise<ExternalAuthOptions> {
    return http.get<ExternalAuthOptions>('/auth/external/options', { signal, ...anonymous });
  },
  challenge(signal?: AbortSignal): Promise<ExternalChallenge> {
    return http.post<ExternalChallenge>('/auth/external/challenge', {}, { signal, ...anonymous });
  },
  signIn(request: ExternalSignInRequest): Promise<AuthResponse> {
    return http.post<AuthResponse>('/auth/external/sign-in', request, anonymous);
  },
  logins(signal?: AbortSignal): Promise<LoginMethods> {
    return http.get<LoginMethods>('/auth/external/logins', { signal });
  },
  link({ provider, identityToken, nonce }: ProviderProof): Promise<LoginMethods> {
    return http.post<LoginMethods>('/auth/external/link', { provider, identityToken, nonce });
  },
  unlink(provider: ExternalProvider): Promise<LoginMethods> {
    return http.delete<LoginMethods>(`/auth/external/logins/${provider}`);
  },
  setPassword({ provider, identityToken, nonce, newPassword }: SetPasswordRequest): Promise<void> {
    return http.post('/auth/external/password', { provider, identityToken, nonce, newPassword });
  },
};
