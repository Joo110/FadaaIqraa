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
  /** False for an account created through Google or Apple that has no password of its own yet. */
  hasPassword: boolean;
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
  /** True when this sign-in created the account. */
  isNewAccount?: boolean;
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

export type ExternalProvider = 'Google' | 'Apple';

export const EXTERNAL_PROVIDERS: readonly ExternalProvider[] = ['Google', 'Apple'];

/** What the server says about one sign-in provider. A provider without credentials on the server is not enabled. */
export interface ExternalProviderOption {
  provider: ExternalProvider;
  enabled: boolean;
  clientId: string | null;
  redirectUri: string | null;
}

export interface ExternalAuthOptions {
  providers: ExternalProviderOption[];
}

/** A value of the server that the provider must repeat inside its signed answer. It can be used once. */
export interface ExternalChallenge {
  nonce: string;
  expiresAt: string;
}

/** What the provider handed to the page: its signed token, and the challenge the token answers. */
export interface ProviderProof {
  provider: ExternalProvider;
  identityToken: string;
  nonce: string;
  /** Apple gives the name to the page only, and only the first time. */
  fullName?: string | null;
}

export interface ExternalSignInRequest extends ProviderProof {
  preferredLanguageCode: string | null;
}

export interface SetPasswordRequest extends ProviderProof {
  newPassword: string;
}

export interface LinkedLogin {
  provider: ExternalProvider;
  email: string | null;
  isPrivateEmail: boolean;
  linkedAt: string;
  lastUsedAt: string;
}

export interface LoginMethods {
  hasPassword: boolean;
  emailVerified: boolean;
  logins: LinkedLogin[];
}
