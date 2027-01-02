import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import arDirectory from '@/i18n/locales/ar/directory.json';
import { countriesFor, person, personDetails } from '@/test/directoryApi';
import { createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';

const T = arDirectory.people;
const L = arCommon.library;

function lastQuery(mock: MockAdapter, url: string): Record<string, unknown> {
  return (mock.history.get.filter((request) => request.url === url).at(-1)?.params ?? {}) as Record<string, unknown>;
}

describe('scholars and presenters', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/countries').reply((config) => [200, ok(countriesFor(config, { EG: { peopleCount: 2 } }))]);
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists the profiles, marks the verified ones and filters through the API', async () => {
    mock.onGet('/people').reply(200, ok(paged([person('ahmad', 'الشيخ أحمد', { isVerified: true, countryCode: 'EG', specialization: 'الفقه', contentCount: 4 }), person('omar', 'القارئ عمر', { type: 'Reciter' })], 2, 1, 24)));
    finishApiMock(mock);
    const { user } = renderApp('/scholars');

    expect(await screen.findByRole('heading', { level: 1, name: T.title })).toBeInTheDocument();

    const verified = (await screen.findByRole('link', { name: 'الشيخ أحمد' })).closest('article') as HTMLElement;
    const plain = screen.getByRole('link', { name: 'القارئ عمر' }).closest('article') as HTMLElement;

    expect(screen.getByRole('link', { name: 'الشيخ أحمد' })).toHaveAttribute('href', '/scholars/ahmad');
    // The mark is words as well as a picture, and only a verified profile carries it.
    expect(within(verified).getByText(arCommon.badges.verified)).toBeInTheDocument();
    expect(within(plain).queryByText(arCommon.badges.verified)).not.toBeInTheDocument();
    expect(within(verified).getByText('عالم')).toBeInTheDocument();
    expect(within(verified).getByText('مصر')).toBeInTheDocument();
    expect(within(verified).getByText('المواد: 4')).toBeInTheDocument();
    expect(within(plain).getByText('قارئ')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: T.kindLabel }), 'Reciter');
    await waitFor(() => expect(lastQuery(mock, '/people')).toMatchObject({ type: 'Reciter', sort: 'Featured', page: 1, pageSize: 24 }));

    // Only countries that have a profile are offered as a filter.
    const countryFilter = screen.getByRole('combobox', { name: arCommon.fields.country });
    expect(within(countryFilter).getAllByRole('option').map((option) => option.textContent)).toEqual([T.allCountries, 'مصر']);
    await user.selectOptions(countryFilter, 'EG');
    await waitFor(() => expect(lastQuery(mock, '/people')).toMatchObject({ type: 'Reciter', country: 'EG' }));

    await user.click(screen.getByRole('checkbox', { name: T.verifiedOnly }));
    await waitFor(() => expect(lastQuery(mock, '/people')).toMatchObject({ verified: true }));
  });

  it('says so when the directory is empty', async () => {
    mock.onGet('/people').reply(200, ok(paged([], 0, 1, 24)));
    finishApiMock(mock);
    renderApp('/scholars');

    expect(await screen.findByText(T.empty)).toBeInTheDocument();
    expect(screen.getByText(T.emptyHint)).toBeInTheDocument();
  });

  it('shows a profile with its biography, channels and work, and asks only for the lists it has', async () => {
    mock.onGet('/people/ahmad').reply(
      200,
      ok(
        personDetails('ahmad', 'الشيخ أحمد', {
          isVerified: true,
          countryCode: 'EG',
          specialization: 'الفقه وأصوله',
          bio: 'درّس الفقه ثلاثين عاماً',
          languages: ['ar', 'en'],
          followerCount: 7,
          contentCount: 0,
          seriesCount: 0,
          podcastCount: 0,
          stations: [{ id: 's1', slug: 'sunnah', name: 'إقرأ للسنة النبوية', nameAr: 'إقرأ للسنة النبوية', logoUrl: null, contentCount: 3 }],
        }),
      ),
    );
    finishApiMock(mock);
    renderApp('/scholars/ahmad');

    expect(await screen.findByRole('heading', { level: 1, name: 'الشيخ أحمد' })).toBeInTheDocument();
    expect(screen.getByText('الفقه وأصوله')).toBeInTheDocument();
    expect(screen.getByText('درّس الفقه ثلاثين عاماً')).toBeInTheDocument();
    expect(screen.getByText('العربية · English')).toBeInTheDocument();
    expect(screen.getByText('المتابعون: 7')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'إقرأ للسنة النبوية' })).toHaveAttribute('href', '/stations/sunnah');
    // The name of the country becomes a link once the list of countries has arrived.
    expect(await screen.findByRole('link', { name: 'مصر' })).toHaveAttribute('href', '/countries/egypt');

    const asked = mock.history.get.map((request) => request.url);
    expect(asked).not.toContain('/content');
    expect(asked).not.toContain('/series');
    expect(asked).not.toContain('/podcasts');
  });

  it('sends a visitor who wants to follow to the sign-in page, and back to the profile', async () => {
    mock.onGet('/people/ahmad').reply(200, ok(personDetails('ahmad', 'الشيخ أحمد')));
    finishApiMock(mock);
    const { user, router } = renderApp('/scholars/ahmad');

    await user.click(await screen.findByRole('button', { name: `${L.follow}: الشيخ أحمد` }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe(`?returnUrl=${encodeURIComponent('/scholars/ahmad')}`);
    expect(mock.history.put).toHaveLength(0);
  });

  it('follows and unfollows a profile with one press and shows the new number of followers', async () => {
    signInAs(mock, users.member);
    mock.onGet('/people/ahmad').reply(200, ok(personDetails('ahmad', 'الشيخ أحمد', { followerCount: 7 })));
    mock.onPut('/me/people/ahmad').reply(200, ok({ isFollowing: true, followerCount: 8 }));
    mock.onDelete('/me/people/ahmad').reply(200, ok({ isFollowing: false, followerCount: 7 }));
    finishApiMock(mock);
    const { user } = renderApp('/scholars/ahmad');

    const follow = await screen.findByRole('button', { name: `${L.follow}: الشيخ أحمد` });

    expect(follow).toHaveAttribute('aria-pressed', 'false');
    await user.click(follow);

    expect(await screen.findByText(L.followedPerson)).toBeInTheDocument();
    expect(await screen.findByText('المتابعون: 8')).toBeInTheDocument();
    const unfollow = screen.getByRole('button', { name: `${L.unfollow}: الشيخ أحمد` });

    expect(unfollow).toHaveAttribute('aria-pressed', 'true');
    await user.click(unfollow);

    expect(await screen.findByText(L.unfollowedPerson)).toBeInTheDocument();
    expect(await screen.findByText('المتابعون: 7')).toBeInTheDocument();
    expect(mock.history.put).toHaveLength(1);
    expect(mock.history.delete).toHaveLength(1);
  });

  it('lists the profiles a member follows, and points to the directory while there are none', async () => {
    signInAs(mock, users.member);
    mock.onGet('/me/people').replyOnce(200, ok(paged([], 0, 1, 24)));
    finishApiMock(mock);
    renderApp('/account/people');

    expect(await screen.findByRole('heading', { level: 1, name: T.followed.title })).toBeInTheDocument();
    expect(await screen.findByText(T.followed.empty)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: T.followed.browse })).toHaveAttribute('href', '/scholars');
  });

  it('keeps the followed profiles for members: a visitor is sent to sign in', async () => {
    finishApiMock(mock);
    const { router } = renderApp('/account/people');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(mock.history.get.map((request) => request.url)).not.toContain('/me/people');
  });
});
