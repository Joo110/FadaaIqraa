import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const STORAGE_KEY = 'fadaa-iqraa.language';

/**
 * Starts the interface again, as opening the site at `address` does: the language is decided when the module loads.
 * The library behind it is the same object in every start of a test run, so the start is over when it has taken the
 * language the new start decided on.
 */
async function startAt(address: string, expected: string) {
  window.history.replaceState(null, '', address);
  vi.resetModules();

  const config = await import('./config');

  await vi.waitFor(() => expect(config.i18n.language).toBe(expected));

  return config;
}

describe('a link that names a language', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
    window.localStorage.clear();
  });

  it('opens the site in that language, keeps it for the next pages and leaves the address bar', async () => {
    const config = await startAt('/series?page=2&lang=tr#top', 'tr');

    expect(config.i18n.language).toBe('tr');
    expect(config.languageFromAddress()).toBe('tr');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('tr');
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe('/series?page=2#top');
    expect(document.documentElement.lang).toBe('tr');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('wins over the language the reader chose before', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'fr');

    const config = await startAt('/?lang=en', 'en');

    expect(config.i18n.language).toBe('en');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('en');
  });

  it('is no longer the language of the page once the reader picks another one', async () => {
    const config = await startAt('/?lang=en', 'en');

    await config.changeLanguage('ur');

    expect(config.i18n.language).toBe('ur');
    expect(config.languageFromAddress()).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('ur');
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('ignores a code the site does not know and keeps the choice made before', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'fr');

    const config = await startAt('/stations?lang=xx-unknown', 'fr');

    expect(config.i18n.language).toBe('fr');
    expect(config.languageFromAddress()).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('fr');
    expect(window.location.search).toBe('');
  });

  it('applies a language only the server knows once the server has named it', async () => {
    const config = await startAt('/?lang=eo', 'ar');

    expect(config.i18n.language).toBe('ar');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    config.syncLanguagesWithServer([{ code: 'eo', name: 'Esperanto', nativeName: 'Esperanto', isRightToLeft: false }]);

    await vi.waitFor(() => expect(config.i18n.language).toBe('eo'));
    expect(config.languageFromAddress()).toBe('eo');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('eo');
  });

  it('changes nothing when the address names no language', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'id');

    const config = await startAt('/watch?sort=latest', 'id');

    expect(config.i18n.language).toBe('id');
    expect(config.languageFromAddress()).toBeNull();
    expect(window.location.search).toBe('?sort=latest');
  });
});

describe('the texts asked for at the start', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
    window.localStorage.clear();
  });

  it('are those of the home page as well when the visit starts there, so that they arrive in one round', async () => {
    const config = await startAt('/?lang=en', 'en');

    expect(config.i18n.options.ns).toEqual(expect.arrayContaining(['common', 'navigation', 'home', 'media', 'stations', 'academies', 'questions']));
    await vi.waitFor(() => expect(config.i18n.hasResourceBundle('en', 'home')).toBe(true));
  });

  it('are only those of the menu on any other page, whose own texts travel with the page', async () => {
    const config = await startAt('/watch?lang=en', 'en');

    expect(config.i18n.options.ns).toEqual(['common', 'navigation']);
  });
});
