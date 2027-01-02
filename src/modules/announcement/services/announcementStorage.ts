import type { Announcement } from '../types/announcement.types';

/**
 * What the browser keeps about the announcement, under the keys `public/boot.js` uses as well:
 *
 * - the announcement a visitor closed, so it stays closed until an administrator asks for it to be shown again;
 * - the last announcement that was shown, so the bar is drawn with the page on the next visit instead of pushing
 *   the page down when the answer arrives.
 */
const DISMISSED_KEY = 'fadaa-iqraa.announcement.dismissed';
export const ANNOUNCEMENT_CACHE_KEY = 'fadaa-iqraa.announcement.shown';

function mark(announcement: Announcement): string {
  return `${announcement.id}:${announcement.revision}`;
}

export function isDismissed(announcement: Announcement): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === mark(announcement);
  } catch {
    return false;
  }
}

export function rememberDismissal(announcement: Announcement): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, mark(announcement));
  } catch {
    // Without storage the announcement is closed for this visit only.
  }
}

function isAnnouncement(value: unknown): value is Announcement {
  const candidate = value as Partial<Announcement> | null;

  return typeof candidate === 'object' && candidate !== null && typeof candidate.id === 'string' && typeof candidate.revision === 'number' && typeof candidate.text === 'string';
}

export interface CachedAnnouncement {
  /** The announcement, or `null` when the API said there is none. */
  announcement: Announcement | null;
  /** When the API said so, in milliseconds: a recent answer is not asked for again. */
  at: number;
}

/** What the API last said about the announcement in `language`, or `undefined` when nothing is known. */
export function readCachedAnnouncement(language: string): CachedAnnouncement | undefined {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(ANNOUNCEMENT_CACHE_KEY) ?? 'null');
    const entry = stored as { language?: unknown; announcement?: unknown; at?: unknown } | null;

    if (!entry || entry.language !== language || (entry.announcement !== null && !isAnnouncement(entry.announcement))) {
      return undefined;
    }

    // An answer without a time, or with one from the future, is shown at once and checked again right away.
    const at = typeof entry.at === 'number' && Number.isFinite(entry.at) && entry.at <= Date.now() ? entry.at : 0;

    return { announcement: entry.announcement, at };
  } catch {
    return undefined;
  }
}

export function cacheAnnouncement(language: string, announcement: Announcement | null): void {
  try {
    window.localStorage.setItem(ANNOUNCEMENT_CACHE_KEY, JSON.stringify({ language, announcement, at: Date.now() }));
  } catch {
    // Without storage the bar simply arrives a moment after the page.
  }
}
