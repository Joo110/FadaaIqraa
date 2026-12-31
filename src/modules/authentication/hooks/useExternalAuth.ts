import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { externalAuthService } from '../services/externalAuthService';
import { sessionStore } from '../store/sessionStore';
import type { AuthResponse, ExternalProvider, ExternalSignInRequest, LoginMethods, ProviderProof, SetPasswordRequest } from '../types/auth.types';
import { clearPrivateQueries } from './useAuthMutations';

export const externalAuthKeys = {
  options: ['auth', 'external', 'options'] as const,
  logins: ['me', 'login-methods'] as const,
};

const TEN_MINUTES = 10 * 60_000;
/** A challenge is replaced this long before the server stops accepting it. */
const RENEW_BEFORE_EXPIRY_MS = 90_000;
const SHORTEST_RENEWAL_MS = 30_000;
const RETRY_AFTER_FAILURE_MS = 15_000;

/** Which providers the server is set up for. A server without credentials answers that none is, and no button is shown. */
export function useExternalOptions() {
  return useQuery({
    queryKey: externalAuthKeys.options,
    queryFn: ({ signal }) => externalAuthService.options(signal),
    staleTime: TEN_MINUTES,
    retry: 1,
  });
}

export interface ChallengeState {
  nonce: string | null;
  /** Asks for a new challenge: the server accepts each one only once. */
  renew: () => void;
}

/** Keeps a fresh challenge of the server at hand for as long as a provider button is on the page. */
export function useChallenge(enabled: boolean): ChallengeState {
  const [nonce, setNonce] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const controller = new AbortController();
    let timer: number | undefined;

    const again = (delay: number) => {
      timer = window.setTimeout(() => setRound((value) => value + 1), delay);
    };

    externalAuthService
      .challenge(controller.signal)
      .then((challenge) => {
        setNonce(challenge.nonce);
        again(Math.max(SHORTEST_RENEWAL_MS, new Date(challenge.expiresAt).getTime() - Date.now() - RENEW_BEFORE_EXPIRY_MS));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setNonce(null);
          again(RETRY_AFTER_FAILURE_MS);
        }
      });

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [enabled, round]);

  const renew = useCallback(() => setRound((value) => value + 1), []);

  return { nonce: enabled ? nonce : null, renew };
}

export function useExternalSignIn() {
  const queryClient = useQueryClient();

  return useApiMutation<AuthResponse, ExternalSignInRequest>({
    mutationFn: (request) => externalAuthService.signIn(request),
    notifyError: false,
    onSuccess: (response) => {
      sessionStore.start(response);
      clearPrivateQueries(queryClient);
    },
  });
}

export function useLoginMethods() {
  return useQuery({
    queryKey: externalAuthKeys.logins,
    queryFn: ({ signal }) => externalAuthService.logins(signal),
  });
}

export function useLinkLogin(successMessage: string) {
  const queryClient = useQueryClient();

  return useApiMutation<LoginMethods, ProviderProof>({
    mutationFn: (proof) => externalAuthService.link(proof),
    successMessage,
    notifyError: false,
    onSuccess: (methods) => queryClient.setQueryData(externalAuthKeys.logins, methods),
  });
}

export function useUnlinkLogin(successMessage: string) {
  const queryClient = useQueryClient();

  return useApiMutation<LoginMethods, ExternalProvider>({
    mutationFn: (provider) => externalAuthService.unlink(provider),
    successMessage,
    onSuccess: (methods) => queryClient.setQueryData(externalAuthKeys.logins, methods),
  });
}

/** Gives a password to an account that has none. The server ends every session afterwards, as it does for a changed password. */
export function useSetPassword(successMessage: string) {
  const queryClient = useQueryClient();

  return useApiMutation<void, SetPasswordRequest>({
    mutationFn: (request) => externalAuthService.setPassword(request),
    successMessage,
    notifyError: false,
    onSuccess: () => {
      sessionStore.end();
      clearPrivateQueries(queryClient);
    },
  });
}
