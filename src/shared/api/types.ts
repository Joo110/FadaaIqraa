export interface ApiEnvelope<T> {
  success: boolean;
  message: string | null;
  data: T;
}

export interface ApiErrorBody {
  success: false;
  code: string;
  message: string;
  errors?: Record<string, string[]> | null;
  errorCodes?: Record<string, string[]> | null;
  traceId?: string | null;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface PagedQuery {
  page?: number;
  pageSize?: number;
}

export type SortDirection = 'Asc' | 'Desc';

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 20;

export type QueryParams = Record<string, string | number | boolean | null | undefined>;
