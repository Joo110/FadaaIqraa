import { act, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import { PERMISSIONS } from '@/modules/authentication';
import { ApiError } from '@/shared/api';
import { authResponse, createApiMock, finishApiMock, ok, paged, renderApp, signInAs, users } from '@/test/harness';
import { hub } from '@/test/podcastApi';

import type { AssistantAdminStatus, AssistantStatus, AssistantStreamEvent, KnowledgeSource } from './assistant.types';
import { parseStreamBlock, streamChat } from './assistantService';

const A = arCommon.assistant;
const D = arAdmin.assistant;
const encoder = new TextEncoder();

function status(overrides: Partial<AssistantStatus> = {}): AssistantStatus {
  return { enabled: true, signedIn: false, guestsAllowed: true, dailyLimit: 5, remaining: 5, maxQuestionLength: 2000, ...overrides };
}

function block(name: string, data: unknown): string {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}

interface Stream {
  response: Response;
  push: (text: string | Uint8Array) => void;
  close: () => void;
}

/** An answer of the server that the test writes piece by piece, as the model does. */
function openStream(): Stream {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(value) {
      controller = value;
    },
  });

  return {
    response: new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }),
    push: (text) => controller.enqueue(typeof text === 'string' ? encoder.encode(text) : text),
    close: () => controller.close(),
  };
}

function jsonResponse(statusCode: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status: statusCode, headers: { 'Content-Type': 'application/json' } });
}

function requestBody(call: unknown[]): unknown {
  return JSON.parse((call[1] as RequestInit).body as string);
}

const SOURCES = [
  { index: 1, kind: 'Knowledge', title: 'رياض الصالحين', author: 'الإمام النووي', heading: 'باب الصبر', url: 'https://library.example.test/riyad' },
  { index: 2, kind: 'PublishedAnswer', title: 'ما فضل الصبر؟', author: null, heading: null, url: '/questions/q-12' },
];
const LINKS = [{ type: 'Video', title: 'محاضرة عن الصبر', url: '/content/sabr', summary: 'شرح مبسط', imageUrl: null }];

describe('the stream of an answer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads one event from one block and ignores what is not an event', () => {
    expect(parseStreamBlock('event: delta\ndata: {"text":"مرحبًا"}')).toEqual({ name: 'delta', data: { text: 'مرحبًا' } });
    expect(parseStreamBlock('event: done\ndata: {"status":"Grounded",\ndata: "messageId":null,"sources":[],"links":[]}')).toMatchObject({ name: 'done', data: { status: 'Grounded' } });
    expect(parseStreamBlock(': keep-alive')).toBeNull();
    expect(parseStreamBlock('event: surprise\ndata: {}')).toBeNull();
    expect(parseStreamBlock('event: delta\ndata: {broken')).toBeNull();
    expect(parseStreamBlock('event: delta')).toBeNull();
  });

  it('puts the events together however the network cuts the answer, even in the middle of a letter', async () => {
    const stream = openStream();
    const fetchMock = vi.fn().mockResolvedValue(stream.response);
    const events: AssistantStreamEvent[] = [];

    vi.stubGlobal('fetch', fetchMock);

    const finished = streamChat({ conversationId: null, message: 'سؤال', languageCode: 'ar' }, (event) => events.push(event), new AbortController().signal);
    const bytes = encoder.encode(
      block('started', { conversationId: null, messageId: null, title: null, remaining: 4 }).replace(/\n/g, '\r\n') + block('delta', { text: 'الصبر ' }) + block('delta', { text: 'ضياء' }),
    );

    // Three bytes at a time: every Arabic letter takes two, so letters and line ends are both cut apart.
    for (let offset = 0; offset < bytes.length; offset += 3) {
      stream.push(bytes.slice(offset, offset + 3));
    }

    stream.close();
    await finished;

    expect(events.map((event) => event.name)).toEqual(['started', 'delta', 'delta']);
    expect(events.filter((event) => event.name === 'delta').map((event) => event.data.text).join('')).toBe('الصبر ضياء');
    expect(requestBody(fetchMock.mock.calls[0] as unknown[])).toEqual({ conversationId: null, message: 'سؤال', languageCode: 'ar' });
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe('/api/v1/assistant/chat');
  });

  it('turns a refusal before the answer into an error with the code of the server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(429, { success: false, code: 'assistant_daily_limit', message: 'You have reached today’s number of questions.' })));

    const failure = await streamChat({ conversationId: null, message: 'سؤال', languageCode: 'ar' }, () => undefined, new AbortController().signal).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 429, code: 'assistant_daily_limit' });
  });
});

describe('the assistant on the site', () => {
  let mock: MockAdapter;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/podcast-hub').reply(200, ok(hub()));
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    mock.restore();
    vi.unstubAllGlobals();
  });

  it('has no button while the platform keeps the assistant off', async () => {
    mock.onGet('/assistant/status').reply(200, ok(status({ enabled: false })));
    finishApiMock(mock);
    renderApp('/podcasts');

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(mock.history.get.some((request) => request.url === '/assistant/status')).toBe(true));
    expect(screen.queryByTestId('assistant-launcher')).not.toBeInTheDocument();
  });

  it('answers a visitor piece by piece, then names what the answer stands on and what goes with it on the platform', async () => {
    const stream = openStream();

    fetchMock.mockResolvedValue(stream.response);
    mock.onGet('/assistant/status').reply(200, ok(status()));
    finishApiMock(mock);

    const { user } = renderApp('/podcasts');

    await user.click(await screen.findByRole('button', { name: A.open }));

    const window = within(await screen.findByRole('dialog', { name: A.title }));

    expect(window.getByText(A.welcomeTitle)).toBeInTheDocument();
    expect(within(window.getByRole('list', { name: A.suggested })).getAllByRole('button')).toHaveLength(4);
    expect(window.getByText(A.guestNotice)).toBeInTheDocument();

    await user.type(window.getByRole('textbox', { name: A.placeholder }), 'ما فضل الصبر؟{Enter}');

    expect(await window.findByText('ما فضل الصبر؟')).toBeInTheDocument();
    expect(await window.findByText(A.searching)).toBeInTheDocument();
    expect(requestBody(fetchMock.mock.calls[0] as unknown[])).toEqual({ conversationId: null, message: 'ما فضل الصبر؟', languageCode: 'ar' });
    // While the answer is being written the question cannot be sent again; it can be stopped.
    expect(window.getByRole('button', { name: A.stop })).toBeInTheDocument();

    act(() => {
      stream.push(block('started', { conversationId: null, messageId: null, title: null, remaining: 4 }));
      stream.push(block('context', { sources: SOURCES, links: LINKS }));
      stream.push(block('delta', { text: 'الصبر من أعظم ' }));
    });

    expect(await window.findByText(/الصبر من أعظم/)).toBeInTheDocument();
    expect(window.getByText(A.writing)).toBeInTheDocument();
    // What the answer stands on is not shown before the answer is complete.
    expect(window.queryByText('رياض الصالحين')).not.toBeInTheDocument();

    act(() => {
      stream.push(block('delta', { text: 'الأخلاق [1]، وقد سبق بيانه [2] وأيضًا [7].' }));
      stream.push(block('done', { status: 'Grounded', messageId: null, sources: SOURCES, links: LINKS }));
      stream.close();
    });

    const answer = within(await window.findByRole('article', { name: A.answer }));

    expect(await answer.findByText(A.status.Grounded)).toBeInTheDocument();
    expect(answer.getByText('رياض الصالحين').closest('a')).toHaveAttribute('href', 'https://library.example.test/riyad');
    expect(answer.getByText('رياض الصالحين').closest('a')).toHaveAttribute('rel', 'noopener noreferrer');
    expect(answer.getByText('ما فضل الصبر؟').closest('a')).toHaveAttribute('href', '/questions/q-12');
    expect(answer.getByText('محاضرة عن الصبر').closest('a')).toHaveAttribute('href', '/content/sabr');
    // The numbers that name a source of this answer lead to it; a number that names none stays plain text.
    expect(answer.getAllByRole('button').map((button) => button.textContent)).toEqual(['1', '2']);
    expect(answer.getByText(/\[7\]/)).toBeInTheDocument();
    await waitFor(() => expect(window.getByRole('button', { name: arCommon.actions.send })).toBeInTheDocument());
    expect(window.getByText(A.remaining.replace('{{formatted}}', '4'))).toBeInTheDocument();
  });

  it('says plainly when no approved source was found, and shows text of the model as text, never as markup', async () => {
    const stream = openStream();

    fetchMock.mockResolvedValue(stream.response);
    mock.onGet('/assistant/status').reply(200, ok(status()));
    finishApiMock(mock);

    const { user } = renderApp('/podcasts');

    await user.click(await screen.findByRole('button', { name: A.open }));

    const window = within(await screen.findByRole('dialog', { name: A.title }));

    await user.click(window.getByRole('button', { name: A.suggestions.one }));

    act(() => {
      stream.push(block('delta', { text: 'لم أجد مصدرًا معتمدًا.\n- <img src=x onerror="window.hacked=1"> **مهم**\n- <a href="javascript:alert(1)">رابط</a>' }));
      stream.push(block('done', { status: 'NoSource', messageId: null, sources: [], links: [] }));
      stream.close();
    });

    const answer = within(await window.findByRole('article', { name: A.answer }));

    expect(await answer.findByText(A.status.NoSource)).toBeInTheDocument();
    expect(answer.getByText(/<img src=x onerror/)).toBeInTheDocument();
    expect(answer.getByText('مهم').tagName).toBe('STRONG');
    expect(answer.queryByRole('img')).not.toBeInTheDocument();
    expect(answer.queryByRole('link')).not.toBeInTheDocument();
    expect((globalThis as { hacked?: number }).hacked).toBeUndefined();
    expect(answer.queryByText(A.sources)).not.toBeInTheDocument();
  });

  it('explains a refusal, an answer that failed on the way and one the visitor stopped', async () => {
    mock.onGet('/assistant/status').reply(200, ok(status()));
    finishApiMock(mock);

    const { user } = renderApp('/podcasts');

    await user.click(await screen.findByRole('button', { name: A.open }));

    const window = within(await screen.findByRole('dialog', { name: A.title }));
    const field = window.getByRole('textbox', { name: A.placeholder });

    fetchMock.mockResolvedValueOnce(jsonResponse(429, { success: false, code: 'assistant_daily_limit', message: 'limit' }));
    await user.type(field, 'سؤال أول{Enter}');
    expect(await window.findByText(arCommon.errors.assistant_daily_limit)).toBeInTheDocument();
    expect(window.getByText(A.status.Failed)).toBeInTheDocument();

    const failing = openStream();

    fetchMock.mockResolvedValueOnce(failing.response);
    await user.type(field, 'سؤال ثانٍ{Enter}');
    act(() => {
      failing.push(block('delta', { text: 'بداية' }));
      failing.push(block('error', { code: 'assistant_failed', message: 'provider failed' }));
      failing.close();
    });
    expect(await window.findByText(A.failed)).toBeInTheDocument();

    const stopped = openStream();

    fetchMock.mockImplementationOnce((_url: string, init: RequestInit) => {
      init.signal?.addEventListener('abort', () => stopped.close());

      return Promise.resolve(stopped.response);
    });
    await user.type(field, 'سؤال ثالث{Enter}');
    act(() => stopped.push(block('delta', { text: 'جزء من الإجابة' })));
    await window.findByText('جزء من الإجابة');
    await user.click(window.getByRole('button', { name: A.stop }));

    expect(await window.findByText(A.status.Interrupted)).toBeInTheDocument();
    expect(window.getByText('جزء من الإجابة')).toBeInTheDocument();
  });

  it('asks a visitor to sign in where the platform keeps the assistant for members', async () => {
    mock.onGet('/assistant/status').reply(200, ok(status({ guestsAllowed: false, dailyLimit: 0, remaining: 0 })));
    finishApiMock(mock);

    const { user } = renderApp('/podcasts');

    await user.click(await screen.findByRole('button', { name: A.open }));

    const window = within(await screen.findByRole('dialog', { name: A.title }));

    expect(window.getByRole('link', { name: A.signIn })).toHaveAttribute('href', `/login?returnUrl=${encodeURIComponent('/podcasts')}`);
    expect(window.queryByRole('textbox')).not.toBeInTheDocument();
    expect(window.queryByRole('list', { name: A.suggested })).not.toBeInTheDocument();
  });

  it('keeps the conversations of a member: continue one, rename it, delete it, start a new one', async () => {
    const stream = openStream();
    const conversation = { id: 'conv-1', title: 'عن الصبر', languageCode: 'ar', createdAt: '2026-12-29T10:00:00Z', updatedAt: '2026-12-29T10:05:00Z' };
    let stored = [conversation];

    fetchMock.mockResolvedValue(stream.response);
    signInAs(mock, users.member);
    mock.onGet('/assistant/status').reply(200, ok(status({ signedIn: true, dailyLimit: 40, remaining: 40 })));
    mock.onGet('/assistant/conversations').reply(() => [200, ok(stored)]);
    mock.onGet('/assistant/conversations/conv-1').reply(
      200,
      ok({
        ...conversation,
        messages: [
          { id: 'm1', role: 'User', content: 'ما فضل الصبر؟', status: null, sources: [], links: [], createdAt: '2026-12-29T10:00:00Z' },
          { id: 'm2', role: 'Assistant', content: 'الصبر ضياء [1].', status: 'Grounded', sources: [SOURCES[0]], links: [], createdAt: '2026-12-29T10:00:05Z' },
        ],
      }),
    );
    mock.onPut('/assistant/conversations/conv-1').reply((config) => {
      stored = [{ ...conversation, title: (JSON.parse(config.data as string) as { title: string }).title }];

      return [200, ok(stored[0])];
    });
    mock.onDelete('/assistant/conversations/conv-1').reply(() => {
      stored = [];

      return [204];
    });
    finishApiMock(mock);

    const { user } = renderApp('/podcasts');

    await user.click(await screen.findByRole('button', { name: A.open }));

    const window = within(await screen.findByRole('dialog', { name: A.title }));

    expect(window.queryByText(A.guestNotice)).not.toBeInTheDocument();
    await user.click(window.getByRole('button', { name: A.history }));
    await user.click(await window.findByRole('button', { name: /^عن الصبر/ }));

    expect(await window.findByText('الصبر ضياء', { exact: false })).toBeInTheDocument();
    expect(window.getByText(A.status.Grounded)).toBeInTheDocument();
    expect(window.getByRole('heading', { level: 2, name: 'عن الصبر' })).toBeInTheDocument();

    // A further question goes on in the same conversation.
    await user.type(window.getByRole('textbox', { name: A.placeholder }), 'وما أنواعه؟{Enter}');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(requestBody(fetchMock.mock.calls[0] as unknown[])).toEqual({ conversationId: 'conv-1', message: 'وما أنواعه؟', languageCode: 'ar' });
    expect(((fetchMock.mock.calls[0] as unknown[])[1] as RequestInit).headers).toMatchObject({ Authorization: `Bearer ${authResponse(users.member).accessToken}` });
    act(() => {
      stream.push(block('done', { status: 'General', messageId: 'm4', sources: [], links: [] }));
      stream.close();
    });
    await window.findByText(A.status.General);

    await user.click(window.getByRole('button', { name: A.history }));
    await user.click(await window.findByRole('button', { name: `${A.rename}: عن الصبر` }));

    const name = window.getByRole('textbox', { name: A.renameLabel });

    await user.clear(name);
    await user.type(name, 'فضل الصبر وأنواعه{Enter}');
    expect(await window.findByRole('button', { name: /^فضل الصبر وأنواعه/ })).toBeInTheDocument();

    await user.click(window.getByRole('button', { name: `${arCommon.actions.delete}: فضل الصبر وأنواعه` }));
    await user.click(within(await screen.findByRole('dialog', { name: A.deleteTitle })).getByRole('button', { name: arCommon.actions.delete }));

    expect(await window.findByText(A.noConversations)).toBeInTheDocument();
    await user.click(window.getByRole('button', { name: arCommon.actions.back }));
    // The conversation that was open is gone, so the window starts afresh.
    expect(await window.findByText(A.welcomeTitle)).toBeInTheDocument();
  });
});

describe('the assistant in the dashboard', () => {
  let mock: MockAdapter;

  const source: KnowledgeSource = {
    id: 'src-1',
    title: 'رياض الصالحين',
    author: 'الإمام النووي',
    description: null,
    referenceUrl: null,
    languageCode: 'ar',
    kind: 'File',
    fileName: 'riyad.docx',
    sizeBytes: 120_000,
    characterCount: 90_000,
    status: 'Indexed',
    isEnabled: true,
    chunkCount: 120,
    indexedAt: '2026-12-29T10:00:00Z',
    error: null,
    createdAt: '2026-12-29T09:00:00Z',
    updatedAt: null,
  };

  const adminStatus = (enabled = false): AssistantAdminStatus => ({
    enabled,
    providerConfigured: true,
    provider: 'OpenAI',
    model: 'model-x',
    queryExpansion: true,
    settings: { enabled, instructions: null, dailyLimitMember: 40, dailyLimitGuest: 5 },
    knowledge: { sources: 1, enabled: 1, indexed: 1, waiting: 0, failed: 0, passages: 120 },
  });

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/assistant/status').reply(200, ok(status({ enabled: false })));
    mock.onGet('/languages').reply(200, ok([{ id: 'l1', code: 'ar', name: 'Arabic', nativeName: 'العربية', isRightToLeft: true, isActive: true, isDefault: true, displayOrder: 1 }]));
    mock.onGet('/admin/assistant/sources/limits').reply(200, ok({ maxDocumentBytes: 10 * 1024 * 1024, maxCharacters: 2_000_000, extensions: ['.txt', '.md', '.html', '.docx'] }));
    mock.onGet('/admin/assistant/usage').reply(
      200,
      ok([{ day: '2026-12-30T00:00:00Z', requests: 12, memberRequests: 9, guestRequests: 3, members: 4, guests: 2, refused: 1, inputTokens: 8200, outputTokens: 2100 }]),
    );
  });

  afterEach(() => {
    mock.restore();
  });

  it('switches the assistant on, tests the provider, and manages the approved references', async () => {
    let current = adminStatus(false);
    let sources = [source];

    signInAs(mock, users.superAdmin);
    mock.onGet('/admin/assistant/status').reply(() => [200, ok(current)]);
    mock.onPut('/admin/assistant/settings').reply((config) => {
      const settings = JSON.parse(config.data as string) as { enabled: boolean; instructions: string | null; dailyLimitMember: number; dailyLimitGuest: number };

      current = { ...adminStatus(settings.enabled), settings };

      return [200, ok(current)];
    });
    mock.onPost('/admin/assistant/provider/test').reply(200, ok({ succeeded: true, provider: 'OpenAI', model: 'model-x', milliseconds: 412, reply: 'ok' }));
    mock.onGet('/admin/assistant/sources').reply(() => [200, ok(paged(sources, sources.length, 1, 20))]);
    mock.onGet('/admin/assistant/sources/src-1').reply(200, ok({ ...source, preview: 'بسم الله الرحمن الرحيم', passages: ['المقطع الأول'] }));
    mock.onPost('/admin/assistant/sources').reply((config) => {
      const form = config.data as FormData;
      const added = { ...source, id: 'src-2', title: String(form.get('title')), kind: 'Text' as const, fileName: null, status: 'Pending' as const, chunkCount: 0 };

      sources = [added, ...sources];

      return [201, ok(added)];
    });
    mock.onPost('/admin/assistant/sources/src-1/reindex').reply(200, ok({ ...source, status: 'Pending' }));
    mock.onDelete('/admin/assistant/sources/src-1').reply(() => {
      sources = sources.filter((item) => item.id !== 'src-1');

      return [204];
    });
    finishApiMock(mock);

    const { user } = renderApp('/admin/assistant');

    expect(await screen.findByRole('heading', { level: 1, name: arAdmin.nav.assistant })).toBeInTheDocument();
    expect(await screen.findByText('model-x')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: D.testProvider }));
    expect(await screen.findByText(D.testPassed.replace('{{milliseconds}}', '412'), { exact: false })).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: new RegExp(D.enabled) }));
    await user.type(screen.getByLabelText(new RegExp(D.instructions)), 'اختصر الإجابات.');
    await user.click(screen.getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(mock.history.put.at(-1)?.url).toBe('/admin/assistant/settings'));
    expect(JSON.parse(mock.history.put.at(-1)?.data as string)).toEqual({ enabled: true, instructions: 'اختصر الإجابات.', dailyLimitMember: 40, dailyLimitGuest: 5 });
    expect(await screen.findByText(D.saved)).toBeInTheDocument();

    const table = within(await screen.findByRole('table', { name: D.sourcesTitle }));

    expect(await table.findByText('رياض الصالحين')).toBeInTheDocument();
    expect(table.getByText(D.statuses.Indexed)).toBeInTheDocument();

    await user.click(table.getByRole('button', { name: D.preview }));

    const preview = within(await screen.findByRole('dialog'));

    expect(await preview.findByText('بسم الله الرحمن الرحيم')).toBeInTheDocument();
    expect(preview.getByText('المقطع الأول')).toBeInTheDocument();
    await user.click(preview.getByRole('button', { name: arCommon.actions.close }));

    await user.click(screen.getByRole('button', { name: D.addSource }));

    const dialog = within(await screen.findByRole('dialog'));

    await user.type(dialog.getByLabelText(new RegExp(arCommon.fields.title)), 'الأربعون النووية');
    await user.click(dialog.getByRole('button', { name: arCommon.actions.save }));
    // A reference needs a document or a text.
    expect(await dialog.findByText(D.sourceNeedsContent)).toBeInTheDocument();
    await user.type(dialog.getByLabelText(new RegExp(D.text)), 'إنما الأعمال بالنيات');
    await user.click(dialog.getByRole('button', { name: arCommon.actions.save }));

    expect(await table.findByText('الأربعون النووية')).toBeInTheDocument();

    const sent = mock.history.post.find((request) => request.url === '/admin/assistant/sources')?.data as FormData;

    expect(Object.fromEntries(sent.entries())).toEqual({ title: 'الأربعون النووية', languageCode: 'ar', isEnabled: 'true', text: 'إنما الأعمال بالنيات' });
    expect(table.getByText(D.statuses.Pending)).toBeInTheDocument();

    const row = within(table.getByText('رياض الصالحين').closest('tr') as HTMLElement);

    await user.click(row.getByRole('button', { name: D.reindex }));
    await waitFor(() => expect(mock.history.post.some((request) => request.url === '/admin/assistant/sources/src-1/reindex')).toBe(true));

    await user.click(row.getByRole('button', { name: arCommon.actions.delete }));
    await user.click(within(await screen.findByRole('dialog', { name: D.deleteSourceTitle })).getByRole('button', { name: arCommon.actions.delete }));
    await waitFor(() => expect(table.queryByText('رياض الصالحين')).not.toBeInTheDocument());

    const usage = within(screen.getByRole('table', { name: D.usageTitle }));

    expect(usage.getByText('9 / 4')).toBeInTheDocument();
    expect(usage.getByText('3 / 2')).toBeInTheDocument();
  });

  it('shows everything to someone who may only look, and lets them change nothing', async () => {
    signInAs(mock, { ...users.superAdmin, roles: ['Viewer'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.assistantView] });
    mock.onGet('/admin/assistant/status').reply(200, ok({ ...adminStatus(true), providerConfigured: false, provider: null, model: null }));
    mock.onGet('/admin/assistant/sources').reply(200, ok(paged([source], 1, 1, 20)));
    finishApiMock(mock);
    renderApp('/admin/assistant');

    expect(await screen.findByText(D.providerMissing)).toBeInTheDocument();
    expect(await screen.findByText('رياض الصالحين')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: new RegExp(D.enabled) })).toBeDisabled();
    expect(screen.queryByRole('button', { name: arCommon.actions.save })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: D.addSource })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: D.testProvider })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: arCommon.actions.delete })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: D.preview })).toBeInTheDocument();
  });

  it('is closed to a member of staff without the permission', async () => {
    signInAs(mock, users.stationViewer);
    finishApiMock(mock);

    renderApp('/admin/assistant');

    await waitFor(() => expect(mock.history.get.some((request) => request.url === '/assistant/status')).toBe(true));
    await waitFor(() => expect(screen.queryByRole('heading', { level: 1, name: arAdmin.nav.assistant })).not.toBeInTheDocument());
    expect(mock.history.get.some((request) => request.url === '/admin/assistant/status')).toBe(false);
  });
});
