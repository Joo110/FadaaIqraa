import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, fail, finishApiMock, renderApp, signInAs, users } from '@/test/harness';
import { adminBanner, mockAdminHome } from '@/test/homeApi';
import type { HomeBackend } from '@/test/homeApi';
import { mediaAsset, mockMedia } from '@/test/mediaApi';
import { mockAdminStations } from '@/test/stationApi';

const DAY = 24 * 60 * 60 * 1000;
const iso = (offset: number) => new Date(Date.now() + offset).toISOString();
const viewer = { ...users.superAdmin, roles: ['Viewer'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.settingsView] };

function lastBody(mock: MockAdapter, method: 'post' | 'put', suffix: string): unknown {
  const request = mock.history[method].filter((entry) => entry.url?.endsWith(suffix)).at(-1);

  return request ? JSON.parse(request.data as string) : null;
}

function names(list: HTMLElement): string[] {
  return Array.from(list.children).map((item) => item.querySelector('.font-bold.text-primary')?.textContent ?? '');
}

const BLOCK_NAMES = ['البث المباشر الآن', 'المحطات', 'عرض المحتوى (المميز والأحدث والأكثر مشاهدة)', 'الأكاديميات والدورات', 'أبواب المعرفة', 'يسألونك والمجتمع'];
const blockEntry = (key: string) => ({ kind: 'block', key });

describe('home page management', () => {
  let mock: MockAdapter;
  let home: HomeBackend;

  beforeEach(() => {
    mock = createApiMock();
    mockAdminStations(mock);
    mockMedia(mock, [mediaAsset('library-banner', { fileName: 'banner.jpg', kind: 'Banner' })]);
    home = mockAdminHome(mock, [
      adminBanner('ramadan', { title: 'ختمة رمضان', titleAr: 'ختمة رمضان', displayOrder: 1, stationId: 'station-2', stationName: 'إقرأ للقرآن الكريم', stationNameAr: 'إقرأ للقرآن الكريم' }),
      adminBanner('hajj', { title: 'موسم الحج', titleAr: 'موسم الحج', displayOrder: 2, startsAt: iso(2 * DAY), isShownNow: false }),
      adminBanner('past', { title: 'حملة منتهية', titleAr: 'حملة منتهية', displayOrder: 3, endsAt: iso(-DAY), isShownNow: false }),
      adminBanner('off', { title: 'لافتة موقوفة', titleAr: 'لافتة موقوفة', displayOrder: 4, isActive: false, isShownNow: false }),
    ]);
  });

  afterEach(() => {
    mock.restore();
  });

  it('is a section of the dashboard for people who may see the settings', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/home');

    expect(await screen.findByRole('heading', { level: 1, name: 'الصفحة الرئيسية' })).toBeInTheDocument();
    const sidebar = screen.getAllByRole('navigation', { name: 'أقسام لوحة التحكم' })[0] as HTMLElement;
    expect(within(sidebar).getByRole('link', { name: 'الصفحة الرئيسية' })).toHaveAttribute('aria-current', 'page');
  });

  it('is closed to someone without that permission', async () => {
    signInAs(mock, { ...users.superAdmin, roles: ['ContentManager'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.contentView] });
    finishApiMock(mock);
    renderApp('/admin/home');

    expect(await screen.findByRole('heading', { name: 'الدخول غير مصرّح' })).toBeInTheDocument();
    expect(mock.history.get.some((entry) => entry.url?.startsWith('/admin/home'))).toBe(false);
  });

  it('says for every banner whether it is shown now, scheduled, expired or switched off', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'اللافتات الرئيسية' });
    const items = Array.from(list.children) as HTMLElement[];

    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent('ختمة رمضان');
    expect(within(items[0] as HTMLElement).getByText('ظاهرة الآن')).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText('إقرأ للقرآن الكريم')).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText('دائماً')).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText('مجدولة')).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText(/^من /)).toBeInTheDocument();
    expect(within(items[2] as HTMLElement).getByText('انتهى موعدها')).toBeInTheDocument();
    expect(within(items[2] as HTMLElement).getByText(/^حتى /)).toBeInTheDocument();
    expect(within(items[3] as HTMLElement).getByText('موقوفة')).toBeInTheDocument();
  });

  it('adds a banner with its picture, channel, links, schedule and a translation', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    await user.click(await screen.findByRole('button', { name: 'إضافة لافتة' }));
    const dialog = screen.getByRole('dialog', { name: 'إضافة لافتة' });

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByText('هذا الحقل مطلوب')).toBeInTheDocument();
    expect(mock.history.post.filter((entry) => entry.url === '/admin/home/banners')).toHaveLength(0);

    await user.type(within(dialog).getByLabelText(/^العنوان\s?\*?$/), 'دروس الحرم');
    await user.type(within(dialog).getByLabelText('الوصف'), 'دروس يومية من المسجد الحرام');
    await user.type(within(dialog).getByLabelText(/العنوان \(English\)/), 'Haram lessons');

    const image = within(dialog).getByRole('group', { name: 'صورة اللافتة' });
    await user.click(within(image).getByRole('button', { name: 'اختيار من المكتبة' }));
    await user.click(await within(await screen.findByRole('dialog', { name: 'اختيار صورة من المكتبة' })).findByRole('button', { name: 'اختيار: banner.jpg' }));

    await waitFor(() => expect(within(within(dialog).getByLabelText('القناة المرتبطة')).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(within(dialog).getByLabelText('القناة المرتبطة'), 'station-2');
    await user.type(within(dialog).getByLabelText('رابط زر «شاهد الآن»'), 'stations/quran-kareem');
    await user.type(within(dialog).getByLabelText('رابط زر «اعرف المزيد»'), 'https://example.org/lessons');
    await user.type(within(dialog).getByLabelText('يبدأ الظهور'), '2027-03-10T08:00');
    await user.type(within(dialog).getByLabelText('ينتهي الظهور'), '2027-03-01T08:00');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByText('أدخل مساراً يبدأ بـ / أو رابطاً كاملاً يبدأ بـ http أو https')).toBeInTheDocument();
    expect(within(dialog).getByText('تاريخ الانتهاء يجب ألا يسبق تاريخ البدء')).toBeInTheDocument();
    expect(mock.history.post.filter((entry) => entry.url === '/admin/home/banners')).toHaveLength(0);

    await user.clear(within(dialog).getByLabelText('رابط زر «شاهد الآن»'));
    await user.type(within(dialog).getByLabelText('رابط زر «شاهد الآن»'), '/stations/quran-kareem');
    await user.clear(within(dialog).getByLabelText('ينتهي الظهور'));
    await user.type(within(dialog).getByLabelText('ينتهي الظهور'), '2027-04-10T08:00');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect(lastBody(mock, 'post', '/admin/home/banners')).toEqual({
      titleAr: 'دروس الحرم',
      descriptionAr: 'دروس يومية من المسجد الحرام',
      imageUrl: 'http://127.0.0.1:5080/media/2026/12/library-banner/o-1600x900.webp',
      stationId: 'station-2',
      watchUrl: '/stations/quran-kareem',
      moreUrl: 'https://example.org/lessons',
      layout: 'Cinematic',
      mobileImageUrl: null,
      previewVideoUrl: null,
      contentItemId: null,
      liveBroadcastId: null,
      targetLanguages: [],
      startsAt: new Date('2027-03-10T08:00').toISOString(),
      endsAt: new Date('2027-04-10T08:00').toISOString(),
      isActive: true,
      translations: [{ languageCode: 'en', name: 'Haram lessons', description: null }],
    });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'إضافة لافتة' })).not.toBeInTheDocument());
    expect(await within(screen.getByRole('list', { name: 'اللافتات الرئيسية' })).findByText('دروس الحرم')).toBeInTheDocument();
  });

  it('edits a banner, switches it off and shows what the server refuses next to the field', async () => {
    signInAs(mock, users.superAdmin);
    home.nextBannerError = [400, fail('validation_error', 'One or more validation errors occurred.', { moreUrl: ['Invalid link.'] }, { moreUrl: ['link_invalid'] })];
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const row = (await screen.findByText('ختمة رمضان')).closest('li') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل اللافتة' });

    expect(within(dialog).getByLabelText(/^العنوان\s?\*?$/)).toHaveValue('ختمة رمضان');
    await waitFor(() => expect(within(dialog).getByLabelText('القناة المرتبطة')).toHaveValue('station-2'));

    await user.click(within(dialog).getByRole('checkbox', { name: /مفعّلة/ }));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByText('أدخل مساراً يبدأ بـ / أو رابطاً كاملاً يبدأ بـ http أو https')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('رابط زر «اعرف المزيد»')).toHaveAttribute('aria-invalid', 'true');
    expect(home.banners.find((banner) => banner.id === 'ramadan')?.isActive).toBe(true);

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'تعديل اللافتة' })).not.toBeInTheDocument());
    expect(lastBody(mock, 'put', '/admin/home/banners/ramadan')).toMatchObject({ titleAr: 'ختمة رمضان', stationId: 'station-2', isActive: false });
    expect(await within((await screen.findByText('ختمة رمضان')).closest('li') as HTMLElement).findByText('موقوفة')).toBeInTheDocument();
  });

  it('reorders the banners and deletes one after asking', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'اللافتات الرئيسية' });
    const first = (await within(list).findByText('ختمة رمضان')).closest('li') as HTMLElement;

    expect(within(first).getByRole('button', { name: 'تحريك لأعلى' })).toBeDisabled();
    await user.click(within(first).getByRole('button', { name: 'تحريك لأسفل' }));

    await waitFor(() => expect(lastBody(mock, 'put', '/admin/home/banners/order')).toEqual({ ids: ['hajj', 'ramadan', 'past', 'off'] }));
    await waitFor(() => expect(list.children[0]).toHaveTextContent('موسم الحج'));

    await user.click(within((within(list).getByText('حملة منتهية')).closest('li') as HTMLElement).getByRole('button', { name: 'حذف' }));
    expect(mock.history.delete).toHaveLength(0);
    await user.click(within(await screen.findByRole('dialog', { name: 'تأكيد الحذف' })).getByRole('button', { name: 'حذف' }));

    expect(await screen.findByText('تم الحذف بنجاح')).toBeInTheDocument();
    expect(mock.history.delete.map((entry) => entry.url)).toEqual(['/admin/home/banners/past']);
    await waitFor(() => expect(within(list).queryByText('حملة منتهية')).not.toBeInTheDocument());
  });

  it('features a published item on a cinematic banner, with a phone picture, a preview and its languages', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    await user.click(await screen.findByRole('button', { name: 'إضافة لافتة' }));
    const dialog = screen.getByRole('dialog', { name: 'إضافة لافتة' });

    expect(within(dialog).getByLabelText('طريقة العرض')).toHaveValue('Cinematic');
    await user.type(within(dialog).getByLabelText(/^العنوان\s?\*?$/), 'وثائقي الموسم');
    await user.type(within(dialog).getByLabelText('رابط فيديو المعاينة'), 'https://cdn.example.org/preview.mp4');

    // Nothing is searched until the administrator says the banner features a content item.
    expect(mock.history.get.some((entry) => entry.url === '/admin/content')).toBe(false);
    await user.selectOptions(within(dialog).getByLabelText('ما تعرضه اللافتة'), 'content');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('اختر العنصر الذي تعرضه اللافتة.');
    expect(mock.history.post.filter((entry) => entry.url === '/admin/home/banners')).toHaveLength(0);

    await user.click(await within(dialog).findByRole('button', { name: 'اختيار «شرح الأربعين النووية»' }));
    expect(within(dialog).getByText('العنصر المختار')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'اختيار «شرح الأربعين النووية»' })).toBeDisabled();

    const languages = within(dialog).getByRole('group', { name: 'لغات الواجهة' });
    await user.click(within(languages).getByRole('checkbox', { name: 'English' }));
    await user.click(within(languages).getByRole('checkbox', { name: 'Français' }));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect(lastBody(mock, 'post', '/admin/home/banners')).toMatchObject({
      titleAr: 'وثائقي الموسم',
      layout: 'Cinematic',
      previewVideoUrl: 'https://cdn.example.org/preview.mp4',
      mobileImageUrl: null,
      contentItemId: 'content-2',
      liveBroadcastId: null,
      targetLanguages: ['en', 'fr'],
    });
  });

  it('features a live broadcast instead, and keeps the classic layout of an older banner', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const row = (await screen.findByText('موسم الحج')).closest('li') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل اللافتة' });

    expect(within(dialog).getByLabelText('طريقة العرض')).toHaveValue('Split');
    await user.selectOptions(within(dialog).getByLabelText('ما تعرضه اللافتة'), 'broadcast');
    await waitFor(() => expect(within(within(dialog).getByLabelText(/^البث/)).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(within(dialog).getByLabelText(/^البث/), 'broadcast-1');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'تعديل اللافتة' })).not.toBeInTheDocument());
    expect(lastBody(mock, 'put', '/admin/home/banners/hajj')).toMatchObject({ layout: 'Split', contentItemId: null, liveBroadcastId: 'broadcast-1', targetLanguages: [] });
  });

  it('lists the blocks of the page in one order and moves one with its arrows', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'ترتيب الصفحة الرئيسية' });
    await within(list).findByText('المحطات');

    expect(names(list)).toEqual(BLOCK_NAMES);

    const stationsRow = within(list).getByText('المحطات').closest('li') as HTMLElement;
    expect(within(stationsRow).getByText('عنصر ثابت')).toBeInTheDocument();
    await user.click(within(stationsRow).getByRole('button', { name: 'تحريك لأعلى' }));

    await waitFor(() =>
      expect(lastBody(mock, 'put', '/admin/home/layout/order')).toEqual({ entries: ['stations', 'live', 'content', 'learning', 'portals', 'community'].map(blockEntry) }),
    );
    await waitFor(() => expect(names(list)[0]).toBe('المحطات'));
    expect(home.order.slice(0, 2)).toEqual(['block:stations', 'block:live']);
  });

  it('moves a line with the arrow keys on its handle', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'ترتيب الصفحة الرئيسية' });
    const handle = await within(list).findByRole('button', { name: 'اسحب لتحريك «أبواب المعرفة»' });

    handle.focus();
    await user.keyboard('{ArrowUp}');

    await waitFor(() =>
      expect(lastBody(mock, 'put', '/admin/home/layout/order')).toEqual({ entries: ['live', 'stations', 'content', 'portals', 'learning', 'community'].map(blockEntry) }),
    );
    await waitFor(() => expect(names(list)[3]).toBe('أبواب المعرفة'));
    // The handle went with its line, so the next key press moves the same line again.
    expect(within(list).getByRole('button', { name: 'اسحب لتحريك «أبواب المعرفة»' })).toHaveFocus();
  });

  it('adds the recommended sections above everything else, once', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'ترتيب الصفحة الرئيسية' });
    await within(list).findByText('المحطات');

    await user.click(screen.getByRole('button', { name: 'إضافة الأقسام المقترحة' }));

    expect(await screen.findByText('أقسام أُضيفت: 4')).toBeInTheDocument();
    await waitFor(() => expect(names(list).slice(0, 5)).toEqual(['مختارات مميزة', 'الرائج الآن', 'يبث الآن', 'مفضلتي', 'البث المباشر الآن']));

    const favorites = within(list).getByText('مفضلتي').closest('li') as HTMLElement;
    expect(within(favorites).getByText('شخصي: مفضلة العضو')).toBeInTheDocument();
    // A personal section has no count of its own: it is filled from the lists of each member.
    expect(within(favorites).queryByText(/العناصر الظاهرة الآن/)).not.toBeInTheDocument();
    expect(within(favorites).queryByText('لا شيء يُعرض الآن، فلا يظهر هذا القسم للزوار.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'إضافة الأقسام المقترحة' }));
    expect(await screen.findByText('كل الأقسام المقترحة موجودة في الصفحة')).toBeInTheDocument();
    expect(home.rows).toHaveLength(4);
  });

  it('adds a section from a template, asking only for what the template needs', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    await user.click(await screen.findByRole('button', { name: 'إضافة قسم' }));
    const dialog = await screen.findByRole('dialog', { name: 'اختر قسماً' });
    const discovery = await within(dialog).findByRole('region', { name: 'الاكتشاف' });

    expect(within(discovery).getAllByRole('listitem').map((item) => item.querySelector('.text-lg')?.textContent)).toEqual(['مختارات مميزة', 'الرائج الآن']);
    await user.click(within(discovery).getByRole('button', { name: 'إضافة: الرائج الآن' }));

    await waitFor(() => expect(lastBody(mock, 'post', '/admin/home/rows/from-template')).toEqual({ key: 'trending', categoryId: null, stationId: null, contentLanguage: null }));
    expect(await within(within(discovery).getByText('الرائج الآن').closest('li') as HTMLElement).findByText('في الصفحة')).toBeInTheDocument();

    // A template about a category waits for the category.
    const custom = within(dialog).getByRole('region', { name: 'من بياناتك' });
    const add = within(custom).getByRole('button', { name: 'إضافة: من تصنيف تختاره' });

    expect(add).toBeDisabled();
    await waitFor(() => expect(within(within(custom).getByLabelText('اختر التصنيف')).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(within(custom).getByLabelText('اختر التصنيف'), 'category-seerah');
    await user.click(add);

    await waitFor(() => expect(lastBody(mock, 'post', '/admin/home/rows/from-template')).toEqual({ key: 'category', categoryId: 'category-seerah', stationId: null, contentLanguage: null }));

    await user.click(within(dialog).getAllByRole('button', { name: 'إغلاق' }).at(-1) as HTMLElement);
    const list = screen.getByRole('list', { name: 'ترتيب الصفحة الرئيسية' });
    await waitFor(() => expect(names(list).slice(-2)).toEqual(['الرائج الآن', 'السيرة النبوية']));
  });

  it('opens the editor of a section whose items are chosen by hand as soon as it is added', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    await user.click(await screen.findByRole('button', { name: 'إضافة قسم' }));
    const dialog = await screen.findByRole('dialog', { name: 'اختر قسماً' });

    await user.click(await within(dialog).findByRole('button', { name: 'إضافة: مختارات رمضان' }));

    const editor = await screen.findByRole('dialog', { name: 'تعديل القسم' });
    expect(within(editor).getByLabelText('طريقة ملء القسم')).toHaveValue('Manual');
    expect(within(editor).getByLabelText('شكل البطاقات')).toHaveValue('Poster');
    expect(within(editor).getByText('لم تُختر عناصر بعد')).toBeInTheDocument();
  });

  it('switches a block off and on, and schedules it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const list = await screen.findByRole('list', { name: 'ترتيب الصفحة الرئيسية' });
    const row = () => within(list).getByText('أبواب المعرفة').closest('li') as HTMLElement;
    await within(list).findByText('أبواب المعرفة');

    await user.click(within(row()).getByRole('button', { name: 'إيقاف' }));
    expect(await within(row()).findByText('موقوفة')).toBeInTheDocument();
    expect(home.sections.find((section) => section.key === 'portals')?.isEnabled).toBe(false);

    await user.click(within(row()).getByRole('button', { name: 'تفعيل' }));
    expect(await within(row()).findByText('ظاهرة الآن')).toBeInTheDocument();

    await user.click(within(row()).getByRole('button', { name: 'تحديد موعد الظهور' }));
    const dialog = screen.getByRole('dialog', { name: 'موعد الظهور' });
    expect(within(dialog).getByText('أبواب المعرفة')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('يبدأ الظهور'), '2031-01-10T08:00');
    await user.type(within(dialog).getByLabelText('ينتهي الظهور'), '2031-01-01T08:00');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByText('تاريخ الانتهاء يجب ألا يسبق تاريخ البدء')).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText('ينتهي الظهور'));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'موعد الظهور' })).not.toBeInTheDocument());
    expect(home.sections.find((section) => section.key === 'portals')).toMatchObject({ isEnabled: true, startsAt: new Date('2031-01-10T08:00').toISOString(), endsAt: null });
    expect(await within(row()).findByText('مجدولة')).toBeInTheDocument();
    expect(within(row()).getByText(/^من /)).toBeInTheDocument();
    // The blocks kept their places while one of them was changed.
    expect(home.order).toEqual(['live', 'stations', 'content', 'learning', 'portals', 'community'].map((key) => `block:${key}`));
  });

  it('sets how many sections the page shows and whether featured content fills the hero', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/home');

    const max = await screen.findByLabelText(/أقصى عدد للأقسام الظاهرة/);
    const save = within(max.closest('form') as HTMLElement).getByRole('button', { name: 'حفظ' });

    expect(max).toHaveValue(12);
    expect(save).toBeDisabled();

    await user.clear(max);
    await user.type(max, '90');
    expect(save).toBeDisabled();
    expect(within(max.closest('form') as HTMLElement).getByRole('alert')).toHaveTextContent('من 1 إلى 40');

    await user.clear(max);
    await user.type(max, '8');
    await user.click(screen.getByRole('checkbox', { name: /املأ الواجهة بالمحتوى المميز/ }));
    await user.click(save);

    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect(lastBody(mock, 'put', '/admin/settings')).toEqual({
      settings: [
        { key: 'homepage.maxSections', value: '8' },
        { key: 'homepage.autoFeaturedHero', value: 'true' },
      ],
    });
    await waitFor(() => expect(screen.getByLabelText(/أقصى عدد للأقسام الظاهرة/)).toHaveValue(8));
    expect(home).toMatchObject({ maxSections: 8, autoFeaturedHero: true });
  });

  it('lets a viewer look without changing anything', async () => {
    signInAs(mock, viewer);
    finishApiMock(mock);
    renderApp('/admin/home');

    const banners = await screen.findByRole('list', { name: 'اللافتات الرئيسية' });
    await within(banners).findByText('ختمة رمضان');
    const layout = await screen.findByRole('list', { name: 'ترتيب الصفحة الرئيسية' });
    await within(layout).findByText('المحطات');

    expect(screen.queryByRole('button', { name: 'إضافة لافتة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة قسم' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة الأقسام المقترحة' })).not.toBeInTheDocument();
    expect(within(banners).queryByRole('button')).not.toBeInTheDocument();
    expect(within(layout).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/أقصى عدد للأقسام الظاهرة/)).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'حفظ' })).not.toBeInTheDocument();
  });
});
