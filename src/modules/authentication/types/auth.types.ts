export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  country: string | null;
  avatarUrl: string | null;
  preferredLanguageCode: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  roles: string[];
  permissions: string[];
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  tokenType: string;
  user: CurrentUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  preferredLanguageCode: string | null;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfileRequest {
  fullName: string;
  phoneNumber: string | null;
  country: string | null;
  avatarUrl: string | null;
  preferredLanguageCode: string | null;
}

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface SessionState {
  status: SessionStatus;
  user: CurrentUser | null;
  expired: boolean;
}
