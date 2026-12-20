import { http } from '@/shared/api';

import type { SearchResult } from '../types/search.types';

export const searchService = {
  search(query: string, page: number, signal?: AbortSignal): Promise<SearchResult> {
    return http.get<SearchResult>('/search', { params: { q: query, page, pageSize: 12 }, signal });
  },
};
