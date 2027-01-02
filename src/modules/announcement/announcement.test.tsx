import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSIONS } from '@/modules/authentication';
import { HOME_SECTION_KEYS } from '@/modules/home/types/home.types';
import { createApiMock, fail, finishApiMock, ok, paged, publicSettings, renderApp, signInAs, stations, users } from '@/test/harness';
import { mockPublicStations } from '@/test/stationApi';

import { ANNOUNCEMENT_CACHE_KEY } from './services/announcementStorage';
import type { AdminAnnouncement, Announcement, FeedbackEntry, SaveAnnouncementRequest } from './types/announcement.types';

const DISMISSED_KEY = 'fadaa-iqraa.announcement.dismissed';
const BETA_TEXT = 'فضاء إقرأ في مرحلته التجريبية، ونعمل باستمرار على تطوير تجربتكم. نسعد بملاحظاتكم واقتراحاتكم.';

function announcement(overrides: Partial<Announcement> = {}): Announcement {
  return { id: 'announcement-1', revision: 1, text: BETA_TEXT, showBadge: true, showFeedback: true, isDismissible: true, ...overrides };
}

function lastBody(mock: MockAdapter, method: 'post' | 'put', url: string): unknown {
  const request = mock.history[method].filter((entry) => entry.url === url).at(-1);

  return request ? JSON.parse(request.data as string) : null;
}

function announcementRequests(mock: MockAdapter): number {
  return mock.history.get.filter((request) => request.url === '/announcement').length;
}

describe('announcement above the main menu', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/categories/content').reply(200, ok([]));
    mockPublicStations(mock);
  });

  afterEach(() => {
    mock.restore();
    delete window.__fadaaIqraaHome;
    delete window.__fadaaIqraaAnnouncement;
  });

  it('shows the text an administrator wrote, with the Beta mark, above the menu', async () => {
    mock.onGet('/announcement').reply(200, ok(announcement()));
    finishApiMock(mock);
    renderApp('/discover');

    const bar = await screen.findByRole('complementary', { name: 'إعلان' });

    expect(within(bar).getByText(BETA_TEXT)).toBeInTheDocument();
    expect(within(bar).getByText('تجريبي')).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'أرسل ملاحظتك' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'إغلاق الإعلان' })).toBeInTheDocument();
    expect(bar.compareDocumentPosition(screen.getByRole('banner')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows only what the administrator switched on', async () => {
    mock.onGet('/announcement').reply(200, ok(announcement({ showBadge: false, showFeedback: false, isDismissible: false })));
    finishApiMock(mock);
    renderApp('/discover');

    const bar = await screen.findByRole('complementary', { name: 'إعلان' });

    expect(within(bar).queryByText('تجريبي')).not.toBeInTheDocument();
    expect(within(bar).queryByRole('button')).not.toBeInTheDocument();
  });

  it('draws nothing while no announcement is scheduled, and remembers that', async () => {
    mock.onGet('/announcement').reply(200, ok(null));
    finishApiMock(mock);
    renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(ANNOUNCEMENT_CACHE_KEY) ?? '{}')).toMatchObject({ language: 'ar', announcement: null }));
    expect(screen.queryByRole('complementary', { name: 'إعلان' })).not.toBeInTheDocument();
  });

  it('stays closed for a visitor who closed it, until it is to be shown again to everyone', async () => {
    mock.onGet('/announcement').reply(200, ok(announcement()));
    finishApiMock(mock);
    const first = renderApp('/discover');

    await first.user.click(within(await screen.findByRole('complementary', { name: 'إعلان' })).getByRole('button', { name: 'إغلاق الإعلان' }));

    expect(screen.queryByRole('complementary', { name: 'إعلان' })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(DISMISSED_KEY)).toBe('announcement-1:1');
    first.unmount();

    // The next visit: the same announcement stays away.
    renderApp('/discover').unmount();
    const second = renderApp('/discover');
    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });
    await waitFor(() => expect(announcementRequests(mock)).toBeGreaterThan(0));
    expect(screen.queryByRole('complementary', { name: 'إعلان' })).not.toBeInTheDocument();
    second.unmount();

    // The administrator asked for it to be shown again: its revision went up.
    mock.onGet('/announcement').reply(200, ok(announcement({ revision: 2, text: 'نص جديد للجميع' })));
    window.localStorage.removeItem(ANNOUNCEMENT_CACHE_KEY);
    renderApp('/discover');

    expect(await within(await screen.findByRole('complementary', { name: 'إعلان' })).findByText('نص جديد للجميع')).toBeInTheDocument();
  });

  it('draws the bar of the last visit with the page and does not ask again while that answer is recent', async () => {
    window.localStorage.setItem(ANNOUNCEMENT_CACHE_KEY, JSON.stringify({ language: 'ar', announcement: announcement({ text: 'نص من الزيارة السابقة' }), at: Date.now() - 60_000 }));
    mock.onGet('/announcement').reply(200, ok(announcement({ text: 'نص أحدث' })));
    finishApiMock(mock);
    renderApp('/discover');

    await screen.findByRole('heading', { level: 1, name: 'اكتشف' });

    expect(within(screen.getByRole('complementary', { name: 'إعلان' })).getByText('نص من الزيارة السابقة')).toBeInTheDocument();
    expect(announcementRequests(mock)).toBe(0);
  });

  it('checks an older answer again and shows what changed', async () => {
    window.localStorage.setItem(ANNOUNCEMENT_CACHE_KEY, JSON.stringify({ language: 'ar', announcement: announcement({ text: 'نص من الزيارة السابقة' }), at: Date.now() - 10 * 60_000 }));
    mock.onGet('/announcement').reply(200, ok(announcement({ text: 'نص أحدث' })));
    finishApiMock(mock);
    renderApp('/discover');

    expect(await screen.findByText('نص أحدث')).toBeInTheDocument();
    expect(announcementRequests(mock)).toBe(1);
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(ANNOUNCEMENT_CACHE_KEY) ?? '{}')).toMatchObject({ announcement: { text: 'نص أحدث' } }));
  });

  it('does not use what was kept for another language', async () => {
    window.localStorage.setItem(ANNOUNCEMENT_CACHE_KEY, JSON.stringify({ language: 'en', announcement: announcement({ text: 'A text in English' }), at: Date.now() }));
    mock.onGet('/announcement').reply(200, ok(announcement()));
    finishApiMock(mock);
    renderApp('/discover');

    expect(await screen.findByText(BETA_TEXT)).toBeInTheDocument();
    expect(screen.queryByText('A text in English')).not.toBeInTheDocument();
  });

  it('takes the announcement from the home answer that was asked for before the application started', async () => {
    const home = {
      settings: publicSettings,
      stations,
      liveStations: [],
      featuredContent: [],
      latestContent: [],
      popularContent: [],
      academies: [],
      featuredCourses: [],
      banners: [],
      sections: [...HOME_SECTION_KEYS],
      announcement: announcement({ text: 'جاء مع الصفحة الرئيسية' }),
    };

    window.__fadaaIqraaHome = { language: 'ar', data: Promise.resolve(home) };
    mock.onGet('/questions').reply(200, ok(paged([])));
    finishApiMock(mock);
    renderApp('/');

    expect(await screen.findByText('جاء مع الصفحة الرئيسية')).toBeInTheDocument();
    await screen.findByText('المحطات', { selector: 'dt' });
    // One request served the page and the bar: neither was asked for a second time.
    expect(announcementRequests(mock)).toBe(0);
    expect(mock.history.get.filter((request) => request.url === '/home')).toHaveLength(0);
  });

  it('takes the announcement that was asked for before the application started on another page', async () => {
    window.__fadaaIqraaAnnouncement = { language: 'ar', data: Promise.resolve(announcement({ text: 'سُئل عنه قبل بدء التطبيق' })) };
    mock.onGet('/announcement').reply(200, ok(announcement({ text: 'جواب ثانٍ لا حاجة إليه' })));
    finishApiMock(mock);
    renderApp('/discover');

    expect(await screen.findByText('سُئل عنه قبل بدء التطبيق')).toBeInTheDocument();
    expect(announcementRequests(mock)).toBe(0);
    // Handed out once: the next question goes to the API.
    expect(window.__fadaaIqraaAnnouncement).toBeUndefined();
  });

  it('asks the API itself when the request made before the application failed, or was made in another language', async () => {
    const failed = Promise.reject(new Error('announcement 503'));

    failed.catch(() => undefined);
    window.__fadaaIqraaAnnouncement = { language: 'ar', data: failed };
    mock.onGet('/announcement').reply(200, ok(announcement({ text: 'من الواجهة البرمجية' })));
    finishApiMock(mock);
    const first = renderApp('/discover');

    expect(await screen.findByText('من الواجهة البرمجية')).toBeInTheDocument();
    expect(announcementRequests(mock)).toBe(1);
    first.unmount();

    window.localStorage.clear();
    window.__fadaaIqraaAnnouncement = { language: 'en', data: Promise.resolve(announcement({ text: 'A text in English' })) };
    renderApp('/discover');

    expect(await screen.findByText('من الواجهة البرمجية')).toBeInTheDocument();
    expect(screen.queryByText('A text in English')).not.toBeInTheDocument();
    expect(announcementRequests(mock)).toBe(2);
  });

  it('takes feedback from a visitor: what kind, the message, and an address for an answer if they want one', async () => {
    mock.onGet('/announcement').reply(200, ok(announcement()));
    mock.onPost('/feedback').reply(201, ok({ id: 'feedback-1', createdAt: '2026-12-31T10:00:00Z' }));
    finishApiMock(mock);
    const { user } = renderApp('/discover?type=Documentary');

    await user.click(within(await screen.findByRole('complementary', { name: 'إعلان' })).getByRole('button', { name: 'أرسل ملاحظتك' }));
    const dialog = await screen.findByRole('dialog', { name: 'ملاحظاتك' });

    await user.type(within(dialog).getByLabelText(/^رسالتك/), 'جيد');
    await user.type(within(dialog).getByLabelText(/بريد إلكتروني للرد/), 'not-an-address');
    await user.click(within(dialog).getByRole('button', { name: 'إرسال' }));

    expect(await within(dialog).findByText('اكتب 5 أحرف على الأقل.')).toBeInTheDocument();
    expect(within(dialog).getByText('أدخل بريداً إلكترونياً صحيحاً')).toBeInTheDocument();
    expect(mock.history.post.filter((request) => request.url === '/feedback')).toHaveLength(0);

    await user.selectOptions(within(dialog).getByLabelText('نوع الملاحظة'), 'Problem');
    await user.clear(within(dialog).getByLabelText(/^رسالتك/));
    await user.type(within(dialog).getByLabelText(/^رسالتك/), '  الصوت يتقطع في البث المباشر  ');
    await user.clear(within(dialog).getByLabelText(/بريد إلكتروني للرد/));
    await user.type(within(dialog).getByLabelText(/بريد إلكتروني للرد/), 'visitor@example.org');
    await user.click(within(dialog).getByRole('button', { name: 'إرسال' }));

    expect(await screen.findByText('شكراً لك. وصلتنا ملاحظتك.')).toBeInTheDocument();
    expect(lastBody(mock, 'post', '/feedback')).toEqual({ category: 'Problem', message: 'الصوت يتقطع في البث المباشر', email: 'visitor@example.org', pagePath: '/discover?type=Documentary' });
  });

  it('does not ask a member for an address, and shows what the server refuses next to the field', async () => {
    signInAs(mock, users.member);
    mock.onGet('/announcement').reply(200, ok(announcement()));
    mock.onPost('/feedback').replyOnce(400, fail('validation_error', 'One or more validation errors occurred.', { message: ['Too short.'] }, { message: ['min_length'] }));
    mock.onPost('/feedback').reply(201, ok({ id: 'feedback-2', createdAt: '2026-12-31T10:00:00Z' }));
    finishApiMock(mock);
    const { user } = renderApp('/discover');

    await user.click(within(await screen.findByRole('complementary', { name: 'إعلان' })).getByRole('button', { name: 'أرسل ملاحظتك' }));
    const dialog = await screen.findByRole('dialog', { name: 'ملاحظاتك' });

    expect(within(dialog).queryByLabelText(/بريد إلكتروني للرد/)).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/^رسالتك/), 'اقتراح لإضافة قسم للتفسير');
    await user.click(within(dialog).getByRole('button', { name: 'إرسال' }));

    await waitFor(() => expect(within(dialog).getByLabelText(/^رسالتك/)).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.queryByText('شكراً لك. وصلتنا ملاحظتك.')).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'إرسال' }));

    expect(await screen.findByText('شكراً لك. وصلتنا ملاحظتك.')).toBeInTheDocument();
    expect(lastBody(mock, 'post', '/feedback')).toEqual({ category: 'Suggestion', message: 'اقتراح لإضافة قسم للتفسير', email: null, pagePath: '/discover' });
  });
});

function adminAnnouncement(overrides: Partial<AdminAnnouncement> = {}): AdminAnnouncement {
  return {
    id: 'announcement-1',
    text: BETA_TEXT,
    textAr: BETA_TEXT,
    showBadge: true,
    showFeedback: true,
    isDismissible: true,
    isActive: true,
    startsAt: null,
    endsAt: null,
    revision: 1,
    isShownNow: true,
    updatedAt: null,
    translations: [{ languageCode: 'en', text: 'Fadaa Iqraa is currently in Beta.' }],
    ...overrides,
  };
}

function feedback(id: string, overrides: Partial<FeedbackEntry> = {}): FeedbackEntry {
  return {
    id,
    category: 'Suggestion',
    message: `ملاحظة ${id}`,
    email: null,
    pagePath: '/',
    languageCode: 'ar',
    userId: null,
    userName: null,
    status: 'New',
    createdAt: '2026-12-30T10:00:00Z',
    reviewedAt: null,
    ...overrides,
  };
}

const settingsViewer = { ...users.superAdmin, roles: ['Viewer'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.settingsView, PERMISSIONS.feedbackView] };

describe('announcement and feedback in the dashboard', () => {
  let mock: MockAdapter;
  let stored: AdminAnnouncement;
  let entries: FeedbackEntry[];

  beforeEach(() => {
    mock = createApiMock();
    stored = adminAnnouncement();
    entries = [
      feedback('one', { message: 'الصوت يتقطع في البث', category: 'Problem', email: 'visitor@example.org', pagePath: '/live/fajr' }),
      feedback('two', { message: 'أضيفوا قسماً للتفسير', userId: 'user-1', userName: 'أحمد سالم', languageCode: 'en' }),
      feedback('three', { message: 'شكراً على المنصة', category: 'Other', status: 'Reviewed', reviewedAt: '2026-12-30T12:00:00Z' }),
    ];

    mock.onGet('/admin/announcement').reply(() => [200, ok(stored)]);
    mock.onPut('/admin/announcement').reply((config) => {
      const request = JSON.parse(config.data as string) as SaveAnnouncementRequest;
      const { showAgain, ...fields } = request;

      stored = { ...stored, ...fields, text: request.textAr, revision: stored.revision + (showAgain ? 1 : 0), isShownNow: request.isActive, updatedAt: '2026-12-31T10:00:00Z' };

      return [200, ok(stored)];
    });

    mock.onGet('/admin/feedback/summary').reply(() => [
      200,
      ok({ new: entries.filter((entry) => entry.status === 'New').length, reviewed: entries.filter((entry) => entry.status === 'Reviewed').length, archived: entries.filter((entry) => entry.status === 'Archived').length }),
    ]);
    mock.onGet('/admin/feedback').reply((config) => {
      const params = (config.params ?? {}) as { status?: string; category?: string; search?: string };
      const items = entries.filter(
        (entry) => (!params.status || entry.status === params.status) && (!params.category || entry.category === params.category) && (!params.search || entry.message.includes(params.search)),
      );

      return [200, ok({ items, page: 1, pageSize: 20, totalCount: items.length, totalPages: 1, hasPreviousPage: false, hasNextPage: false })];
    });
    mock.onPut(/\/admin\/feedback\/[^/]+\/status$/).reply((config) => {
      const id = config.url?.split('/').at(-2);
      const { status } = JSON.parse(config.data as string) as { status: FeedbackEntry['status'] };

      entries = entries.map((entry) => (entry.id === id ? { ...entry, status } : entry));

      return [200, ok(entries.find((entry) => entry.id === id))];
    });
    mock.onDelete(/\/admin\/feedback\/[^/]+$/).reply((config) => {
      entries = entries.filter((entry) => !config.url?.endsWith(`/${entry.id}`));

      return [204];
    });
  });

  afterEach(() => {
    mock.restore();
  });

  it('shows the announcement as visitors see it while it is being written', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/announcement');

    expect(await screen.findByRole('heading', { level: 1, name: 'شريط الإعلان' })).toBeInTheDocument();
    const preview = await screen.findByRole('complementary', { name: 'إعلان' });

    expect(within(preview).getByText(BETA_TEXT)).toBeInTheDocument();
    expect(within(preview).getByText('تجريبي')).toBeInTheDocument();
    expect(screen.getByText('ظاهرة الآن')).toBeInTheDocument();

    const text = screen.getByLabelText(/^نص الإعلان\s?\*?$/);
    await user.clear(text);
    await user.type(text, 'صيانة قصيرة مساء اليوم');
    await user.click(screen.getByRole('checkbox', { name: 'إظهار علامة «تجريبي»' }));
    await user.click(screen.getByRole('checkbox', { name: 'إظهار زر الملاحظات' }));

    expect(within(preview).getByText('صيانة قصيرة مساء اليوم')).toBeInTheDocument();
    expect(within(preview).queryByText('تجريبي')).not.toBeInTheDocument();
    expect(within(preview).queryByRole('button', { name: 'أرسل ملاحظتك' })).not.toBeInTheDocument();
    expect(within(preview).getByRole('button', { name: 'إغلاق الإعلان' })).toBeInTheDocument();
  });

  it('saves the text with its translations, its schedule, and the wish to show it again to everyone', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/announcement');

    const text = await screen.findByLabelText(/^نص الإعلان\s?\*?$/);
    const save = screen.getByRole('button', { name: 'حفظ' });

    // Nothing to save until something changes.
    expect(save).toBeDisabled();
    expect(screen.getByLabelText(/نص الإعلان \(English\)/)).toHaveValue('Fadaa Iqraa is currently in Beta.');

    await user.clear(text);
    await user.click(screen.getByRole('checkbox', { name: /إظهاره مجدداً لمن أغلقه/ }));
    await user.click(save);

    expect(await screen.findByText('هذا الحقل مطلوب')).toBeInTheDocument();
    expect(mock.history.put).toHaveLength(0);

    await user.type(text, 'نسخة جديدة من المنصة');
    await user.clear(screen.getByLabelText(/نص الإعلان \(English\)/));
    await user.type(screen.getByLabelText(/نص الإعلان \(English\)/), 'A new version of the platform');
    await user.type(screen.getByLabelText('يبدأ الظهور'), '2027-01-05T08:00');
    await user.click(save);

    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect(lastBody(mock, 'put', '/admin/announcement')).toEqual({
      textAr: 'نسخة جديدة من المنصة',
      showBadge: true,
      showFeedback: true,
      isDismissible: true,
      isActive: true,
      showAgain: true,
      startsAt: new Date('2027-01-05T08:00').toISOString(),
      endsAt: null,
      translations: [{ languageCode: 'en', text: 'A new version of the platform' }],
    });
    expect(stored.revision).toBe(2);
    // The wish to show it again is asked once, not kept ticked for the next save.
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /إظهاره مجدداً لمن أغلقه/ })).not.toBeChecked());
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeDisabled();
  });

  it('lets someone who may only look read the announcement without changing it', async () => {
    signInAs(mock, settingsViewer);
    finishApiMock(mock);
    renderApp('/admin/announcement');

    expect(await screen.findByLabelText(/^نص الإعلان\s?\*?$/)).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /^إظهار الإعلان/ })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'حفظ' })).not.toBeInTheDocument();
  });

  it('lists the feedback with who sent it and from where, and counts it by state', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/feedback');

    expect(await screen.findByRole('heading', { level: 1, name: 'ملاحظات الزوار' })).toBeInTheDocument();
    expect(await screen.findByText('جديدة: 2 · تمت مراجعتها: 1 · مؤرشفة: 0')).toBeInTheDocument();

    const table = await screen.findByRole('table', { name: 'ملاحظات الزوار' });
    const [, first, second, third] = within(table).getAllByRole('row') as HTMLElement[];

    expect(within(first as HTMLElement).getByText('الصوت يتقطع في البث')).toBeInTheDocument();
    expect(within(first as HTMLElement).getByText('مشكلة')).toBeInTheDocument();
    expect(within(first as HTMLElement).getByText('زائر')).toBeInTheDocument();
    expect(within(first as HTMLElement).getByRole('link', { name: 'visitor@example.org' })).toHaveAttribute('href', 'mailto:visitor@example.org');
    expect(within(first as HTMLElement).getByText('/live/fajr')).toBeInTheDocument();
    expect(within(first as HTMLElement).getByText('جديدة')).toBeInTheDocument();
    expect(within(second as HTMLElement).getByText('أحمد سالم')).toBeInTheDocument();
    expect(within(second as HTMLElement).getByText('EN')).toBeInTheDocument();
    expect(within(third as HTMLElement).getByText('تمت مراجعتها')).toBeInTheDocument();
  });

  it('narrows the list by state, kind and words', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/feedback');

    const table = await screen.findByRole('table', { name: 'ملاحظات الزوار' });
    await within(table).findByText('الصوت يتقطع في البث');

    await user.selectOptions(screen.getByLabelText('الحالة'), 'Reviewed');
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'ملاحظات الزوار' })).getAllByRole('row')).toHaveLength(2));
    expect(mock.history.get.filter((request) => request.url === '/admin/feedback').at(-1)?.params).toMatchObject({ status: 'Reviewed', page: 1, pageSize: 20 });

    await user.selectOptions(screen.getByLabelText('الحالة'), '');
    await user.selectOptions(screen.getByLabelText('نوع الملاحظة'), 'Problem');
    await waitFor(() => expect(mock.history.get.filter((request) => request.url === '/admin/feedback').at(-1)?.params).toMatchObject({ category: 'Problem' }));
    expect(mock.history.get.filter((request) => request.url === '/admin/feedback').at(-1)?.params).not.toHaveProperty('status', 'Reviewed');
  });

  it('marks a message as reviewed, archives it and deletes it after asking', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/feedback');

    const row = async (text: string) => (await within(await screen.findByRole('table', { name: 'ملاحظات الزوار' })).findByText(text)).closest('tr') as HTMLElement;

    await user.click(within(await row('الصوت يتقطع في البث')).getByRole('button', { name: 'تعليم كمراجَعة' }));

    await waitFor(() => expect(entries.find((entry) => entry.id === 'one')?.status).toBe('Reviewed'));
    expect(lastBody(mock, 'put', '/admin/feedback/one/status')).toEqual({ status: 'Reviewed' });
    expect(await screen.findByText('جديدة: 1 · تمت مراجعتها: 2 · مؤرشفة: 0')).toBeInTheDocument();
    // What a message already is, is not offered for it.
    await waitFor(async () => expect(within(await row('الصوت يتقطع في البث')).queryByRole('button', { name: 'تعليم كمراجَعة' })).not.toBeInTheDocument());

    await user.click(within(await row('الصوت يتقطع في البث')).getByRole('button', { name: 'أرشفة' }));
    await waitFor(() => expect(entries.find((entry) => entry.id === 'one')?.status).toBe('Archived'));

    await user.click(within(await row('شكراً على المنصة')).getByRole('button', { name: 'حذف' }));
    expect(mock.history.delete).toHaveLength(0);
    await user.click(within(await screen.findByRole('dialog', { name: 'تأكيد الحذف' })).getByRole('button', { name: 'حذف' }));

    expect(await screen.findByText('تم الحذف بنجاح')).toBeInTheDocument();
    expect(mock.history.delete.map((request) => request.url)).toEqual(['/admin/feedback/three']);
    await waitFor(() => expect(screen.queryByText('شكراً على المنصة')).not.toBeInTheDocument());
  });

  it('lets someone who may only read the feedback do nothing else with it', async () => {
    signInAs(mock, settingsViewer);
    finishApiMock(mock);
    renderApp('/admin/feedback');

    const table = await screen.findByRole('table', { name: 'ملاحظات الزوار' });
    await within(table).findByText('الصوت يتقطع في البث');

    expect(within(table).queryByRole('button')).not.toBeInTheDocument();
  });

  it('keeps both pages closed, and out of the menu, for someone without the permission', async () => {
    signInAs(mock, { ...users.superAdmin, roles: ['ContentManager'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.contentView] });
    finishApiMock(mock);
    const first = renderApp('/admin/feedback');

    expect(await screen.findByRole('heading', { name: 'الدخول غير مصرّح' })).toBeInTheDocument();
    const sidebar = screen.getAllByRole('navigation', { name: 'أقسام لوحة التحكم' })[0] as HTMLElement;
    expect(within(sidebar).queryByRole('link', { name: 'ملاحظات الزوار' })).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole('link', { name: 'شريط الإعلان' })).not.toBeInTheDocument();
    first.unmount();

    renderApp('/admin/announcement');
    expect(await screen.findByRole('heading', { name: 'الدخول غير مصرّح' })).toBeInTheDocument();
    expect(mock.history.get.some((request) => request.url?.startsWith('/admin/announcement') || request.url?.startsWith('/admin/feedback'))).toBe(false);
  });
});
