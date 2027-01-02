import { renderHook, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import arMember from '@/i18n/locales/ar/member.json';
import { PERMISSIONS } from '@/modules/authentication';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { notification, notificationStatus } from '@/test/discoveryApi';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { broadcast, liveState } from '@/test/podcastApi';
import { contentDetails } from '@/test/seriesApi';

import type { MemberNotification } from './types/notification.types';

const N = arCommon.notifications;
const M = arMember.notifications;
const A = arAdmin.notifications;
const BELL = new RegExp(`^${arCommon.a11y.notifications}`);

function body<T>(request: { data?: unknown } | undefined): T {
  return JSON.parse(String(request?.data ?? '{}')) as T;
}

describe('notifications of a member', () => {
  let mock: MockAdapter;
  let entries: MemberNotification[];

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.member);
    entries = [
      notification('n1', { kind: 'NewEpisode', subject: 'الحلقة العاشرة', detail: 'قصص الأنبياء', link: '/content/episode-10' }),
      notification('n2', { kind: 'Announcement', subject: 'صيانة مجدولة', detail: 'يتوقف الموقع ساعة واحدة فجر الجمعة.', link: null }),
      notification('n3', { kind: 'ApplicationUpdate', subject: 'Approved', detail: 'أهلاً بك ممثلاً لنا.', link: '/representatives/apply', isRead: true }),
      notification('n4', { kind: 'LiveStarted', subject: 'خطبة الجمعة', detail: null, link: '/live/friday' }),
    ];
    mock.onGet('/me/notifications/summary').reply(() => [200, ok({ unread: entries.filter((entry) => !entry.isRead).length, latest: entries })]);
    mock.onGet('/me/notifications').reply((config) => {
      const unread = (config.params as { unread?: boolean } | undefined)?.unread === true;

      return [200, ok(paged(entries.filter((entry) => !unread || !entry.isRead)))];
    });
    mock.onPost(/\/me\/notifications\/(n\d)\/read$/).reply((config) => {
      const id = /\/(n\d)\/read$/.exec(config.url ?? '')?.[1];

      entries = entries.map((entry) => (entry.id === id ? { ...entry, isRead: true } : entry));

      return [204];
    });
    mock.onPost('/me/notifications/read-all').reply(() => {
      const unread = entries.filter((entry) => !entry.isRead).length;

      entries = entries.map((entry) => ({ ...entry, isRead: true }));

      return [200, ok(unread)];
    });
    mock.onDelete('/me/notifications/read').reply(() => {
      const removed = entries.filter((entry) => entry.isRead).length;

      entries = entries.filter((entry) => !entry.isRead);

      return [200, ok(removed)];
    });
    mock.onDelete(/\/me\/notifications\/n\d$/).reply((config) => {
      entries = entries.filter((entry) => !(config.url ?? '').endsWith(`/${entry.id}`));

      return [204];
    });
    mock.onGet('/content/episode-10').reply(200, ok(contentDetails('episode-10', 'الحلقة العاشرة')));
    mock.onGet('/content/episode-10/related').reply(200, ok([]));
    mock.onGet('/categories/content').reply(200, ok([]));
    mock.onGet('/content').reply(200, ok(paged([])));
  });

  afterEach(() => {
    mock.restore();
  });

  it('are counted on the bell, which lists the latest and marks the one that is opened as read', async () => {
    finishApiMock(mock);
    const { user, router } = renderApp('/discover');

    const bell = await screen.findByRole('button', { name: `${arCommon.a11y.notifications}: 3` });

    expect(bell).toHaveAttribute('aria-expanded', 'false');
    await user.click(bell);

    const panel = within(screen.getByRole('region', { name: arCommon.a11y.notifications }));

    expect(panel.getByText(`${N.kinds.NewEpisode} · قصص الأنبياء`)).toBeInTheDocument();
    expect(panel.getByText(N.application.Approved)).toBeInTheDocument();
    expect(panel.getByText('يتوقف الموقع ساعة واحدة فجر الجمعة.')).toBeInTheDocument();
    expect(panel.getByRole('link', { name: N.viewAll })).toHaveAttribute('href', '/account/notifications');
    // An announcement that leads nowhere is text, not a link.
    expect(panel.queryByRole('link', { name: 'صيانة مجدولة' })).not.toBeInTheDocument();

    await user.click(panel.getByRole('link', { name: 'الحلقة العاشرة' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/content/episode-10'));
    expect(mock.history.post.some((request) => request.url === '/me/notifications/n1/read')).toBe(true);
    // The panel closes with the page it was opened on, and the number follows at once.
    await waitFor(() => expect(screen.getByRole('button', { name: `${arCommon.a11y.notifications}: 2` })).toHaveAttribute('aria-expanded', 'false'));
  });

  it('can all be marked as read from the bell, which closes on Escape', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await user.click(await screen.findByRole('button', { name: `${arCommon.a11y.notifications}: 3` }));
    await user.click(within(screen.getByRole('region', { name: arCommon.a11y.notifications })).getByRole('button', { name: N.markAllRead }));

    expect(await screen.findByRole('button', { name: `${arCommon.a11y.notifications}: 0` })).toBeInTheDocument();
    expect(mock.history.post.some((request) => request.url === '/me/notifications/read-all')).toBe(true);
    expect(screen.queryByRole('button', { name: N.markAllRead })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('region', { name: arCommon.a11y.notifications })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: BELL })).toHaveFocus();
  });

  it('have a page of their own: unread only, mark as read, delete one and clear what was read', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/account/notifications');

    const list = within(await screen.findByRole('list', { name: M.title }));

    expect(list.getAllByRole('listitem')).toHaveLength(4);
    expect(list.getByText(N.kinds.LiveStarted)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: M.tabs.unread }));

    await waitFor(() => expect(within(screen.getByRole('list', { name: M.title })).getAllByRole('listitem')).toHaveLength(3));
    expect(mock.history.get.some((request) => request.url === '/me/notifications' && (request.params as { unread?: boolean }).unread === true)).toBe(true);

    await user.click(screen.getByRole('button', { name: `${M.markRead}: خطبة الجمعة` }));

    await waitFor(() => expect(within(screen.getByRole('list', { name: M.title })).getAllByRole('listitem')).toHaveLength(2));

    await user.click(screen.getByRole('tab', { name: M.tabs.all }));
    await user.click(await screen.findByRole('button', { name: `${arCommon.actions.delete}: صيانة مجدولة` }));

    await waitFor(() => expect(screen.queryByText('صيانة مجدولة')).not.toBeInTheDocument());
    expect(mock.history.delete.some((request) => request.url === '/me/notifications/n2')).toBe(true);

    await user.click(screen.getByRole('button', { name: M.deleteRead }));
    await user.click(within(await screen.findByRole('dialog', { name: M.deleteRead })).getByRole('button', { name: M.deleteRead }));

    await waitFor(() => expect(within(screen.getByRole('list', { name: M.title })).getAllByRole('listitem')).toHaveLength(1));
    expect(within(screen.getByRole('list', { name: M.title })).getByText('الحلقة العاشرة')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: M.settings })).toHaveAttribute('href', '/account/preferences');
  });

  it('say so when there are none', async () => {
    entries = [];
    finishApiMock(mock);
    renderApp('/account/notifications');

    expect(await screen.findByText(N.empty)).toBeInTheDocument();
    expect(screen.getByText(M.emptyHint)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: N.markAllRead })).not.toBeInTheDocument();
  });
});

describe('notifications for a visitor', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/categories/content').reply(200, ok([]));
    mock.onGet('/content').reply(200, ok(paged([])));
  });

  afterEach(() => {
    mock.restore();
  });

  it('do not exist: no bell is shown and nothing is asked for', async () => {
    finishApiMock(mock);
    const { router } = renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    expect(screen.queryByRole('button', { name: BELL })).not.toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/me/notifications/summary')).toBe(false);

    await router.navigate('/account/notifications');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});

describe('a reminder for a broadcast that has not started', () => {
  let mock: MockAdapter;
  const upcoming = broadcast('b1', { title: 'درس الأحد' });

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet(`/live-broadcasts/${upcoming.slug}`).reply(200, ok(upcoming));
    mock.onGet(`/live-broadcasts/${upcoming.id}/state`).reply(200, ok(liveState(upcoming)));
  });

  afterEach(() => {
    mock.restore();
  });

  it('is set and removed by a member', async () => {
    let reminders: string[] = [];

    signInAs(mock, users.member);
    mock.onGet('/me/reminders').reply(() => [200, ok(reminders)]);
    mock.onPut('/me/reminders/b1').reply(() => {
      reminders = ['b1'];

      return [200, ok({ broadcastId: 'b1', isSet: true })];
    });
    mock.onDelete('/me/reminders/b1').reply(() => {
      reminders = [];

      return [200, ok({ broadcastId: 'b1', isSet: false })];
    });
    finishApiMock(mock);
    const { user } = renderApp('/live/broadcast-b1');

    const remind = await screen.findByRole('button', { name: `${N.remind}: درس الأحد` });

    expect(remind).toHaveAttribute('aria-pressed', 'false');
    await user.click(remind);

    const set = await screen.findByRole('button', { name: `${N.removeReminder}: درس الأحد` });

    expect(set).toHaveAttribute('aria-pressed', 'true');
    expect(set).toHaveTextContent(N.reminderOn);
    expect(await screen.findByText(N.reminderSet)).toBeInTheDocument();

    await user.click(set);

    expect(await screen.findByRole('button', { name: `${N.remind}: درس الأحد` })).toHaveAttribute('aria-pressed', 'false');
    expect(mock.history.delete.some((request) => request.url === '/me/reminders/b1')).toBe(true);
  });

  it('says why when the broadcast has started in the meantime', async () => {
    signInAs(mock, users.member);
    mock.onPut('/me/reminders/b1').reply(409, fail('broadcast_not_upcoming', 'The broadcast has already started.'));
    finishApiMock(mock);
    const { user } = renderApp('/live/broadcast-b1');

    await user.click(await screen.findByRole('button', { name: `${N.remind}: درس الأحد` }));

    expect(await screen.findByText(arCommon.errors.broadcast_not_upcoming)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `${N.remind}: درس الأحد` })).toHaveAttribute('aria-pressed', 'false');
  });

  it('asks a visitor to sign in first', async () => {
    finishApiMock(mock);
    const { user, router } = renderApp('/live/broadcast-b1');

    await user.click(await screen.findByRole('button', { name: `${N.remind}: درس الأحد` }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(mock.history.put).toHaveLength(0);
  });

  it('is not offered once the broadcast is on air', async () => {
    const live = broadcast('b2', { title: 'بث الآن', status: 'Live', source: 'External', provider: 'YouTube', externalUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' });

    mock.onGet(`/live-broadcasts/${live.slug}`).reply(200, ok(live));
    mock.onGet(`/live-broadcasts/${live.id}/state`).reply(200, ok(liveState(live)));
    finishApiMock(mock);
    renderApp('/live/broadcast-b2');

    await screen.findByRole('heading', { level: 1, name: 'بث الآن' });
    expect(screen.queryByRole('button', { name: new RegExp(N.remind) })).not.toBeInTheDocument();
  });
});

describe('announcements to every member', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('are sent from the dashboard with a title, a text and a page of this site', async () => {
    let sent = 0;

    signInAs(mock, users.superAdmin);
    mock.onGet('/admin/notifications/status').reply(() => [
      200,
      ok(
        notificationStatus({
          sentLastDay: 14,
          announcements: sent ? [{ jobId: 'job-1', title: 'بث خاص الليلة', body: 'نلتقي بعد العشاء.', link: '/live', createdAt: '2026-12-30T18:00:00Z', status: 'Queued', recipients: 120 }] : [],
        }),
      ),
    ]);
    mock.onPost('/admin/notifications/announcements').reply(() => {
      sent += 1;

      return [202, ok({ jobId: 'job-1', recipients: 120 })];
    });
    finishApiMock(mock);
    const { user } = renderApp('/admin/notifications');

    expect(await screen.findByText(A.historyEmpty)).toBeInTheDocument();
    expect(screen.getByText(A.workerOn)).toBeInTheDocument();
    expect(screen.getByText(A.emailOff)).toBeInTheDocument();

    await user.type(screen.getByLabelText(new RegExp(A.announcementTitle)), 'بث خاص الليلة');
    await user.type(screen.getByLabelText(A.announcementBody), 'نلتقي بعد العشاء.');
    await user.type(screen.getByLabelText(A.announcementLink), 'https://example.org');
    await user.click(screen.getByRole('button', { name: A.send }));

    expect(await screen.findByText(A.linkInvalid)).toBeInTheDocument();
    expect(mock.history.post.some((request) => request.url === '/admin/notifications/announcements')).toBe(false);

    await user.clear(screen.getByLabelText(A.announcementLink));
    await user.type(screen.getByLabelText(A.announcementLink), '/live');
    await user.click(screen.getByRole('button', { name: A.send }));

    expect(await screen.findByText(A.queued.replace('{{formatted}}', '120'))).toBeInTheDocument();
    expect(body(mock.history.post.find((request) => request.url === '/admin/notifications/announcements'))).toEqual({ title: 'بث خاص الليلة', body: 'نلتقي بعد العشاء.', link: '/live' });
    expect(await screen.findByText(A.jobStatus.Queued)).toBeInTheDocument();
    expect(screen.getByLabelText(new RegExp(A.announcementTitle))).toHaveValue('');
  });

  it('warn when the worker that delivers them is switched off', async () => {
    signInAs(mock, users.superAdmin);
    mock.onGet('/admin/notifications/status').reply(200, ok(notificationStatus({ workerEnabled: false })));
    finishApiMock(mock);
    renderApp('/admin/notifications');

    expect(await screen.findByText(A.workerOffWarning)).toBeInTheDocument();
    expect(screen.getByText(A.workerOff)).toBeInTheDocument();
  });

  it('are closed to staff who may not send them', async () => {
    signInAs(mock, { ...users.stationViewer, permissions: [PERMISSIONS.dashboardView, PERMISSIONS.contentView] });
    finishApiMock(mock);
    renderApp('/admin/notifications');

    expect(await screen.findByText(arCommon.pages.forbiddenTitle)).toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url === '/admin/notifications/status')).toBe(false);
  });
});

describe('how long ago something happened', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is said in words for a week and as a date after that', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'));

    const { result } = renderHook(() => useFormatters());
    const ago = result.current.ago;

    expect(ago('2026-12-30T11:59:40Z')).toBe(new Intl.RelativeTimeFormat('ar-u-nu-latn-ca-gregory', { numeric: 'auto' }).format(0, 'second'));
    expect(ago('2026-12-30T11:15:00Z')).toBe(new Intl.RelativeTimeFormat('ar-u-nu-latn-ca-gregory', { numeric: 'auto' }).format(-45, 'minute'));
    expect(ago('2026-12-30T07:00:00Z')).toBe(new Intl.RelativeTimeFormat('ar-u-nu-latn-ca-gregory', { numeric: 'auto' }).format(-5, 'hour'));
    expect(ago('2026-12-27T12:00:00Z')).toBe(new Intl.RelativeTimeFormat('ar-u-nu-latn-ca-gregory', { numeric: 'auto' }).format(-3, 'day'));
    expect(ago('2026-12-01T12:00:00Z')).toBe(result.current.date('2026-12-01T12:00:00Z'));
    // A clock that runs ahead of the server does not turn "now" into the future.
    expect(ago('2026-12-30T12:02:00Z')).toBe(ago('2026-12-30T12:00:00Z'));
    expect(ago(null)).toBe('');
    expect(ago('not a date')).toBe('');
  });
});
