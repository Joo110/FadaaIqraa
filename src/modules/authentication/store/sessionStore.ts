import { toApiError, tokenStore } from '@/shared/api';

import { authService } from '../services/authService';
import type { AuthResponse, CurrentUser, SessionState } from '../types/auth.types';

let state: SessionState = { status: 'loading', user: null, expired: false };

const listeners = new Set<() => void>();

function setState(next: SessionState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

export const sessionStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot(): SessionState {
    return state;
  },
  start(response: AuthResponse): void {
    tokenStore.setTokens({ accessToken: response.accessToken, refreshToken: response.refreshToken });
    setState({ status: 'authenticated', user: response.user, expired: false });
  },
  updateUser(user: CurrentUser): void {
    if (state.status === 'authenticated') {
      setState({ ...state, user });
    }
  },
  end(): void {
    tokenStore.clear();
    setState({ status: 'anonymous', user: null, expired: false });
  },
  expire(): void {
    const hadUser = state.status === 'authenticated';
    tokenStore.clear();
    setState({ status: 'anonymous', user: null, expired: hadUser });
  },
  acknowledgeExpiry(): void {
    if (state.expired) {
      setState({ ...state, expired: false });
    }
  },
  reset(): void {
    tokenStore.clear();
    setState({ status: 'loading', user: null, expired: false });
  },
};

let refreshInFlight: Promise<string | null> | null = null;

export function refreshSession(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const refreshToken = tokenStore.getRefreshToken();

  if (!refreshToken) {
    return Promise.resolve(null);
  }

  refreshInFlight = authService
    .refresh(refreshToken)
    .then((response) => {
      sessionStore.start(response);
      return response.accessToken;
    })
    .catch((error: unknown) => {
      if (!toApiError(error).isNetworkFailure) {
        tokenStore.clear();
      }

      return null;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

export async function bootstrapSession(): Promise<void> {
  const token = await refreshSession();

  if (!token && sessionStore.getSnapshot().status !== 'authenticated') {
    setState({ status: 'anonymous', user: null, expired: false });
  }
}
