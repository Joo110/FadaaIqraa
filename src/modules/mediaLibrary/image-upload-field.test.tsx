import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PERMISSIONS } from '@/modules/authentication';
import { createApiMock, fail, finishApiMock, renderApp, signInAs, users } from '@/test/harness';
import { imageFile, mediaAsset, mockMedia } from '@/test/mediaApi';
import type { MediaBackend } from '@/test/mediaApi';
import { mockAdminStations } from '@/test/stationApi';

const UPLOADED_URL = 'http://127.0.0.1:5080/media/2026/12/uploaded-1/o-1600x900.webp';

async function openNewStation() {
  const view = renderApp('/admin/stations');
  await within(await screen.findByRole('table')).findByText('إقرأ للقرآن الكريم');
  await view.user.click(screen.getByRole('button', { name: 'إضافة محطة' }));

  const dialog = screen.getByRole('dialog', { name: 'إضافة محطة' });

  return { ...view, dialog, logo: within(dialog).getByRole('group', { name: 'الشعار' }), cover: within(dialog).getByRole('group', { name: 'صورة الغلاف' }) };
}

async function fillRequired(user: Awaited<ReturnType<typeof openNewStation>>['user'], dialog: HTMLElement) {
  await user.type(within(dialog).getByLabelText(/الاسم بالعربية/), 'إقرأ للسيرة النبوية');
  await user.type(within(dialog).getByLabelText(/الاختصاص بالعربية/), 'السيرة النبوية الشريفة');
  await user.type(within(dialog).getByLabelText(/المعرّف في الرابط/), 'seerah');
  await user.selectOptions(within(dialog).getByLabelText(/^التصنيف/), 'cat-priority');
}

function savedStation(mock: MockAdapter): Record<string, unknown> {
  const request = mock.history.post.find((entry) => entry.url === '/admin/stations');

  return request ? (JSON.parse(request.data as string) as Record<string, unknown>) : {};
}

/** The picture in the crop dialog reports its size the way a decoded image does. */
function loadCropImage(dialog: HTMLElement, width: number, height: number): void {
  const image = dialog.querySelector('img') as HTMLImageElement;

  Object.defineProperty(image, 'naturalWidth', { value: width, configurable: true });
  Object.defineProperty(image, 'naturalHeight', { value: height, configurable: true });
  fireEvent.load(image);
}

describe('image field of the dashboard forms', () => {
  let mock: MockAdapter;
  let media: MediaBackend;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;

  beforeEach(() => {
    mock = createApiMock();
    mockAdminStations(mock);
    media = mockMedia(mock, [mediaAsset('library-logo', { fileName: 'شعار القرآن.png', kind: 'Logo', width: 512, height: 512 }), mediaAsset('library-cover', { fileName: 'cover.jpg', kind: 'Cover' })]);
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    mock.restore();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    vi.restoreAllMocks();
  });

  it('uploads a picture from the device and stores its address with the record', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, dialog, logo } = await openNewStation();

    expect(within(logo).getByText('لم تُحدَّد صورة')).toBeInTheDocument();
    expect(within(logo).getByText(/JPG أو PNG أو WebP، حتى/)).toBeInTheDocument();
    expect(within(logo).getByText('يُفضّل مربع 512 × 512 بكسل بخلفية شفافة.')).toBeInTheDocument();

    await user.upload(within(logo).getByLabelText('الشعار: اختيار من الجهاز'), imageFile('logo.png', 'image/png'));

    // A logo is square, so the person is asked which part to keep; the whole picture can be sent as it is.
    const crop = await screen.findByRole('dialog', { name: 'قصّ الصورة' });
    expect(media.uploads).toHaveLength(0);
    await user.click(within(crop).getByRole('button', { name: 'رفع الصورة كاملة' }));

    expect(await screen.findByText('تم رفع الصورة')).toBeInTheDocument();
    expect(media.uploads).toEqual([{ fileName: 'logo.png', kind: 'Logo', altText: null, size: 2048, type: 'image/png', replaces: null }]);
    expect(within(logo).getByRole('img', { name: 'معاينة الصورة' })).toHaveAttribute('src', 'http://127.0.0.1:5080/media/2026/12/uploaded-1/w320.webp');
    expect(within(logo).getByRole('button', { name: 'تغيير الصورة' })).toBeInTheDocument();

    await fillRequired(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(savedStation(mock)).toMatchObject({ logoUrl: UPLOADED_URL, coverImageUrl: null }));
  });

  it('crops the picture to the shape of the field before uploading it', async () => {
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage, imageSmoothingQuality: 'low' } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function toBlob(this: HTMLCanvasElement, callback, type) {
      callback(new Blob([new Uint8Array(this.width)], { type: type ?? 'image/png' }));
    });
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, cover } = await openNewStation();

    await user.upload(within(cover).getByLabelText('صورة الغلاف: اختيار من الجهاز'), imageFile('wide photo.webp', 'image/webp'));

    const crop = await screen.findByRole('dialog', { name: 'قصّ الصورة' });
    expect(within(crop).getByRole('button', { name: 'قصّ ورفع' })).toBeDisabled();
    loadCropImage(crop, 4000, 3000);

    // Zoomed in twice, then moved to the right edge with the keyboard.
    fireEvent.change(within(crop).getByLabelText('التكبير'), { target: { value: '2' } });
    const area = within(crop).getByRole('group', { name: 'منطقة القص' });
    for (let step = 0; step < 20; step += 1) {
      fireEvent.keyDown(area, { key: 'ArrowRight' });
    }

    await user.click(within(crop).getByRole('button', { name: 'قصّ ورفع' }));

    expect(await screen.findByText('تم رفع الصورة')).toBeInTheDocument();
    // A 16:9 part, half the width of the picture, against its right edge, at its own size.
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 2000, 938, 2000, 1125, 0, 0, 2000, 1125);
    expect(media.uploads).toEqual([{ fileName: 'wide photo.jpg', kind: 'Cover', altText: null, size: 2000, type: 'image/jpeg', replaces: null }]);
    expect(screen.queryByRole('dialog', { name: 'قصّ الصورة' })).not.toBeInTheDocument();
  });

  it('keeps the field as it was when cropping is cancelled', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, logo } = await openNewStation();

    await user.upload(within(logo).getByLabelText('الشعار: اختيار من الجهاز'), imageFile());
    const crop = await screen.findByRole('dialog', { name: 'قصّ الصورة' });
    await user.click(within(crop).getByRole('button', { name: 'إلغاء' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'قصّ الصورة' })).not.toBeInTheDocument());
    expect(media.uploads).toHaveLength(0);
    expect(within(logo).getByText('لم تُحدَّد صورة')).toBeInTheDocument();
  });

  it('takes a picture dropped on the field', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, logo } = await openNewStation();

    fireEvent.drop(logo, { dataTransfer: { files: [imageFile('dropped.jpg')] } });

    const crop = await screen.findByRole('dialog', { name: 'قصّ الصورة' });
    await user.click(within(crop).getByRole('button', { name: 'رفع الصورة كاملة' }));

    await waitFor(() => expect(media.uploads.map((upload) => upload.fileName)).toEqual(['dropped.jpg']));
  });

  it('refuses a file of another format or over the size limit without sending it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { logo } = await openNewStation();

    fireEvent.drop(logo, { dataTransfer: { files: [imageFile('animation.gif', 'image/gif')] } });
    expect(await within(logo).findByRole('alert')).toHaveTextContent('الملف ليس صورة بصيغة JPG أو PNG أو WebP.');

    const large = imageFile('large.jpg');
    Object.defineProperty(large, 'size', { value: 11 * 1024 * 1024 });
    fireEvent.drop(logo, { dataTransfer: { files: [large] } });
    await waitFor(() => expect(within(logo).getByRole('alert')).toHaveTextContent(/^حجم الملف أكبر من/));

    expect(screen.queryByRole('dialog', { name: 'قصّ الصورة' })).not.toBeInTheDocument();
    expect(media.uploads).toHaveLength(0);
  });

  it('explains a picture the server could not read and leaves the field unchanged', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    media.nextUploadError = [400, fail('validation_error', 'One or more validation errors occurred.', { file: ['The file is not a readable image.'] }, { file: ['image_unreadable'] })];
    const { user, logo } = await openNewStation();

    await user.upload(within(logo).getByLabelText('الشعار: اختيار من الجهاز'), imageFile('broken.jpg'));
    await user.click(within(await screen.findByRole('dialog', { name: 'قصّ الصورة' })).getByRole('button', { name: 'رفع الصورة كاملة' }));

    expect(await within(logo).findByRole('alert')).toHaveTextContent('تعذّرت قراءة الصورة. جرّب ملفاً آخر.');
    expect(within(logo).getByText('لم تُحدَّد صورة')).toBeInTheDocument();
    expect(screen.queryByText('تم رفع الصورة')).not.toBeInTheDocument();
  });

  it('reuses a picture that is already in the library', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, dialog, logo } = await openNewStation();

    await user.click(within(logo).getByRole('button', { name: 'اختيار من المكتبة' }));
    const picker = await screen.findByRole('dialog', { name: 'اختيار صورة من المكتبة' });

    // The list starts with the kind of picture the field holds.
    expect(await within(picker).findByRole('button', { name: 'اختيار: شعار القرآن.png' })).toBeInTheDocument();
    expect(within(picker).queryByRole('button', { name: 'اختيار: cover.jpg' })).not.toBeInTheDocument();
    expect(within(picker).getByLabelText('نوع الصورة')).toHaveValue('Logo');

    await user.selectOptions(within(picker).getByLabelText('نوع الصورة'), '');
    await user.click(await within(picker).findByRole('button', { name: 'اختيار: cover.jpg' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'اختيار صورة من المكتبة' })).not.toBeInTheDocument());
    expect(media.uploads).toHaveLength(0);

    await fillRequired(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(savedStation(mock)).toMatchObject({ logoUrl: 'http://127.0.0.1:5080/media/2026/12/library-cover/o-1600x900.webp' }));
  });

  it('still accepts the address of a picture kept elsewhere, and checks it', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, dialog, cover } = await openNewStation();

    expect(within(cover).getByLabelText('صورة الغلاف: رابط خارجي')).not.toBeVisible();
    await user.click(within(cover).getByRole('button', { name: 'رابط خارجي' }));
    const address = within(cover).getByLabelText('صورة الغلاف: رابط خارجي');

    await user.type(address, 'not-a-link');
    await fillRequired(user, dialog);
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(cover).findByRole('alert')).toHaveTextContent('أدخل رابطاً كاملاً يبدأ بـ http أو https');
    expect(mock.history.post.filter((entry) => entry.url === '/admin/stations')).toHaveLength(0);

    await user.clear(address);
    await user.type(address, 'https://images.example.test/cover.jpg');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(savedStation(mock)).toMatchObject({ coverImageUrl: 'https://images.example.test/cover.jpg', logoUrl: null }));
    expect(media.uploads).toHaveLength(0);
  });

  it('removes the picture from the record without deleting it from the library', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user, logo } = await openNewStation();

    await user.click(within(logo).getByRole('button', { name: 'اختيار من المكتبة' }));
    await user.click(await within(await screen.findByRole('dialog', { name: 'اختيار صورة من المكتبة' })).findByRole('button', { name: 'اختيار: شعار القرآن.png' }));
    expect(await within(logo).findByRole('img', { name: 'معاينة الصورة' })).toBeInTheDocument();

    await user.click(within(logo).getByRole('button', { name: 'إزالة الصورة' }));

    expect(within(logo).getByText('لم تُحدَّد صورة')).toBeInTheDocument();
    expect(within(logo).queryByRole('button', { name: 'إزالة الصورة' })).not.toBeInTheDocument();
    expect(mock.history.delete).toHaveLength(0);
    expect(media.rows).toHaveLength(2);
  });

  it('offers only the address to someone who may not use the media library', async () => {
    signInAs(mock, {
      ...users.superAdmin,
      roles: ['StationEditor'],
      permissions: [PERMISSIONS.dashboardView, PERMISSIONS.stationsView, PERMISSIONS.stationsManage, PERMISSIONS.categoriesView],
    });
    finishApiMock(mock);
    const { logo } = await openNewStation();

    expect(within(logo).getByLabelText('الشعار: رابط خارجي')).toBeVisible();
    expect(within(logo).queryByRole('button', { name: 'اختيار من الجهاز' })).not.toBeInTheDocument();
    expect(within(logo).queryByRole('button', { name: 'اختيار من المكتبة' })).not.toBeInTheDocument();
    expect(within(logo).queryByLabelText('الشعار: اختيار من الجهاز')).not.toBeInTheDocument();
    expect(mock.history.get.some((entry) => entry.url?.startsWith('/admin/media'))).toBe(false);
  });

  it('lets someone who may only browse the library choose from it, not upload', async () => {
    signInAs(mock, { ...users.superAdmin, roles: ['Editor'], permissions: Object.values(PERMISSIONS).filter((permission) => permission !== PERMISSIONS.mediaManage) });
    finishApiMock(mock);
    const { logo } = await openNewStation();

    expect(within(logo).getByRole('button', { name: 'اختيار من المكتبة' })).toBeInTheDocument();
    expect(within(logo).queryByRole('button', { name: 'اختيار من الجهاز' })).not.toBeInTheDocument();

    fireEvent.drop(logo, { dataTransfer: { files: [imageFile()] } });
    expect(screen.queryByRole('dialog', { name: 'قصّ الصورة' })).not.toBeInTheDocument();
    expect(media.uploads).toHaveLength(0);
  });
});
