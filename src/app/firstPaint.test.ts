import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { announcementKeys } from '@/modules/announcement/hooks/useAnnouncement';
import { takeEarlyAnnouncement } from '@/modules/announcement/services/earlyAnnouncement';
import type { Announcement } from '@/modules/announcement/types/announcement.types';
import { homeKeys } from '@/modules/home/hooks/useHome';
import { takeEarlyHome } from '@/modules/home/services/earlyHome';
import type { HomeData } from '@/modules/home/types/home.types';

import { FIRST_PAINT_WAIT_MS, primeFirstPaint } from './firstPaint';

const BAR: Announcement = { id: 'announcement-1', revision: 2, text: 'نص الإعلان', showBadge: true, showFeedback: true, isDismissible: true };

function home(overrides: Partial<HomeData> = {}): HomeData {
  return { banners: [], sections: [], ...overrides } as unknown as HomeData;
}

/** What `public/boot.js` leaves behind for an answer that arrives after `delay` milliseconds, or never. */
function earlyHome(data: HomeData, delay: number | null, language = 'ar'): void {
  const early: NonNullable<typeof window.__fadaaIqraaHome> = { language, data: new Promise<HomeData>(() => undefined) };

  if (delay !== null) {
    early.data = new Promise<HomeData>((resolve) => {
      window.setTimeout(() => {
        early.value = data;
        resolve(data);
      }, delay);
    });
  }

  window.__fadaaIqraaHome = early;
  window.__fadaaIqraaFirstPaint = early.data.then(
    () => undefined,
    () => undefined,
  );
}

function earlyAnnouncement(value: Announcement | null, delay: number): void {
  const early: NonNullable<typeof window.__fadaaIqraaAnnouncement> = { language: 'ar', data: Promise.resolve(value) };

  early.data = new Promise<Announcement | null>((resolve) => {
    window.setTimeout(() => {
      early.value = value;
      resolve(value);
    }, delay);
  });

  window.__fadaaIqraaAnnouncement = early;
  window.__fadaaIqraaFirstPaint = early.data.then(() => undefined);
}

describe('what the first screen waits for', () => {
  let client: QueryClient;

  beforeEach(() => {
    vi.useFakeTimers();
    client = new QueryClient();
  });

  afterEach(() => {
    vi.useRealTimers();
    delete window.__fadaaIqraaHome;
    delete window.__fadaaIqraaAnnouncement;
    delete window.__fadaaIqraaFirstPaint;
  });

  it('waits for nothing when nothing was asked for', async () => {
    let done = false;

    void primeFirstPaint(client).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(done).toBe(true);
    expect(client.getQueryData(homeKeys.root)).toBeUndefined();
    expect(client.getQueryData(announcementKeys.current('ar'))).toBeUndefined();
  });

  it('hands the home answer and its announcement to the page before it is drawn', async () => {
    const data = home({ announcement: BAR });

    earlyHome(data, 40);
    let done = false;

    void primeFirstPaint(client).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(39);
    expect(done).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    expect(client.getQueryData(homeKeys.root)).toBe(data);
    expect(client.getQueryData(announcementKeys.current('ar'))).toEqual(BAR);
    // The answer is in the cache: a later request goes to the API instead of finding it again.
    expect(takeEarlyHome('ar')).toBeNull();
    expect(window.__fadaaIqraaFirstPaint).toBeUndefined();
  });

  it('keeps that there is no announcement, and says nothing about one for an API that does not', async () => {
    earlyHome(home({ announcement: null }), 0);
    await Promise.all([primeFirstPaint(client), vi.advanceTimersByTimeAsync(0)]);

    expect(client.getQueryState(announcementKeys.current('ar'))?.status).toBe('success');
    expect(client.getQueryData(announcementKeys.current('ar'))).toBeNull();

    const older = new QueryClient();

    earlyHome(home(), 0);
    await Promise.all([primeFirstPaint(older), vi.advanceTimersByTimeAsync(0)]);

    expect(older.getQueryData(homeKeys.root)).toBeDefined();
    expect(older.getQueryState(announcementKeys.current('ar'))).toBeUndefined();
  });

  it('draws the page after a short wait when the answer is late, and leaves the answer to the page', async () => {
    const data = home({ announcement: BAR });

    earlyHome(data, FIRST_PAINT_WAIT_MS + 500);
    let done = false;

    void primeFirstPaint(client).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(FIRST_PAINT_WAIT_MS - 1);
    expect(done).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    expect(client.getQueryData(homeKeys.root)).toBeUndefined();

    // The request is still on its way; the page picks it up as it always did.
    const waiting = takeEarlyHome('ar');

    expect(waiting).not.toBeNull();
    await vi.advanceTimersByTimeAsync(500);
    await expect(waiting).resolves.toBe(data);
  });

  it('does not wait at all for an answer that never comes when the wait is switched off', async () => {
    earlyHome(home(), null);
    let done = false;

    void primeFirstPaint(client, 0).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(done).toBe(true);
  });

  it('hands over the announcement that was asked for on another page, also when there is none', async () => {
    earlyAnnouncement(BAR, 25);
    await Promise.all([primeFirstPaint(client), vi.advanceTimersByTimeAsync(25)]);

    expect(client.getQueryData(announcementKeys.current('ar'))).toEqual(BAR);
    expect(takeEarlyAnnouncement('ar')).toBeNull();

    const other = new QueryClient();

    earlyAnnouncement(null, 0);
    await Promise.all([primeFirstPaint(other), vi.advanceTimersByTimeAsync(0)]);

    expect(other.getQueryState(announcementKeys.current('ar'))?.status).toBe('success');
    expect(other.getQueryData(announcementKeys.current('ar'))).toBeNull();
  });

  it('leaves an answer in another language alone', async () => {
    earlyHome(home({ announcement: BAR }), 0, 'en');
    await Promise.all([primeFirstPaint(client), vi.advanceTimersByTimeAsync(0)]);

    expect(client.getQueryData(homeKeys.root)).toBeUndefined();
    expect(client.getQueryData(announcementKeys.current('ar'))).toBeUndefined();
    expect(client.getQueryData(announcementKeys.current('en'))).toBeUndefined();
  });

  it('never fails, whatever was left behind', async () => {
    window.__fadaaIqraaFirstPaint = Promise.reject(new Error('broken'));
    window.__fadaaIqraaHome = { language: 'ar', data: Promise.resolve(home()), value: home() };
    vi.spyOn(client, 'setQueryData').mockImplementation(() => {
      throw new Error('cache refused');
    });

    await expect(Promise.all([primeFirstPaint(client), vi.advanceTimersByTimeAsync(FIRST_PAINT_WAIT_MS)])).resolves.toBeDefined();
  });
});
