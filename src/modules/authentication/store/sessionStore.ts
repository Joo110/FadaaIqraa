import { toApiError, tokenStore } from '@/shared/api';
import type { ApiError } from '@/shared/api';

import { authService } from '../services/authService';
import type { AuthResponse, CurrentUser, SessionState } from '../types/auth.types';

let state: SessionState = { status: 'loading', user: null, expired: false };

const listeners = new Set<() => void>();

function setState(next: SessionState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

/*
 * A duplicated tab starts with a copy of this tab's refresh token. The token changes every time it is used, so the two
 * tabs would soon hold different generations of it, and the API treats an old generation as stolen: it ends every
 * session of the account. Tabs therefore tell each other when the token they share is replaced or given up. The notice
 * stays inside the browser and reaches pages of this site only, exactly like the session storage the token lives in.
 */
export const SESSION_CHANNEL = 'fadaa-iqraa.session';

interface SessionNotice {
  previous: string;
  next: string | null;
}

let channel: BroadcastChannel | null = null;

function announce(previous: string | null, next: string | null): void {
  if (channel && previous && previous !== next) {
    channel.postMessage({ previous, next } satisfies SessionNotice);
  }
}

function onNotice(event: MessageEvent): void {
  const notice = event.data as Partial<SessionNotice> | null;

  if (!notice || typeof notice.previous !== 'string' || tokenStore.getRefreshToken() !== notice.previous) {
    return;
  }

  if (typeof notice.next === 'string') {
    tokenStore.replaceRefreshToken(notice.next);
  } else {
    sessionStore.expire();
  }
}

/** Starts listening to the other tabs of this browser that share this session. Returns the function that stops it. */
export function watchSessionCopies(): () => void {
  if (typeof BroadcastChannel !== 'function') {
    return () => undefined;
  }

  const opened = new BroadcastChannel(SESSION_CHANNEL);

  opened.addEventListener('message', onNotice);
  channel = opened;

  return () => {
    opened.removeEventListener('message', onNotice);
    opened.close();

    if (channel === opened) {
      channel = null;
    }
  };
}

/**
 * Whether a failed renewal is the API's final word. Only a refusal of the token itself is: being offline, a timeout, a
 * rate limit or a server fault say nothing about the session, and the stored token is kept for the next attempt.
 */
function endsSession(error: ApiError): boolean {
  return error.status === 400 || error.status === 401 || error.status === 403;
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
    const held = tokenStore.getRefreshToken();

    tokenStore.clear();
    announce(held, null);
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
      announce(refreshToken, response.refreshToken);
      return response.accessToken;
    })
    .catch((error: unknown) => {
      if (endsSession(toApiError(error))) {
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
