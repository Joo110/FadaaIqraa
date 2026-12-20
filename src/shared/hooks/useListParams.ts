import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

export interface ListParams<K extends string> {
  filters: Record<K, string>;
  page: number;
  hasFilters: boolean;
  setFilter: (key: K, value: string) => void;
  setPage: (page: number) => void;
  reset: () => void;
}

export function useListParams<K extends string>(filterKeys: readonly K[]): ListParams<K> {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => {
    const entries = filterKeys.map((key) => [key, searchParams.get(key) ?? ''] as const);
    return Object.fromEntries(entries) as Record<K, string>;
  }, [filterKeys, searchParams]);

  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const hasFilters = filterKeys.some((key) => filters[key] !== '');

  const setFilter = useCallback(
    (key: K, value: string) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);

          if (value) {
            next.set(key, value);
          } else {
            next.delete(key);
          }

          next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setPage = useCallback(
    (value: number) => {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);

        if (value > 1) {
          next.set('page', String(value));
        } else {
          next.delete('page');
        }

        return next;
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setSearchParams],
  );

  const reset = useCallback(() => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        filterKeys.forEach((key) => next.delete(key));
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [filterKeys, setSearchParams]);

  return { filters, page, hasFilters, setFilter, setPage, reset };
}
