import { act, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import arCommon from '@/i18n/locales/ar/common.json';
import arMedia from '@/i18n/locales/ar/media.json';
import { findLanguage } from '@/i18n/languages';
import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { broadcast } from '@/test/podcastApi';

import type { LiveChatEvent, LiveChatState, LiveComment } from './chat.types';
import type { ChatConnectionHandlers } from './chatConnection';
import { chatReducer, EMPTY_COMMENTS, MAX_COMMENTS_IN_VIEW } from './chatStore';

const C = arMedia.chat;
const ID = 'b1';
const BASE = `/live-broadcasts/${ID}/chat`;

/** The push channel of the page under test: what it was opened with, and whether it was closed. */
const channel = vi.hoisted(() => ({ handlers: null as ChatConnectionHandlers | null, stopped: 0, opened: [] as string[] }));

vi.mock('./chatConnection', () => ({
  CHAT_HUB_PATH: '/hubs/live-chat',
  openChatConnection: (broadcastId: string, handlers: ChatConnectionHandlers) => {
    channel.handlers = handlers;
    channel.opened.push(broadcastId);
    handlers.onStatus('connecting');

    return {
      stop: () => {
        channel.stopped += 1;
      },
    };
  },
}));

function comment(id: string, body: string, overrides: Partial<LiveComment> = {}): LiveComment {
  return {
    id,
    broadcastId: ID,
    body,
    createdAt: `2026-12-30T10:00:${id.replace(/\D/g, '').padStart(2, '0').slice(-2)}Z`,
    isPinned: false,
    author: { id: 'user-2', name: 'سارة', avatarUrl: null },
    replyTo: null,
    ...overrides,
  };
}

function chatState(overrides: Partial<LiveChatState> = {}): LiveChatState {
  return {
    broadcastId: ID,
    enabled: true,
    isOpen: true,
    canComment: false,
    canModerate: false,
    participants: 3,
    maxLength: 500,
    allowLinks: false,
    pinned: null,
    restriction: null,
    ...overrides,
  };
}

function push(...events: Partial<LiveChatEvent>[]) {
  act(() => {
    channel.handlers?.onEvents({
      broadcastId: ID,
      events: events.map((event) => ({ type: 'CommentPosted', comment: null, commentId: null, userId: null, ...event })),
    });
  });
}

function connect() {
  act(() => {
    channel.handlers?.onStatus('connected');
    channel.handlers?.onJoined(false);
  });
}

function mockBroadcast(mock: MockAdapter, overrides = {}) {
  const live = broadcast(ID, { status: 'Live', source: 'External', externalUrl: 'https://media.example.test/live.m3u8', provider: 'Hls', chatEnabled: true, ...overrides });

  mock.onGet(`/live-broadcasts/${live.slug}`).reply(200, ok(live));
  mock.onGet(`/live-broadcasts/${ID}/state`).reply(200, ok({ id: ID, status: live.status, source: live.source, hasSignal: false, viewers: 4, updatedAt: null }));

  return live;
}

function lastPost(mock: MockAdapter, url: string): unknown {
  const request = mock.history.post.filter((entry) => entry.url === url).at(-1);

  return request ? JSON.parse(request.data as string) : null;
}

async function panel() {
  return within(await screen.findByRole('region', { name: C.title }));
}

describe('the list of comments', () => {
  const first = comment('c01', 'السلام عليكم');
  const second = comment('c02', 'وعليكم السلام');

  it('shows each comment once, oldest first, however it arrives', () => {
    let state = chatReducer(EMPTY_COMMENTS, { kind: 'latest', page: { items: [second, first], hasMore: false } });

    state = chatReducer(state, { kind: 'posted', comment: comment('c03', 'بارك الله فيكم') });
    state = chatReducer(state, { kind: 'events', events: [{ type: 'CommentPosted', comment: comment('c03', 'بارك الله فيكم'), commentId: 'c03', userId: 'user-2' }] });

    expect(state.items.map((item) => item.id)).toEqual(['c01', 'c02', 'c03']);
  });

  it('takes a deleted comment away and marks the replies to it', () => {
    const reply = comment('c03', 'أحسنت', { replyTo: { id: 'c01', authorName: 'سارة', excerpt: 'السلام عليكم', isDeleted: false } });
    let state = chatReducer(EMPTY_COMMENTS, { kind: 'latest', page: { items: [first, second, reply], hasMore: false } });

    state = chatReducer(state, { kind: 'events', events: [{ type: 'CommentDeleted', comment: null, commentId: 'c01', userId: 'user-2' }] });

    expect(state.items.map((item) => item.id)).toEqual(['c02', 'c03']);
    expect(state.items[1]?.replyTo).toMatchObject({ isDeleted: true, excerpt: '' });
  });

  it('removes everything a restricted person wrote', () => {
    const other = comment('c04', 'نص آخر', { author: { id: 'user-9', name: 'زائر', avatarUrl: null } });
    let state = chatReducer(EMPTY_COMMENTS, { kind: 'latest', page: { items: [first, second, other], hasMore: false } });

    state = chatReducer(state, { kind: 'events', events: [{ type: 'UserCommentsRemoved', comment: null, commentId: null, userId: 'user-2' }] });

    expect(state.items.map((item) => item.id)).toEqual(['c04']);
  });

  it('after an interruption keeps what is still there, drops what was deleted meanwhile, and keeps what is newer than the page', () => {
    let state = chatReducer(EMPTY_COMMENTS, { kind: 'latest', page: { items: [first, second, comment('c03', 'ثالث')], hasMore: false } });

    state = chatReducer(state, { kind: 'posted', comment: comment('c09', 'وصل للتو') });
    state = chatReducer(state, { kind: 'latest', page: { items: [first, comment('c03', 'ثالث'), comment('c05', 'جديد')], hasMore: false } });

    expect(state.items.map((item) => item.id)).toEqual(['c01', 'c03', 'c05', 'c09']);
  });

  it('starts over from the newest page when too much was missed to join the two', () => {
    let state = chatReducer(EMPTY_COMMENTS, { kind: 'latest', page: { items: [first, second], hasMore: false } });

    state = chatReducer(state, { kind: 'latest', page: { items: [comment('c40', 'أ'), comment('c41', 'ب')], hasMore: true } });

    expect(state.items.map((item) => item.id)).toEqual(['c40', 'c41']);
    expect(state.hasMore).toBe(true);
  });

  it('keeps a bounded number of comments on the page', () => {
    const many = Array.from({ length: MAX_COMMENTS_IN_VIEW + 25 }, (_, index) => comment(`n${index}`, `تعليق ${index}`, { createdAt: new Date(Date.UTC(2026, 11, 30, 10, 0, index)).toISOString() }));
    let state = chatReducer(EMPTY_COMMENTS, { kind: 'latest', page: { items: many.slice(0, 30), hasMore: false } });

    state = chatReducer(state, { kind: 'events', events: many.slice(30).map((item) => ({ type: 'CommentPosted' as const, comment: item, commentId: item.id, userId: 'user-2' })) });

    expect(state.items).toHaveLength(MAX_COMMENTS_IN_VIEW);
    expect(state.items.at(-1)?.id).toBe(`n${MAX_COMMENTS_IN_VIEW + 24}`);
    expect(state.hasMore).toBe(true);
  });
});

describe('live chat beside a broadcast', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    channel.handlers = null;
    channel.stopped = 0;
    channel.opened = [];
  });

  afterEach(() => {
    mock.restore();
  });

  it('shows the comments to a visitor, who is asked to sign in before writing', async () => {
    mockBroadcast(mock);
    mock.onGet(BASE).reply(200, ok(chatState()));
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [comment('c01', 'السلام عليكم')], hasMore: false }));
    finishApiMock(mock);
    renderApp(`/live/broadcast-${ID}`);

    const chat = await panel();

    expect(await chat.findByText('السلام عليكم')).toBeInTheDocument();
    expect(chat.getByText('سارة')).toBeInTheDocument();
    expect(chat.getByRole('link', { name: C.signIn })).toHaveAttribute('href', `/login?returnUrl=${encodeURIComponent(`/live/broadcast-${ID}`)}`);
    expect(chat.queryByRole('textbox')).not.toBeInTheDocument();
    expect(channel.opened).toEqual([ID]);
  });

  it('adds what arrives over the push channel at once, with the number of people taking part', async () => {
    mockBroadcast(mock);
    mock.onGet(BASE).reply(200, ok(chatState()));
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [], hasMore: false }));
    finishApiMock(mock);
    renderApp(`/live/broadcast-${ID}`);

    const chat = await panel();

    expect(await chat.findByText(C.empty)).toBeInTheDocument();
    connect();
    push({ type: 'CommentPosted', comment: comment('c05', 'مرحبًا بالجميع'), commentId: 'c05' });

    expect(await chat.findByText('مرحبًا بالجميع')).toBeInTheDocument();

    act(() => channel.handlers?.onAudience({ broadcastId: ID, participants: 128 }));

    expect(await chat.findByText(new Intl.NumberFormat(findLanguage('ar').locale).format(128))).toBeInTheDocument();

    push({ type: 'CommentDeleted', commentId: 'c05' });

    await waitFor(() => expect(chat.queryByText('مرحبًا بالجميع')).not.toBeInTheDocument());
  });

  it('sends a comment and a reply through the API, and shows why one is refused', async () => {
    signInAs(mock, users.member);
    mockBroadcast(mock);
    mock.onGet(BASE).reply(200, ok(chatState({ canComment: true })));
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [comment('c01', 'السلام عليكم')], hasMore: false }));
    mock
      .onPost(`${BASE}/comments`)
      .replyOnce(201, ok(comment('c07', 'وعليكم السلام ورحمة الله', { author: { id: users.member.id, name: users.member.fullName, avatarUrl: null }, replyTo: { id: 'c01', authorName: 'سارة', excerpt: 'السلام عليكم', isDeleted: false } })))
      .onPost(`${BASE}/comments`)
      .replyOnce(400, fail('validation_error', 'Validation failed.', { body: ['The comment contains words that are not allowed here.'] }, { body: ['chat_blocked_words'] }))
      .onPost(`${BASE}/comments`)
      .replyOnce(429, fail('chat_rate_limited', 'You are commenting too fast.'));
    finishApiMock(mock);

    const { user } = renderApp(`/live/broadcast-${ID}`);
    const chat = await panel();

    await chat.findByText('السلام عليكم');
    await user.click(chat.getByRole('button', { name: C.commentActions.replace('{{name}}', 'سارة') }));
    await user.click(await screen.findByRole('menuitem', { name: C.reply }));

    const field = chat.getByRole('textbox', { name: C.placeholder });

    await user.type(field, 'وعليكم السلام ورحمة الله{Enter}');

    expect(await chat.findByText('وعليكم السلام ورحمة الله')).toBeInTheDocument();
    expect(lastPost(mock, `${BASE}/comments`)).toEqual({ body: 'وعليكم السلام ورحمة الله', replyToId: 'c01' });
    expect(field).toHaveValue('');

    // The same comment coming back over the push channel is not shown twice.
    push({ type: 'CommentPosted', comment: comment('c07', 'وعليكم السلام ورحمة الله'), commentId: 'c07' });
    expect(chat.getAllByText('وعليكم السلام ورحمة الله')).toHaveLength(1);

    await user.type(field, 'كلمة ممنوعة{Enter}');
    expect(await chat.findByText(C.errors.blockedWords)).toBeInTheDocument();
    expect(field).toHaveValue('كلمة ممنوعة');
    expect(lastPost(mock, `${BASE}/comments`)).toEqual({ body: 'كلمة ممنوعة', replyToId: null });

    await user.click(chat.getByRole('button', { name: arCommon.actions.send }));
    expect(await chat.findByText(arCommon.errors.chat_rate_limited)).toBeInTheDocument();
  });

  it('tells a restricted member why they cannot write, and a closed broadcast shows its comments only', async () => {
    signInAs(mock, users.member);
    mockBroadcast(mock);
    mock.onGet(BASE).reply(200, ok(chatState({ restriction: { kind: 'Banned', expiresAt: null, reason: 'إساءة متكررة' } })));
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [comment('c01', 'السلام عليكم')], hasMore: false }));
    finishApiMock(mock);
    renderApp(`/live/broadcast-${ID}`);

    const chat = await panel();

    expect(await chat.findByText(C.banned)).toBeInTheDocument();
    expect(chat.getByText('إساءة متكررة')).toBeInTheDocument();
    expect(chat.queryByRole('textbox')).not.toBeInTheDocument();
    // A member who may not write has nothing to do with a comment of someone else.
    expect(chat.queryByRole('button', { name: C.commentActions.replace('{{name}}', 'سارة') })).not.toBeInTheDocument();
  });

  it('loads earlier comments on request', async () => {
    mockBroadcast(mock);
    mock.onGet(BASE).reply(200, ok(chatState()));
    mock.onGet(`${BASE}/comments`).reply((config) => {
      const before = (config.params as { before?: string } | undefined)?.before;

      return [200, ok(before ? { items: [comment('c01', 'أقدم تعليق')], hasMore: false } : { items: [comment('c20', 'أحدث تعليق')], hasMore: true })];
    });
    finishApiMock(mock);

    const { user } = renderApp(`/live/broadcast-${ID}`);
    const chat = await panel();

    await chat.findByText('أحدث تعليق');
    await user.click(chat.getByRole('button', { name: C.loadOlder }));

    expect(await chat.findByText('أقدم تعليق')).toBeInTheDocument();
    expect(mock.history.get.filter((request) => request.url === `${BASE}/comments`).at(-1)?.params).toEqual({ before: 'c20' });
    expect(chat.queryByRole('button', { name: C.loadOlder })).not.toBeInTheDocument();
    expect(chat.getAllByRole('listitem').map((item) => item.getAttribute('data-comment-id'))).toEqual(['c01', 'c20']);
  });

  it('reads the newest comments again once it has joined, and once more a moment later, so nothing written in between is missed', async () => {
    mockBroadcast(mock);
    mock.onGet(BASE).reply(200, ok(chatState()));

    let round = 0;

    // The first reading happens before the page has joined; a comment written right after it is in no later push.
    mock.onGet(`${BASE}/comments`).reply(() => {
      round += 1;

      const items = [comment('c01', 'قبل القراءة الأولى')];

      if (round >= 2) {
        items.push(comment('c02', 'بين القراءة والانضمام'));
      }

      if (round >= 3) {
        items.push(comment('c03', 'لم تبلغ الخادم الآخر بعد'));
      }

      return [200, ok({ items, hasMore: false })];
    });
    finishApiMock(mock);
    renderApp(`/live/broadcast-${ID}`);

    const chat = await panel();

    await chat.findByText('قبل القراءة الأولى');
    expect(chat.queryByText('بين القراءة والانضمام')).not.toBeInTheDocument();

    connect();

    expect(await chat.findByText('بين القراءة والانضمام')).toBeInTheDocument();
    expect(chat.queryByText('لم تبلغ الخادم الآخر بعد')).not.toBeInTheDocument();
    expect(await chat.findByText('لم تبلغ الخادم الآخر بعد', undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(chat.getAllByRole('listitem').map((item) => item.getAttribute('data-comment-id'))).toEqual(['c01', 'c02', 'c03']);
    expect(round).toBe(3);
  }, 12_000);

  it('reads the comments again after the line came back, and asks the API itself while it is down', async () => {
    mockBroadcast(mock);
    mock.onGet(BASE).reply(200, ok(chatState()));

    // Written while the line is down: no push carries it, only a new reading of the comments does.
    let written = false;

    mock.onGet(`${BASE}/comments`).reply(() => [200, ok({ items: written ? [comment('c01', 'قبل الانقطاع'), comment('c02', 'أثناء الانقطاع')] : [comment('c01', 'قبل الانقطاع')], hasMore: false })]);
    finishApiMock(mock);
    renderApp(`/live/broadcast-${ID}`);

    const chat = await panel();

    await chat.findByText('قبل الانقطاع');
    connect();
    act(() => channel.handlers?.onStatus('reconnecting'));
    expect(await chat.findByText(C.reconnecting)).toBeInTheDocument();
    expect(chat.queryByText('أثناء الانقطاع')).not.toBeInTheDocument();

    written = true;

    act(() => {
      channel.handlers?.onStatus('connected');
      channel.handlers?.onJoined(true);
    });

    expect(await chat.findByText('أثناء الانقطاع')).toBeInTheDocument();
    expect(chat.queryByText(C.reconnecting)).not.toBeInTheDocument();
  });

  it('lets a moderator pin, delete, restrict and switch the comments off', async () => {
    const moderator = { ...users.member, id: 'user-mod', fullName: 'مشرف البث', roles: ['ContentManager'], permissions: [PERMISSIONS.liveModerate] };

    signInAs(mock, moderator);
    mockBroadcast(mock);

    let enabled = true;
    let pinned: LiveComment | null = null;

    mock.onGet(BASE).reply(() => [200, ok(chatState({ canComment: enabled, canModerate: true, enabled, isOpen: enabled, pinned }))]);
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [comment('c01', 'تعليق مهم'), comment('c02', 'تعليق مسيء')], hasMore: false }));
    mock.onPut(`${BASE}/comments/c01/pin`).reply(() => {
      pinned = comment('c01', 'تعليق مهم', { isPinned: true });

      return [200, ok(pinned)];
    });
    mock.onDelete(`${BASE}/comments/c02`).reply(204);
    mock.onPost(`${BASE}/restrictions`).reply(201, ok({ id: 'r1', userId: 'user-2', userName: 'سارة', broadcastId: ID, kind: 'Muted', reason: 'تكرار', createdAt: '2026-12-30T10:05:00Z', expiresAt: '2026-12-30T11:05:00Z' }));
    mock.onPut(`${BASE}/enabled`).reply((config) => {
      enabled = (JSON.parse(config.data as string) as { enabled: boolean }).enabled;

      return [200, ok(chatState({ canModerate: true, enabled, isOpen: enabled }))];
    });
    mock.onGet(`${BASE}/restrictions`).reply(200, ok([]));
    mock.onGet(`${BASE}/moderation-log`).reply(
      200,
      ok(paged([{ id: 'm1', broadcastId: ID, action: 'UserMuted', moderatorId: 'user-mod', moderatorName: 'مشرف البث', targetUserId: 'user-2', targetUserName: 'سارة', commentId: null, detail: 'تكرار', createdAt: '2026-12-30T10:05:00Z' }], 1, 1, 20)),
    );
    finishApiMock(mock);

    const { user } = renderApp(`/live/broadcast-${ID}`);
    const chat = await panel();

    await chat.findByText('تعليق مهم');

    const menus = () => chat.getAllByRole('button', { name: C.commentActions.replace('{{name}}', 'سارة') });

    await user.click(menus()[0] as HTMLElement);
    await user.click(await screen.findByRole('menuitem', { name: C.pin }));
    await waitFor(() => expect(mock.history.put.map((request) => request.url)).toContain(`${BASE}/comments/c01/pin`));
    expect(await chat.findByText(`${C.pinned}:`, { exact: false })).toBeInTheDocument();

    await user.click(menus()[1] as HTMLElement);
    await user.click(await screen.findByRole('menuitem', { name: C.restrict }));

    const dialog = within(await screen.findByRole('dialog'));

    await user.selectOptions(dialog.getByLabelText(C.duration), '60');
    await user.type(dialog.getByLabelText(C.reason), 'تكرار');
    await user.click(dialog.getByLabelText(C.removeComments));
    await user.click(dialog.getByRole('button', { name: C.restrict }));

    await waitFor(() => expect(lastPost(mock, `${BASE}/restrictions`)).toEqual({ userId: 'user-2', kind: 'Muted', minutes: 60, reason: 'تكرار', removeComments: true }));

    await user.click(menus()[1] as HTMLElement);
    await user.click(await screen.findByRole('menuitem', { name: arCommon.actions.delete }));
    await waitFor(() => expect(chat.queryByText('تعليق مسيء')).not.toBeInTheDocument());
    expect(mock.history.delete.map((request) => request.url)).toContain(`${BASE}/comments/c02`);

    await user.click(chat.getByRole('button', { name: C.moderatorMenu }));
    await user.click(await screen.findByRole('menuitem', { name: C.moderation }));

    const moderation = within(await screen.findByRole('dialog'));

    expect(await moderation.findByText(C.noRestrictions)).toBeInTheDocument();
    await user.click(moderation.getByRole('tab', { name: C.logTab }));
    expect(await moderation.findByText(C.actions.UserMuted)).toBeInTheDocument();
    await user.click(moderation.getByRole('button', { name: arCommon.actions.close }));

    await user.click(chat.getByRole('button', { name: C.moderatorMenu }));
    await user.click(await screen.findByRole('menuitem', { name: C.disable }));

    expect(await chat.findByText(C.disabled)).toBeInTheDocument();
    expect(JSON.parse(mock.history.put.filter((request) => request.url === `${BASE}/enabled`).at(-1)?.data as string)).toEqual({ enabled: false });
  });

  it('says before a broadcast when comments open, holds no connection until it is on air, and opens one then', async () => {
    const upcoming = broadcast(ID, { status: 'Scheduled', source: 'External', externalUrl: 'https://media.example.test/live.m3u8', provider: 'Hls', chatEnabled: true });
    let status: 'Scheduled' | 'Live' = 'Scheduled';

    signInAs(mock, users.member);
    mock.onGet(`/live-broadcasts/${upcoming.slug}`).reply(200, ok(upcoming));
    mock.onGet(`/live-broadcasts/${ID}/state`).reply(() => [200, ok({ id: ID, status, source: upcoming.source, hasSignal: false, viewers: 0, updatedAt: null, pollSeconds: 2 })]);
    mock.onGet(BASE).reply(() => [200, ok(chatState(status === 'Live' ? { canComment: true } : { isOpen: false }))]);
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [], hasMore: false }));
    finishApiMock(mock);
    renderApp(`/live/broadcast-${ID}`);

    const chat = await panel();

    expect(await chat.findByText(C.notStarted)).toBeInTheDocument();
    expect(chat.queryByRole('textbox')).not.toBeInTheDocument();
    expect(chat.queryByText(C.emptyClosed)).not.toBeInTheDocument();
    expect(chat.queryByText(`${C.participants}:`, { exact: false })).not.toBeInTheDocument();
    expect(channel.opened).toEqual([]);

    // The watch page learns that the broadcast went on air the next time it asks for its state.
    status = 'Live';

    await waitFor(() => expect(channel.opened).toEqual([ID]), { timeout: 6000 });
    expect(await chat.findByRole('textbox', undefined, { timeout: 6000 })).toBeInTheDocument();
    expect(chat.queryByText(C.notStarted)).not.toBeInTheDocument();
  }, 15_000);

  it('shows after a broadcast what was written, takes nothing new and holds no connection', async () => {
    signInAs(mock, users.member);
    mockBroadcast(mock, { status: 'Ended' });
    mock.onGet(BASE).reply(200, ok(chatState({ isOpen: false })));
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [comment('c01', 'السلام عليكم')], hasMore: false }));
    finishApiMock(mock);
    renderApp(`/live/broadcast-${ID}`);

    const chat = await panel();

    expect(await chat.findByText('السلام عليكم')).toBeInTheDocument();
    expect(await chat.findByText(C.ended)).toBeInTheDocument();
    expect(chat.queryByRole('textbox')).not.toBeInTheDocument();
    expect(chat.queryByText(`${C.participants}:`, { exact: false })).not.toBeInTheDocument();
    expect(chat.queryByTitle(C.reconnecting)).not.toBeInTheDocument();
    expect(channel.opened).toEqual([]);
  });

  it('closes its connection when the broadcast ends while the page is open, and keeps the comments on screen', async () => {
    const live = broadcast(ID, { status: 'Live', source: 'External', externalUrl: 'https://media.example.test/live.m3u8', provider: 'Hls', chatEnabled: true });
    let status: 'Live' | 'Ended' = 'Live';

    signInAs(mock, users.member);
    mock.onGet(`/live-broadcasts/${live.slug}`).reply(200, ok(live));
    mock.onGet(`/live-broadcasts/${ID}/state`).reply(() => [200, ok({ id: ID, status, source: live.source, hasSignal: false, viewers: 2, updatedAt: null, pollSeconds: 2 })]);
    mock.onGet(BASE).reply(() => [200, ok(chatState(status === 'Live' ? { canComment: true } : { isOpen: false }))]);
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [comment('c01', 'السلام عليكم')], hasMore: false }));
    finishApiMock(mock);
    renderApp(`/live/broadcast-${ID}`);

    const chat = await panel();

    expect(await chat.findByRole('textbox')).toBeInTheDocument();
    await waitFor(() => expect(channel.opened).toEqual([ID]));
    connect();

    status = 'Ended';

    expect(await chat.findByText(C.ended, undefined, { timeout: 6000 })).toBeInTheDocument();
    expect(chat.queryByRole('textbox')).not.toBeInTheDocument();
    expect(chat.getByText('السلام عليكم')).toBeInTheDocument();
    expect(channel.stopped).toBeGreaterThanOrEqual(1);
    expect(channel.opened).toEqual([ID]);
  }, 15_000);

  it('is not there when comments are off for the broadcast, and closes its channel when the page is left', async () => {
    mockBroadcast(mock, { chatEnabled: false });
    finishApiMock(mock);

    const first = renderApp(`/live/broadcast-${ID}`);

    expect(await screen.findByRole('heading', { level: 1, name: `بث ${ID}` })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: C.title })).not.toBeInTheDocument();
    expect(channel.opened).toEqual([]);
    first.unmount();
    mock.restore();

    mock = createApiMock();
    mockBroadcast(mock);
    mock.onGet(BASE).reply(200, ok(chatState()));
    mock.onGet(`${BASE}/comments`).reply(200, ok({ items: [], hasMore: false }));
    finishApiMock(mock);

    const second = renderApp(`/live/broadcast-${ID}`);

    await panel();
    await waitFor(() => expect(channel.opened).toEqual([ID]));
    second.unmount();

    expect(channel.stopped).toBeGreaterThanOrEqual(1);
  });
});
