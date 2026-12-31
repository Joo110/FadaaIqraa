import axios from 'axios';
import type { AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';

import { currentLanguageCode } from '@/i18n/config';

import { toApiError } from './ApiError';
import { apiConfig } from './config';
import { tokenStore } from './tokenStore';
import type { ApiEnvelope, QueryParams } from './types';

declare module 'axios' {
  interface AxiosRequestConfig {
    skipAuth?: boolean;
    skipAuthRefresh?: boolean;
  }
}

interface RetriableConfig extends InternalAxiosRequestConfig {
  retriedAfterRefresh?: boolean;
}

interface AuthHandlers {
  refresh: () => Promise<string | null>;
  onSessionExpired: () => void;
}

let authHandlers: AuthHandlers | null = null;

const REFRESHABLE_CODES: readonly string[] = ['unauthorized', 'authentication_required'];

export function configureAuthHandlers(handlers: AuthHandlers | null): void {
  authHandlers = handlers;
}

export const httpClient = axios.create({
  baseURL: apiConfig.baseUrl,
  timeout: apiConfig.timeoutMs,
  headers: { Accept: 'application/json' },
});

httpClient.interceptors.request.use((config) => {
  // The API answers in the language of the interface: translated content, names and messages, with its own fallback.
  if (!config.headers.has('Accept-Language')) {
    config.headers.set('Accept-Language', currentLanguageCode());
  }

  const token = tokenStore.getAccessToken();

  if (token && !config.skipAuth) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }

  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    const config = axios.isAxiosError(error) ? (error.config as RetriableConfig | undefined) : undefined;
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    const hadSession = Boolean(config?.headers.has('Authorization')) || tokenStore.getRefreshToken() !== null;
    const expiredAccess = status === 401 && REFRESHABLE_CODES.includes(toApiError(error).code);

    if (expiredAccess && config && authHandlers && hadSession && !config.skipAuthRefresh && !config.retriedAfterRefresh) {
      config.retriedAfterRefresh = true;
      const renewedToken = await authHandlers.refresh();

      if (renewedToken) {
        config.headers.set('Authorization', `Bearer ${renewedToken}`);
        return httpClient(config);
      }

      if (tokenStore.getRefreshToken() === null) {
        authHandlers.onSessionExpired();
      }
    }

    return Promise.reject(toApiError(error));
  },
);

export function cleanParams(params?: object): QueryParams | undefined {
  if (!params) {
    return undefined;
  }

  const cleaned: QueryParams = {};

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value as string | number | boolean;
    }
  }

  return cleaned;
}

interface RequestOptions extends Pick<AxiosRequestConfig, 'signal' | 'skipAuth' | 'skipAuthRefresh'> {
  params?: object;
}

function toConfig(options?: RequestOptions): AxiosRequestConfig {
  return { ...options, params: cleanParams(options?.params) };
}

function unwrap<T>(body: ApiEnvelope<T> | '' | undefined): T {
  return (body ? body.data : undefined) as T;
}

export const http = {
  async get<T>(url: string, options?: RequestOptions): Promise<T> {
    const response = await httpClient.get<ApiEnvelope<T>>(url, toConfig(options));
    return unwrap(response.data);
  },
  async post<T = void>(url: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const response = await httpClient.post<ApiEnvelope<T>>(url, body ?? {}, toConfig(options));
    return unwrap(response.data);
  },
  async put<T = void>(url: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const response = await httpClient.put<ApiEnvelope<T>>(url, body ?? {}, toConfig(options));
    return unwrap(response.data);
  },
  async patch<T = void>(url: string, body?: unknown, options?: RequestOptions): Promise<T> {
    const response = await httpClient.patch<ApiEnvelope<T>>(url, body ?? {}, toConfig(options));
    return unwrap(response.data);
  },
  async delete<T = void>(url: string, options?: RequestOptions): Promise<T> {
    const response = await httpClient.delete<ApiEnvelope<T> | ''>(url, toConfig(options));
    return unwrap(response.data);
  },
};
