import { http, httpClient } from '@/shared/api';
import type { ApiEnvelope } from '@/shared/api';

import type { AuthResponse, AvatarLimits, ChangePasswordRequest, CurrentUser, LoginRequest, RegisterRequest, UpdateProfileRequest, UploadAvatarInput } from '../types/auth.types';

/** A picture can take much longer than an ordinary request on a slow connection. */
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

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
  avatarLimits(signal?: AbortSignal): Promise<AvatarLimits> {
    return http.get<AvatarLimits>('/profile/avatar/limits', { signal });
  },
  /** Stores the picture as the profile picture of the signed-in user. Needs no permission beyond being signed in. */
  async uploadAvatar({ file, fileName, onProgress }: UploadAvatarInput): Promise<CurrentUser> {
    const form = new FormData();

    form.append('file', file, fileName);

    // The browser sets the multipart boundary itself, so no Content-Type is given here.
    const response = await httpClient.post<ApiEnvelope<CurrentUser>>('/profile/avatar', form, {
      timeout: UPLOAD_TIMEOUT_MS,
      onUploadProgress: onProgress ? (event) => onProgress(event.total ? Math.min(1, event.loaded / event.total) : 0) : undefined,
    });

    return response.data.data;
  },
  async removeAvatar(): Promise<CurrentUser> {
    const response = await httpClient.delete<ApiEnvelope<CurrentUser>>('/profile/avatar');

    return response.data.data;
  },
};
