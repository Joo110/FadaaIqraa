import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ANNOUNCEMENT_CACHE_KEY, readCachedAnnouncement } from '@/modules/announcement/services/announcementStorage';
import { arrivedEarlyAnnouncement, takeEarlyAnnouncement } from '@/modules/announcement/services/earlyAnnouncement';
import { responsiveSources } from '@/shared/utils/storedImages';

import { HERO_COVER_SIZES, HERO_IMAGE_SIZES, HERO_NARROW_QUERY } from './constants';
import { arrivedEarlyHome, peekEarlyHome, takeEarlyHome } from './services/earlyHome';
import { HERO_MEMORY_KEY, readLastHero } from './services/heroMemory';

const BOOT_SCRIPT = readFileSync(resolve(process.cwd(), 'public/boot.js'), 'utf8');
const UPLOADED = 'https://api.example.test/media/2026/12/abc123/o-1600x900.webp';
const PHONE = 'https://api.example.test/media/2026/12/def456/o-800x1000.webp';

function homeWith(imageUrl: string | null) {
  return { success: true, data: { banners: imageUrl === null ? [] : [{ id: 'banner-1', imageUrl }, { id: 'banner-2', imageUrl: 'https://cdn.example.test/second.jpg' }], sections: [] } };
}

function answerWith(body: unknown, status = 200) {
  return vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })));
}

/** Runs the script as the browser does: as a classic script, in the page, before anything of the application. */
function runBootScript(): void {
  new Function(BOOT_SCRIPT)();
}

function preloads(): HTMLLinkElement[] {
  return [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="image"]')];
}

describe('the script that runs before the application', () => {
  function forgetWhatTheScriptLeft(): void {
    delete window.__fadaaIqraaHome;
    delete window.__fadaaIqraaAnnouncement;
    delete window.__fadaaIqraaFirstPaint;
  }

  beforeEach(() => {
    window.history.replaceState({}, '', '/');
    document.head.innerHTML = '<meta name="fadaa-iqraa:api" content="https://api.example.test/" />';
    forgetWhatTheScriptLeft();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.head.innerHTML = '';
    document.documentElement.removeAttribute('data-theme');
    forgetWhatTheScriptLeft();
  });

  it('asks the API for the home data in the stored language, without credentials', async () => {
    const fetchMock = answerWith(homeWith(UPLOADED));
    vi.stubGlobal('fetch', fetchMock);
    window.localStorage.setItem('fadaa-iqraa.language', 'en');

    runBootScript();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.test/api/v1/home', {
      headers: { Accept: 'application/json', 'Accept-Language': 'en' },
      credentials: 'omit',
    });
    await expect(takeEarlyHome('en')).resolves.toMatchObject({ banners: [{ id: 'banner-1' }, { id: 'banner-2' }] });
  });

  it('uses Arabic for a first visit and the same origin when the build names no API', async () => {
    const fetchMock = answerWith(homeWith(null));
    vi.stubGlobal('fetch', fetchMock);
    document.head.innerHTML = '<meta name="fadaa-iqraa:api" content="%VITE_API_BASE_URL%" />';

    runBootScript();

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/home', expect.objectContaining({ headers: { Accept: 'application/json', 'Accept-Language': 'ar' } }));
    await expect(takeEarlyHome('ar')).resolves.toMatchObject({ banners: [] });
    expect(preloads()).toHaveLength(0);
  });

  it('starts fetching the first banner picture in exactly the sizes the page will ask for', async () => {
    vi.stubGlobal('fetch', answerWith(homeWith(UPLOADED)));

    runBootScript();

    await waitFor(() => expect(preloads()).toHaveLength(1));
    const [link] = preloads();

    expect(link?.hasAttribute('href')).toBe(false);
    expect(link?.getAttribute('imagesrcset')).toBe(responsiveSources(UPLOADED)?.srcSet);
    expect(link?.getAttribute('imagesizes')).toBe(HERO_IMAGE_SIZES);
    expect(link?.getAttribute('fetchpriority')).toBe('high');
  });

  it.each([
    'https://api.example.test/media/2026/12/abc123/o-640x360.webp',
    'https://api.example.test/media/2026/12/abc123/o-2560x1440.webp?v=2',
    'https://api.example.test/media/2026/12/abc123/o-161x90.webp',
  ])('derives the same sizes as the application for %s', async (url) => {
    vi.stubGlobal('fetch', answerWith(homeWith(url)));

    runBootScript();

    await waitFor(() => expect(preloads()).toHaveLength(1));
    expect(preloads()[0]?.getAttribute('imagesrcset')).toBe(responsiveSources(url)?.srcSet);
  });

  it('preloads a picture from elsewhere as it is', async () => {
    vi.stubGlobal('fetch', answerWith(homeWith('https://cdn.example.test/banner.jpg')));

    runBootScript();

    await waitFor(() => expect(preloads()).toHaveLength(1));
    expect(preloads()[0]?.getAttribute('href')).toBe('https://cdn.example.test/banner.jpg');
    expect(preloads()[0]?.hasAttribute('imagesrcset')).toBe(false);
    expect(responsiveSources('https://cdn.example.test/banner.jpg')).toBeNull();
  });

  it('preloads the cover of a cinematic banner at the full width of the page', async () => {
    vi.stubGlobal('fetch', answerWith({ success: true, data: { banners: [{ id: 'banner-1', layout: 'Cinematic', imageUrl: UPLOADED, mobileImageUrl: PHONE }], sections: [] } }));
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));

    runBootScript();

    await waitFor(() => expect(preloads()).toHaveLength(1));
    expect(preloads()[0]?.getAttribute('imagesrcset')).toBe(responsiveSources(UPLOADED)?.srcSet);
    expect(preloads()[0]?.getAttribute('imagesizes')).toBe(HERO_COVER_SIZES);
  });

  it('preloads the picture made for phones on a narrow screen, as the page will show it', async () => {
    const queries: string[] = [];

    vi.stubGlobal('fetch', answerWith({ success: true, data: { banners: [{ id: 'banner-1', layout: 'Cinematic', imageUrl: UPLOADED, mobileImageUrl: PHONE }], sections: [] } }));
    vi.stubGlobal('matchMedia', (query: string) => {
      queries.push(query);

      return { matches: true, media: query };
    });

    runBootScript();

    await waitFor(() => expect(preloads()).toHaveLength(1));
    expect(preloads()[0]?.getAttribute('imagesrcset')).toBe(responsiveSources(PHONE)?.srcSet);
    // The same question the page asks, so both choose the same picture.
    expect(queries).toContain(HERO_NARROW_QUERY);
  });

  it('preloads the picture of what a cinematic banner features when the banner has none of its own', async () => {
    vi.stubGlobal('fetch', answerWith({ success: true, data: { banners: [{ id: 'banner-1', layout: 'Cinematic', imageUrl: null, mobileImageUrl: null, content: { thumbnailUrl: UPLOADED } }], sections: [] } }));
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));

    runBootScript();

    await waitFor(() => expect(preloads()).toHaveLength(1));
    expect(preloads()[0]?.getAttribute('imagesrcset')).toBe(responsiveSources(UPLOADED)?.srcSet);
  });

  it('keeps the announcement of the answer where the application looks for it first', async () => {
    const announcement = { id: 'announcement-1', revision: 3, text: 'نص الإعلان', showBadge: true, showFeedback: true, isDismissible: true };

    vi.stubGlobal('fetch', answerWith({ success: true, data: { banners: [], sections: [], announcement } }));
    window.localStorage.setItem('fadaa-iqraa.language', 'en');
    const before = Date.now();

    runBootScript();

    await waitFor(() => expect(window.localStorage.getItem(ANNOUNCEMENT_CACHE_KEY)).not.toBeNull());
    const kept = readCachedAnnouncement('en');

    expect(kept?.announcement).toEqual(announcement);
    expect(kept?.at).toBeGreaterThanOrEqual(before);
    expect(readCachedAnnouncement('ar')).toBeUndefined();
  });

  it('keeps that there is no announcement, and keeps nothing for an API that does not say', async () => {
    vi.stubGlobal('fetch', answerWith({ success: true, data: { banners: [], sections: [], announcement: null } }));

    runBootScript();

    await waitFor(() => expect(readCachedAnnouncement('ar')).toMatchObject({ announcement: null }));

    window.localStorage.removeItem(ANNOUNCEMENT_CACHE_KEY);
    delete window.__fadaaIqraaHome;
    vi.stubGlobal('fetch', answerWith(homeWith(null)));

    runBootScript();

    await expect(takeEarlyHome('ar')).resolves.toBeDefined();
    expect(window.localStorage.getItem(ANNOUNCEMENT_CACHE_KEY)).toBeNull();
  });

  it('says when the answer has arrived, so the page can be drawn with it', async () => {
    vi.stubGlobal('fetch', answerWith(homeWith(UPLOADED)));

    runBootScript();

    expect(arrivedEarlyHome('ar')).toBeNull();
    await window.__fadaaIqraaFirstPaint;
    expect(arrivedEarlyHome('ar')).toMatchObject({ banners: [{ id: 'banner-1' }, { id: 'banner-2' }] });
    expect(arrivedEarlyHome('en')).toBeNull();
  });

  it.each([
    ['Cinematic', [{ id: 'banner-1', layout: 'Cinematic', imageUrl: UPLOADED }]],
    ['Split', [{ id: 'banner-1', layout: 'Split', imageUrl: UPLOADED }]],
    ['Split', [{ id: 'banner-1', imageUrl: UPLOADED }]],
    ['none', []],
  ])('remembers what stood at the top of the home page: %s', async (kind, banners) => {
    vi.stubGlobal('fetch', answerWith({ success: true, data: { banners, sections: [] } }));
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));

    runBootScript();

    await window.__fadaaIqraaFirstPaint;
    expect(window.localStorage.getItem(HERO_MEMORY_KEY)).toBe(kind);
    expect(readLastHero()).toBe(kind);
  });

  it('asks the page to wait for the home answer, except where the hero of the last visit needs nothing from it', async () => {
    const stored = JSON.stringify({ language: 'ar', announcement: null, at: Date.now() });

    // A first visit: nothing is known.
    vi.stubGlobal('fetch', answerWith(homeWith(null)));
    runBootScript();
    expect(window.__fadaaIqraaFirstPaint).toBeInstanceOf(Promise);
    await window.__fadaaIqraaFirstPaint;

    // A site without banners whose announcement the browser holds: the page is drawn at once.
    forgetWhatTheScriptLeft();
    window.localStorage.setItem(HERO_MEMORY_KEY, 'none');
    window.localStorage.setItem(ANNOUNCEMENT_CACHE_KEY, stored);
    runBootScript();
    expect(window.__fadaaIqraaFirstPaint).toBeUndefined();
    await expect(takeEarlyHome('ar')).resolves.toBeDefined();

    // Banners on the last visit: they are what the first screen shows, so they are waited for.
    forgetWhatTheScriptLeft();
    window.localStorage.setItem(HERO_MEMORY_KEY, 'Cinematic');
    window.localStorage.setItem(ANNOUNCEMENT_CACHE_KEY, stored);
    runBootScript();
    expect(window.__fadaaIqraaFirstPaint).toBeInstanceOf(Promise);
    await window.__fadaaIqraaFirstPaint;

    // The announcement was kept in another language: what the bar says is not known.
    forgetWhatTheScriptLeft();
    window.localStorage.setItem(HERO_MEMORY_KEY, 'none');
    window.localStorage.setItem(ANNOUNCEMENT_CACHE_KEY, JSON.stringify({ language: 'en', announcement: null, at: Date.now() }));
    runBootScript();
    expect(window.__fadaaIqraaFirstPaint).toBeInstanceOf(Promise);
    await window.__fadaaIqraaFirstPaint;
  });

  it('asks for the announcement on another page of a first visit, keeps the answer and asks the page to wait for it', async () => {
    const announcement = { id: 'announcement-1', revision: 3, text: 'نص الإعلان', showBadge: true, showFeedback: true, isDismissible: true };
    const fetchMock = answerWith({ success: true, data: announcement });

    vi.stubGlobal('fetch', fetchMock);
    window.history.replaceState({}, '', '/stations');

    runBootScript();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.test/api/v1/announcement', {
      headers: { Accept: 'application/json', 'Accept-Language': 'ar' },
      credentials: 'omit',
    });
    expect(window.__fadaaIqraaHome).toBeUndefined();
    expect(arrivedEarlyAnnouncement('ar')).toBeUndefined();

    await window.__fadaaIqraaFirstPaint;

    expect(arrivedEarlyAnnouncement('ar')).toEqual(announcement);
    expect(readCachedAnnouncement('ar')?.announcement).toEqual(announcement);
    await expect(takeEarlyAnnouncement('ar')).resolves.toEqual(announcement);
    // Handed out once.
    expect(takeEarlyAnnouncement('ar')).toBeNull();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('keeps that there is no announcement when it asks on another page', async () => {
    vi.stubGlobal('fetch', answerWith({ success: true, data: null }));
    window.history.replaceState({}, '', '/content/some-lesson');

    runBootScript();
    await window.__fadaaIqraaFirstPaint;

    expect(arrivedEarlyAnnouncement('ar')).toBeNull();
    expect(readCachedAnnouncement('ar')).toMatchObject({ announcement: null });
  });

  it('asks for nothing on another page when the browser holds the announcement in this language', () => {
    const fetchMock = answerWith({ success: true, data: null });

    vi.stubGlobal('fetch', fetchMock);
    window.history.replaceState({}, '', '/stations');
    window.localStorage.setItem(ANNOUNCEMENT_CACHE_KEY, JSON.stringify({ language: 'ar', announcement: null, at: Date.now() - 3_600_000 }));

    runBootScript();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.__fadaaIqraaAnnouncement).toBeUndefined();
    expect(window.__fadaaIqraaFirstPaint).toBeUndefined();

    // Kept for another language: what the bar says in this one is not known.
    window.localStorage.setItem('fadaa-iqraa.language', 'tr');
    runBootScript();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.test/api/v1/announcement', expect.objectContaining({ headers: { Accept: 'application/json', 'Accept-Language': 'tr' } }));
  });

  it.each(['/admin', '/admin/home', '/login', '/register'])('asks for nothing on %s, which has no announcement bar', (path) => {
    const fetchMock = answerWith({ success: true, data: null });

    vi.stubGlobal('fetch', fetchMock);
    window.history.replaceState({}, '', path);

    runBootScript();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.__fadaaIqraaHome).toBeUndefined();
    expect(window.__fadaaIqraaAnnouncement).toBeUndefined();
    expect(window.__fadaaIqraaFirstPaint).toBeUndefined();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('leaves a failed request for the announcement to the application, which is not kept waiting', async () => {
    vi.stubGlobal('fetch', answerWith({ success: false, code: 'server_error' }, 500));
    window.history.replaceState({}, '', '/stations');

    runBootScript();

    await expect(window.__fadaaIqraaFirstPaint).resolves.toBeUndefined();
    expect(arrivedEarlyAnnouncement('ar')).toBeUndefined();
    expect(window.localStorage.getItem(ANNOUNCEMENT_CACHE_KEY)).toBeNull();
    await expect(takeEarlyAnnouncement('ar')).rejects.toThrow('announcement 500');
  });

  it('leaves a failed request to the application', async () => {
    vi.stubGlobal('fetch', answerWith({ success: false, code: 'server_error' }, 500));

    runBootScript();

    // The page is not kept waiting for an answer that will not come.
    await expect(window.__fadaaIqraaFirstPaint).resolves.toBeUndefined();
    expect(arrivedEarlyHome('ar')).toBeNull();
    expect(window.localStorage.getItem(HERO_MEMORY_KEY)).toBeNull();
    await expect(takeEarlyHome('ar')).rejects.toThrow('home 500');
    expect(preloads()).toHaveLength(0);
  });
});

describe('picking up the early answer', () => {
  afterEach(() => {
    delete window.__fadaaIqraaHome;
  });

  it('hands the answer out once', async () => {
    window.__fadaaIqraaHome = { language: 'ar', data: Promise.resolve({ banners: [], sections: [] } as never) };

    await expect(takeEarlyHome('ar')).resolves.toBeDefined();
    expect(takeEarlyHome('ar')).toBeNull();
  });

  it('drops an answer that was asked for in another language', () => {
    window.__fadaaIqraaHome = { language: 'en', data: Promise.resolve({ banners: [], sections: [] } as never) };

    expect(takeEarlyHome('ar')).toBeNull();
    expect(window.__fadaaIqraaHome).toBeUndefined();
  });

  it('gives nothing when the script did not run', () => {
    expect(takeEarlyHome('ar')).toBeNull();
  });

  it('lets the answer be read without taking it away from the page', async () => {
    window.__fadaaIqraaHome = { language: 'ar', data: Promise.resolve({ banners: [], sections: [] } as never) };

    await expect(peekEarlyHome('ar')).resolves.toBeDefined();
    expect(peekEarlyHome('en')).toBeNull();
    await expect(takeEarlyHome('ar')).resolves.toBeDefined();
    expect(peekEarlyHome('ar')).toBeNull();
  });
});
