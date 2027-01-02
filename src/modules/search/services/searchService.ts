import { http } from '@/shared/api';

import type { SearchFilters, SearchResult, SearchSuggestion, TrendingSearch } from '../types/search.types';

export const SEARCH_PAGE_SIZE = 12;

export const searchService = {
  search(query: string, page: number, filters: SearchFilters = {}, signal?: AbortSignal): Promise<SearchResult> {
    return http.get<SearchResult>('/search', { params: { q: query, page, pageSize: SEARCH_PAGE_SIZE, ...filters }, signal });
  },

  suggest(query: string, signal?: AbortSignal): Promise<SearchSuggestion[]> {
    return http.get<SearchSuggestion[]>('/search/suggest', { params: { q: query, limit: 8 }, signal });
  },

  trending(signal?: AbortSignal): Promise<TrendingSearch[]> {
    return http.get<TrendingSearch[]>('/search/trending', { signal });
  },
};
