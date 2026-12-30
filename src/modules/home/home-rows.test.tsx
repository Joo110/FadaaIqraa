import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSIONS } from '@/modules/authentication';
import type { ContentSummary } from '@/modules/content';
import { createApiMock, finishApiMock, ok, paged, publicSettings, renderApp, signInAs, stations, users } from '@/test/harness';
import { adminRow, mockAdminHome } from '@/test/homeApi';
import type { HomeBackend } from '@/test/homeApi';
import { mockMedia } from '@/test/mediaApi';
import { mockAdminStations, mockPublicStations } from '@/test/stationApi';

import { HOME_SECTION_KEYS } from './types/home.types';
import type { HomeData } from './types/home.types';

const viewer = { ...users.superAdmin, roles: ['Viewer'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.settingsView] };

function lastBody(mock: MockAdapter, method: 'post' | 'put', pattern: RegExp): unknown {
  const request = mock.history[method].filter((entry) => pattern.test(entry.url ?? '')).at(-1);

  return request ? JSON.parse(request.data as string) : null;
}

async function rowsCard(): Promise<HTMLElement> {
  const list = await screen.findByRole('list', { name: 'صفوف المحتوى' });

  return list.closest('section') ?? (list.parentElement as HTMLElement);
}

describe('rows of the home page in the dashboard', () => {
  let mock: MockAdapter;
  let home: HomeBackend;

  beforeEach(() => {
    mock = createApiMock();
    mockAdminStations(mock);
    mockMedia(mock, []);
    home = mockAdminHome(mock, [], [
      adminRow('latest-videos', { title: 'أحدث المرئيات', titleAr: 'أحدث المرئيات', selection: 'Latest', contentType: 'Video', displayOrder: 1, shownItemCount: 6, translations: [{ languageCode: 'en', name: 'Latest videos' }] }),
      adminRow('ramadan', {
        title: 'مختارات رمضان',
        titleAr: 'مختارات رمضان',
        selection: 'Manual',
        displayOrder: 2,
        shownItemCount: 1,
        items: [
          { contentItemId: 'content-1', title: 'تلاوة خاشعة من الحرم', type: 'Video', status: 'Published', thumbnailUrl: null, isShown: true },
          { contentItemId: 'content-9', title: 'مسودة لم تُنشر', type: 'Article', status: 'Draft', thumbnailUrl: null, isShown: false },
        ],
      }),
      adminRow('empty', { title: 'صف فارغ', titleAr: 'صف فارغ', selection: 'Popular', stationId: 'station-2', stationName: 'إقرأ للقرآن الكريم', displayOrder: 3, shownItemCount: 0 }),
      adminRow('off', { title: 'صف موقوف', titleAr: 'صف موقوف', displayOrder: 4, isActive: false, isShownNow: false }),
    ]);
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists every row with how it is filled, its state and what visitors see of it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'صفوف المحتوى' });
    const [videos, ramadan, empty, off] = Array.from(list.children) as HTMLElement[];

    expect(within(videos as HTMLElement).getByText('أحدث المرئيات')).toBeInTheDocument();
    expect(within(videos as HTMLElement).getByText('أحدث المحتوى تلقائياً')).toBeInTheDocument();
    expect(within(videos as HTMLElement).getByText('فيديو')).toBeInTheDocument();
    expect(within(videos as HTMLElement).getByText('ظاهرة الآن')).toBeInTheDocument();
    expect(within(videos as HTMLElement).getByText(/العناصر الظاهرة الآن: 6/)).toBeInTheDocument();
    expect(within(ramadan as HTMLElement).getByText('اختيار يدوي')).toBeInTheDocument();
    expect(within(empty as HTMLElement).getByText('الأكثر مشاهدة تلقائياً')).toBeInTheDocument();
    expect(within(empty as HTMLElement).getByText('إقرأ للقرآن الكريم')).toBeInTheDocument();
    expect(within(empty as HTMLElement).getByText('لا شيء يُعرض الآن، فلا يظهر هذا الصف للزوار.')).toBeInTheDocument();
    expect(within(videos as HTMLElement).queryByText('لا شيء يُعرض الآن، فلا يظهر هذا الصف للزوار.')).not.toBeInTheDocument();
    expect(within(off as HTMLElement).getByText('موقوفة')).toBeInTheDocument();
  });

  it('adds a row that follows the latest content of one type and one channel', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const card = await rowsCard();
    await user.click(within(card).getByRole('button', { name: 'إضافة صف' }));

    const dialog = await screen.findByRole('dialog', { name: 'إضافة صف' });

    await user.type(within(dialog).getByLabelText(/^العنوان/), 'الأكثر مشاهدة في القرآن');
    await user.selectOptions(within(dialog).getByLabelText('طريقة ملء الصف'), 'Popular');
    await user.selectOptions(within(dialog).getByLabelText('نوع المحتوى'), 'Audio');
    await user.selectOptions(within(dialog).getByLabelText('المحطة'), 'station-2');
    const count = within(dialog).getByLabelText(/عدد العناصر/);
    await user.clear(count);
    await user.type(count, '6');

    expect(within(dialog).queryByRole('list', { name: 'عناصر الصف' })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows).toHaveLength(5));
    expect(lastBody(mock, 'post', /\/admin\/home\/rows$/)).toEqual({
      titleAr: 'الأكثر مشاهدة في القرآن',
      selection: 'Popular',
      contentType: 'Audio',
      stationId: 'station-2',
      itemCount: 6,
      contentItemIds: [],
      startsAt: null,
      endsAt: null,
      isActive: true,
      translations: [],
    });
    expect(await screen.findByText('الأكثر مشاهدة في القرآن')).toBeInTheDocument();
  });

  it('composes a row by hand: searches the published content, adds, orders and removes', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const card = await rowsCard();
    await user.click(within(card).getByRole('button', { name: 'إضافة صف' }));

    const dialog = await screen.findByRole('dialog', { name: 'إضافة صف' });

    await user.type(within(dialog).getByLabelText(/^العنوان/), 'مختارات العيد');
    await user.selectOptions(within(dialog).getByLabelText('طريقة ملء الصف'), 'Manual');

    expect(within(dialog).getByText('لم تُختر عناصر بعد')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('نوع المحتوى')).not.toBeInTheDocument();

    const results = await within(dialog).findByRole('list', { name: 'ابحث في المحتوى المنشور' });

    await user.click(await within(results).findByRole('button', { name: 'إضافة «تلاوة خاشعة من الحرم» إلى الصف' }));
    await user.click(within(results).getByRole('button', { name: 'إضافة «مقال عن آداب الصيام» إلى الصف' }));
    await user.click(within(results).getByRole('button', { name: 'إضافة «شرح الأربعين النووية» إلى الصف' }));

    // What is already in the row cannot be added a second time.
    expect(within(results).getByRole('button', { name: 'مضاف: تلاوة خاشعة من الحرم' })).toBeDisabled();

    const chosen = within(dialog).getByRole('list', { name: 'عناصر الصف' });

    await user.click(within(chosen).getByRole('button', { name: 'تحريك لأسفل: تلاوة خاشعة من الحرم' }));
    await user.click(within(chosen).getByRole('button', { name: 'إزالة «شرح الأربعين النووية» من الصف' }));

    expect(Array.from(chosen.children).map((item) => item.querySelector('.font-semibold.text-ink')?.textContent)).toEqual(['مقال عن آداب الصيام', 'تلاوة خاشعة من الحرم']);

    await user.type(within(dialog).getByRole('searchbox', { name: 'ابحث في المحتوى المنشور' }), 'الأربعين');
    await waitFor(() => expect(within(dialog).getByRole('list', { name: 'ابحث في المحتوى المنشور' }).children).toHaveLength(1));
    expect(mock.history.get.filter((request) => request.url === '/admin/content').at(-1)?.params).toMatchObject({ search: 'الأربعين', status: 'Published' });

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows).toHaveLength(5));
    expect(lastBody(mock, 'post', /\/admin\/home\/rows$/)).toMatchObject({
      titleAr: 'مختارات العيد',
      selection: 'Manual',
      contentType: null,
      stationId: null,
      contentItemIds: ['content-3', 'content-1'],
    });
  });

  it('edits a row chosen by hand and shows which of its items visitors do not see', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'صفوف المحتوى' });
    await user.click(within(list.children[1] as HTMLElement).getByRole('button', { name: 'تعديل' }));

    const dialog = await screen.findByRole('dialog', { name: 'تعديل الصف' });
    const chosen = within(dialog).getByRole('list', { name: 'عناصر الصف' });

    expect(within(chosen).getByText('غير منشور: لا يراه الزوار')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('طريقة ملء الصف')).toHaveValue('Manual');

    await user.click(within(chosen).getByRole('button', { name: 'إزالة «مسودة لم تُنشر» من الصف' }));
    await user.click(within(dialog).getByRole('checkbox', { name: /مفعّلة/ }));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows.find((row) => row.id === 'ramadan')?.isActive).toBe(false));
    expect(lastBody(mock, 'put', /\/admin\/home\/rows\/ramadan$/)).toMatchObject({ selection: 'Manual', contentItemIds: ['content-1'], isActive: false });
  });

  it('turns a row chosen by hand into an automatic one without sending its old items', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'صفوف المحتوى' });
    await user.click(within(list.children[1] as HTMLElement).getByRole('button', { name: 'تعديل' }));

    const dialog = await screen.findByRole('dialog', { name: 'تعديل الصف' });
    await user.selectOptions(within(dialog).getByLabelText('طريقة ملء الصف'), 'Latest');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows.find((row) => row.id === 'ramadan')?.selection).toBe('Latest'));
    expect(lastBody(mock, 'put', /\/admin\/home\/rows\/ramadan$/)).toMatchObject({ selection: 'Latest', contentItemIds: [], contentType: null, stationId: null });
  });

  it('refuses an impossible number of items before anything is sent', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const card = await rowsCard();
    await user.click(within(card).getByRole('button', { name: 'إضافة صف' }));

    const dialog = await screen.findByRole('dialog', { name: 'إضافة صف' });
    await user.type(within(dialog).getByLabelText(/^العنوان/), 'صف');
    const count = within(dialog).getByLabelText(/عدد العناصر/);
    await user.clear(count);
    await user.type(count, '80');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('من 1 إلى 50');
    expect(mock.history.post.filter((request) => request.url === '/admin/home/rows')).toHaveLength(0);
  });

  it('reorders the rows and deletes one after asking', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'صفوف المحتوى' });

    await user.click(within(list.children[0] as HTMLElement).getByRole('button', { name: 'تحريك لأسفل' }));
    await waitFor(() => expect(lastBody(mock, 'put', /\/admin\/home\/rows\/order$/)).toEqual({ ids: ['ramadan', 'latest-videos', 'empty', 'off'] }));

    await user.click(within(await screen.findByRole('list', { name: 'صفوف المحتوى' })).getAllByRole('button', { name: 'حذف' })[3] as HTMLElement);
    const confirm = await screen.findByRole('dialog', { name: 'تأكيد الحذف' });
    await user.click(within(confirm).getByRole('button', { name: 'حذف' }));

    await waitFor(() => expect(home.rows.map((row) => row.id)).not.toContain('off'));
    expect(mock.history.delete.map((request) => request.url)).toEqual(['/admin/home/rows/off']);
  });

  it('lets a viewer look without changing anything', async () => {
    signInAs(mock, viewer);
    finishApiMock(mock);
    renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'صفوف المحتوى' });

    expect(list.children).toHaveLength(4);
    expect(within(list).queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة صف' })).not.toBeInTheDocument();
  });
});

function summary(id: string, title: string): ContentSummary {
  return {
    id,
    slug: id,
    title,
    summary: null,
    type: 'Video',
    thumbnailUrl: null,
    authorName: null,
    durationSeconds: null,
    languageCode: 'ar',
    stationId: 'station-2',
    stationSlug: 'quran-kareem',
    stationName: 'إقرأ للقرآن الكريم',
    stationNameAr: 'إقرأ للقرآن الكريم',
    stationNameEn: null,
    categoryId: null,
    categoryName: null,
    categoryNameAr: null,
    categoryNameEn: null,
    ageGroup: null,
    isFeatured: false,
    startsAt: null,
    publishedAt: '2026-12-01T10:00:00Z',
    viewCount: 0,
  } as ContentSummary;
}

function homeData(overrides: Partial<HomeData>): HomeData {
  return {
    settings: publicSettings,
    stations,
    liveStations: [],
    featuredContent: [summary('featured-1', 'محتوى مميز')],
    latestContent: [],
    popularContent: [],
    academies: [],
    featuredCourses: [],
    banners: [],
    sections: [...HOME_SECTION_KEYS],
    ...overrides,
  };
}

describe('rows of the home page for visitors', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/questions').reply(200, ok(paged([])));
    mockPublicStations(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('follow the content showcase, each under its title, in the order of the API', async () => {
    mock.onGet('/home').reply(200, ok(homeData({
      rows: [
        { id: 'row-1', title: 'مختارات رمضان', items: [summary('picked-1', 'تلاوة مختارة'), summary('picked-2', 'درس مختار')] },
        { id: 'row-2', title: 'أحدث الوثائقيات', items: [summary('doc-1', 'وثائقي جديد')] },
      ],
    })));
    finishApiMock(mock);
    renderApp('/');

    const first = await screen.findByRole('region', { name: 'مختارات رمضان' });
    const second = screen.getByRole('region', { name: 'أحدث الوثائقيات' });

    expect(within(first).getByRole('heading', { level: 2, name: 'مختارات رمضان' })).toBeInTheDocument();
    expect(within(first).getAllByRole('listitem').map((item) => within(item).getByRole('heading').textContent)).toEqual(['تلاوة مختارة', 'درس مختار']);
    expect(within(second).getByText('وثائقي جديد')).toBeInTheDocument();
    expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('محتوى مميز').compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('are left out together with the content showcase when it is switched off', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ sections: ['stations'], rows: [{ id: 'row-1', title: 'مختارات رمضان', items: [summary('picked-1', 'تلاوة مختارة')] }] })));
    finishApiMock(mock);
    renderApp('/');

    await screen.findAllByText('إقرأ للقرآن الكريم');
    expect(screen.queryByRole('region', { name: 'مختارات رمضان' })).not.toBeInTheDocument();
  });

  it('draw nothing for an API that sends no rows, or a row without items', async () => {
    mock.onGet('/home').reply(200, ok(homeData({ rows: [{ id: 'row-1', title: 'صف بلا عناصر', items: [] }] })));
    finishApiMock(mock);
    renderApp('/');

    await screen.findByText('محتوى مميز');
    expect(screen.queryByText('صف بلا عناصر')).not.toBeInTheDocument();
  });
});
