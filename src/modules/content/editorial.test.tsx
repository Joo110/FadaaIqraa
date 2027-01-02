import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import arMedia from '@/i18n/locales/ar/media.json';
import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, finishApiMock, ok, paged, renderApp, serverLanguages, signInAs, users } from '@/test/harness';
import { adminContent, contentDetails } from '@/test/seriesApi';
import { mockAdminStations } from '@/test/stationApi';

import type { AdminContent, ContentReviewEntry, EditorialSummary, SaveContentRequest } from './types/content.types';

const C = arAdmin.content;
const E = arAdmin.editorial;
const STATUS = arCommon.enums.contentStatus;
const ID = 'content-1';

const reviewer = { ...users.stationViewer, fullName: 'مراجع المحتوى', roles: ['Reviewer'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.contentView, PERMISSIONS.contentReview] };
const publisher = { ...users.stationViewer, fullName: 'ناشر المحتوى', permissions: [PERMISSIONS.dashboardView, PERMISSIONS.contentView, PERMISSIONS.contentManage, PERMISSIONS.contentPublish] };

function body<T>(request: { data?: unknown } | undefined): T {
  return JSON.parse(String(request?.data ?? '{}')) as T;
}

interface Backend {
  item: AdminContent;
  history: ContentReviewEntry[];
  summary: EditorialSummary;
}

function mockEditorial(mock: MockAdapter, overrides: Partial<AdminContent> = {}, requireApproval = false): Backend {
  const backend: Backend = {
    item: adminContent(ID, 'تفسير سورة يس', { type: 'Article', body: 'نص المقال.', status: 'InReview', translations: [], ...overrides }),
    history: [{ id: 'h1', action: 'Submitted', actorName: 'محرر المحتوى', note: null, createdAt: '2026-12-28T09:00:00Z' }],
    summary: { inReview: 4, approved: 2, scheduled: 1, drafts: 9, featured: 3, requireApproval },
  };

  const step = (action: ContentReviewEntry['action'], status: AdminContent['status'], note: string | null = null) => {
    backend.item = { ...backend.item, status };
    backend.history = [{ id: `h${backend.history.length + 1}`, action, actorName: 'مراجع المحتوى', note, createdAt: '2026-12-29T09:00:00Z' }, ...backend.history];

    return [200, ok(backend.item)] as [number, unknown];
  };

  mockAdminStations(mock);
  mock.onGet('/languages').reply(200, ok(serverLanguages));
  mock.onGet('/admin/languages').reply(200, ok(serverLanguages));
  mock.onGet('/academies').reply(200, ok([]));
  mock.onGet('/categories/content').reply(200, ok([]));
  mock.onGet('/countries').reply(200, ok([]));
  mock.onGet('/admin/editorial/summary').reply(() => [200, ok(backend.summary)]);
  mock.onGet('/admin/content').reply((config) => {
    const status = (config.params as { status?: string }).status;

    return [200, ok(paged(!status || backend.item.status === status ? [backend.item] : []))];
  });
  mock.onGet(`/admin/content/${ID}`).reply(() => [200, ok(backend.item)]);
  mock.onGet(`/admin/content/${ID}/history`).reply(() => [200, ok(backend.history)]);
  mock.onPost(`/admin/content/${ID}/approve`).reply((config) => step('Approved', 'Approved', body<{ note: string | null }>(config).note));
  mock.onPost(`/admin/content/${ID}/request-changes`).reply((config) => step('ChangesRequested', 'Draft', body<{ note: string | null }>(config).note));
  mock.onPost(`/admin/content/${ID}/publish`).reply(() => step('Published', 'Published'));
  mock.onPut(`/admin/content/${ID}`).reply((config) => {
    const request = body<SaveContentRequest>(config);

    backend.item = { ...backend.item, title: request.title, ...(request.editorial ?? {}) };

    return [200, ok(backend.item)];
  });

  return backend;
}

describe('editorial review of content', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('lets a reviewer approve an item with a note that stays in its publishing history', async () => {
    signInAs(mock, reviewer);
    mockEditorial(mock);
    finishApiMock(mock);
    const { user } = renderApp(`/admin/content/${ID}`);

    const panel = within((await screen.findByRole('heading', { level: 2, name: C.workflowTitle })).closest('section') as HTMLElement);

    expect(panel.getByText(STATUS.InReview)).toBeInTheDocument();
    // A reviewer decides; publishing stays with those who may publish.
    expect(panel.queryByRole('button', { name: C.actions.publish })).not.toBeInTheDocument();
    expect(within(await panel.findByRole('region', { name: C.review.history })).getByText(C.review.steps.Submitted)).toBeInTheDocument();

    await user.click(panel.getByRole('button', { name: C.actions.approve }));

    const dialog = within(await screen.findByRole('dialog', { name: C.review.approveTitle }));

    await user.type(dialog.getByLabelText(C.review.note), 'راجعت المصادر');
    await user.click(dialog.getByRole('button', { name: C.actions.approve }));

    await waitFor(() => expect(panel.getByText(STATUS.Approved)).toBeInTheDocument());
    expect(body(mock.history.post.find((request) => request.url === `/admin/content/${ID}/approve`))).toEqual({ note: 'راجعت المصادر' });

    const history = within(panel.getByRole('region', { name: C.review.history }));

    await waitFor(() => expect(history.getByText(C.review.steps.Approved)).toBeInTheDocument());
    expect(history.getByText('راجعت المصادر')).toBeInTheDocument();
    expect(history.getAllByText('مراجع المحتوى').length).toBeGreaterThan(0);
  });

  it('does not send an item back without saying what has to change', async () => {
    signInAs(mock, reviewer);
    mockEditorial(mock);
    finishApiMock(mock);
    const { user } = renderApp(`/admin/content/${ID}`);

    await user.click(await screen.findByRole('button', { name: C.actions.requestChanges }));

    const dialog = within(await screen.findByRole('dialog', { name: C.review.requestChangesTitle }));

    await user.click(dialog.getByRole('button', { name: C.actions.requestChanges }));

    expect(await dialog.findByText(arCommon.validation.required)).toBeInTheDocument();
    expect(mock.history.post.some((request) => request.url === `/admin/content/${ID}/request-changes`)).toBe(false);

    await user.type(dialog.getByLabelText(new RegExp(C.review.note)), 'اذكر مصدر الحديث');
    await user.click(dialog.getByRole('button', { name: C.actions.requestChanges }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: C.review.requestChangesTitle })).not.toBeInTheDocument());
    expect(body(mock.history.post.find((request) => request.url === `/admin/content/${ID}/request-changes`))).toEqual({ note: 'اذكر مصدر الحديث' });
    expect(await screen.findByText('اذكر مصدر الحديث')).toBeInTheDocument();
  });

  it('keeps publishing closed until a reviewer approved the item, where approval is required', async () => {
    signInAs(mock, publisher);
    const backend = mockEditorial(mock, {}, true);

    finishApiMock(mock);
    const first = renderApp(`/admin/content/${ID}`);

    expect(await screen.findByText(C.review.approvalNeeded)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: C.actions.publish })).toBeDisabled();
    first.unmount();

    backend.item = { ...backend.item, status: 'Approved' };
    const { user } = renderApp(`/admin/content/${ID}`);
    const publish = await screen.findByRole('button', { name: C.actions.publish });

    await waitFor(() => expect(publish).toBeEnabled());
    expect(screen.queryByText(C.review.approvalNeeded)).not.toBeInTheDocument();

    await user.click(publish);

    await waitFor(() => expect(mock.history.post.some((request) => request.url === `/admin/content/${ID}/publish`)).toBe(true));
  });

  it('shows how much waits at each step and the queue of what a reviewer has to look at', async () => {
    signInAs(mock, reviewer);
    mockEditorial(mock, {}, true);
    finishApiMock(mock);
    const { user } = renderApp('/admin/editorial');

    const summary = within(await screen.findByRole('list', { name: E.summary }));

    expect(await summary.findByRole('link', { name: new RegExp(`4.*${E.counts.inReview}`) })).toHaveAttribute('href', '/admin/content?status=InReview');
    expect(summary.getByRole('link', { name: new RegExp(`2.*${E.counts.approved}`) })).toHaveAttribute('href', '/admin/content?status=Approved');
    expect(summary.getByRole('link', { name: new RegExp(`3.*${E.counts.featured}`) })).toHaveAttribute('href', '/admin/content?status=Published&featured=true');
    expect(screen.getByText(E.approvalOn)).toBeInTheDocument();
    // The reviewer role cannot open the settings, so the way to them is not offered.
    expect(screen.queryByRole('link', { name: E.changeSetting })).not.toBeInTheDocument();

    const queue = within((await screen.findByRole('heading', { level: 2, name: E.queue })).closest('section') as HTMLElement);

    expect(await queue.findByRole('link', { name: 'تفسير سورة يس' })).toHaveAttribute('href', `/admin/content/${ID}`);
    expect(mock.history.get.some((request) => request.url === '/admin/content' && (request.params as { status?: string; sort?: string }).status === 'InReview' && (request.params as { sort?: string }).sort === 'Oldest')).toBe(
      true,
    );

    await user.click(queue.getByRole('button', { name: `${C.actions.approve}: تفسير سورة يس` }));
    await user.click(within(await screen.findByRole('dialog', { name: C.review.approveTitle })).getByRole('button', { name: C.actions.approve }));

    await waitFor(() => expect(mock.history.post.some((request) => request.url === `/admin/content/${ID}/approve`)).toBe(true));
    expect(body(mock.history.post.find((request) => request.url === `/admin/content/${ID}/approve`))).toEqual({ note: null });

    const approved = within((await screen.findByRole('heading', { level: 2, name: E.approvedQueue })).closest('section') as HTMLElement);

    expect(await approved.findByRole('link', { name: 'تفسير سورة يس' })).toBeInTheDocument();
    expect(await queue.findByText(E.queueEmpty)).toBeInTheDocument();
  });

  it('keeps the source, the notice, the references and the surah of an item', async () => {
    signInAs(mock, users.superAdmin);
    mockEditorial(mock, { status: 'Draft', sourceName: 'إذاعة القرآن', surahNumber: 36 });
    finishApiMock(mock);
    const { user } = renderApp(`/admin/content/${ID}`);

    const card = within((await screen.findByRole('heading', { level: 2, name: C.sections.editorial })).closest('section') as HTMLElement);

    expect(card.getByLabelText(C.sourceName)).toHaveValue('إذاعة القرآن');
    expect(card.getByLabelText(C.surah)).toHaveValue('36');
    expect(within(card.getByLabelText(C.surah)).getAllByRole('option')).toHaveLength(115);

    await user.type(card.getByLabelText(C.sourceUrl), 'https://example.org/yasin');
    await user.type(card.getByLabelText(C.contentWarning), 'مشاهد مؤثرة');
    await user.type(card.getByLabelText(C.references), 'سورة يس: 1-12');
    await user.selectOptions(card.getByLabelText(C.surah), '67');
    await user.click(screen.getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(mock.history.put.some((request) => request.url === `/admin/content/${ID}`)).toBe(true));
    expect(body<SaveContentRequest>(mock.history.put.find((request) => request.url === `/admin/content/${ID}`)).editorial).toEqual({
      sourceName: 'إذاعة القرآن',
      sourceUrl: 'https://example.org/yasin',
      contentWarning: 'مشاهد مؤثرة',
      references: 'سورة يس: 1-12',
      surahNumber: 67,
    });
  });

  it('lists the editorial page and the notifications in the menu of the dashboard for those who may open them', async () => {
    signInAs(mock, reviewer);
    mockEditorial(mock);
    finishApiMock(mock);
    renderApp('/admin/editorial');

    // The menu is drawn twice: beside the page on a wide screen and in a drawer on a narrow one.
    const menu = within((await screen.findAllByRole('navigation', { name: arAdmin.shell.sidebarLabel }))[0] as HTMLElement);

    expect(menu.getByRole('link', { name: arAdmin.nav.editorial })).toHaveAttribute('aria-current', 'page');
    expect(menu.queryByRole('link', { name: arAdmin.nav.notifications })).not.toBeInTheDocument();
    expect(menu.queryByRole('link', { name: arAdmin.nav.settings })).not.toBeInTheDocument();
  });
});

describe('what a visitor is told about an item', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
  });

  it('shows the notice above the item, and its references, its source and its surah below it', async () => {
    mock.onGet('/content/c1').reply(
      200,
      ok(
        contentDetails('c1', 'تفسير سورة يس', {
          type: 'Article',
          body: 'نص التفسير.',
          contentWarning: 'مشاهد مؤثرة',
          references: 'سورة يس: 1-12\nتفسير ابن كثير',
          sourceName: 'إذاعة القرآن',
          sourceUrl: 'https://example.org/yasin',
          surahNumber: 36,
        }),
      ),
    );
    mock.onGet('/content/c1/related').reply(200, ok([]));
    finishApiMock(mock);
    renderApp('/content/c1');

    const notice = await screen.findByRole('note');

    expect(notice).toHaveTextContent(`${arMedia.content.warning}: مشاهد مؤثرة`);

    const sources = within(screen.getByRole('region', { name: arMedia.content.sourcesTitle }));

    expect(sources.getByRole('link', { name: arMedia.content.surah.replace('{{name}}', 'يس') })).toHaveAttribute('href', '/quran/surah/36');
    expect(sources.getByText(/تفسير ابن كثير/)).toBeInTheDocument();

    const source = sources.getByRole('link', { name: /إذاعة القرآن/ });

    expect(source).toHaveAttribute('href', 'https://example.org/yasin');
    expect(source).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    expect(notice.compareDocumentPosition(screen.getByText('نص التفسير.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows none of it for an item that has none', async () => {
    mock.onGet('/content/c2').reply(200, ok(contentDetails('c2', 'مقال قصير', { type: 'Article', body: 'نص.' })));
    mock.onGet('/content/c2/related').reply(200, ok([]));
    finishApiMock(mock);
    renderApp('/content/c2');

    await screen.findByRole('heading', { level: 1, name: 'مقال قصير' });
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: arMedia.content.sourcesTitle })).not.toBeInTheDocument();
  });
});
