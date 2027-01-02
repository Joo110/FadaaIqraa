import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { changeLanguage } from '@/i18n/config';
import arDirectory from '@/i18n/locales/ar/directory.json';
import { countriesFor, countryDetails, person, representative } from '@/test/directoryApi';
import { createApiMock, finishApiMock, ok, paged, renderApp, requestLanguage, signInAs, stations, users } from '@/test/harness';

const T = arDirectory;

function countryLinks(container: HTMLElement): Array<[string | null, string | null]> {
  return within(container)
    .getAllByRole('link')
    .map((link) => [link.querySelector('bdi')?.textContent ?? null, link.getAttribute('href')]);
}

describe('countries of the platform', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/countries').reply((config) => [
      200,
      ok(countriesFor(config, { EG: { isFeatured: true, contentCount: 12, channelCount: 2 }, ID: { peopleCount: 3 } })),
    ]);
  });

  afterEach(() => {
    mock.restore();
    vi.restoreAllMocks();
  });

  it('lists every country with what it has, the featured ones first', async () => {
    finishApiMock(mock);
    renderApp('/countries');

    expect(await screen.findByRole('heading', { level: 1, name: T.countries.title })).toBeInTheDocument();

    const featured = (await screen.findByRole('heading', { level: 2, name: T.countries.featuredTitle })).closest('section') as HTMLElement;
    const all = screen.getByRole('heading', { level: 2, name: T.countries.allTitle }).closest('section') as HTMLElement;

    expect(countryLinks(featured)).toEqual([['مصر', '/countries/egypt']]);
    // Only what a country really has is counted out; a zero says nothing.
    expect(within(featured).getByRole('link')).toHaveTextContent('المواد: 12 · القنوات: 2');
    // In the order of the Arabic alphabet, where the forms of the alif count as one letter.
    expect(countryLinks(all).map(([name]) => name)).toEqual(['السعودية', 'ألمانيا', 'إندونيسيا', 'تركيا']);
    expect(within(all).getByRole('link', { name: /إندونيسيا/ })).toHaveTextContent('العلماء: 3');
    expect(within(all).getByRole('link', { name: /ألمانيا/ })).not.toHaveTextContent(':');
    expect(within(all).getByText('عدد البلدان: 5')).toBeInTheDocument();
  });

  it('finds a country by its name in Arabic or English, by continent and by whether it has anything', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/countries');

    await screen.findByRole('heading', { level: 2, name: T.countries.allTitle });
    const list = () => screen.getByRole('heading', { level: 2, name: T.countries.allTitle }).closest('section') as HTMLElement;

    await user.type(screen.getByRole('searchbox', { name: T.countries.searchLabel }), 'germ');
    await waitFor(() => expect(countryLinks(list())).toEqual([['ألمانيا', '/countries/germany']]));
    // While something narrows the list there is one list: the featured countries get no row of their own.
    expect(screen.queryByRole('heading', { level: 2, name: T.countries.featuredTitle })).not.toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox', { name: T.countries.searchLabel }));
    await user.type(screen.getByRole('searchbox', { name: T.countries.searchLabel }), 'إندو');
    await waitFor(() => expect(countryLinks(list())).toEqual([['إندونيسيا', '/countries/indonesia']]));

    await user.clear(screen.getByRole('searchbox', { name: T.countries.searchLabel }));
    await user.selectOptions(screen.getByRole('combobox', { name: T.countries.continentLabel }), 'Africa');
    await waitFor(() => expect(countryLinks(list())).toEqual([['مصر', '/countries/egypt']]));

    await user.selectOptions(screen.getByRole('combobox', { name: T.countries.continentLabel }), '');
    await user.click(screen.getByRole('checkbox', { name: T.countries.withContentOnly }));
    await waitFor(() => expect(countryLinks(list()).map(([name]) => name)).toEqual(['مصر', 'إندونيسيا']));

    await user.type(screen.getByRole('searchbox', { name: T.countries.searchLabel }), 'لا شيء');
    expect(await screen.findByText(T.countries.empty)).toBeInTheDocument();
  });

  it('names the countries in the language of the interface, also where the platform has no name of its own', async () => {
    finishApiMock(mock);
    await changeLanguage('tr');
    renderApp('/countries');

    // The API answers a Turkish request with the English names; the page takes the Turkish ones from the browser.
    const egypt = await screen.findByRole('link', { name: /Mısır/ });

    expect(egypt).toHaveAttribute('href', '/countries/egypt');
    expect(screen.getByRole('link', { name: /Almanya/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Egypt/ })).not.toBeInTheDocument();
    expect(requestLanguage(mock.history.get.find((request) => request.url === '/countries') ?? {})).toBe('tr');
  });

  it('lets a visitor choose a country, keeps the choice on the device and forgets it when asked', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/countries');
    const bar = await screen.findByRole('region', { name: T.countries.mine.label });

    // The browser of the test speaks American English, and the United States is not on this list: nothing is suggested.
    await user.selectOptions(await within(bar).findByRole('combobox', { name: T.countries.mine.choose }), 'ID');

    expect(await within(bar).findByRole('link', { name: T.countries.mine.open })).toHaveAttribute('href', '/countries/indonesia');
    expect(within(bar).getByText('إندونيسيا')).toBeInTheDocument();
    expect(window.localStorage.getItem('fadaa.country')).toBe('ID');
    // A visitor has no account to keep the choice in.
    expect(mock.history.put).toHaveLength(0);

    await user.click(within(bar).getByRole('button', { name: T.countries.mine.forget }));

    expect(await within(bar).findByRole('combobox', { name: T.countries.mine.choose })).toBeInTheDocument();
    expect(window.localStorage.getItem('fadaa.country')).toBeNull();
  });

  it('suggests the country of the browser language without asking for a location, and takes no for an answer', async () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['ar-EG', 'ar']);
    const geolocation = vi.fn();
    Object.defineProperty(window.navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: geolocation, watchPosition: geolocation } });
    finishApiMock(mock);
    const { user } = renderApp('/countries');
    const bar = await screen.findByRole('region', { name: T.countries.mine.label });

    expect(await within(bar).findByText('هل أنت في مصر؟')).toBeInTheDocument();
    expect(within(bar).getByText(T.countries.mine.suggestHint)).toBeInTheDocument();

    await user.click(within(bar).getByRole('button', { name: T.countries.mine.decline }));

    expect(await within(bar).findByRole('combobox', { name: T.countries.mine.choose })).toBeInTheDocument();
    expect(window.localStorage.getItem('fadaa.country')).toBeNull();
    expect(window.localStorage.getItem('fadaa.country.suggestion')).toBe('dismissed');
    expect(geolocation).not.toHaveBeenCalled();
  });

  it('keeps the choice of a member in the account as well', async () => {
    signInAs(mock, users.member);
    mock.onPut('/profile').reply((config) => [200, ok({ ...users.member, country: (JSON.parse(config.data as string) as { country: string }).country })]);
    finishApiMock(mock);
    const { user } = renderApp('/countries');
    const bar = await screen.findByRole('region', { name: T.countries.mine.label });

    await user.selectOptions(await within(bar).findByRole('combobox', { name: T.countries.mine.choose }), 'SA');

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0]?.data as string)).toEqual({
      fullName: users.member.fullName,
      phoneNumber: null,
      country: 'SA',
      avatarUrl: null,
      preferredLanguageCode: 'ar',
    });
    expect(await within(bar).findByRole('link', { name: T.countries.mine.open })).toHaveAttribute('href', '/countries/saudi-arabia');
  });

  it('shows the page of a country with its announcement and asks only for the lists it has', async () => {
    mock.onGet('/countries/indonesia').reply(200, ok(countryDetails('ID', { intro: 'أكبر بلد مسلم', announcement: 'دورة جديدة في جاكرتا', channelCount: 1, peopleCount: 1, representativeCount: 1, languages: ['ar', 'id'] })));
    mock.onGet('/stations').reply((config) => [200, ok(paged((config.params as { country?: string }).country === 'ID' ? [stations[0]] : []))]);
    mock.onGet('/people').reply(200, ok(paged([person('p1', 'الشيخ أحمد', { isVerified: true, countryCode: 'ID' })])));
    mock.onGet('/representatives').reply(200, ok(paged([representative('r1', 'فاطمة الجاوية', { roleTitle: 'ممثلة فضاء إقرأ في إندونيسيا' })])));
    finishApiMock(mock);
    const { user } = renderApp('/countries/indonesia');

    expect(await screen.findByRole('heading', { level: 1, name: 'فضاء إقرأ إندونيسيا' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: T.country.announcement })).getByText('دورة جديدة في جاكرتا')).toBeInTheDocument();
    expect(screen.getByText('أكبر بلد مسلم')).toBeInTheDocument();
    expect(screen.getByText('العربية · Bahasa Indonesia')).toBeInTheDocument();

    expect(await screen.findByRole('link', { name: 'فاطمة الجاوية' })).toHaveAttribute('href', '/representatives/r1');
    expect(await screen.findByRole('link', { name: 'الشيخ أحمد' })).toHaveAttribute('href', '/scholars/p1');
    expect(await screen.findByRole('heading', { level: 2, name: T.country.sections.channels })).toBeInTheDocument();

    // The country has no content, series, podcasts, broadcasts or academies, so none of those lists was asked for.
    const asked = mock.history.get.map((request) => request.url);
    expect(asked).not.toContain('/content');
    expect(asked).not.toContain('/series');
    expect(asked).not.toContain('/podcasts');
    expect(asked).not.toContain('/live');
    expect(asked).not.toContain('/academies');

    await user.click(screen.getByRole('button', { name: T.country.makeMine }));

    expect(await screen.findByText(T.country.isMine)).toBeInTheDocument();
    expect(window.localStorage.getItem('fadaa.country')).toBe('ID');
  });

  it('invites a first representative where a country has nothing yet', async () => {
    mock.onGet('/countries/DE').reply(200, ok(countryDetails('DE')));
    finishApiMock(mock);
    renderApp('/countries/DE');

    expect(await screen.findByRole('heading', { level: 1, name: 'فضاء إقرأ ألمانيا' })).toBeInTheDocument();
    expect(screen.getByText('لم يُنشر شيء من ألمانيا بعد')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: T.country.becomeRepresentative })[0]).toHaveAttribute('href', '/representatives/apply?country=DE');
  });
});
