import { act, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import { findLanguage } from '@/i18n/languages';
import { createApiMock, finishApiMock, ok, publicSettingsFor, renderApp, requestLanguage } from '@/test/harness';
import { hub } from '@/test/podcastApi';

import type { PlayOutcome } from './adhanPlayer';
import { addDays, civilDate, computeDay, formatGregorian, formatHijri, formatTime, startOfDay } from './calculation';
import { foldForSearch, forgetBrowserTimeZone, guessFromTimeZone, loadCities, locationFromPosition, nearestCity, searchCities } from './locations';
import { PRAYER_STORAGE_KEYS, prayerStorage, toLocation, toPreferences } from './preferences';
import { DEFAULT_PREFERENCES } from './prayer.types';
import type { PrayerLocation, PrayerPreferences } from './prayer.types';

const P = arCommon.prayer;
const AR = findLanguage('ar').locale;
const originalZone = process.env.TZ;

/** Gives the device another time zone. The application asks the browser for it once, so that answer is dropped too. */
function setDeviceZone(zone: string | undefined): void {
  process.env.TZ = zone;
  forgetBrowserTimeZone();
}

const sound = vi.hoisted(() => ({ outcome: 'playing' as PlayOutcome, played: [] as (string | null)[], stopped: 0 }));

vi.mock('./adhanPlayer', async (original) => {
  const actual = await original<typeof import('./adhanPlayer')>();

  return {
    ...actual,
    adhanPlayer: {
      ...actual.adhanPlayer,
      play: (url: string | null) => {
        sound.played.push(url);

        return Promise.resolve(sound.outcome);
      },
      stop: () => {
        sound.stopped += 1;
      },
    },
  };
});

const RIYADH: PrayerLocation = { name: 'Riyadh', nameAr: 'الرياض', country: 'SA', latitude: 24.64, longitude: 46.77, timeZone: 'Asia/Riyadh', source: 'guess' };

function prefs(overrides: Partial<PrayerPreferences> = {}): PrayerPreferences {
  return { ...DEFAULT_PREFERENCES, ...overrides };
}

function mockPage(mock: MockAdapter, values: Record<string, string | null> = {}) {
  mock.onGet('/settings').reply((config) => {
    const settings = publicSettingsFor(requestLanguage(config));

    return [200, ok({ ...settings, values: { ...settings.values, ...values } })];
  });
  mock.onGet('/podcast-hub').reply(200, ok(hub()));
  finishApiMock(mock);
}

async function bar() {
  return within(await screen.findByTestId('prayer-ticker'));
}

function setGeolocation(implementation: Geolocation['getCurrentPosition'] | undefined) {
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: implementation ? { getCurrentPosition: implementation } : undefined });
}

describe('places of the prayer times bar', () => {
  afterEach(() => {
    setDeviceZone(originalZone);
  });

  it('guesses a place from the time zone of the device, and none where the zone says nothing', () => {
    expect(guessFromTimeZone('Asia/Riyadh')).toEqual(RIYADH);
    expect(guessFromTimeZone('Africa/Cairo')).toMatchObject({ name: 'Cairo', country: 'EG', timeZone: 'Africa/Cairo', source: 'guess' });
    expect(guessFromTimeZone('Asia/Jakarta')).toMatchObject({ name: 'Jakarta', country: 'ID' });
    // A browser may report a zone under its older or its newer name; the times are shown in the zone it reports.
    expect(guessFromTimeZone('Asia/Calcutta')).toMatchObject({ name: 'Kolkata', country: 'IN', timeZone: 'Asia/Calcutta' });
    expect(guessFromTimeZone('Europe/Kyiv')).toMatchObject({ name: 'Kyiv', timeZone: 'Europe/Kyiv' });
    // This city is named without a country.
    expect(guessFromTimeZone('Asia/Jerusalem')).toMatchObject({ name: 'Jerusalem', nameAr: 'القدس', country: '' });
    expect(guessFromTimeZone('UTC')).toBeNull();
    expect(guessFromTimeZone('Etc/GMT+5')).toBeNull();
    expect(guessFromTimeZone(null)).toBeNull();

    setDeviceZone('Europe/Istanbul');
    expect(guessFromTimeZone()).toMatchObject({ name: 'Istanbul', country: 'TR' });
  });

  it('finds a city by its name in Latin or Arabic letters and by its country', async () => {
    const cities = await loadCities();
    const countryName = (code: string) => new Intl.DisplayNames(['ar'], { type: 'region' }).of(code) ?? code;
    const names = (query: string) => searchCities(cities, query, { countryName, limit: 8 }).map((city) => city.name);

    expect(cities.length).toBeGreaterThan(7000);
    expect(names('riy')[0]).toBe('Riyadh');
    expect(names('الرياض')[0]).toBe('Riyadh');
    expect(names('مكه')[0]).toBe('Makkah');
    expect(names('MAKK')[0]).toBe('Makkah');
    expect(names('القاهره')[0]).toBe('Cairo');
    expect(names('Sao Pa')[0]).toBe('Sao Paulo');
    expect(names('montre')).toContain('Montréal');
    // The name of a country, in the language of the interface, lists its cities, largest first.
    expect(names('اندونيسيا')[0]).toBe('Jakarta');
    expect(names('r')).toEqual([]);
    expect(names('zzzz')).toEqual([]);
    expect(foldForSearch('  Al-Qāhirah ')).toBe('al qahirah');
  });

  it('names a position by the nearest city, rounds it, and leaves a position far from any city without a name', async () => {
    const cities = await loadCities();

    expect(nearestCity(cities, { latitude: 21.42, longitude: 39.83 })?.city.name).toBe('Makkah');

    const madinah = locationFromPosition(cities, 24.470_912_3, 39.612_345_6, 'Asia/Riyadh');

    expect(madinah).toEqual({ name: 'Medina', nameAr: 'المدينة المنورة', country: 'SA', latitude: 24.47, longitude: 39.61, timeZone: 'Asia/Riyadh', source: 'device' });

    const ocean = locationFromPosition(cities, -40.123456, -120.987654, 'Etc/GMT+8');

    expect(ocean).toMatchObject({ name: null, nameAr: null, latitude: -40.12, longitude: -120.99, timeZone: 'Etc/GMT+8', source: 'device' });
  });

  it('accepts from storage only what it can use', () => {
    expect(toLocation(RIYADH)).toEqual(RIYADH);
    expect(toLocation({ ...RIYADH, latitude: 124 })).toBeNull();
    expect(toLocation({ ...RIYADH, timeZone: 'Mars/Olympus' })).toBeNull();
    expect(toLocation({ ...RIYADH, source: 'server' })).toBeNull();
    expect(toLocation({ ...RIYADH, country: '<script>' })).toMatchObject({ country: '' });
    expect(toLocation('riyadh')).toBeNull();
    expect(toPreferences({ method: 'Karachi', asr: 'hanafi', hijriAdjustment: -1, adhan: true, muted: true, paused: true })).toEqual({
      method: 'Karachi',
      asr: 'hanafi',
      hijriAdjustment: -1,
      adhan: true,
      muted: true,
      paused: true,
    });
    expect(toPreferences({ method: 'Mine', asr: 5, hijriAdjustment: 9, adhan: 'yes' })).toEqual(DEFAULT_PREFERENCES);
    expect(toPreferences(null)).toEqual(DEFAULT_PREFERENCES);
  });
});

describe('prayer times bar', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    setDeviceZone('Asia/Riyadh');
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-30T07:00:00Z'));
    sound.outcome = 'playing';
    sound.played = [];
    sound.stopped = 0;
    setGeolocation(undefined);
  });

  afterEach(() => {
    mock.restore();
    vi.useRealTimers();
    setDeviceZone(originalZone);
  });

  it('stands under the menu with the place, both dates, the six times and the time left, and asks nobody for their position', async () => {
    const asked = vi.fn();

    setGeolocation(asked);
    mockPage(mock);
    renderApp('/podcasts');

    const ticker = await bar();
    const date = { year: 2026, month: 12, day: 30 };
    const day = computeDay(RIYADH, date, prefs());

    expect(ticker.getByRole('button', { name: new RegExp(P.changeLocation) })).toHaveTextContent('الرياض، المملكة العربية السعودية');
    expect(ticker.getByText(P.approximate)).toBeInTheDocument();
    expect(ticker.getByText(formatHijri(date, AR, 0, false))).toBeInTheDocument();
    expect(ticker.getByText(formatGregorian(date, AR))).toBeInTheDocument();

    const times = within(ticker.getByRole('group', { name: P.times }));

    for (const name of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
      const item = times.getByText(P.names[name]).closest('li') as HTMLElement;

      expect(within(item).getByText(formatTime(day.times[name], AR, 'Asia/Riyadh'))).toBeInTheDocument();
    }

    // Ten in the morning in Riyadh: the next prayer is the noon prayer, and it is the one marked.
    expect(times.getByText(P.names.dhuhr).closest('li')).toHaveAttribute('data-next', 'true');
    expect(ticker.getByText(P.until.replace('{{prayer}}', P.names.dhuhr))).toBeInTheDocument();
    expect(ticker.getByTestId('prayer-countdown').textContent).toMatch(/^01:5\d:\d\d$/);

    // Between the menu and the content of the page.
    const section = screen.getByTestId('prayer-ticker');

    expect(screen.getByRole('banner').compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(section.compareDocumentPosition(screen.getByRole('main')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(asked).not.toHaveBeenCalled();
    // Nothing is stored for a visitor who chose nothing: a guess is made again on the next visit.
    expect(window.localStorage.getItem(PRAYER_STORAGE_KEYS.location)).toBeNull();
  });

  it('moves to the date and the times of the new day at midnight of the place, without a reload', async () => {
    const midnight = startOfDay(RIYADH.timeZone, { year: 2026, month: 12, day: 31 }).getTime();

    vi.setSystemTime(new Date(midnight - 1500));
    mockPage(mock);
    renderApp('/podcasts');

    const ticker = await bar();

    expect(ticker.getByText(formatGregorian({ year: 2026, month: 12, day: 30 }, AR))).toBeInTheDocument();
    // The night prayer of the 30th has passed: the bar already counts down to the dawn prayer of the 31st.
    expect(ticker.getByText(P.until.replace('{{prayer}}', P.names.fajr))).toBeInTheDocument();

    expect(await ticker.findByText(formatGregorian({ year: 2026, month: 12, day: 31 }, AR), undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(ticker.queryByText(formatGregorian({ year: 2026, month: 12, day: 30 }, AR))).not.toBeInTheDocument();

    const times = within(ticker.getByRole('group', { name: P.times }));
    const newDay = computeDay(RIYADH, { year: 2026, month: 12, day: 31 }, prefs());

    expect(within(times.getByText(P.names.dhuhr).closest('li') as HTMLElement).getByText(formatTime(newDay.times.dhuhr, AR, 'Asia/Riyadh'))).toBeInTheDocument();
  });

  it('is not there when the platform switched it off', async () => {
    mockPage(mock, { 'prayer.tickerEnabled': 'false' });
    renderApp('/podcasts');

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(mock.history.get.some((request) => request.url === '/settings')).toBe(true));
    await waitFor(() => expect(screen.queryByTestId('prayer-ticker')).not.toBeInTheDocument());
  });

  it('asks for a city instead of assuming a country when the device says nothing about where it is', async () => {
    setDeviceZone('UTC');
    mockPage(mock);
    renderApp('/podcasts');

    const ticker = await bar();

    expect(ticker.getByText(P.needsCity)).toBeInTheDocument();
    expect(ticker.getByRole('button', { name: new RegExp(P.chooseCity) })).toBeInTheDocument();
    expect(ticker.queryByTestId('prayer-countdown')).not.toBeInTheDocument();
  });

  it('lets the visitor pick a city, keeps it, and shows its times in its own zone', async () => {
    mockPage(mock);

    const { user } = renderApp('/podcasts');
    const ticker = await bar();

    await user.click(ticker.getByRole('button', { name: P.settings }));

    const dialog = within(await screen.findByRole('dialog'));

    await user.type(dialog.getByLabelText(P.dialog.search), 'القاهر');
    await user.click(await dialog.findByRole('button', { name: /القاهرة/ }));

    expect(dialog.getByTestId('prayer-current-place')).toHaveTextContent('القاهرة، مصر');
    expect(dialog.getByText(P.dialog.source.chosen)).toBeInTheDocument();
    expect(prayerStorage.location()).toMatchObject({ name: 'Cairo', country: 'EG', timeZone: 'Africa/Cairo', source: 'chosen' });

    const cairo = prayerStorage.location() as PrayerLocation;
    const day = computeDay(cairo, civilDate('Africa/Cairo', new Date()), prefs());

    expect(within(within(ticker.getByRole('group', { name: P.times })).getByText(P.names.maghrib).closest('li') as HTMLElement).getByText(formatTime(day.times.maghrib, AR, 'Africa/Cairo'))).toBeInTheDocument();
    expect(ticker.queryByText(P.approximate)).not.toBeInTheDocument();
    // Egypt follows its own method unless the visitor says otherwise.
    expect(dialog.getByLabelText(P.dialog.method)).toHaveDisplayValue(P.dialog.methodAuto.replace('{{method}}', P.methods.Egyptian));
  });

  it('offers the cities of the country the visitor chose on the site, without moving the place by itself', async () => {
    window.localStorage.setItem('fadaa.country', 'EG');
    mockPage(mock);

    const { user } = renderApp('/podcasts');
    const ticker = await bar();

    // The device is in Riyadh: the country chosen for content does not change where the times are for.
    expect(prayerStorage.location()).toBeNull();
    await user.click(ticker.getByRole('button', { name: P.settings }));

    const dialog = within(await screen.findByRole('dialog'));
    const cities = await dialog.findByRole('list', { name: 'مدن في مصر' });

    expect(within(cities).getAllByRole('button')[0]).toHaveTextContent('القاهرة');
    expect(dialog.getByTestId('prayer-current-place')).not.toHaveTextContent('مصر');

    await user.click(within(cities).getByRole('button', { name: /الإسكندرية/ }));

    expect(dialog.getByTestId('prayer-current-place')).toHaveTextContent('الإسكندرية، مصر');
    expect(prayerStorage.location()).toMatchObject({ name: 'Alexandria', country: 'EG', source: 'chosen' });
  });

  it('uses the position of the device when the visitor asks for it, and offers the list of cities when the browser refuses', async () => {
    mockPage(mock);

    const { user } = renderApp('/podcasts');
    const ticker = await bar();

    await user.click(ticker.getByRole('button', { name: P.settings }));

    const dialog = within(await screen.findByRole('dialog'));

    setGeolocation((_success, failure) => failure?.({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }));
    await user.click(dialog.getByRole('button', { name: P.dialog.useDevice }));
    expect(await dialog.findByText(P.dialog.locate.denied)).toBeInTheDocument();
    expect(prayerStorage.location()).toBeNull();

    setGeolocation((success) => success({ coords: { latitude: 21.4225, longitude: 39.8262 }, timestamp: Date.now() } as GeolocationPosition));
    await user.click(dialog.getByRole('button', { name: P.dialog.useDevice }));

    expect(await dialog.findByText(P.dialog.locate.found)).toBeInTheDocument();
    expect(dialog.getByTestId('prayer-current-place')).toHaveTextContent('مكة المكرمة، المملكة العربية السعودية');
    expect(prayerStorage.location()).toEqual({ name: 'Makkah', nameAr: 'مكة المكرمة', country: 'SA', latitude: 21.42, longitude: 39.83, timeZone: 'Asia/Riyadh', source: 'device' });
    expect(ticker.getByRole('button', { name: new RegExp(P.changeLocation) })).toHaveTextContent('مكة المكرمة، المملكة العربية السعودية');
  });

  it('follows the method, the afternoon rule and the adjustment of the Hijri date the visitor chose, and keeps them', async () => {
    mockPage(mock);

    const { user } = renderApp('/podcasts');
    const ticker = await bar();
    const date = { year: 2026, month: 12, day: 30 };
    const timeOf = (name: 'asr' | 'isha') => within(within(ticker.getByRole('group', { name: P.times })).getByText(P.names[name]).closest('li') as HTMLElement).getByText(/\d/).textContent;

    await user.click(ticker.getByRole('button', { name: P.settings }));

    const dialog = within(await screen.findByRole('dialog'));

    await user.selectOptions(dialog.getByLabelText(P.dialog.asr), 'hanafi');
    expect(timeOf('asr')).toBe(formatTime(computeDay(RIYADH, date, prefs({ asr: 'hanafi' })).times.asr, AR, 'Asia/Riyadh'));
    expect(timeOf('asr')).not.toBe(formatTime(computeDay(RIYADH, date, prefs()).times.asr, AR, 'Asia/Riyadh'));

    await user.selectOptions(dialog.getByLabelText(P.dialog.method), 'MuslimWorldLeague');
    expect(timeOf('isha')).toBe(formatTime(computeDay(RIYADH, date, prefs({ method: 'MuslimWorldLeague' })).times.isha, AR, 'Asia/Riyadh'));

    await user.selectOptions(dialog.getByLabelText(P.dialog.hijri), '-1');
    expect(ticker.getByText(formatHijri(date, AR, -1, false))).toBeInTheDocument();

    expect(prayerStorage.preferences()).toEqual(prefs({ asr: 'hanafi', method: 'MuslimWorldLeague', hijriAdjustment: -1 }));
  });

  it('can be stopped from moving, and remembers that', async () => {
    mockPage(mock);

    const { user } = renderApp('/podcasts');
    const ticker = await bar();
    const pause = ticker.getByRole('button', { name: P.pause });

    expect(pause).toHaveAttribute('aria-pressed', 'false');
    await user.click(pause);

    expect(ticker.getByRole('button', { name: P.resume })).toHaveAttribute('aria-pressed', 'true');
    expect(prayerStorage.preferences().paused).toBe(true);
    expect(ticker.getByRole('group', { name: P.times })).toHaveAttribute('data-moving', 'false');
    // Standing still, the times are a strip to move by hand. Its box has to fix the position of what is inside it:
    // the labels for screen readers are placed absolutely and would otherwise leave its clipping and widen the page.
    // (No layout exists in this test environment; the browser checks measure the page itself.)
    expect(ticker.getByRole('group', { name: P.times })).toHaveClass('relative');
  });

  it('announces a prayer when its time comes, plays the sound once, and goes back to counting afterwards', async () => {
    const day = computeDay(RIYADH, { year: 2026, month: 12, day: 30 }, prefs());
    const dhuhr = (day.times.dhuhr as Date).getTime();

    prayerStorage.savePreferences(prefs({ adhan: true }));
    vi.setSystemTime(new Date(dhuhr - 1500));
    mockPage(mock, { 'prayer.adhanAudioUrl': 'https://media.example.test/adhan.mp3' });

    const first = renderApp('/podcasts');
    const ticker = await bar();

    expect(ticker.getByText(P.until.replace('{{prayer}}', P.names.dhuhr))).toBeInTheDocument();
    expect(sound.played).toEqual([]);

    expect(await ticker.findByText(P.now.replace('{{prayer}}', P.names.dhuhr), undefined, { timeout: 4000 })).toBeInTheDocument();
    await waitFor(() => expect(sound.played).toEqual(['https://media.example.test/adhan.mp3']));
    expect(ticker.getByRole('status')).toHaveTextContent(P.now.replace('{{prayer}}', P.names.dhuhr));
    expect(ticker.queryByTestId('prayer-countdown')).not.toBeInTheDocument();

    // The same page opened again, as after a reload or in a second tab: the prayer is announced, the sound is not repeated.
    first.unmount();
    renderApp('/podcasts');

    const again = await bar();

    expect(await again.findByText(P.now.replace('{{prayer}}', P.names.dhuhr))).toBeInTheDocument();
    await act(() => new Promise((resolve) => setTimeout(resolve, 150)));
    expect(sound.played).toHaveLength(1);

    // Once the announcement is over the bar counts down to the next prayer by itself.
    act(() => {
      vi.setSystemTime(new Date(dhuhr + 5 * 60_000 + 500));
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(await again.findByText(P.until.replace('{{prayer}}', P.names.asr))).toBeInTheDocument();
    expect(again.getByTestId('prayer-countdown')).toBeInTheDocument();
  });

  it('shows a button to play the Adhan when the browser refuses to start it, and plays nothing for a visitor who did not ask for sound', async () => {
    const day = computeDay(RIYADH, { year: 2026, month: 12, day: 30 }, prefs());
    const asr = (day.times.asr as Date).getTime();

    prayerStorage.savePreferences(prefs({ adhan: true }));
    sound.outcome = 'blocked';
    vi.setSystemTime(new Date(asr + 2000));
    mockPage(mock);

    const first = renderApp('/podcasts');
    const ticker = await bar();
    const play = await ticker.findByRole('button', { name: P.playAdhan });

    // Without a recording set by the platform, the alert tone is what plays.
    expect(sound.played).toEqual([null]);

    sound.outcome = 'playing';
    await first.user.click(play);

    await waitFor(() => expect(ticker.queryByRole('button', { name: P.playAdhan })).not.toBeInTheDocument());
    expect(sound.played).toEqual([null, null]);

    await first.user.click(ticker.getByRole('button', { name: P.mute }));
    expect(prayerStorage.preferences().muted).toBe(true);
    expect(sound.stopped).toBeGreaterThan(0);
    first.unmount();

    // A visitor with the sound off: the time is announced in writing only.
    window.localStorage.clear();
    sound.played = [];
    renderApp('/podcasts');

    const silent = await bar();

    expect(await silent.findByText(P.now.replace('{{prayer}}', P.names.asr))).toBeInTheDocument();
    await act(() => new Promise((resolve) => setTimeout(resolve, 150)));
    expect(sound.played).toEqual([]);
    expect(silent.queryByRole('button', { name: P.mute })).not.toBeInTheDocument();
  });

  it('does not start the sound for a page opened well after the time, and moves the Hijri date on at sunset', async () => {
    const date = { year: 2026, month: 12, day: 30 };
    const day = computeDay(RIYADH, date, prefs());
    const maghrib = (day.times.maghrib as Date).getTime();

    prayerStorage.savePreferences(prefs({ adhan: true }));
    vi.setSystemTime(new Date(maghrib + 3 * 60_000));
    mockPage(mock);
    renderApp('/podcasts');

    const ticker = await bar();

    expect(await ticker.findByText(P.now.replace('{{prayer}}', P.names.maghrib))).toBeInTheDocument();
    expect(ticker.getByText(formatHijri(date, AR, 0, true))).toBeInTheDocument();
    expect(formatHijri(date, AR, 0, true)).toBe(formatHijri(addDays(date, 1), AR, 0, false));
    await act(() => new Promise((resolve) => setTimeout(resolve, 150)));
    expect(sound.played).toEqual([]);
  });

  it('tests the sound from the settings and says so when the device cannot play it', async () => {
    mockPage(mock);

    const { user } = renderApp('/podcasts');
    const ticker = await bar();

    await user.click(ticker.getByRole('button', { name: P.settings }));

    const dialog = within(await screen.findByRole('dialog'));

    expect(dialog.getByText(P.dialog.toneNote)).toBeInTheDocument();
    await user.click(dialog.getByRole('checkbox', { name: new RegExp(P.dialog.adhan) }));
    expect(prayerStorage.preferences().adhan).toBe(true);

    await user.click(dialog.getByRole('button', { name: P.dialog.test }));
    await waitFor(() => expect(sound.played).toEqual([null]));

    sound.outcome = 'failed';
    await user.click(dialog.getByRole('button', { name: P.dialog.test }));
    expect(await dialog.findByText(P.dialog.sound.failed)).toBeInTheDocument();
  });
});
