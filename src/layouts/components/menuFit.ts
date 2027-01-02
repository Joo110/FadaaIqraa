import type { NavKey } from './usePublicNavigation';

/** The key of the entry that holds what did not fit in the row. */
export const MORE_KEY = 'more';

/**
 * The entries that give way, in this order, when the row is too narrow for all of them. Words are longer in some
 * languages than in others, so which entries fit is measured, not assumed. "Live" goes first: the header has a
 * button of its own for it. Home and the personal library always stay.
 */
export const YIELD_ORDER: readonly NavKey[] = ['live', 'world', 'channels', 'podcasts', 'documentaries', 'quran', 'knowledge', 'discover'];

/** A fraction of a pixel that rounding may add to a measured width. */
const TOLERANCE = 0.5;

/**
 * Which entries leave the row so that the rest, and the entry that holds them, fit in the width there is.
 * A row that is not laid out (hidden on a phone, or in a test without a layout) is left whole.
 */
export function entriesThatYield(keys: readonly string[], widths: ReadonlyMap<string, number>, gap: number, available: number): Set<string> {
  const needed = (shown: readonly string[], withMore: boolean) => {
    const parts = shown.map((key) => widths.get(key) ?? 0);

    if (withMore) {
      parts.push(widths.get(MORE_KEY) ?? 0);
    }

    return parts.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, parts.length - 1);
  };
  const yielding = new Set<string>();

  if (available <= 0 || needed(keys, false) <= available + TOLERANCE) {
    return yielding;
  }

  for (const key of YIELD_ORDER) {
    if (!keys.includes(key)) {
      continue;
    }

    yielding.add(key);

    if (needed(keys.filter((entry) => !yielding.has(entry)), true) <= available + TOLERANCE) {
      break;
    }
  }

  return yielding;
}
