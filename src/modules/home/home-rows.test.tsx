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

const LIST = 'ترتيب الصفحة الرئيسية';

async function line(title: string): Promise<HTMLElement> {
  const list = await screen.findByRole('list', { name: LIST });

  return (await within(list).findByText(title)).closest('li') as HTMLElement;
}

/** Opens the editor of a new section: the list of templates comes first, and offers an empty section. */
async function openNewSection(user: ReturnType<typeof renderApp>['user']): Promise<HTMLElement> {
  await user.click(await screen.findByRole('button', { name: 'إضافة قسم' }));
  await user.click(within(await screen.findByRole('dialog', { name: 'اختر قسماً' })).getByRole('button', { name: 'ابدأ من قسم فارغ' }));

  return screen.findByRole('dialog', { name: 'إضافة قسم' });
}

const NO_FILTERS = {
  categoryId: null,
  contentLanguage: null,
  ageGroup: null,
  childrenOnly: false,
  rightsType: null,
  minDurationSeconds: null,
  maxDurationSeconds: null,
  periodDays: null,
  podcastCategoryId: null,
  targetLanguages: [],
};

describe('sections of the home page in the dashboard', () => {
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

  it('lists every section after the blocks with how it is filled, its state and what visitors see of it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: LIST });
    const videos = await line('أحدث المرئيات');
    const [ramadan, empty, off] = [await line('مختارات رمضان'), await line('صف فارغ'), await line('صف موقوف')];

    // Six blocks, then the four sections in their own order.
    expect(Array.from(list.children).slice(6)).toEqual([videos, ramadan, empty, off]);
    expect(within(videos).getByText('أحدث المحتوى تلقائياً')).toBeInTheDocument();
    expect(within(videos).getByText('فيديو')).toBeInTheDocument();
    expect(within(videos).getByText('ظاهرة الآن')).toBeInTheDocument();
    expect(within(videos).getByText(/العناصر الظاهرة الآن: 6/)).toBeInTheDocument();
    expect(within(ramadan).getByText('اختيار يدوي')).toBeInTheDocument();
    expect(within(empty).getByText('الأكثر مشاهدة تلقائياً')).toBeInTheDocument();
    expect(within(empty).getByText('إقرأ للقرآن الكريم')).toBeInTheDocument();
    expect(within(empty).getByText('لا شيء يُعرض الآن، فلا يظهر هذا القسم للزوار.')).toBeInTheDocument();
    expect(within(videos).queryByText('لا شيء يُعرض الآن، فلا يظهر هذا القسم للزوار.')).not.toBeInTheDocument();
    expect(within(off).getByText('موقوفة')).toBeInTheDocument();
  });

  it('adds a section that follows the most viewed content of one type and one channel', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const dialog = await openNewSection(user);

    await user.type(within(dialog).getByLabelText(/^العنوان/), 'الأكثر مشاهدة في القرآن');
    await user.selectOptions(within(dialog).getByLabelText('طريقة ملء القسم'), 'Popular');
    await user.selectOptions(within(dialog).getByLabelText('نوع المحتوى'), 'Audio');
    await waitFor(() => expect(within(within(dialog).getByLabelText('المحطة')).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(within(dialog).getByLabelText('المحطة'), 'station-2');
    const count = within(dialog).getByLabelText(/عدد العناصر/);
    await user.clear(count);
    await user.type(count, '6');

    expect(within(dialog).queryByRole('list', { name: 'عناصر القسم' })).not.toBeInTheDocument();
    // Only the trending rule counts days.
    expect(within(dialog).queryByLabelText(/عدد الأيام المحتسبة/)).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows).toHaveLength(5));
    expect(lastBody(mock, 'post', /\/admin\/home\/rows$/)).toEqual({
      titleAr: 'الأكثر مشاهدة في القرآن',
      selection: 'Popular',
      contentType: 'Audio',
      stationId: 'station-2',
      style: 'Standard',
      ...NO_FILTERS,
      itemCount: 6,
      contentItemIds: [],
      startsAt: null,
      endsAt: null,
      isActive: true,
      translations: [],
    });
    expect(await screen.findByText('الأكثر مشاهدة في القرآن')).toBeInTheDocument();
  });

  it('adds a trending section narrowed by category, language, audience, duration and the days that count', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const dialog = await openNewSection(user);

    await user.type(within(dialog).getByLabelText(/^العنوان/), 'رائج للأطفال');
    await user.selectOptions(within(dialog).getByLabelText('طريقة ملء القسم'), 'Trending');
    await user.selectOptions(within(dialog).getByLabelText('شكل البطاقات'), 'Cinematic');
    await waitFor(() => expect(within(within(dialog).getByLabelText('التصنيف')).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(within(dialog).getByLabelText('التصنيف'), 'category-quran');
    await user.selectOptions(within(dialog).getByLabelText('لغة المحتوى'), 'en');
    await user.selectOptions(within(dialog).getByLabelText('عمر الجمهور'), 'children');
    await user.selectOptions(within(dialog).getByLabelText('الحقوق'), 'OriginalProduction');
    await user.type(within(dialog).getByLabelText('أقصر مدة بالدقائق'), '20');
    await user.type(within(dialog).getByLabelText('أطول مدة بالدقائق'), '5');
    const days = within(dialog).getByLabelText(/عدد الأيام المحتسبة/);
    await user.clear(days);
    await user.type(days, '3');
    await user.click(within(within(dialog).getByRole('group', { name: 'لغات الواجهة' })).getByRole('checkbox', { name: 'English' }));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByText('أطول مدة يجب ألا تقل عن أقصر مدة.')).toBeInTheDocument();
    expect(mock.history.post.filter((request) => request.url === '/admin/home/rows')).toHaveLength(0);

    await user.clear(within(dialog).getByLabelText('أطول مدة بالدقائق'));
    await user.type(within(dialog).getByLabelText('أطول مدة بالدقائق'), '45');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows).toHaveLength(5));
    expect(lastBody(mock, 'post', /\/admin\/home\/rows$/)).toMatchObject({
      selection: 'Trending',
      style: 'Cinematic',
      contentType: null,
      stationId: null,
      categoryId: 'category-quran',
      contentLanguage: 'en',
      ageGroup: null,
      childrenOnly: true,
      rightsType: 'OriginalProduction',
      minDurationSeconds: 1200,
      maxDurationSeconds: 2700,
      periodDays: 3,
      podcastCategoryId: null,
      targetLanguages: ['en'],
    });
  });

  it('adds a section of podcasts or broadcasts by category, and a personal one with nothing to narrow', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const dialog = await openNewSection(user);

    await user.type(within(dialog).getByLabelText(/^العنوان/), 'حوارات');
    await user.selectOptions(within(dialog).getByLabelText('طريقة ملء القسم'), 'PodcastEpisodes');

    // What narrows a list of content has nothing to say about episodes.
    expect(within(dialog).queryByLabelText('نوع المحتوى')).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText('شكل البطاقات')).not.toBeInTheDocument();
    await waitFor(() => expect(within(within(dialog).getByLabelText('تصنيف البودكاست والبث')).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(within(dialog).getByLabelText('تصنيف البودكاست والبث'), 'podcast-category-1');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows).toHaveLength(5));
    expect(lastBody(mock, 'post', /\/admin\/home\/rows$/)).toMatchObject({ selection: 'PodcastEpisodes', style: 'Standard', podcastCategoryId: 'podcast-category-1', contentType: null, categoryId: null, periodDays: null });

    const personal = await openNewSection(user);

    await user.type(within(personal).getByLabelText(/^العنوان/), 'قائمتي');
    await user.selectOptions(within(personal).getByLabelText('طريقة ملء القسم'), 'WatchLater');

    expect(within(personal).getByText('يُملأ هذا القسم من قوائم كل عضو مسجّل ولا يظهر للزوار.')).toBeInTheDocument();
    expect(within(personal).queryByLabelText('نوع المحتوى')).not.toBeInTheDocument();
    expect(within(personal).queryByLabelText('تصنيف البودكاست والبث')).not.toBeInTheDocument();
    await user.selectOptions(within(personal).getByLabelText('شكل البطاقات'), 'Poster');
    await user.click(within(personal).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows).toHaveLength(6));
    expect(lastBody(mock, 'post', /\/admin\/home\/rows$/)).toMatchObject({ selection: 'WatchLater', style: 'Poster', ...NO_FILTERS, contentType: null, stationId: null });
    expect(within(await line('قائمتي')).getByText('شخصي: قائمة المشاهدة لاحقاً للعضو')).toBeInTheDocument();
  });

  it('composes a section by hand: searches the published content, adds, orders and removes', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const dialog = await openNewSection(user);

    await user.type(within(dialog).getByLabelText(/^العنوان/), 'مختارات العيد');
    await user.selectOptions(within(dialog).getByLabelText('طريقة ملء القسم'), 'Manual');

    expect(within(dialog).getByText('لم تُختر عناصر بعد')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('نوع المحتوى')).not.toBeInTheDocument();

    const results = await within(dialog).findByRole('list', { name: 'ابحث في المحتوى المنشور' });

    await user.click(await within(results).findByRole('button', { name: 'إضافة «تلاوة خاشعة من الحرم» إلى القسم' }));
    await user.click(within(results).getByRole('button', { name: 'إضافة «مقال عن آداب الصيام» إلى القسم' }));
    await user.click(within(results).getByRole('button', { name: 'إضافة «شرح الأربعين النووية» إلى القسم' }));

    // What is already in the section cannot be added a second time.
    expect(within(results).getByRole('button', { name: 'مضاف: تلاوة خاشعة من الحرم' })).toBeDisabled();

    const chosen = within(dialog).getByRole('list', { name: 'عناصر القسم' });

    await user.click(within(chosen).getByRole('button', { name: 'تحريك لأسفل: تلاوة خاشعة من الحرم' }));
    await user.click(within(chosen).getByRole('button', { name: 'إزالة «شرح الأربعين النووية» من القسم' }));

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

  it('edits a section chosen by hand and shows which of its items visitors do not see', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    await user.click(within(await line('مختارات رمضان')).getByRole('button', { name: 'تعديل' }));

    const dialog = await screen.findByRole('dialog', { name: 'تعديل القسم' });
    const chosen = within(dialog).getByRole('list', { name: 'عناصر القسم' });

    expect(within(chosen).getByText('غير منشور: لا يراه الزوار')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('طريقة ملء القسم')).toHaveValue('Manual');

    await user.click(within(chosen).getByRole('button', { name: 'إزالة «مسودة لم تُنشر» من القسم' }));
    await user.click(within(dialog).getByRole('checkbox', { name: /مفعّلة/ }));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows.find((row) => row.id === 'ramadan')?.isActive).toBe(false));
    expect(lastBody(mock, 'put', /\/admin\/home\/rows\/ramadan$/)).toMatchObject({ selection: 'Manual', contentItemIds: ['content-1'], isActive: false });
  });

  it('turns a section chosen by hand into an automatic one without sending its old items', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    await user.click(within(await line('مختارات رمضان')).getByRole('button', { name: 'تعديل' }));

    const dialog = await screen.findByRole('dialog', { name: 'تعديل القسم' });
    await user.selectOptions(within(dialog).getByLabelText('طريقة ملء القسم'), 'Latest');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(home.rows.find((row) => row.id === 'ramadan')?.selection).toBe('Latest'));
    expect(lastBody(mock, 'put', /\/admin\/home\/rows\/ramadan$/)).toMatchObject({ selection: 'Latest', contentItemIds: [], contentType: null, stationId: null });
  });

  it('refuses an impossible number of items before anything is sent', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const dialog = await openNewSection(user);
    await user.type(within(dialog).getByLabelText(/^العنوان/), 'صف');
    const count = within(dialog).getByLabelText(/عدد العناصر/);
    await user.clear(count);
    await user.type(count, '80');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('من 1 إلى 50');
    expect(mock.history.post.filter((request) => request.url === '/admin/home/rows')).toHaveLength(0);
  });

  it('switches a section off without opening it, keeping everything else about it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    await user.click(within(await line('مختارات رمضان')).getByRole('button', { name: 'إيقاف' }));

    await waitFor(() => expect(home.rows.find((row) => row.id === 'ramadan')?.isActive).toBe(false));
    expect(lastBody(mock, 'put', /\/admin\/home\/rows\/ramadan$/)).toMatchObject({
      titleAr: 'مختارات رمضان',
      selection: 'Manual',
      style: 'Standard',
      contentItemIds: ['content-1', 'content-9'],
      itemCount: 12,
      isActive: false,
      translations: [],
    });
    expect(await within(await line('مختارات رمضان')).findByText('موقوفة')).toBeInTheDocument();
  });

  it('moves a section among the blocks and deletes one after asking', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: LIST });

    // Up from the first place among the sections is the place above the last block.
    await user.click(within(await line('أحدث المرئيات')).getByRole('button', { name: 'تحريك لأعلى' }));
    await waitFor(() =>
      expect(lastBody(mock, 'put', /\/admin\/home\/layout\/order$/)).toEqual({
        entries: [
          ...['live', 'stations', 'content', 'learning', 'portals'].map((key) => ({ kind: 'block', key })),
          { kind: 'section', id: 'latest-videos' },
          { kind: 'block', key: 'community' },
          ...['ramadan', 'empty', 'off'].map((id) => ({ kind: 'section', id })),
        ],
      }),
    );
    await waitFor(() => expect(list.children[5]).toHaveTextContent('أحدث المرئيات'));

    await user.click(within(await line('صف موقوف')).getByRole('button', { name: 'حذف' }));
    const confirm = await screen.findByRole('dialog', { name: 'تأكيد الحذف' });
    await user.click(within(confirm).getByRole('button', { name: 'حذف' }));

    await waitFor(() => expect(home.rows.map((row) => row.id)).not.toContain('off'));
    expect(mock.history.delete.map((request) => request.url)).toEqual(['/admin/home/rows/off']);
    await waitFor(() => expect(list.children).toHaveLength(9));
  });

  it('lets a viewer look without changing anything', async () => {
    signInAs(mock, viewer);
    finishApiMock(mock);
    renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: LIST });
    await line('صف موقوف');

    expect(list.children).toHaveLength(10);
    expect(within(list).queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة قسم' })).not.toBeInTheDocument();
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
