import type { HomeData } from '../types/home.types';

interface EarlyHome {
  language: string;
  data: Promise<HomeData>;
  /** The answer itself, once it has arrived. */
  value?: HomeData;
}

declare global {
  interface Window {
    __fadaaIqraaHome?: EarlyHome;
  }
}

/**
 * The home data `public/boot.js` asked for while the application was still loading, if it asked in `language`.
 *
 * It is handed out once: the answer describes the moment the page was opened, so every later request (a refresh, a
 * change of language, coming back to the page) goes to the API as usual. Without a waiting answer the result is `null`.
 */
export function takeEarlyHome(language: string): Promise<HomeData> | null {
  const early = window.__fadaaIqraaHome;

  delete window.__fadaaIqraaHome;

  return early && early.language === language ? early.data : null;
}

/**
 * The same waiting answer, left where it is: for something that only wants to read what the home answer carries
 * besides the page (the announcement) and must not take the answer away from the page itself.
 */
export function peekEarlyHome(language: string): Promise<HomeData> | null {
  const early = window.__fadaaIqraaHome;

  return early && early.language === language ? early.data : null;
}

/**
 * The early answer if it has arrived already, read without waiting: what `app/firstPaint.ts` hands to the page
 * before it is drawn for the first time.
 */
export function arrivedEarlyHome(language: string): HomeData | null {
  const early = window.__fadaaIqraaHome;

  return early && early.language === language && early.value ? early.value : null;
}
