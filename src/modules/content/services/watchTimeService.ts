import { apiConfig } from '@/shared/api';

/** One report counts at most this many seconds on the server; the player hands on smaller portions than that. */
export const WATCH_TIME_REPORT_LIMIT_SECONDS = 120;

/**
 * Tells the server how many seconds of an item were played, for the reports of the dashboard. It names nobody and
 * is sent for visitors and members alike. The request may outlive the page (`keepalive`), because the last portion
 * is handed on at the moment the viewer leaves; a report that fails is dropped without a word.
 */
export function reportWatchTime(contentItemId: string, seconds: number): void {
  const whole = Math.min(Math.floor(seconds), WATCH_TIME_REPORT_LIMIT_SECONDS);

  if (!contentItemId || whole < 1 || typeof fetch !== 'function') {
    return;
  }

  try {
    void fetch(`${apiConfig.baseUrl}/content/${encodeURIComponent(contentItemId)}/watch-time`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seconds: whole }),
      keepalive: true,
      credentials: 'omit',
    }).catch(() => undefined);
  } catch {
    // A browser that refuses the request for its own reasons must not disturb the player.
  }
}
