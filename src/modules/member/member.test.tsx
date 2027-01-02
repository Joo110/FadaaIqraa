import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import arHome from '@/i18n/locales/ar/home.json';
import arMember from '@/i18n/locales/ar/member.json';
import arNavigation from '@/i18n/locales/ar/navigation.json';
import { libraryOverview, playlist, preferences, recommendation } from '@/test/discoveryApi';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { contentDetails, contentSummary } from '@/test/seriesApi';

import type { MemberPreferences, Playlist } from './types/member.types';

const M = arMember;
const P = arCommon.playlists;
const R = arHome.recommended.reasons;

function body<T>(request: { data?: unknown } | undefined): T {
  return JSON.parse(String(request?.data ?? '{}')) as T;
}

describe('the library of a member', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.member);
  });

  afterEach(() => {
    mock.restore();
  });

  it('opens with how much the member keeps, what they are in the middle of and what is recommended, each with its reason', async () => {
    mock.onGet('/me/library').reply(
      200,
      ok(
        libraryOverview({
          counts: { favorites: 7, watchLater: 3, history: 12, inProgress: 2, following: 4, people: 1, series: 1, playlists: 2 },
          continueWatching: [{ content: contentSummary('c1', 'تفسير سورة الكهف'), positionSeconds: 300, durationSeconds: 1200, isCompleted: false, watchedAt: '2026-12-29T10:00:00Z' }],
          watchLater: [contentSummary('c2', 'محاضرة عن الصبر')],
          playlists: [playlist('p1', 'دروس الأسبوع', { itemCount: 5 })],
        }),
      ),
    );
    mock
      .onGet('/me/recommendations')
      .reply(200, ok([recommendation('r1', 'تلاوة خاشعة', 'followed_channel', 'إقرأ للقرآن الكريم'), recommendation('r2', 'وثائقي الأندلس', 'country', 'ES'), recommendation('r3', 'الأكثر مشاهدة', 'popular')]));
    finishApiMock(mock);
    renderApp('/account/library');

    const shelves = within(await screen.findByRole('list', { name: M.library.shelvesLabel }));

    expect(shelves.getByRole('link', { name: new RegExp(`7.*${M.library.shelves.favorites}`) })).toHaveAttribute('href', '/account/favorites');
    expect(shelves.getByRole('link', { name: new RegExp(`2.*${M.library.shelves.playlists}`) })).toHaveAttribute('href', '/account/playlists');
    expect(shelves.getByRole('link', { name: new RegExp(`2.*${M.library.shelves.inProgress}`) })).toHaveAttribute('href', '/account/history');

    const watching = within(screen.getByRole('region', { name: M.library.continueWatching }));

    expect(watching.getByRole('link', { name: 'تفسير سورة الكهف' })).toHaveAttribute('href', '/content/c1');
    expect(watching.getByText(arCommon.library.watchedShare.replace('{{formatted}}', '25'))).toBeInTheDocument();

    const recommended = within(await screen.findByRole('region', { name: M.library.recommended }));

    expect(recommended.getByText(R.followedChannel.replace('{{subject}}', 'إقرأ للقرآن الكريم'))).toBeInTheDocument();
    expect(recommended.getByText(R.country.replace('{{country}}', 'إسبانيا'))).toBeInTheDocument();
    expect(recommended.getByText(R.popular)).toBeInTheDocument();
    expect(recommended.getByRole('link', { name: arCommon.actions.viewAll })).toHaveAttribute('href', '/account/recommendations');
    expect(within(screen.getByRole('region', { name: M.playlists.title })).getByRole('link', { name: 'دروس الأسبوع' })).toHaveAttribute('href', '/account/playlists/p1');
    expect(screen.queryByText(M.library.empty)).not.toBeInTheDocument();
  });

  it('says so when the library is empty and points to the catalogue', async () => {
    mock.onGet('/me/library').reply(200, ok(libraryOverview()));
    mock.onGet('/me/recommendations').reply(200, ok([]));
    finishApiMock(mock);
    renderApp('/account/library');

    expect(await screen.findByText(M.library.empty)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: arCommon.library.browse })).toHaveAttribute('href', '/discover');
    expect(screen.queryByRole('region', { name: M.library.recommended })).not.toBeInTheDocument();
  });

  it('is reached from the account menu and is closed to visitors', async () => {
    mock.onGet('/me/library').reply(200, ok(libraryOverview()));
    mock.onGet('/me/recommendations').reply(200, ok([]));
    finishApiMock(mock);
    const { user } = renderApp('/account/library');

    await screen.findByText(M.library.empty);
    await user.click(screen.getByRole('button', { name: arCommon.a11y.userMenu }));

    const menu = within(screen.getByRole('menu'));

    expect(menu.getByRole('menuitem', { name: arNavigation.main.myLibrary })).toHaveAttribute('href', '/account/library');
    expect(menu.getByRole('menuitem', { name: arNavigation.account.notifications })).toHaveAttribute('href', '/account/notifications');
    expect(menu.getByRole('menuitem', { name: arNavigation.account.preferences })).toHaveAttribute('href', '/account/preferences');
  });

  it('lists what the rules recommend with the rule that chose each item', async () => {
    mock.onGet('/me/recommendations').reply(200, ok([recommendation('r1', 'شرح الأربعين', 'interest', 'الحديث'), recommendation('r2', 'سيرة الصحابة', 'history', 'السيرة'), recommendation('r3', 'درس جديد', 'followed_person')]));
    finishApiMock(mock);
    renderApp('/account/recommendations');

    expect(await screen.findByRole('link', { name: 'شرح الأربعين' })).toHaveAttribute('href', '/content/r1');
    expect(screen.getByText(R.interest.replace('{{subject}}', 'الحديث'))).toBeInTheDocument();
    expect(screen.getByText(R.history.replace('{{subject}}', 'السيرة'))).toBeInTheDocument();
    expect(screen.getByText(R.followedPerson)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: M.recommendations.manage })).toHaveAttribute('href', '/account/preferences');
    expect((mock.history.get.find((request) => request.url === '/me/recommendations')?.params as { limit?: number }).limit).toBe(40);
  });
});

describe('playlists', () => {
  let mock: MockAdapter;
  let lists: Playlist[];

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.member);
    lists = [playlist('p1', 'دروس الأسبوع', { itemCount: 2 }), playlist('p2', 'للأطفال')];
    mock.onGet('/me/playlists').reply((config) => {
      const asked = (config.params as { contentItemId?: string } | undefined)?.contentItemId;

      return [200, ok(lists.map((list) => ({ ...list, contains: asked ? list.contains === true : null })))];
    });
  });

  afterEach(() => {
    mock.restore();
  });

  it('are listed with their size, and a new one opens as soon as it is named', async () => {
    mock.onPost('/me/playlists').reply((config) => {
      const created = playlist('p3', body<{ name: string }>(config).name);

      lists = [created, ...lists];

      return [201, ok(created)];
    });
    mock.onGet('/me/playlists/p3').reply(200, ok({ id: 'p3', name: 'للسفر', createdAt: '', updatedAt: '', items: paged([], 0, 1, 24) }));
    finishApiMock(mock);
    const { user, router } = renderApp('/account/playlists');

    expect(await screen.findByRole('link', { name: 'دروس الأسبوع' })).toHaveAttribute('href', '/account/playlists/p1');
    expect(screen.getByText(P.itemCount.replace('{{formatted}}', '2'))).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: P.create })[0] as HTMLElement);

    const dialog = within(await screen.findByRole('dialog', { name: P.create }));

    await user.type(dialog.getByLabelText(new RegExp(M.playlists.name)), '  للسفر ');
    await user.click(dialog.getByRole('button', { name: P.create }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/account/playlists/p3'));
    expect(body(mock.history.post.find((request) => request.url === '/me/playlists'))).toEqual({ name: 'للسفر', contentItemId: null });
    expect(await screen.findByText(M.playlists.noItems)).toBeInTheDocument();
  });

  it('keep their items in the order of the member, who can move one, take one out, rename the list or delete it', async () => {
    let items = [contentSummary('c1', 'الدرس الأول'), contentSummary('c2', 'الدرس الثاني'), contentSummary('c3', 'الدرس الثالث')];
    let name = 'دروس الأسبوع';

    mock.onGet('/me/playlists/p1').reply(() => [200, ok({ id: 'p1', name, createdAt: '', updatedAt: '', items: paged(items, items.length, 1, 24) })]);
    mock.onPut('/me/playlists/p1/items/c1/position').reply((config) => {
      const { position } = body<{ position: number }>(config);
      const moved = items.find((item) => item.id === 'c1');

      items = items.filter((item) => item.id !== 'c1');

      if (moved) {
        items.splice(position - 1, 0, moved);
      }

      return [200, ok(playlist('p1', name, { itemCount: items.length }))];
    });
    mock.onDelete('/me/playlists/p1/items/c3').reply(() => {
      items = items.filter((item) => item.id !== 'c3');

      return [200, ok(playlist('p1', name, { itemCount: items.length }))];
    });
    mock.onPut('/me/playlists/p1').reply((config) => {
      name = body<{ name: string }>(config).name;

      return [200, ok(playlist('p1', name))];
    });
    mock.onDelete('/me/playlists/p1').reply(() => {
      lists = lists.filter((list) => list.id !== 'p1');

      return [204];
    });
    finishApiMock(mock);
    const { user, router } = renderApp('/account/playlists/p1');

    const titles = () => screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);

    await screen.findByRole('link', { name: 'الدرس الأول' });
    expect(titles()).toEqual(['الدرس الأول', 'الدرس الثاني', 'الدرس الثالث']);
    expect(screen.getByRole('button', { name: `${M.playlists.moveUp}: الدرس الأول` })).toBeDisabled();
    expect(screen.getByRole('button', { name: `${M.playlists.moveDown}: الدرس الثالث` })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: `${M.playlists.moveDown}: الدرس الأول` }));

    await waitFor(() => expect(titles()).toEqual(['الدرس الثاني', 'الدرس الأول', 'الدرس الثالث']));
    expect(body(mock.history.put.find((request) => request.url === '/me/playlists/p1/items/c1/position'))).toEqual({ position: 2 });

    await user.click(screen.getByRole('button', { name: `${M.playlists.removeItem}: الدرس الثالث` }));

    await waitFor(() => expect(titles()).toEqual(['الدرس الثاني', 'الدرس الأول']));

    await user.click(screen.getByRole('button', { name: M.playlists.rename }));
    const rename = within(await screen.findByRole('dialog', { name: M.playlists.rename }));
    const field = rename.getByLabelText(new RegExp(M.playlists.name));

    expect(field).toHaveValue('دروس الأسبوع');
    await user.clear(field);
    await user.type(field, 'دروس الشهر');
    await user.click(rename.getByRole('button', { name: arCommon.actions.save }));

    expect(await screen.findByRole('heading', { level: 1, name: 'دروس الشهر' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: M.playlists.delete }));
    await user.click(within(await screen.findByRole('dialog', { name: M.playlists.delete })).getByRole('button', { name: M.playlists.delete }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/account/playlists'));
    expect(await screen.findByRole('link', { name: 'للأطفال' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'دروس الشهر' })).not.toBeInTheDocument();
  });

  it('say so when a name is already used', async () => {
    mock.onPost('/me/playlists').reply(409, fail('playlist_name_taken', 'The member already has a playlist with this name.'));
    finishApiMock(mock);
    const { user } = renderApp('/account/playlists');

    await screen.findByRole('link', { name: 'دروس الأسبوع' });
    await user.click(screen.getAllByRole('button', { name: P.create })[0] as HTMLElement);

    const dialog = within(await screen.findByRole('dialog', { name: P.create }));

    await user.type(dialog.getByLabelText(new RegExp(M.playlists.name)), 'دروس الأسبوع');
    await user.click(dialog.getByRole('button', { name: P.create }));

    expect(await screen.findByText(arCommon.errors.playlist_name_taken)).toBeInTheDocument();
    // The dialog stays open so that another name can be tried.
    expect(dialog.getByLabelText(new RegExp(M.playlists.name))).toHaveValue('دروس الأسبوع');
  });

  it('take an item from its page: tick a list, or make a new one that starts with it', async () => {
    mock.onGet('/content/c1').reply(200, ok(contentDetails('c1', 'تفسير سورة يس')));
    mock.onGet('/content/c1/related').reply(200, ok([]));
    mock.onPut('/me/playlists/p2/items/c1').reply(() => {
      lists = lists.map((list) => (list.id === 'p2' ? { ...list, contains: true, itemCount: 1 } : list));

      return [200, ok(lists.find((list) => list.id === 'p2'))];
    });
    mock.onPost('/me/playlists').reply((config) => {
      const created = playlist('p3', body<{ name: string }>(config).name, { contains: true, itemCount: 1 });

      lists = [created, ...lists];

      return [201, ok(created)];
    });
    finishApiMock(mock);
    const { user } = renderApp('/content/c1');

    await user.click(await screen.findByRole('button', { name: `${P.save}: تفسير سورة يس` }));

    const dialog = within(await screen.findByRole('dialog', { name: P.save }));
    const kids = await dialog.findByRole('checkbox', { name: new RegExp('للأطفال') });

    expect(kids).not.toBeChecked();
    expect((mock.history.get.find((request) => request.url === '/me/playlists')?.params as { contentItemId?: string }).contentItemId).toBe('c1');

    await user.click(kids);

    await waitFor(() => expect(dialog.getByRole('checkbox', { name: new RegExp('للأطفال') })).toBeChecked());
    expect(mock.history.put.some((request) => request.url === '/me/playlists/p2/items/c1')).toBe(true);
    expect(await screen.findByText(P.added.replace('{{name}}', 'للأطفال'))).toBeInTheDocument();

    await user.type(dialog.getByLabelText(P.newName), 'سورة يس');
    await user.click(dialog.getByRole('button', { name: P.createAndAdd }));

    expect(await dialog.findByRole('checkbox', { name: new RegExp('سورة يس') })).toBeChecked();
    expect(body(mock.history.post.find((request) => request.url === '/me/playlists'))).toEqual({ name: 'سورة يس', contentItemId: 'c1' });
    expect(dialog.getByRole('link', { name: P.manage })).toHaveAttribute('href', '/account/playlists');
  });
});

describe('playlists for a visitor', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('ask to sign in first and come back to the item', async () => {
    mock.onGet('/content/c1').reply(200, ok(contentDetails('c1', 'تفسير سورة يس')));
    mock.onGet('/content/c1/related').reply(200, ok([]));
    finishApiMock(mock);
    const { user, router } = renderApp('/content/c1');

    await user.click(await screen.findByRole('button', { name: `${P.save}: تفسير سورة يس` }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe(`?returnUrl=${encodeURIComponent('/content/c1')}`);
    expect(mock.history.get.some((request) => request.url === '/me/playlists')).toBe(false);
  });
});

describe('preferences of a member', () => {
  let mock: MockAdapter;
  let stored: MemberPreferences;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.member);
    stored = preferences({ recommendations: { languages: ['ar'], categoryIds: ['cat-tafsir'], useHistory: true }, maxLanguages: 2 });
    mock.onGet('/me/preferences').reply(() => [200, ok(stored)]);
    mock.onGet('/categories/content').reply(
      200,
      ok([
        { id: 'cat-tafsir', name: 'التفسير', nameAr: 'التفسير', nameEn: null, slug: 'tafsir', description: null, stationId: null, stationSlug: null, displayOrder: 1, isActive: true },
        { id: 'cat-seerah', name: 'السيرة', nameAr: 'السيرة', nameEn: null, slug: 'seerah', description: null, stationId: null, stationSlug: null, displayOrder: 2, isActive: true },
        { id: 'cat-station', name: 'برامج القناة', nameAr: 'برامج القناة', nameEn: null, slug: 'channel', description: null, stationId: 'station-2', stationSlug: 'quran-kareem', displayOrder: 3, isActive: true },
      ]),
    );
    mock.onGet('/countries').reply(200, ok([]));
  });

  afterEach(() => {
    mock.restore();
  });

  it('save what recommendations take into account: languages up to the limit, topics and the viewing history', async () => {
    mock.onPut('/me/preferences/recommendations').reply((config) => {
      stored = { ...stored, recommendations: body(config) };

      return [200, ok(stored)];
    });
    finishApiMock(mock);
    const { user } = renderApp('/account/preferences');

    const card = within(await screen.findByRole('region', { name: M.preferences.recommendations }));
    const languages = within(card.getByRole('group', { name: M.preferences.languages }));
    // The topics are the categories of the platform, which arrive with a request of their own.
    const topics = within(await card.findByRole('group', { name: M.preferences.topics }));

    expect(languages.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'true');
    expect(topics.getByRole('button', { name: 'التفسير' })).toHaveAttribute('aria-pressed', 'true');
    // A topic that belongs to one channel is not a topic of the whole platform.
    expect(topics.queryByRole('button', { name: 'برامج القناة' })).not.toBeInTheDocument();

    await user.click(languages.getByRole('button', { name: 'English' }));

    // Two languages are the most this member may choose: the others wait until one is given up.
    expect(languages.getByRole('button', { name: 'Français' })).toBeDisabled();

    await user.click(topics.getByRole('button', { name: 'السيرة' }));
    await user.click(card.getByRole('checkbox', { name: new RegExp(M.preferences.useHistory) }));
    await user.click(card.getByRole('button', { name: M.preferences.saveRecommendations }));

    await waitFor(() => expect(mock.history.put.some((request) => request.url === '/me/preferences/recommendations')).toBe(true));
    expect(body(mock.history.put.find((request) => request.url === '/me/preferences/recommendations'))).toEqual({
      languages: ['ar', 'en'],
      categoryIds: ['cat-tafsir', 'cat-seerah'],
      useHistory: false,
    });
    expect(await screen.findByText(arCommon.feedback.saved)).toBeInTheDocument();
  });

  it('save which notifications the member wants, and keep e-mail off where the platform has none', async () => {
    mock.onPut('/me/preferences/notifications').reply((config) => {
      stored = { ...stored, notifications: body(config) };

      return [200, ok(stored)];
    });
    finishApiMock(mock);
    const { user } = renderApp('/account/preferences');

    const card = within(await screen.findByRole('region', { name: M.preferences.notifications }));
    const allLive = card.getByRole('checkbox', { name: new RegExp(M.preferences.notify.allLive.label) });
    const email = card.getByRole('checkbox', { name: new RegExp(M.preferences.email.label) });

    expect(allLive).not.toBeChecked();
    expect(card.getByRole('checkbox', { name: new RegExp(M.preferences.notify.channels.label) })).toBeChecked();
    expect(email).toBeDisabled();
    expect(card.getByText(M.preferences.email.unavailable)).toBeInTheDocument();

    await user.click(allLive);
    await user.click(card.getByRole('checkbox', { name: new RegExp(M.preferences.notify.announcements.label) }));
    await user.click(card.getByRole('button', { name: M.preferences.saveNotifications }));

    await waitFor(() => expect(mock.history.put.some((request) => request.url === '/me/preferences/notifications')).toBe(true));
    expect(body(mock.history.put.find((request) => request.url === '/me/preferences/notifications'))).toEqual({
      channels: true,
      people: true,
      series: true,
      reminders: true,
      allLive: true,
      documentaries: false,
      announcements: false,
      applications: true,
      email: false,
    });
  });

  it('offer e-mail where the platform can send it', async () => {
    stored = preferences({ emailAvailable: true });
    finishApiMock(mock);
    renderApp('/account/preferences');

    const card = within(await screen.findByRole('region', { name: M.preferences.notifications }));

    expect(card.getByRole('checkbox', { name: new RegExp(M.preferences.email.label) })).toBeEnabled();
    expect(card.getByText(M.preferences.email.hint)).toBeInTheDocument();
  });
});
