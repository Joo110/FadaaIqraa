import { useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';

import { tokenStore } from '@/shared/api';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { authService } from '../services/authService';
import { sessionStore } from '../store/sessionStore';
import type { AuthResponse, ChangePasswordRequest, CurrentUser, LoginRequest, RegisterRequest, UpdateProfileRequest } from '../types/auth.types';

export function clearPrivateQueries(queryClient: QueryClient): void {
  queryClient.removeQueries({ queryKey: ['me'] });
  queryClient.removeQueries({ queryKey: ['admin'] });
  void queryClient.invalidateQueries({ queryKey: ['courses'] });
  void queryClient.invalidateQueries({ queryKey: ['lessons'] });
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useApiMutation<AuthResponse, LoginRequest>({
    mutationFn: (request) => authService.login(request),
    notifyError: false,
    onSuccess: (response) => {
      sessionStore.start(response);
      clearPrivateQueries(queryClient);
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();

  return useApiMutation<AuthResponse, RegisterRequest>({
    mutationFn: (request) => authService.register(request),
    notifyError: false,
    onSuccess: (response) => {
      sessionStore.start(response);
      clearPrivateQueries(queryClient);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useApiMutation<void, void>({
    mutationFn: async () => {
      const refreshToken = tokenStore.getRefreshToken();

      try {
        if (refreshToken && tokenStore.getAccessToken()) {
          await authService.logout(refreshToken);
        }
      } finally {
        sessionStore.end();
        clearPrivateQueries(queryClient);
      }
    },
    notifyError: false,
  });
}

export function useChangePassword(successMessage: string) {
  const queryClient = useQueryClient();

  return useApiMutation<void, ChangePasswordRequest>({
    mutationFn: (request) => authService.changePassword(request),
    successMessage,
    notifyError: false,
    onSuccess: () => {
      sessionStore.end();
      clearPrivateQueries(queryClient);
    },
  });
}

export function useUpdateProfile(successMessage: string) {
  return useApiMutation<CurrentUser, UpdateProfileRequest>({
    mutationFn: (request) => authService.updateProfile(request),
    successMessage,
    onSuccess: (user) => sessionStore.updateUser(user),
  });
}
