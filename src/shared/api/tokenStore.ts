const REFRESH_TOKEN_KEY = 'fadaa-iqraa.refresh-token';

let accessToken: string | null = null;

function readStorage(): string | null {
  try {
    return window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStorage(value: string | null): void {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    } else {
      window.sessionStorage.setItem(REFRESH_TOKEN_KEY, value);
    }
  } catch {
    return;
  }
}

export const tokenStore = {
  getAccessToken(): string | null {
    return accessToken;
  },
  getRefreshToken(): string | null {
    return readStorage();
  },
  setTokens(tokens: { accessToken: string; refreshToken: string }): void {
    accessToken = tokens.accessToken;
    writeStorage(tokens.refreshToken);
  },
  /** Stores a newer refresh token of the same session and keeps the access token that is still valid. */
  replaceRefreshToken(refreshToken: string): void {
    writeStorage(refreshToken);
  },
  clear(): void {
    accessToken = null;
    writeStorage(null);
  },
};
