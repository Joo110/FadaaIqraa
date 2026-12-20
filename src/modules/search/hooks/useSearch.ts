import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { searchService } from '../services/searchService';
import { MIN_SEARCH_LENGTH } from '../types/search.types';

export function useSearch(query: string, page: number) {
  const term = query.trim();

  return useQuery({
    queryKey: ['search', term, page] as const,
    queryFn: ({ signal }) => searchService.search(term, page, signal),
    enabled: term.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
  });
}
