import { http } from '@/shared/api';

import type { AuthResponse, ChangePasswordRequest, CurrentUser, LoginRequest, RegisterRequest, UpdateProfileRequest } from '../types/auth.types';

const anonymous = { skipAuth: true, skipAuthRefresh: true } as const;

export const authService = {
  login(request: LoginRequest): Promise<AuthResponse> {
    return http.post<AuthResponse>('/auth/login', request, anonymous);
  },
  register(request: RegisterRequest): Promise<AuthResponse> {
    return http.post<AuthResponse>('/auth/register', request, anonymous);
  },
  refresh(refreshToken: string): Promise<AuthResponse> {
    return http.post<AuthResponse>('/auth/refresh', { refreshToken }, anonymous);
  },
  logout(refreshToken: string): Promise<void> {
    return http.post('/auth/logout', { refreshToken }, { skipAuthRefresh: true });
  },
  changePassword(request: ChangePasswordRequest): Promise<void> {
    return http.post('/auth/change-password', request);
  },
  getProfile(signal?: AbortSignal): Promise<CurrentUser> {
    return http.get<CurrentUser>('/profile', { signal });
  },
  updateProfile(request: UpdateProfileRequest): Promise<CurrentUser> {
    return http.put<CurrentUser>('/profile', request);
  },
};
