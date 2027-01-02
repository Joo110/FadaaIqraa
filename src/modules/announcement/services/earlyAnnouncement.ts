import type { Announcement } from '../types/announcement.types';

interface EarlyAnnouncement {
  language: string;
  data: Promise<Announcement | null>;
  /** The answer itself, once it has arrived: the announcement, or `null` when there is none. */
  value?: Announcement | null;
}

declare global {
  interface Window {
    __fadaaIqraaAnnouncement?: EarlyAnnouncement;
  }
}

/**
 * The announcement `public/boot.js` asked for while the application was still loading, on a page other than the home
 * page and in a browser that did not hold it yet, if it asked in `language`.
 *
 * It is handed out once, like the early home answer: every later question goes to the API as usual.
 */
export function takeEarlyAnnouncement(language: string): Promise<Announcement | null> | null {
  const early = window.__fadaaIqraaAnnouncement;

  delete window.__fadaaIqraaAnnouncement;

  return early && early.language === language ? early.data : null;
}

/** The same answer if it has arrived already, read without waiting; `undefined` when nothing is known yet. */
export function arrivedEarlyAnnouncement(language: string): Announcement | null | undefined {
  const early = window.__fadaaIqraaAnnouncement;

  return early && early.language === language ? early.value : undefined;
}
