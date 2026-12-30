import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import arMedia from '@/i18n/locales/ar/media.json';
import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { adminEpisode, adminPodcast, broadcast, episode, hub, podcast, podcastCategory } from '@/test/podcastApi';

const P = arMedia.podcasts;
const L = arMedia.live;
const A = arAdmin.podcasts;

/** The headings of the sections of the page itself, leaving out those of the footer. */
function headings(): string[] {
  return within(screen.getByRole('main'))
    .queryAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent ?? '');
}

describe('podcast section of the site', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('shows the sections that have something in them, and no others', async () => {
    mock.onGet('/podcast-hub').reply(200, ok(hub({ latestEpisodes: [episode('e1')], podcasts: [podcast('p1')], podcastCount: 1 })));
    finishApiMock(mock);
    renderApp('/podcasts');

    expect(await screen.findByRole('heading', { level: 2, name: P.latestEpisodes })).toBeInTheDocument();
    expect(headings()).toEqual([P.latestEpisodes, P.all]);
    expect(screen.getByRole('link', { name: 'حلقة e1' })).toHaveAttribute('href', '/episodes/episode-e1');
    expect(screen.getByRole('link', { name: 'برنامج p1' })).toHaveAttribute('href', '/podcasts/podcast-p1');
  });

  it('has every section when there is something for each', async () => {
    mock.onGet('/podcast-hub').reply(
      200,
      ok(
        hub({
          liveNow: [broadcast('b-live', { status: 'Live', title: 'درس مباشر' })],
          upcoming: [broadcast('b-next')],
          latestEpisodes: [episode('e1')],
          featuredPodcasts: [podcast('p1', { isFeatured: true })],
          featuredEpisodes: [episode('e2', { isFeatured: true })],
          popularEpisodes: [episode('e3', { playCount: 12 })],
          podcasts: [podcast('p1'), podcast('p2')],
          categories: [podcastCategory('cat-talks')],
          previousBroadcasts: [broadcast('b-old', { status: 'Ended' })],
          podcastCount: 2,
        }),
      ),
    );
    finishApiMock(mock);
    renderApp('/podcasts');

    expect(await screen.findByRole('heading', { level: 2, name: L.nowTitle })).toBeInTheDocument();
    expect(headings()).toEqual([L.nowTitle, L.upcomingTitle, P.latestEpisodes, P.featured, P.featuredEpisodes, P.popularEpisodes, P.all, P.categories, L.previousTitle]);
    expect(screen.getByRole('link', { name: 'درس مباشر' })).toHaveAttribute('href', '/live/broadcast-b-live');
    expect(screen.getByRole('link', { name: /حوارات/ })).toHaveAttribute('href', '/podcasts?category=talks');
  });

  it('says so when nothing was published yet', async () => {
    mock.onGet('/podcast-hub').reply(200, ok(hub()));
    finishApiMock(mock);
    renderApp('/podcasts');

    expect(await screen.findByText(P.empty)).toBeInTheDocument();
    expect(headings()).toEqual([]);
  });

  it('lists every podcast a page at a time', async () => {
    const first = Array.from({ length: 12 }, (_, index) => podcast(`p${index + 1}`));

    mock.onGet('/podcast-hub').reply(200, ok(hub({ podcasts: first, podcastCount: 14 })));
    mock.onGet('/podcasts').reply((config) => {
      const page = Number((config.params as { page?: number }).page ?? 1);

      return [200, ok(paged(page === 2 ? [podcast('p13'), podcast('p14')] : first, 14, page, 12))];
    });
    finishApiMock(mock);
    const { user } = renderApp('/podcasts');

    expect(await screen.findByRole('link', { name: 'برنامج p12' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'برنامج p13' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: arCommon.pagination.next }));

    expect(await screen.findByRole('link', { name: 'برنامج p13' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'برنامج p1' })).not.toBeInTheDocument();
    expect(mock.history.get.filter((request) => request.url === '/podcasts').map((request) => request.params)).toEqual([{ page: 2, pageSize: 12 }]);
  });

  it('searches the episodes and keeps the search in the address', async () => {
    mock.onGet('/podcast-hub').reply(200, ok(hub({ latestEpisodes: [episode('e1')], categories: [podcastCategory('cat-talks')] })));
    mock.onGet('/podcast-episodes').reply(200, ok(paged([episode('e7', { title: 'فضل العلم' })], 1, 1, 12)));
    finishApiMock(mock);
    const { router } = renderApp('/podcasts?q=العلم&type=Audio');

    expect(await screen.findByRole('heading', { level: 2, name: P.results })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'فضل العلم' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: P.latestEpisodes })).not.toBeInTheDocument();
    expect(mock.history.get.find((request) => request.url === '/podcast-episodes')?.params).toMatchObject({ search: 'العلم', mediaType: 'Audio', sort: 'Latest', page: 1 });
    expect(router.state.location.search).toContain('type=Audio');
  });

  it('shows an episode with its podcast and counts one play when it starts', async () => {
    const shown = episode('e1', { title: 'حلقة العلم', guests: 'الدكتور سالم' });

    mock.onGet('/podcast-episodes/episode-e1').reply(200, ok(shown));
    mock.onGet('/podcast-episodes').reply(200, ok(paged([shown, episode('e2')], 2, 1, 12)));
    mock.onPost('/podcast-episodes/e1/plays').reply(204);
    finishApiMock(mock);
    const { container } = renderApp('/episodes/episode-e1');

    expect(await screen.findByRole('heading', { level: 1, name: 'حلقة العلم' })).toBeInTheDocument();
    expect(screen.getByText('الدكتور سالم')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'برنامج p1' })[0]).toHaveAttribute('href', '/podcasts/podcast-p1');

    const audio = container.querySelector('audio') as HTMLAudioElement;

    expect(audio).toHaveAttribute('src', 'https://media.example.test/e1.mp3');
    fireEvent.play(audio);
    fireEvent.pause(audio);
    fireEvent.play(audio);

    await waitFor(() => expect(mock.history.post.filter((request) => request.url === '/podcast-episodes/e1/plays')).toHaveLength(1));
  });

  it('plays a video episode in the video player', async () => {
    mock.onGet('/podcast-episodes/episode-v1').reply(200, ok(episode('v1', { mediaType: 'Video', mediaUrl: 'https://media.example.test/v1.mp4', sourceBroadcastId: 'b1' })));
    mock.onGet('/podcast-episodes').reply(200, ok(paged([], 0, 1, 12)));
    finishApiMock(mock);
    const { container } = renderApp('/episodes/episode-v1');

    expect(await screen.findByRole('heading', { level: 1, name: 'حلقة v1' })).toBeInTheDocument();
    expect(container.querySelector('video')).toHaveAttribute('src', 'https://media.example.test/v1.mp4');
    expect(container.querySelector('audio')).toBeNull();
    expect(screen.getAllByText(P.fromBroadcast).length).toBeGreaterThan(0);
  });

  it('answers an episode that is not public with the page for things that do not exist', async () => {
    finishApiMock(mock);
    renderApp('/episodes/draft');

    expect(await screen.findByText(arCommon.pages.notFoundTitle)).toBeInTheDocument();
  });
});

describe('podcasts of the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/admin/podcast-categories').reply(200, ok([podcastCategory('cat-talks')]));
  });

  afterEach(() => {
    mock.restore();
  });

  it('is a section of the dashboard for people who may manage podcasts', async () => {
    mock.onGet('/admin/podcasts').reply(200, ok(paged([adminPodcast('p1'), adminPodcast('p2', { status: 'Draft', publishedAt: null })])));
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/podcasts');

    expect(await screen.findByRole('heading', { level: 1, name: arAdmin.nav.podcasts })).toBeInTheDocument();
    const sidebar = screen.getAllByRole('navigation', { name: 'أقسام لوحة التحكم' })[0] as HTMLElement;

    expect(within(sidebar).getByRole('link', { name: arAdmin.nav.podcasts })).toHaveAttribute('aria-current', 'page');
    expect(within(sidebar).getByRole('link', { name: arAdmin.nav.podcastCategories })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'برنامج p2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: A.add })).toBeInTheDocument();
  });

  it('only shows the podcasts to someone who may not change them', async () => {
    const viewer = { ...users.superAdmin, roles: ['Viewer'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.podcastsView] };

    mock.onGet('/admin/podcasts').reply(200, ok(paged([adminPodcast('p1')])));
    signInAs(mock, viewer);
    finishApiMock(mock);
    renderApp('/admin/podcasts');

    expect(await screen.findByRole('link', { name: 'برنامج p1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: A.add })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: new RegExp(`^${arCommon.actions.delete}`) })).not.toBeInTheDocument();
  });

  it('is closed to someone without the permission, whatever the address', async () => {
    signInAs(mock, users.stationViewer);
    finishApiMock(mock);
    renderApp('/admin/podcasts');

    expect(await screen.findByText(arCommon.pages.forbiddenTitle)).toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/admin/podcasts')).toBe(false);
  });

  it('creates a podcast with its category', async () => {
    mock.onGet('/admin/podcasts').reply(200, ok(paged([])));
    mock.onPost('/admin/podcasts').reply(201, ok(adminPodcast('p9', { title: 'مجالس العلم', status: 'Draft' })));
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/podcasts');

    await user.click(await screen.findByRole('button', { name: A.add }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: arCommon.actions.save }));
    expect(await within(dialog).findByText(arCommon.validation.required)).toBeInTheDocument();
    expect(mock.history.post.some((request) => request.url === '/admin/podcasts')).toBe(false);

    await user.type(within(dialog).getAllByLabelText(new RegExp(`^${arCommon.fields.title}`))[0] as HTMLElement, 'مجالس العلم');
    await user.selectOptions(within(dialog).getByLabelText(arCommon.fields.category), 'cat-talks');
    await user.type(within(dialog).getByLabelText(A.hosts), 'أحمد، خالد');
    await user.click(within(dialog).getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(mock.history.post.some((request) => request.url === '/admin/podcasts')).toBe(true));
    expect(JSON.parse(mock.history.post.find((request) => request.url === '/admin/podcasts')?.data as string)).toMatchObject({
      titleAr: 'مجالس العلم',
      categoryId: 'cat-talks',
      hosts: 'أحمد، خالد',
      coverImageUrl: null,
      translations: [],
    });
  });

  it('publishes, schedules and reorders the episodes of a podcast', async () => {
    const episodes = [
      adminEpisode('e1', { title: 'الحلقة الأولى', status: 'Draft', isPublic: false, publishAt: null, displayOrder: 1 }),
      adminEpisode('e2', { title: 'الحلقة الثانية', displayOrder: 2 }),
    ];

    mock.onGet('/admin/podcasts/p1').reply(200, ok(adminPodcast('p1')));
    mock.onGet('/admin/podcast-episodes').reply(200, ok(paged(episodes, 2, 1, 100)));
    mock.onPost('/admin/podcast-episodes/e1/publish').reply(200, ok(episodes[0]));
    mock.onPut('/admin/podcasts/p1/episodes/order').reply(204);
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/podcasts/p1');

    const row = (await screen.findByRole('link', { name: 'الحلقة الأولى' }).catch(() => screen.findByText('الحلقة الأولى'))).closest('tr') as HTMLElement;

    expect(within(row).getByText(arCommon.enums.contentStatus.Draft)).toBeInTheDocument();
    expect(mock.history.get.find((request) => request.url === '/admin/podcast-episodes')?.params).toMatchObject({ podcastId: 'p1', sort: 'Order' });

    await user.click(within(row).getByRole('button', { name: new RegExp(`^${arAdmin.content.workflowTitle}`) }));
    await user.click(await screen.findByRole('menuitem', { name: A.episodes.publishNow }));
    await waitFor(() => expect(mock.history.post.some((request) => request.url === '/admin/podcast-episodes/e1/publish')).toBe(true));
    expect(JSON.parse(mock.history.post.find((request) => request.url === '/admin/podcast-episodes/e1/publish')?.data as string)).toEqual({ publishAt: null });

    await user.click(within(row).getByRole('button', { name: new RegExp(`^${arAdmin.content.workflowTitle}`) }));
    await user.click(await screen.findByRole('menuitem', { name: A.episodes.scheduleAction }));
    const dialog = await screen.findByRole('dialog', { name: A.episodes.scheduleTitle });

    fireEvent.change(within(dialog).getByLabelText(new RegExp(`^${A.episodes.publishAt}`)), { target: { value: '2031-05-01T09:30' } });
    await user.click(within(dialog).getByRole('button', { name: A.episodes.schedule }));
    await waitFor(() => expect(mock.history.post.filter((request) => request.url === '/admin/podcast-episodes/e1/publish')).toHaveLength(2));
    expect(JSON.parse(mock.history.post.filter((request) => request.url === '/admin/podcast-episodes/e1/publish')[1]?.data as string).publishAt).toBe(new Date('2031-05-01T09:30').toISOString());

    await user.click(within(row).getByRole('button', { name: new RegExp(`^${arAdmin.stations.moveDown}`) }));
    await waitFor(() => expect(mock.history.put.some((request) => request.url === '/admin/podcasts/p1/episodes/order')).toBe(true));
    expect(JSON.parse(mock.history.put.find((request) => request.url === '/admin/podcasts/p1/episodes/order')?.data as string)).toEqual({ ids: ['e2', 'e1'] });
  });
});
