import axios from 'axios';

import type { ApiErrorBody } from './types';

export type ApiErrorCode =
  | 'network_error'
  | 'timeout'
  | 'cancelled'
  | 'validation_error'
  | 'invalid_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'concurrency_conflict'
  | 'business_rule_violation'
  | 'too_many_requests'
  | 'server_error'
  | (string & {});

interface ApiErrorInit {
  status: number;
  code: ApiErrorCode;
  serverMessage?: string | null;
  fieldErrors?: Record<string, string[]>;
  fieldErrorCodes?: Record<string, string[]>;
  traceId?: string | null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly serverMessage: string | null;
  readonly fieldErrors: Record<string, string[]>;
  /** Machine-readable codes per field, in the order of `fieldErrors`. Empty when the server does not send them. */
  readonly fieldErrorCodes: Record<string, string[]>;
  readonly traceId: string | null;

  constructor(init: ApiErrorInit) {
    super(init.serverMessage ?? init.code);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.serverMessage = init.serverMessage ?? null;
    this.fieldErrors = init.fieldErrors ?? {};
    this.fieldErrorCodes = init.fieldErrorCodes ?? {};
    this.traceId = init.traceId ?? null;
  }

  get isNetworkFailure(): boolean {
    return this.code === 'network_error' || this.code === 'timeout';
  }

  get isCancelled(): boolean {
    return this.code === 'cancelled';
  }

  get hasFieldErrors(): boolean {
    return Object.keys(this.fieldErrors).length > 0;
  }
}

function codeForStatus(status: number): ApiErrorCode {
  if (status === 400) return 'invalid_request';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 422) return 'business_rule_violation';
  if (status === 429) return 'too_many_requests';
  return 'server_error';
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === 'object' && value !== null && 'code' in value && typeof (value as ApiErrorBody).code === 'string';
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (axios.isCancel(error)) {
    return new ApiError({ status: 0, code: 'cancelled' });
  }

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
      return new ApiError({ status: 0, code: timedOut ? 'timeout' : 'network_error' });
    }

    const { status, data } = error.response;

    if (isErrorBody(data)) {
      return new ApiError({
        status,
        code: data.code,
        serverMessage: data.message,
        fieldErrors: data.errors ?? {},
        fieldErrorCodes: data.errorCodes ?? {},
        traceId: data.traceId ?? null,
      });
    }

    return new ApiError({ status, code: codeForStatus(status) });
  }

  return new ApiError({ status: 0, code: 'server_error' });
}
