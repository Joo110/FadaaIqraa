import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';

import { searchService } from '../services/searchService';
import { MIN_SEARCH_LENGTH } from '../types/search.types';
import type { SearchFilters } from '../types/search.types';

export function useSearch(query: string, page: number, filters: SearchFilters = {}) {
  const term = query.trim();

  return useQuery({
    queryKey: ['search', term, page, filters] as const,
    queryFn: ({ signal }) => searchService.search(term, page, filters, signal),
    enabled: term.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
  });
}

/** Titles to offer while the visitor types. Asked a moment after the last keystroke, and only for two letters or more. */
export function useSearchSuggestions(text: string, enabled = true) {
  const term = useDebouncedValue(text.trim(), 250);

  return useQuery({
    queryKey: ['search', 'suggest', term] as const,
    queryFn: ({ signal }) => searchService.suggest(term, signal),
    enabled: enabled && term.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useTrendingSearches(enabled = true) {
  return useQuery({
    queryKey: ['search', 'trending'] as const,
    queryFn: ({ signal }) => searchService.trending(signal),
    enabled,
    staleTime: 5 * 60_000,
  });
}

const RECENT_KEY = 'fadaa-iqraa.recent-searches';
const RECENT_LIMIT = 8;
const NO_SEARCHES: readonly string[] = [];
const listeners = new Set<() => void>();
let cached: { raw: string | null; list: readonly string[] } = { raw: null, list: NO_SEARCHES };

function readRecent(): readonly string[] {
  let raw: string | null = null;

  try {
    raw = window.localStorage.getItem(RECENT_KEY);
  } catch {
    return NO_SEARCHES;
  }

  if (raw === cached.raw) {
    return cached.list;
  }

  let list: readonly string[] = NO_SEARCHES;

  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];

    if (Array.isArray(parsed)) {
      list = parsed.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0).slice(0, RECENT_LIMIT);
    }
  } catch {
    list = NO_SEARCHES;
  }

  cached = { raw, list };

  return list;
}

function writeRecent(list: readonly string[]): void {
  try {
    if (list.length === 0) {
      window.localStorage.removeItem(RECENT_KEY);
    } else {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    }
  } catch {
    // A browser that refuses storage simply keeps no recent searches.
  }

  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/**
 * What this visitor searched for lately. The list lives on the device only: it is never sent to the server, and
 * the visitor can clear it.
 */
export function useRecentSearches() {
  const recent = useSyncExternalStore(subscribe, readRecent, () => NO_SEARCHES);

  const remember = useCallback((term: string) => {
    const value = term.trim();

    if (value.length < MIN_SEARCH_LENGTH) {
      return;
    }

    const folded = value.toLocaleLowerCase();

    writeRecent([value, ...readRecent().filter((entry) => entry.toLocaleLowerCase() !== folded)].slice(0, RECENT_LIMIT));
  }, []);

  const forget = useCallback((term: string) => {
    writeRecent(readRecent().filter((entry) => entry !== term));
  }, []);

  const clear = useCallback(() => writeRecent([]), []);

  return { recent, remember, forget, clear };
}
