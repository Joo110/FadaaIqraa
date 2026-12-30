import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { changeLanguage } from '@/i18n/config';
import enAdmin from '@/i18n/locales/en/admin.json';
import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, fail, finishApiMock, renderApp, signInAs, users } from '@/test/harness';
import { imageFile, mediaAsset, mockMedia, usage } from '@/test/mediaApi';
import type { MediaBackend } from '@/test/mediaApi';

const viewer = { ...users.superAdmin, roles: ['Viewer'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.mediaView] };

function listRequests(mock: MockAdapter): Record<string, unknown>[] {
  return mock.history.get.filter((entry) => entry.url === '/admin/media').map((entry) => entry.params as Record<string, unknown>);
}

/** The images in the list of the library, leaving out the entries of the sidebar. */
function tiles(): HTMLElement[] {
  const list = screen.queryByRole('list', { name: 'مكتبة الوسائط' });

  return list ? within(list).getAllByRole('listitem') : [];
}

function seed(): ReturnType<typeof mediaAsset>[] {
  return [
    mediaAsset('quran-cover', {
      fileName: 'غلاف القرآن.jpg',
      kind: 'Cover',
      altText: 'مصحف مفتوح',
      usages: [usage('Station', 'إقرأ للقرآن الكريم', 'CoverImageUrl', 'station-2'), usage('ContentItem', 'تلاوة خاشعة', 'ThumbnailUrl', 'content-9')],
    }),
    mediaAsset('main-logo', { fileName: 'logo.png', kind: 'Logo', width: 512, height: 512, usages: [usage('PlatformSetting', 'branding.logoUrl', 'Value', null)] }),
    mediaAsset('spare', { fileName: 'spare.webp', kind: 'General' }),
  ];
}

describe('media library of the dashboard', () => {
  let mock: MockAdapter;
  let media: MediaBackend;

  beforeEach(() => {
    mock = createApiMock();
    media = mockMedia(mock, seed());
  });

  afterEach(() => {
    mock.restore();
  });

  it('is a section of the dashboard for people who may see it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/media');

    expect(await screen.findByRole('heading', { level: 1, name: 'مكتبة الوسائط' })).toBeInTheDocument();
    const sidebar = screen.getAllByRole('navigation', { name: 'أقسام لوحة التحكم' })[0] as HTMLElement;
    expect(within(sidebar).getByRole('link', { name: 'مكتبة الوسائط' })).toHaveAttribute('aria-current', 'page');
  });

  it('is closed to someone without the permission', async () => {
    signInAs(mock, { ...users.superAdmin, roles: ['ContentManager'], permissions: [PERMISSIONS.dashboardView, PERMISSIONS.contentView] });
    finishApiMock(mock);
    renderApp('/admin/media');

    expect(await screen.findByRole('heading', { name: 'الدخول غير مصرّح' })).toBeInTheDocument();
    expect(listRequests(mock)).toHaveLength(0);
    expect(screen.queryByRole('link', { name: 'مكتبة الوسائط' })).not.toBeInTheDocument();
  });

  it('shows every image with its size and whether anything uses it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/media');

    const list = await screen.findByRole('list', { name: 'مكتبة الوسائط' });
    const tiles = await within(list).findAllByRole('listitem');

    expect(tiles).toHaveLength(3);
    expect(within(tiles[0] as HTMLElement).getByRole('button', { name: 'تفاصيل: غلاف القرآن.jpg' })).toBeInTheDocument();
    expect(tiles[0]).toHaveTextContent('غلاف');
    expect(tiles[0]).toHaveTextContent('مواضع الاستخدام: 2');
    expect(tiles[2]).toHaveTextContent('غير مستخدمة');

    // The browser is offered the small copies, and told the shape of the picture before it arrives.
    const image = within(tiles[0] as HTMLElement).getByRole('img', { name: 'مصحف مفتوح' });
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('width', '1600');
    expect(image).toHaveAttribute('height', '900');
    expect(image.getAttribute('srcset')).toContain('/media/2026/12/quran-cover/w320.webp 320w');
    expect(listRequests(mock)).toEqual([{ page: 1, pageSize: 24 }]);
  });

  it('searches and filters through the API and keeps the choice in the address', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/media');
    await screen.findByRole('button', { name: 'تفاصيل: spare.webp' });

    await user.selectOptions(screen.getByLabelText('نوع الصورة'), 'Logo');
    await waitFor(() => expect(listRequests(mock)).toContainEqual({ kind: 'Logo', page: 1, pageSize: 24 }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'تفاصيل: spare.webp' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'تفاصيل: logo.png' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('نوع الصورة'), '');
    await user.selectOptions(screen.getByLabelText('الاستخدام'), 'unused');
    await waitFor(() => expect(listRequests(mock)).toContainEqual({ unused: true, page: 1, pageSize: 24 }));
    expect(await screen.findByRole('button', { name: 'تفاصيل: spare.webp' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'تفاصيل: logo.png' })).not.toBeInTheDocument());
    expect(router.state.location.search).toBe('?usage=unused');

    await user.selectOptions(screen.getByLabelText('الاستخدام'), 'used');
    await waitFor(() => expect(listRequests(mock)).toContainEqual({ unused: false, page: 1, pageSize: 24 }));

    await user.selectOptions(screen.getByLabelText('الاستخدام'), '');
    await user.type(screen.getByRole('searchbox', { name: 'ابحث باسم الملف أو الوصف' }), 'مصحف');
    await waitFor(() => expect(listRequests(mock)).toContainEqual({ search: 'مصحف', page: 1, pageSize: 24 }));
    await waitFor(() => expect(tiles()).toHaveLength(1));
  });

  it('says so when no image matches, and when the library is empty', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    media.rows = [];
    const { user } = renderApp('/admin/media');

    expect(await screen.findByText('لا توجد صور بعد')).toBeInTheDocument();
    expect(screen.getByText('ارفع أول صورة لتستخدمها في المحطات والمحتوى.')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('نوع الصورة'), 'Banner');
    expect(await screen.findByText('لا توجد نتائج مطابقة. جرّب تعديل البحث أو عوامل التصفية.')).toBeInTheDocument();
  });

  it('loads the library a page at a time', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    media.rows = Array.from({ length: 30 }, (_, index) => mediaAsset(`image-${index + 1}`));
    const { user } = renderApp('/admin/media');

    await screen.findByRole('button', { name: 'تفاصيل: image-1.jpg' });
    expect(tiles()).toHaveLength(24);

    await user.click(screen.getByRole('button', { name: 'التالي' }));

    expect(await screen.findByRole('button', { name: 'تفاصيل: image-30.jpg' })).toBeInTheDocument();
    await waitFor(() => expect(tiles()).toHaveLength(6));
    expect(listRequests(mock)).toContainEqual({ page: 2, pageSize: 24 });
  });

  it('uploads several images one after another and reports each of them', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    renderApp('/admin/media');
    await screen.findByRole('button', { name: 'تفاصيل: spare.webp' });

    media.nextUploadError = [400, fail('validation_error', 'One or more validation errors occurred.', { file: ['The image is too large.'] }, { file: ['image_too_large'] })];
    const files = [imageFile('first.jpg'), imageFile('second.png', 'image/png'), imageFile('notes.gif', 'image/gif')];
    fireEvent.change(screen.getByLabelText('رفع صور'), { target: { files } });

    const queue = await screen.findByRole('region', { name: 'رفع صور' });
    expect(await within(queue).findByText('تم الرفع: 1 من 3')).toBeInTheDocument();

    // The first was refused by the server, the third never left the browser.
    expect(within(queue).getByText(/تعذّر رفع «first.jpg» — أبعاد الصورة أكبر مما يمكن معالجته\./)).toBeInTheDocument();
    expect(within(queue).getByText(/تعذّر رفع «notes.gif» — الملف ليس صورة بصيغة JPG أو PNG أو WebP\./)).toBeInTheDocument();
    expect(media.uploads.map((upload) => [upload.fileName, upload.kind])).toEqual([
      ['first.jpg', 'General'],
      ['second.png', 'General'],
    ]);
    expect(await screen.findByRole('button', { name: 'تفاصيل: second.png' })).toBeInTheDocument();
    expect(tiles()).toHaveLength(4);
  });

  it('takes images dropped on the page, with the kind that is being shown', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/media');
    await screen.findByRole('button', { name: 'تفاصيل: spare.webp' });
    await user.selectOptions(screen.getByLabelText('نوع الصورة'), 'Banner');
    await screen.findByText('لا توجد نتائج مطابقة. جرّب تعديل البحث أو عوامل التصفية.');

    fireEvent.drop(screen.getByText(/اسحب الصورة إلى هنا/).parentElement as HTMLElement, { dataTransfer: { files: [imageFile('banner.jpg')] } });

    expect(await screen.findByRole('button', { name: 'تفاصيل: banner.jpg' })).toBeInTheDocument();
    expect(media.uploads).toEqual([{ fileName: 'banner.jpg', kind: 'Banner', altText: null, size: 2048, type: 'image/jpeg', replaces: null }]);
  });

  it('shows where an image is used and does not offer to delete it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/media');

    await user.click(await screen.findByRole('button', { name: 'تفاصيل: غلاف القرآن.jpg' }));
    const dialog = await screen.findByRole('dialog', { name: 'تفاصيل الصورة' });

    expect(await within(dialog).findByText('1,600 × 900')).toBeInTheDocument();
    expect(within(dialog).getByText('160 · 320 · 640 · 960 · 1,280')).toBeInTheDocument();
    expect(within(dialog).getByText('مدير الاختبار')).toBeInTheDocument();

    const usages = within(dialog).getByRole('region', { name: 'أين تُستخدم' });
    expect(within(usages).getByRole('link', { name: 'إقرأ للقرآن الكريم' })).toHaveAttribute('href', `/admin/stations?q=${encodeURIComponent('إقرأ للقرآن الكريم')}`);
    expect(within(usages).getByRole('link', { name: 'تلاوة خاشعة' })).toHaveAttribute('href', '/admin/content/content-9');

    expect(within(dialog).getByRole('button', { name: 'حذف' })).toBeDisabled();
    expect(within(dialog).getByText('لا يمكن حذف صورة مستخدمة. أزلها أولاً من مواضع استخدامها.')).toBeInTheDocument();
    expect(mock.history.delete).toHaveLength(0);
  });

  it('names the branding settings instead of their key', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/media');

    await user.click(await screen.findByRole('button', { name: 'تفاصيل: logo.png' }));
    const usages = await screen.findByRole('region', { name: 'أين تُستخدم' });

    expect(within(usages).getByRole('link', { name: 'إعدادات الهوية' })).toHaveAttribute('href', '/admin/settings');
    expect(within(usages).queryByText('branding.logoUrl')).not.toBeInTheDocument();
  });

  it('saves the description and kind of an image', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/media');

    await user.click(await screen.findByRole('button', { name: 'تفاصيل: spare.webp' }));
    const dialog = await screen.findByRole('dialog', { name: 'تفاصيل الصورة' });
    const save = await within(dialog).findByRole('button', { name: 'حفظ' });

    expect(save).toBeDisabled();
    await user.type(within(dialog).getByLabelText('وصف الصورة'), '  منظر للحرم  ');
    await user.selectOptions(within(dialog).getByLabelText('نوع الصورة'), 'Banner');
    await user.click(save);

    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect(JSON.parse(mock.history.put[0]?.data as string)).toEqual({ altText: 'منظر للحرم', kind: 'Banner' });
    expect(mock.history.put[0]?.url).toBe('/admin/media/spare');
    await waitFor(() => expect(save).toBeDisabled());
  });

  it('replaces an image everywhere it is shown', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/media');

    await user.click(await screen.findByRole('button', { name: 'تفاصيل: غلاف القرآن.jpg' }));
    const dialog = await screen.findByRole('dialog', { name: 'تفاصيل الصورة' });
    await within(dialog).findByRole('button', { name: 'استبدال الصورة' });

    await user.upload(within(dialog).getByLabelText('استبدال الصورة', { selector: 'input' }), imageFile('new cover.jpg'));

    expect(await screen.findByText('تم استبدال الصورة')).toBeInTheDocument();
    expect(media.uploads).toEqual([{ fileName: 'new cover.jpg', kind: null, altText: null, size: 2048, type: 'image/jpeg', replaces: 'quran-cover' }]);
    await waitFor(() => expect(dialog.querySelector('img')).toHaveAttribute('src', 'http://127.0.0.1:5080/media/2026/12/replaced-1/o-1600x900.webp'));
    // The places that show it stay listed: the API pointed them at the new file.
    expect(within(dialog).getByRole('link', { name: 'إقرأ للقرآن الكريم' })).toBeInTheDocument();
  });

  it('explains a replacement the server refused', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    media.nextUploadError = [400, fail('validation_error', 'One or more validation errors occurred.', { file: ['The file is not a readable image.'] }, { file: ['image_unreadable'] })];
    const { user } = renderApp('/admin/media');

    await user.click(await screen.findByRole('button', { name: 'تفاصيل: spare.webp' }));
    const dialog = await screen.findByRole('dialog', { name: 'تفاصيل الصورة' });
    await within(dialog).findByRole('button', { name: 'استبدال الصورة' });
    await user.upload(within(dialog).getByLabelText('استبدال الصورة', { selector: 'input' }), imageFile('broken.jpg'));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('تعذّرت قراءة الصورة. جرّب ملفاً آخر.');
    expect(screen.queryByText('تم استبدال الصورة')).not.toBeInTheDocument();
  });

  it('deletes an image nothing uses, after asking', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/media');

    await user.click(await screen.findByRole('button', { name: 'تفاصيل: spare.webp' }));
    const dialog = await screen.findByRole('dialog', { name: 'تفاصيل الصورة' });
    expect(await within(dialog).findByText('لا يستخدمها أي عنصر، ويمكن حذفها.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'حذف' }));
    expect(mock.history.delete).toHaveLength(0);
    await user.click(within(await screen.findByRole('dialog', { name: 'تأكيد الحذف' })).getByRole('button', { name: 'حذف' }));

    expect(await screen.findByText('تم الحذف بنجاح')).toBeInTheDocument();
    expect(mock.history.delete.map((entry) => entry.url)).toEqual(['/admin/media/spare']);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'تفاصيل الصورة' })).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByRole('button', { name: 'تفاصيل: spare.webp' })).not.toBeInTheDocument());
    // The deleted image is not asked for again.
    expect(mock.history.get.filter((entry) => entry.url === '/admin/media/spare')).toHaveLength(1);
  });

  it('lets a viewer look and copy the address, and nothing else', async () => {
    signInAs(mock, viewer);
    finishApiMock(mock);
    const { user } = renderApp('/admin/media');

    await user.click(await screen.findByRole('button', { name: 'تفاصيل: spare.webp' }));
    const dialog = await screen.findByRole('dialog', { name: 'تفاصيل الصورة' });

    expect(await within(dialog).findByRole('button', { name: 'نسخ الرابط' })).toBeInTheDocument();
    expect(within(dialog).getByLabelText('وصف الصورة')).toBeDisabled();
    expect(within(dialog).getByLabelText('نوع الصورة')).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: 'حفظ' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'استبدال الصورة' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'رفع صور' })).not.toBeInTheDocument();
    expect(screen.queryByText(/اسحب الصورة إلى هنا/)).not.toBeInTheDocument();
  });

  it('carries its texts in another interface language', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    await changeLanguage('en');
    const { user } = renderApp('/admin/media');

    expect(await screen.findByRole('heading', { level: 1, name: enAdmin.nav.media })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: enAdmin.media.upload })).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Details: غلاف القرآن.jpg' }));
    const dialog = await screen.findByRole('dialog', { name: enAdmin.media.details });

    expect(await within(dialog).findByText('Where it is used')).toBeInTheDocument();
    expect(within(dialog).getByText('An image in use cannot be deleted. Remove it from where it is used first.')).toBeInTheDocument();
  });
});
