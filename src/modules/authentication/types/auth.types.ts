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

/** What the server accepts as a profile picture. */
export interface AvatarLimits {
  maxUploadBytes: number;
  maxPixels: number;
  acceptedContentTypes: string[];
}

export interface UploadAvatarInput {
  file: Blob;
  fileName: string;
  /** Called with 0 to 1 while the picture is on its way. */
  onProgress?: (fraction: number) => void;
}

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

export interface SessionState {
  status: SessionStatus;
  user: CurrentUser | null;
  expired: boolean;
}
