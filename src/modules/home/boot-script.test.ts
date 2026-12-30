import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { responsiveSources } from '@/shared/utils/storedImages';

import { HERO_IMAGE_SIZES } from './constants';
import { takeEarlyHome } from './services/earlyHome';

const BOOT_SCRIPT = readFileSync(resolve(process.cwd(), 'public/boot.js'), 'utf8');
const UPLOADED = 'https://api.example.test/media/2026/12/abc123/o-1600x900.webp';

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
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
    document.head.innerHTML = '<meta name="fadaa-iqraa:api" content="https://api.example.test/" />';
    delete window.__fadaaIqraaHome;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.head.innerHTML = '';
    document.documentElement.removeAttribute('data-theme');
    delete window.__fadaaIqraaHome;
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

  it('does nothing of this on other pages', () => {
    const fetchMock = answerWith(homeWith(UPLOADED));
    vi.stubGlobal('fetch', fetchMock);
    window.history.replaceState({}, '', '/stations');

    runBootScript();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.__fadaaIqraaHome).toBeUndefined();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('leaves a failed request to the application', async () => {
    vi.stubGlobal('fetch', answerWith({ success: false, code: 'server_error' }, 500));

    runBootScript();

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
});
