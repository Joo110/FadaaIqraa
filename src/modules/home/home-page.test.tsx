import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { PublicSettings } from '@/modules/platform/types/platform.types';
import { createApiMock, finishApiMock, ok, paged, publicSettings, renderApp, stations } from '@/test/harness';
import { broadcast } from '@/test/podcastApi';
import { mockPublicStations } from '@/test/stationApi';

import { HOME_SECTION_KEYS } from './types/home.types';
import type { HomeData } from './types/home.types';

const SETTINGS_SNAPSHOT_KEY = 'fadaa-iqraa.settings';

function homeData(overrides: Partial<HomeData> = {}): HomeData {
  return {
    settings: publicSettings,
    stations,
    liveStations: [],
    featuredContent: [],
    latestContent: [],
    popularContent: [],
    academies: [],
    featuredCourses: [],
    banners: [],
    sections: [...HOME_SECTION_KEYS],
    ...overrides,
  };
}

function withHero(title: string, subtitle: string): PublicSettings {
  return { ...publicSettings, values: { ...publicSettings.values, 'homepage.hero.title.ar': title, 'homepage.hero.subtitle.ar': subtitle } };
}

function stationRequests(mock: MockAdapter): Record<string, unknown>[] {
  return mock.history.get.filter((entry) => entry.url === '/stations').map((entry) => entry.params as Record<string, unknown>);
}

describe('home page', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/questions').reply(200, ok(paged([])));
  });

  afterEach(() => {
    mock.restore();
  });

  it('announces a broadcast that is on air, and has no such section when nothing is', async () => {
    const onAir = broadcast('b1', { status: 'Live', title: 'درس مباشر من الحرم', streamPath: '/live/b1/index.m3u8' });

    mock.onGet('/home').reply(200, ok(homeData({ liveBroadcasts: [onAir] })));
    mock.onGet('/live-broadcasts').reply(200, ok(paged([onAir])));
    mockPublicStations(mock);
    finishApiMock(mock);
    const first = renderApp('/');

    const section = (await screen.findByRole('heading', { name: 'مباشر الآن' })).closest('section') as HTMLElement;

    expect(within(section).getByRole('link', { name: 'درس مباشر من الحرم' })).toHaveAttribute('href', '/live/broadcast-b1');
    first.unmount();

    mock.resetHandlers();
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/questions').reply(200, ok(paged([])));
    mock.onGet('/home').reply(200, ok(homeData({ liveBroadcasts: [] })));
    mock.onGet('/live-broadcasts').reply(200, ok(paged([])));
    mockPublicStations(mock);
    finishApiMock(mock);
    renderApp('/');

    await screen.findByRole('heading', { name: 'أبواب المعرفة' });
    expect(screen.queryByRole('heading', { name: 'مباشر الآن' })).not.toBeInTheDocument();
  });

  it('counts the stations with a one-row request and never downloads the whole list', async () => {
    mock.onGet('/home').reply(200, ok(homeData()));
    mockPublicStations(mock);
    finishApiMock(mock);
    renderApp('/');

    const stat = (await screen.findByText('المحطات', { selector: 'dt' })).closest('div') as HTMLElement;
    expect(within(stat).getByText('3')).toBeInTheDocument();

    // The portals take their stations from the home page itself.
    const portals = (await screen.findByRole('heading', { name: 'أبواب المعرفة' })).closest('section') as HTMLElement;
    expect(within(portals).getByRole('link', { name: /إقرأ للقرآن الكريم/ })).toHaveAttribute('href', '/stations/quran-kareem');

    expect(stationRequests(mock)).toEqual([{ pageSize: 1 }]);
  });

  it('draws the numbers of the hero together, so that the number of stations does not push the others aside', async () => {
    let answerStations: () => void = () => undefined;
    const stationsAsked = new Promise<void>((resolve) => {
      answerStations = resolve;
    });

    mock.onGet('/home').reply(200, ok(homeData()));
    mock.onGet('/stations').reply(async () => {
      await stationsAsked;

      return [200, ok(paged(stations, stations.length, 1, 1))];
    });
    finishApiMock(mock);
    renderApp('/');

    // The home data is on the page, the number of stations is still on its way: no number is drawn yet.
    await screen.findByRole('heading', { name: 'أبواب المعرفة' });
    expect(screen.queryByText('لغات المحتوى', { selector: 'dt' })).not.toBeInTheDocument();
    expect(screen.queryByText('المحطات', { selector: 'dt' })).not.toBeInTheDocument();

    answerStations();

    const first = await screen.findByText('المحطات', { selector: 'dt' });
    const row = first.closest('dl') as HTMLElement;
    expect(within(row).getAllByRole('term').map((term) => term.textContent)).toEqual(['المحطات', 'لغات المحتوى']);
  });

  it('draws the other numbers without the stations when their number cannot be read', async () => {
    mock.onGet('/home').reply(200, ok(homeData()));
    mock.onGet('/stations').reply(500, { success: false, code: 'server_error', message: 'failed' });
    finishApiMock(mock);
    renderApp('/');

    expect(await screen.findByText('لغات المحتوى', { selector: 'dt' }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText('المحطات', { selector: 'dt' })).not.toBeInTheDocument();
  });

  it('sends the header shortcuts to their own address while the station list is not at hand', async () => {
    mock.onGet('/home').reply(200, ok(homeData()));
    mockPublicStations(mock);
    finishApiMock(mock);
    const { user } = renderApp('/');

    await screen.findByText('المحطات', { selector: 'dt' });
    const navigation = screen.getAllByRole('navigation', { name: 'التنقل الرئيسي' })[0] as HTMLElement;

    expect(within(navigation).getByRole('link', { name: 'القرآن' })).toHaveAttribute('href', '/quran');

    // The Sunnah channel is one of the pages of its group, whose panel opens on a press.
    await user.click(within(navigation).getByRole('button', { name: 'العلوم الإسلامية' }));
    expect(within(navigation).getByRole('link', { name: /^السنة/ })).toHaveAttribute('href', '/sunnah');
  });

  it('asks for the full list only when a portal points at a station the home page did not receive', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ stations: stations.filter((station) => station.number !== 2) })));
    mockPublicStations(mock);
    finishApiMock(mock);
    renderApp('/');

    const portals = (await screen.findByRole('heading', { name: 'أبواب المعرفة' })).closest('section') as HTMLElement;
    expect(await within(portals).findByRole('link', { name: /إقرأ للقرآن الكريم/ })).toHaveAttribute('href', '/stations/quran-kareem');
    expect(stationRequests(mock)).toContainEqual({ pageSize: 100 });
  });

  it('shows the hero texts of the last visit at once and replaces them with the answer of the server', async () => {
    window.localStorage.setItem(SETTINGS_SNAPSHOT_KEY, JSON.stringify(withHero('عنوان محفوظ', 'وصف محفوظ')));

    const fresh = withHero('عنوان جديد', 'وصف جديد');
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    mock.onGet('/settings').reply(async () => {
      await held;
      return [200, ok(fresh)];
    });
    mock.onGet('/home').reply(async () => {
      await held;
      return [200, ok(homeData({ settings: fresh }))];
    });
    mockPublicStations(mock);
    finishApiMock(mock);
    renderApp('/');

    // Nothing has come back from the server yet: the stored texts are on the page.
    expect(await screen.findByText('عنوان محفوظ')).toBeInTheDocument();
    expect(screen.getByText('وصف محفوظ')).toBeInTheDocument();

    release();

    expect(await screen.findByText('عنوان جديد')).toBeInTheDocument();
    expect(screen.queryByText('عنوان محفوظ')).not.toBeInTheDocument();
    await waitFor(() => expect(window.localStorage.getItem(SETTINGS_SNAPSHOT_KEY)).toContain('عنوان جديد'));
  });

  it('does not trust a stored snapshot of another language or of an unexpected shape', async () => {
    window.localStorage.setItem(SETTINGS_SNAPSHOT_KEY, JSON.stringify({ ...withHero('عنوان بلغة أخرى', 'وصف'), languageCode: 'fr' }));
    mock.onGet('/home').reply(200, ok(homeData()));
    mockPublicStations(mock);
    finishApiMock(mock);
    const first = renderApp('/');

    await screen.findByText('المحطات', { selector: 'dt' });
    expect(screen.queryByText('عنوان بلغة أخرى')).not.toBeInTheDocument();
    first.unmount();

    window.localStorage.setItem(SETTINGS_SNAPSHOT_KEY, '{"values":"broken"}');
    renderApp('/');

    expect(await screen.findByText('المحطات', { selector: 'dt' })).toBeInTheDocument();
  });
});
