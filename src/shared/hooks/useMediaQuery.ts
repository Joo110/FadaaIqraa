import { useSyncExternalStore } from 'react';

/**
 * Whether the screen matches a media query right now, and from then on as it changes. Where the browser cannot
 * tell (a test environment without `matchMedia`), the answer is `false`.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      if (typeof window.matchMedia !== 'function') {
        return () => undefined;
      }

      const list = window.matchMedia(query);

      list.addEventListener('change', notify);

      return () => list.removeEventListener('change', notify);
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  );
}
