import type { QueryClient } from '@tanstack/react-query';

import { currentLanguageCode } from '@/i18n/config';
import { announcementKeys } from '@/modules/announcement/hooks/useAnnouncement';
import { arrivedEarlyAnnouncement, takeEarlyAnnouncement } from '@/modules/announcement/services/earlyAnnouncement';
import { homeKeys } from '@/modules/home/hooks/useHome';
import { arrivedEarlyHome, takeEarlyHome } from '@/modules/home/services/earlyHome';

declare global {
  interface Window {
    /** Set by `public/boot.js`: settles when the answers the first screen waits for have arrived, or failed. */
    __fadaaIqraaFirstPaint?: Promise<void>;
  }
}

/**
 * The longest the first render waits for the answers `public/boot.js` asked for, in milliseconds.
 *
 * Those requests were sent before the application was downloaded, so on most connections they are there first and
 * nothing is waited for. On a fast line to the site and a slower one to the API they can be a little late; the loading
 * mark then stays for this long at most, which is shorter than a visitor notices as a delay and much less disturbing
 * than a page that is drawn and then pushed down.
 */
export const FIRST_PAINT_WAIT_MS = 300;

/**
 * Puts what the first screen depends on into the cache before the application is drawn for the first time.
 *
 * Without this the first render knows neither the announcement nor, on the home page, whether there are banners: the
 * page would be drawn without them and rearranged a moment later, when the answers that were already on their way (or
 * already there) are picked up by the hooks. The bar above the menu would push the whole page down, and the banners
 * would replace the taller hero of a site without banners and pull everything under it up.
 *
 * It never fails and never waits longer than `wait`: answers that are not there by then are picked up by the hooks as
 * before.
 */
export async function primeFirstPaint(queryClient: QueryClient, wait: number = FIRST_PAINT_WAIT_MS): Promise<void> {
  try {
    const pending = window.__fadaaIqraaFirstPaint;

    delete window.__fadaaIqraaFirstPaint;

    if (pending && wait > 0) {
      await Promise.race([pending, new Promise<void>((resolve) => window.setTimeout(resolve, wait))]);
    }

    const language = currentLanguageCode();
    const home = arrivedEarlyHome(language);

    if (home) {
      // The answer is in the cache now; what the script left is cleared so that a later request goes to the API.
      void takeEarlyHome(language);
      queryClient.setQueryData(homeKeys.root, home);

      // An API from before the announcement sends no such field; the bar then asks for itself.
      if (home.announcement !== undefined) {
        queryClient.setQueryData(announcementKeys.current(language), home.announcement);
      }
    }

    const announcement = arrivedEarlyAnnouncement(language);

    if (announcement !== undefined) {
      void takeEarlyAnnouncement(language);
      queryClient.setQueryData(announcementKeys.current(language), announcement);
    }
  } catch {
    // The page is drawn as it would be without this step.
  }
}
