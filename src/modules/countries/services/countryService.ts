import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type { AdminCountry, AdminCountryListQuery, CountryDetails, CountryListQuery, CountrySummary, SaveCountryRequest } from '../types/country.types';

export const countryService = {
  list(query: CountryListQuery, signal?: AbortSignal): Promise<CountrySummary[]> {
    return http.get<CountrySummary[]>('/countries', { params: query, signal });
  },
  /** Accepts the slug of a country or its two-letter code. */
  get(slugOrCode: string, signal?: AbortSignal): Promise<CountryDetails> {
    return http.get<CountryDetails>(`/countries/${encodeURIComponent(slugOrCode)}`, { signal });
  },
};

export const adminCountryService = {
  list(query: AdminCountryListQuery, signal?: AbortSignal): Promise<PagedResult<AdminCountry>> {
    return http.get<PagedResult<AdminCountry>>('/admin/countries', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminCountry> {
    return http.get<AdminCountry>(`/admin/countries/${id}`, { signal });
  },
  create(request: SaveCountryRequest): Promise<AdminCountry> {
    return http.post<AdminCountry>('/admin/countries', request);
  },
  update(id: string, request: SaveCountryRequest): Promise<AdminCountry> {
    return http.put<AdminCountry>(`/admin/countries/${id}`, request);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/countries/${id}`);
  },
};
