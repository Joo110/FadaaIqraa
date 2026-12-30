import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import arMedia from '@/i18n/locales/ar/media.json';
import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { adminBroadcast, adminPodcast, broadcast, liveState, podcastCategory } from '@/test/podcastApi';

import type { LiveBroadcast } from './types/live.types';

const L = arMedia.live;
const A = arAdmin.live;
const S = arAdmin.studio;

function showBroadcast(mock: MockAdapter, shown: LiveBroadcast, hasSignal = false): void {
  mock.onGet(`/live-broadcasts/${shown.slug}`).reply(200, ok(shown));
  mock.onGet(`/live-broadcasts/${shown.id}/state`).reply(200, ok(liveState(shown, { hasSignal })));
}

describe('watch page of a broadcast', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('says when a scheduled broadcast starts and shows no player', async () => {
    showBroadcast(mock, broadcast('b1', { title: 'درس الأحد' }));
    finishApiMock(mock);
    const { container } = renderApp('/live/broadcast-b1');

    expect(await screen.findByRole('heading', { level: 1, name: 'درس الأحد' })).toBeInTheDocument();
    expect(screen.getByText(L.scheduledTitle)).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(`^${arCommon.fields.startsAt}`)).length).toBeGreaterThan(0);
    expect(container.querySelector('video, iframe')).toBeNull();
  });

  it('waits for the picture of a camera broadcast that has no signal yet, and asks the API how it stands', async () => {
    showBroadcast(mock, broadcast('b1', { status: 'Live', startedAt: '2026-12-29T10:00:00Z', streamPath: '/live/b1/index.m3u8' }));
    finishApiMock(mock);
    const { container } = renderApp('/live/broadcast-b1');

    expect(await screen.findByText(L.waitingTitle)).toBeInTheDocument();
    expect(container.querySelector('video')).toBeNull();
    await waitFor(() => expect(mock.history.get.some((request) => request.url === '/live-broadcasts/b1/state')).toBe(true));
    expect((mock.history.get.find((request) => request.url === '/live-broadcasts/b1/state')?.params as { v?: string }).v).toMatch(/\S{8,}/);
  });

  it('shows an external stream of YouTube in its own frame, without cookies', async () => {
    showBroadcast(mock, broadcast('b2', { source: 'External', status: 'Live', provider: 'YouTube', externalUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }));
    finishApiMock(mock);
    const { container } = renderApp('/live/broadcast-b2');

    await screen.findByRole('heading', { level: 1, name: 'بث b2' });
    await waitFor(() => expect(container.querySelector('iframe')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?playsinline=1'));

    const frame = container.querySelector('iframe') as HTMLIFrameElement;

    // YouTube refuses to play in a frame that hides where it is shown ("error 153"): the page says its origin.
    expect(frame).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    expect(frame.getAttribute('allow')).toContain('autoplay');
    expect(frame.getAttribute('allow')).toContain('fullscreen');
    expect(frame).toHaveAttribute('allowfullscreen');
    expect(frame).toHaveAttribute('title', 'بث b2');
  });

  it('shows an unlisted Vimeo event with the private part of its address, in the frame of Vimeo', async () => {
    showBroadcast(mock, broadcast('b7', { source: 'External', status: 'Live', provider: 'Vimeo', externalUrl: 'https://vimeo.com/event/4123456/abcdef0123' }));
    finishApiMock(mock);
    const { container } = renderApp('/live/broadcast-b7');

    await screen.findByRole('heading', { level: 1, name: 'بث b7' });
    await waitFor(() => expect(container.querySelector('iframe')).toHaveAttribute('src', 'https://vimeo.com/event/4123456/embed/abcdef0123'));
    expect(container.querySelector('video')).toBeNull();
  });

  it('plays an external media file in the player of the platform', async () => {
    showBroadcast(mock, broadcast('b3', { source: 'External', status: 'Live', provider: 'File', externalUrl: 'https://cdn.example.test/friday.mp4' }));
    finishApiMock(mock);
    const { container } = renderApp('/live/broadcast-b3');

    await screen.findByRole('heading', { level: 1, name: 'بث b3' });
    await waitFor(() => expect(container.querySelector('video')).toHaveAttribute('src', 'https://cdn.example.test/friday.mp4'));
    expect(screen.getAllByText(L.badge).length).toBeGreaterThan(0);
  });

  it('does not give away the address of an external stream before it starts', async () => {
    showBroadcast(mock, broadcast('b4', { source: 'External', provider: 'Hls', externalUrl: null }));
    finishApiMock(mock);
    const { container } = renderApp('/live/broadcast-b4');

    expect(await screen.findByText(L.scheduledTitle)).toBeInTheDocument();
    expect(container.querySelector('video, iframe')).toBeNull();
  });

  it('offers the recording and its podcast episode once the broadcast is over', async () => {
    showBroadcast(
      mock,
      broadcast('b5', {
        status: 'Ended',
        endedAt: '2026-12-29T11:00:00Z',
        recordingUrl: 'https://media.example.test/live/abc/index-36.m3u8',
        recordingDurationSeconds: 3725,
        episodeSlug: 'friday-talk',
      }),
    );
    finishApiMock(mock);
    renderApp('/live/broadcast-b5');

    expect(await screen.findByRole('heading', { name: L.recordingTitle })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: L.openEpisode })).toHaveAttribute('href', '/episodes/friday-talk');
    expect(screen.getByText('1:02:05')).toBeInTheDocument();
  });

  it('says that a broadcast without a recording is over', async () => {
    showBroadcast(mock, broadcast('b6', { status: 'Ended', endedAt: '2026-12-29T11:00:00Z' }));
    finishApiMock(mock);
    renderApp('/live/broadcast-b6');

    expect(await screen.findByText(L.endedTitle)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: L.recordingTitle })).not.toBeInTheDocument();
  });
});

describe('live broadcasts of the dashboard', () => {
  let mock: MockAdapter;
  const camera = adminBroadcast('b1', { title: 'درس الأحد', isPublished: false });
  const external = adminBroadcast('b2', { title: 'بث الحرم', source: 'External', provider: 'Hls', externalUrl: 'https://cdn.example.test/live/index.m3u8' });

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/admin/podcast-categories').reply(200, ok([podcastCategory('cat-talks')]));
    mock.onGet('/admin/live-broadcasts').reply(200, ok(paged([camera, external])));
  });

  afterEach(() => {
    mock.restore();
  });

  it('opens the studio for camera broadcasts and sets external ones on air from the list', async () => {
    mock.onPut('/admin/live-broadcasts/b2/status').reply(200, ok({ ...external, status: 'Live' }));
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/live');

    const cameraRow = (await screen.findByText('درس الأحد')).closest('tr') as HTMLElement;
    const externalRow = screen.getByText('بث الحرم').closest('tr') as HTMLElement;

    expect(within(cameraRow).getByRole('link', { name: A.openStudio })).toHaveAttribute('href', '/admin/live/b1/studio');
    expect(within(externalRow).queryByRole('link', { name: A.openStudio })).not.toBeInTheDocument();
    expect(within(externalRow).getByText('HLS')).toBeInTheDocument();

    await user.click(within(cameraRow).getByRole('button', { name: new RegExp(`^${arAdmin.content.workflowTitle}`) }));
    expect(screen.queryByRole('menuitem', { name: A.setLive })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(within(externalRow).getByRole('button', { name: new RegExp(`^${arAdmin.content.workflowTitle}`) }));
    await user.click(await screen.findByRole('menuitem', { name: A.setLive }));

    await waitFor(() => expect(mock.history.put.some((request) => request.url === '/admin/live-broadcasts/b2/status')).toBe(true));
    expect(JSON.parse(mock.history.put[0]?.data as string)).toEqual({ status: 'Live' });
  });

  it('keeps the studio from someone who may manage broadcasts but not send them', async () => {
    const manager = { ...users.superAdmin, roles: ['Editor'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.liveView, PERMISSIONS.liveManage] };

    signInAs(mock, manager);
    finishApiMock(mock);
    const { router } = renderApp('/admin/live');

    const cameraRow = (await screen.findByText('درس الأحد')).closest('tr') as HTMLElement;

    expect(within(cameraRow).queryByRole('link', { name: A.openStudio })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: A.add })).toBeInTheDocument();

    await router.navigate('/admin/live/b1/studio');

    expect(await screen.findByText(arCommon.pages.forbiddenTitle)).toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/admin/live-broadcasts/b1')).toBe(false);
  });

  it('refuses an address it cannot show and saves an external stream it recognises', async () => {
    mock.onPost('/admin/live-broadcasts').reply(201, ok(external));
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/live');

    await user.click(await screen.findByRole('button', { name: A.add }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getAllByLabelText(new RegExp(`^${arCommon.fields.title}`))[0] as HTMLElement, 'بث الحرم');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: A.source }), 'External');
    await user.type(within(dialog).getByLabelText(new RegExp(`^${A.externalUrl}`)), 'https://example.org/watch-us');
    await user.click(within(dialog).getByRole('button', { name: arCommon.actions.save }));

    expect(await within(dialog).findByText(arCommon.validation.streamUrl)).toBeInTheDocument();
    expect(mock.history.post.some((request) => request.url === '/admin/live-broadcasts')).toBe(false);

    await user.clear(within(dialog).getByLabelText(new RegExp(`^${A.externalUrl}`)));
    await user.type(within(dialog).getByLabelText(new RegExp(`^${A.externalUrl}`)), 'https://cdn.example.test/live/index.m3u8');
    await user.click(within(dialog).getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(mock.history.post.some((request) => request.url === '/admin/live-broadcasts')).toBe(true));
    expect(JSON.parse(mock.history.post.find((request) => request.url === '/admin/live-broadcasts')?.data as string)).toMatchObject({
      titleAr: 'بث الحرم',
      source: 'External',
      externalUrl: 'https://cdn.example.test/live/index.m3u8',
    });
  });

  it('tells a browser that cannot record MP4 that it cannot broadcast, instead of offering buttons that fail', async () => {
    mock.onGet('/admin/live-broadcasts/b1').reply(200, ok(camera));
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/live/b1/studio');

    expect(await screen.findByText(S.unsupportedTitle)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: S.goLive })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: S.enable })).not.toBeInTheDocument();
  });

  it('says that the camera needs a secure address when the dashboard was opened without https', async () => {
    const secure = Object.getOwnPropertyDescriptor(window, 'isSecureContext');
    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: false });

    try {
      mock.onGet('/admin/live-broadcasts/b1').reply(200, ok(camera));
      signInAs(mock, users.superAdmin);
      finishApiMock(mock);
      renderApp('/admin/live/b1/studio');

      expect(await screen.findByText(S.insecure)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: S.goLive })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: S.enable })).not.toBeInTheDocument();
    } finally {
      if (secure) {
        Object.defineProperty(window, 'isSecureContext', secure);
      } else {
        Reflect.deleteProperty(window, 'isSecureContext');
      }
    }
  });

  it('has no studio for a broadcast that shows an external source', async () => {
    mock.onGet('/admin/live-broadcasts/b2').reply(200, ok(external));
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/live/b2/studio');

    expect(await screen.findByText(S.externalNotice)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: S.goLive })).not.toBeInTheDocument();
  });

  it('turns the recording of a finished broadcast into an episode of a podcast', async () => {
    const ended = adminBroadcast('b3', { title: 'لقاء الجمعة', status: 'Ended', recordingUrl: 'https://media.example.test/live/abc/index-9.m3u8', recordingDurationSeconds: 600 });

    mock.onGet('/admin/live-broadcasts/b3').reply(200, ok(ended));
    mock.onGet('/admin/podcasts').reply(200, ok(paged([adminPodcast('p1', { title: 'مجالس العلم' })])));
    mock.onPost('/admin/live-broadcasts/b3/episode').reply(201, ok({ id: 'e9', podcastId: 'p1' }));
    mock.onGet('/admin/podcasts/p1').reply(200, ok(adminPodcast('p1', { title: 'مجالس العلم' })));
    mock.onGet('/admin/podcast-episodes').reply(200, ok(paged([], 0, 1, 100)));
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/live/b3/studio');

    await user.click(await screen.findByRole('button', { name: A.convert }));
    const dialog = await screen.findByRole('dialog', { name: A.convert });

    await user.selectOptions(await within(dialog).findByRole('combobox'), 'p1');
    await user.click(within(dialog).getByRole('button', { name: A.convert }));

    await waitFor(() => expect(mock.history.post.some((request) => request.url === '/admin/live-broadcasts/b3/episode')).toBe(true));
    expect(JSON.parse(mock.history.post.find((request) => request.url === '/admin/live-broadcasts/b3/episode')?.data as string)).toEqual({ podcastId: 'p1' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/podcasts/p1'));
  });
});
