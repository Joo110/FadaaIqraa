import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import arHome from '@/i18n/locales/ar/home.json';
import arHubs from '@/i18n/locales/ar/hubs.json';
import arNavigation from '@/i18n/locales/ar/navigation.json';
import { person } from '@/test/directoryApi';
import { homeData, homeLayout, mockActiveHubs, recommendation, sectionEntry } from '@/test/discoveryApi';
import { createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { contentSummary } from '@/test/seriesApi';
import { mockPublicStations } from '@/test/stationApi';

import { findSurah, parseSurahNumber, SURAH_COUNT, SURAHS } from './data/surahs';

const H = arHubs;
const R = arHome.recommended.reasons;

function mainNavigation(): HTMLElement {
  return screen.getByRole('navigation', { name: arCommon.a11y.mainNavigation });
}

describe('the list of surahs', () => {
  it('holds the 114 surahs in the order of the mushaf, each with its Arabic name and its name in Latin letters', () => {
    expect(SURAHS).toHaveLength(SURAH_COUNT);
    expect(SURAHS.map((surah) => surah.number)).toEqual(Array.from({ length: 114 }, (_, index) => index + 1));
    expect(SURAHS[0]).toEqual({ number: 1, arabic: 'الفاتحة', latin: 'Al-Faatiha' });
    expect(SURAHS[1]?.arabic).toBe('البقرة');
    expect(SURAHS[17]?.arabic).toBe('الكهف');
    expect(SURAHS[35]?.arabic).toBe('يس');
    expect(SURAHS[111]?.arabic).toBe('الإخلاص');
    expect(SURAHS[113]).toEqual({ number: 114, arabic: 'الناس', latin: 'An-Naas' });
    expect(SURAHS.every((surah) => /^[\u0600-\u06FF ]+$/.test(surah.arabic) && /^[A-Za-z' -]+$/.test(surah.latin))).toBe(true);
    expect(new Set(SURAHS.map((surah) => surah.arabic)).size).toBe(114);
  });

  it('reads the number of a surah from an address and refuses anything else', () => {
    expect(parseSurahNumber('18')).toBe(18);
    expect(parseSurahNumber('114')).toBe(114);
    expect(parseSurahNumber('0')).toBeNull();
    expect(parseSurahNumber('115')).toBeNull();
    expect(parseSurahNumber('1e1')).toBeNull();
    expect(parseSurahNumber('')).toBeNull();
    expect(parseSurahNumber(undefined)).toBeNull();
    expect(findSurah(36)?.latin).toBe('Yaseen');
    expect(findSurah(1.5)).toBeUndefined();
  });
});

describe('themed pages', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mockPublicStations(mock);
    mock.onGet('/categories/content').reply(200, ok([]));
  });

  afterEach(() => {
    mock.restore();
  });

  it('keep the Quran address leading to the Quran channel while the page has nothing of its own', async () => {
    mock.onGet('/stations/quran-kareem').reply(404);
    finishApiMock(mock);
    const { router } = renderApp('/quran');

    await waitFor(() => expect(router.state.location.pathname).toBe('/stations/quran-kareem'));
    expect(mock.history.get.some((request) => request.url === '/hubs/quran')).toBe(false);
    expect(within(mainNavigation()).getByRole('link', { name: arNavigation.main.quran })).toHaveAttribute('href', '/stations/quran-kareem');
  });

  it('show the Quran page once it has surahs or sections: the surahs with items, the sections and the reciters', async () => {
    mockActiveHubs(mock, ['quran']);
    mock.onGet('/hubs/quran').reply(
      200,
      ok({ key: 'quran', isActive: true, sections: [sectionEntry('latest', 'أحدث التلاوات', { page: 'quran', moreUrl: '/discover?station=quran-kareem', content: [contentSummary('c1', 'تلاوة سورة الكهف')] }).section] }),
    );
    mock.onGet('/quran/surahs').reply(
      200,
      ok([
        { number: 18, count: 3 },
        { number: 36, count: 1 },
      ]),
    );
    mock.onGet('/people').reply((config) => [200, ok(paged((config.params as { type?: string }).type === 'Reciter' ? [person('p1', 'القارئ عبد الله', { type: 'Reciter' })] : []))]);
    finishApiMock(mock);
    renderApp('/quran');

    expect(await screen.findByRole('heading', { level: 1, name: H.quran.title })).toBeInTheDocument();

    const surahs = within(await screen.findByRole('region', { name: H.surahs.title }));

    expect(surahs.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/quran/surah/18', '/quran/surah/36']);
    expect(surahs.getByRole('link', { name: /الكهف/ })).toHaveTextContent(H.surahs.count.replace('{{formatted}}', '3'));

    const latest = within(await screen.findByRole('region', { name: 'أحدث التلاوات' }));

    expect(latest.getByRole('link', { name: 'تلاوة سورة الكهف' })).toHaveAttribute('href', '/content/c1');
    expect(latest.getByRole('link', { name: arCommon.actions.viewAll })).toHaveAttribute('href', '/discover?station=quran-kareem');

    const reciters = within(await screen.findByRole('region', { name: H.reciters.title }));

    expect(reciters.getByRole('link', { name: /القارئ عبد الله/ })).toHaveAttribute('href', '/scholars/p1');
    expect(await screen.findByRole('link', { name: H.quran.channel })).toHaveAttribute('href', '/stations/quran-kareem');
    expect(within(mainNavigation()).getByRole('link', { name: arNavigation.main.quran })).toHaveAttribute('href', '/quran');
  });

  it('list what the platform has about one surah, and lead to the surahs before and after it', async () => {
    mock.onGet('/content').reply((config) => [200, ok(paged((config.params as { surah?: number }).surah === 18 ? [contentSummary('c1', 'تفسير سورة الكهف')] : []))]);
    finishApiMock(mock);
    const { user } = renderApp('/quran/surah/18');

    expect(await screen.findByRole('heading', { level: 1, name: H.surah.title.replace('{{name}}', 'الكهف') })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'تفسير سورة الكهف' })).toHaveAttribute('href', '/content/c1');
    expect(screen.getByRole('link', { name: `${H.surah.previous}: الإسراء` })).toHaveAttribute('href', '/quran/surah/17');
    expect(screen.getByRole('link', { name: `${H.surah.next}: مريم` })).toHaveAttribute('href', '/quran/surah/19');

    await user.selectOptions(screen.getByLabelText(arCommon.search.filters.sort), 'Popular');

    await waitFor(() => expect(mock.history.get.some((request) => request.url === '/content' && (request.params as { sort?: string; surah?: number }).sort === 'Popular')).toBe(true));
    expect(mock.history.get.filter((request) => request.url === '/content').every((request) => (request.params as { surah?: number }).surah === 18)).toBe(true);
  });

  it('say so when nothing is published about a surah, and know no surah beyond the 114', async () => {
    mock.onGet('/content').reply(200, ok(paged([])));
    finishApiMock(mock);
    const { router } = renderApp('/quran/surah/114');

    expect(await screen.findByText(H.surah.empty)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: new RegExp(`^${H.surah.next}`) })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: H.surah.all })).toHaveAttribute('href', '/quran');

    await router.navigate('/quran/surah/115');

    expect(await screen.findByText(arCommon.pages.notFoundTitle)).toBeInTheDocument();
  });

  it('do not exist for visitors while they have nothing to show, and are not linked from the menu', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/hajj');

    expect(await screen.findByText(arCommon.pages.notFoundTitle)).toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/hubs/hajj')).toBe(false);

    await user.click(within(mainNavigation()).getByRole('button', { name: arNavigation.main.knowledge }));

    const links = within(within(mainNavigation()).getByRole('list', { name: arNavigation.main.knowledge })).getAllByRole('link');

    expect(links.map((link) => link.getAttribute('href'))).not.toContain('/hajj');
    expect(links.map((link) => link.getAttribute('href'))).not.toContain('/knowledge');
  });

  it('appear in the menu with their sections once the dashboard gave them some', async () => {
    mockActiveHubs(mock, ['knowledge', 'hajj', 'family']);
    mock.onGet('/hubs/hajj').reply(200, ok({ key: 'hajj', isActive: true, sections: [sectionEntry('rites', 'مناسك الحج', { page: 'hajj', content: [contentSummary('h1', 'صفة الحج')] }).section] }));
    finishApiMock(mock);
    const { user } = renderApp('/hajj');

    expect(await screen.findByRole('heading', { level: 1, name: H.hajj.title })).toBeInTheDocument();
    expect(within(await screen.findByRole('region', { name: 'مناسك الحج' })).getByRole('link', { name: 'صفة الحج' })).toBeInTheDocument();

    await user.click(within(mainNavigation()).getByRole('button', { name: arNavigation.main.knowledge }));

    const knowledge = within(mainNavigation()).getByRole('list', { name: arNavigation.main.knowledge });

    expect(
      within(knowledge)
        .getAllByRole('link')
        .slice(0, 2)
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/knowledge', '/hajj']);

    await user.click(within(mainNavigation()).getByRole('button', { name: arNavigation.main.discover }));

    const discover = within(within(mainNavigation()).getByRole('list', { name: arNavigation.main.discover }));

    // The page for children and the family takes the place of the children's channel.
    expect(discover.getByRole('link', { name: new RegExp(arNavigation.main.family) })).toHaveAttribute('href', '/family');
    expect(discover.getAllByRole('link').map((link) => link.getAttribute('href'))).not.toContain('/children');
  });
});

describe('the home page for one person', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mockPublicStations(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('says why each recommended item is there and sends the country chosen on this device along', async () => {
    const forYou = sectionEntry('for-you', 'مقترحة لك', { personal: true, needsMember: true, selection: 'Recommended' });
    const items = [recommendation('r1', 'شرح الأربعين', 'interest', 'الحديث'), recommendation('r2', 'من كوالالمبور', 'country', 'MY')];

    signInAs(mock, users.member);
    window.localStorage.setItem('fadaa.country', 'MY');
    mock.onGet('/home').reply(200, ok(homeData(homeLayout([forYou]))));
    mock.onGet('/me/home/sections').reply(
      200,
      ok([
        {
          ...forYou.section,
          moreUrl: '/account/recommendations',
          content: items.map((item) => item.content),
          reasons: items.map((item) => ({ contentItemId: item.content.id, reason: item.reason, subject: item.subject })),
        },
      ]),
    );
    finishApiMock(mock);
    renderApp('/');

    const section = within(await screen.findByRole('region', { name: 'مقترحة لك' }));

    expect(section.getByText(R.interest.replace('{{subject}}', 'الحديث'))).toBeInTheDocument();
    expect(section.getByText(R.country.replace('{{country}}', 'ماليزيا'))).toBeInTheDocument();
    expect(section.getByRole('link', { name: arCommon.actions.viewAll })).toHaveAttribute('href', '/account/recommendations');
    expect((mock.history.get.find((request) => request.url === '/me/home/sections')?.params as { country?: string }).country).toBe('MY');
    expect(mock.history.get.some((request) => request.url === '/home/country-sections')).toBe(false);
  });

  it('shows a visitor who chose a country what comes from it, and asks nothing for a visitor who chose none', async () => {
    const local = sectionEntry('local', 'من بلدك', { personal: true, needsMember: false, selection: 'FromCountry' });
    const forYou = sectionEntry('for-you', 'مقترحة لك', { personal: true, needsMember: true, selection: 'Recommended' });

    mock.onGet('/home').reply(200, ok(homeData(homeLayout([local, forYou, sectionEntry('all', 'للجميع', { content: [contentSummary('a1', 'عنصر عام')] })]))));
    mock.onGet('/home/country-sections').reply((config) => [
      200,
      ok((config.params as { country?: string }).country === 'MY' ? [{ ...local.section, moreUrl: '/countries/MY', content: [contentSummary('m1', 'درس من ماليزيا', { countryCode: 'MY' })] }] : []),
    ]);
    finishApiMock(mock);
    const first = renderApp('/');

    await screen.findByRole('region', { name: 'للجميع' });
    expect(screen.queryByRole('region', { name: 'من بلدك' })).not.toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/home/country-sections')).toBe(false);
    first.unmount();

    window.localStorage.setItem('fadaa.country', 'MY');
    renderApp('/');

    const section = within(await screen.findByRole('region', { name: 'من بلدك' }));

    expect(section.getByRole('link', { name: 'درس من ماليزيا' })).toBeInTheDocument();
    expect(section.getByRole('link', { name: arCommon.actions.viewAll })).toHaveAttribute('href', '/countries/MY');
    // What is recommended needs an account: a visitor never sees that section.
    expect(screen.queryByRole('region', { name: 'مقترحة لك' })).not.toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/me/home/sections')).toBe(false);
  });

  it('greets the season while it lasts and leads to its page when that page has sections', async () => {
    const season = { key: 'ramadan', startsAt: null, endsAt: null };

    mockActiveHubs(mock, ['ramadan'], season);
    mock.onGet('/home').reply(200, ok(homeData(homeLayout([sectionEntry('iftar', 'برامج رمضان', { page: 'ramadan', content: [contentSummary('i1', 'خواطر رمضانية')] })]), { season })));
    finishApiMock(mock);
    renderApp('/');

    const band = within(await screen.findByRole('region', { name: arHome.season.ramadan.title }));

    expect(band.getByRole('link', { name: arHome.season.ramadan.open })).toHaveAttribute('href', '/ramadan');
    expect(await screen.findByRole('region', { name: 'برامج رمضان' })).toBeInTheDocument();
  });

  it('shows no band outside a season', async () => {
    mock.onGet('/home').reply(200, ok(homeData(homeLayout([sectionEntry('all', 'للجميع', { content: [contentSummary('a1', 'عنصر عام')] })]))));
    finishApiMock(mock);
    renderApp('/');

    await screen.findByRole('region', { name: 'للجميع' });
    expect(screen.queryByRole('region', { name: arHome.season.ramadan.title })).not.toBeInTheDocument();
  });
});
