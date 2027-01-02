import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiConfig } from '@/shared/api';

import { reportWatchTime, WATCH_TIME_REPORT_LIMIT_SECONDS } from './services/watchTimeService';

describe('reporting watch time', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('tells the API how many whole seconds of an item were played, in a request that may outlive the page', () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

    vi.stubGlobal('fetch', fetchMock);
    reportWatchTime('item 1', 30.9);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(url).toBe(`${apiConfig.baseUrl}/content/item%201/watch-time`);
    expect(options.method).toBe('POST');
    expect(options.keepalive).toBe(true);
    // The report names nobody: no session goes with it.
    expect(options.credentials).toBe('omit');
    expect(options.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(String(options.body))).toEqual({ seconds: 30 });
  });

  it('never reports more than the API counts for one report, and nothing for less than a second', () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

    vi.stubGlobal('fetch', fetchMock);
    reportWatchTime('item-1', 4000);
    reportWatchTime('item-1', 0.8);
    reportWatchTime('item-1', -5);
    reportWatchTime('', 30);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body))).toEqual({ seconds: WATCH_TIME_REPORT_LIMIT_SECONDS });
  });

  it('does not disturb the player when the request fails or cannot be made', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    expect(() => reportWatchTime('item-1', 30)).not.toThrow();

    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        throw new TypeError('refused');
      }),
    );
    expect(() => reportWatchTime('item-1', 30)).not.toThrow();

    // A rejection nobody handled would fail the test run.
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});
