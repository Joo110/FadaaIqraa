import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { initialsOf } from '@/shared/utils/format';
import { createApiMock, fail, finishApiMock, ok, renderApp, signInAs, users } from '@/test/harness';
import { imageFile } from '@/test/mediaApi';

import { sessionStore } from './store/sessionStore';

const UPLOADED = 'http://127.0.0.1:5080/media/2026/12/own-1/o-640x640.webp';
const LIMITS = { maxUploadBytes: 10 * 1024 * 1024, maxPixels: 40_000_000, acceptedContentTypes: ['image/jpeg', 'image/png', 'image/webp'] };

/** The picture in the crop dialog reports its size the way a decoded image does. */
function loadCropImage(dialog: HTMLElement, width: number, height: number): void {
  const image = dialog.querySelector('img') as HTMLImageElement;

  Object.defineProperty(image, 'naturalWidth', { value: width, configurable: true });
  Object.defineProperty(image, 'naturalHeight', { value: height, configurable: true });
  fireEvent.load(image);
}

async function openAccount() {
  const view = renderApp('/account');
  const field = await screen.findByRole('group', { name: 'الصورة الشخصية' });

  return { ...view, field };
}

/** The round button in the header that opens the account menu. */
const accountButton = () => screen.getByRole('button', { name: 'قائمة الحساب' });

describe('the profile picture of a member', () => {
  let mock: MockAdapter;
  let sent: Array<{ name: string; type: string; size: number }>;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;

  beforeEach(() => {
    mock = createApiMock();
    sent = [];
    mock.onGet('/profile/avatar/limits').reply(200, ok(LIMITS));
    mock.onGet('/languages').reply(200, ok([]));
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn(), imageSmoothingQuality: 'low' } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function toBlob(this: HTMLCanvasElement, callback, type) {
      callback(new Blob([new Uint8Array(this.width)], { type: type ?? 'image/png' }));
    });
  });

  afterEach(() => {
    mock.restore();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    vi.restoreAllMocks();
  });

  function acceptUploads(avatarUrl: string) {
    mock.onPost('/profile/avatar').reply((config) => {
      const file = (config.data as FormData).get('file') as File;

      sent.push({ name: file.name, type: file.type, size: file.size });

      return [200, ok({ ...users.member, avatarUrl })];
    });
  }

  it('is uploaded from the device by someone without any permission of the dashboard', async () => {
    signInAs(mock, users.member);
    acceptUploads(UPLOADED);
    finishApiMock(mock);
    const { user, field } = await openAccount();

    expect(users.member.permissions).toEqual([]);
    expect(within(field).getByText('لم تُحدَّد صورة')).toBeInTheDocument();
    expect(within(field).queryByRole('button', { name: 'المكتبة' })).not.toBeInTheDocument();
    // Without a picture the account button of the header shows the initials.
    expect(accountButton()).toHaveTextContent(initialsOf(users.member.fullName));
    expect(accountButton().querySelector('img')).toBeNull();

    await user.upload(within(field).getByLabelText('الصورة الشخصية: اختيار من الجهاز'), imageFile('me.png', 'image/png'));

    const crop = await screen.findByRole('dialog', { name: 'قصّ الصورة' });
    loadCropImage(crop, 1200, 900);
    await user.click(within(crop).getByRole('button', { name: 'قصّ ورفع' }));

    expect(await screen.findByText('تم رفع الصورة')).toBeInTheDocument();
    // A square cut from the middle of the picture, sent to the member's own endpoint and not to the media library.
    expect(sent).toEqual([{ name: 'me.png', type: 'image/png', size: 900 }]);
    expect(mock.history.post.some((request) => request.url === '/admin/media')).toBe(false);
    expect(mock.history.get.some((request) => request.url === '/admin/media/limits')).toBe(false);
    await waitFor(() => expect(sessionStore.getSnapshot().user?.avatarUrl).toBe(UPLOADED));
    expect(within(field).getByRole('img', { name: 'معاينة الصورة' })).toHaveAttribute('src', UPLOADED.replace('o-640x640.webp', 'w320.webp'));
    // The header shows it at once, in place of the initials, and offers the browser the small copies for its 40 pixels.
    const portrait = accountButton().querySelector('img') as HTMLImageElement;
    expect(portrait).toHaveAttribute('src', UPLOADED);
    expect(portrait.getAttribute('srcset')).toContain(`${UPLOADED.replace('o-640x640.webp', 'w160.webp')} 160w`);
    expect(portrait).toHaveAttribute('sizes', '40px');
    expect(portrait).toHaveAttribute('alt', '');
    // The server has stored it already: nothing is left for the form to save.
    expect(screen.getAllByRole('button', { name: 'حفظ' })[0]).toBeDisabled();
    expect(mock.history.put.filter((request) => request.url === '/profile')).toHaveLength(0);
  });

  it('keeps what was typed in the other fields when the picture changes', async () => {
    signInAs(mock, users.member);
    acceptUploads(UPLOADED);
    finishApiMock(mock);
    const { user, field } = await openAccount();

    const name = screen.getByLabelText(/الاسم الكامل/);
    await user.clear(name);
    await user.type(name, 'اسم جديد');
    await user.upload(within(field).getByLabelText('الصورة الشخصية: اختيار من الجهاز'), imageFile('me.png', 'image/png'));

    const crop = await screen.findByRole('dialog', { name: 'قصّ الصورة' });
    loadCropImage(crop, 800, 800);
    await user.click(within(crop).getByRole('button', { name: 'قصّ ورفع' }));

    await waitFor(() => expect(sessionStore.getSnapshot().user?.avatarUrl).toBe(UPLOADED));
    expect(name).toHaveValue('اسم جديد');
    expect(screen.getAllByRole('button', { name: 'حفظ' })[0]).toBeEnabled();
  });

  it('is taken away on the server, which deletes the file', async () => {
    signInAs(mock, { ...users.member, avatarUrl: UPLOADED });
    mock.onDelete('/profile/avatar').reply(200, ok({ ...users.member, avatarUrl: null }));
    finishApiMock(mock);
    const { user, field } = await openAccount();

    expect(within(field).getByRole('img', { name: 'معاينة الصورة' })).toBeInTheDocument();
    expect(accountButton().querySelector('img')).toHaveAttribute('src', UPLOADED);

    await user.click(within(field).getByRole('button', { name: 'إزالة الصورة' }));

    await waitFor(() => expect(sessionStore.getSnapshot().user?.avatarUrl).toBeNull());
    expect(accountButton().querySelector('img')).toBeNull();
    expect(accountButton()).toHaveTextContent(initialsOf(users.member.fullName));
    expect(mock.history.delete.map((request) => request.url)).toEqual(['/profile/avatar']);
    expect(await within(field).findByText('لم تُحدَّد صورة')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'حفظ' })[0]).toBeDisabled();
  });

  it('shows the initials in the header when the picture cannot be loaded', async () => {
    signInAs(mock, { ...users.member, avatarUrl: 'https://elsewhere.example/gone.png' });
    finishApiMock(mock);
    await openAccount();

    const portrait = accountButton().querySelector('img') as HTMLImageElement;
    // A picture kept elsewhere has no smaller copies to offer.
    expect(portrait).toHaveAttribute('src', 'https://elsewhere.example/gone.png');
    expect(portrait).not.toHaveAttribute('srcset');

    fireEvent.error(portrait);

    await waitFor(() => expect(accountButton().querySelector('img')).toBeNull());
    expect(accountButton()).toHaveTextContent(initialsOf(users.member.fullName));
    expect(accountButton()).toHaveAccessibleName('قائمة الحساب');
  });

  it('explains a file the server could not read and leaves the profile as it was', async () => {
    signInAs(mock, users.member);
    mock.onPost('/profile/avatar').reply(400, fail('validation_error', 'One or more fields are invalid.', { file: ['The file is not a readable image.'] }, { file: ['image_unreadable'] }));
    finishApiMock(mock);
    const { user, field } = await openAccount();

    await user.upload(within(field).getByLabelText('الصورة الشخصية: اختيار من الجهاز'), imageFile('me.png', 'image/png'));
    const crop = await screen.findByRole('dialog', { name: 'قصّ الصورة' });
    loadCropImage(crop, 800, 800);
    await user.click(within(crop).getByRole('button', { name: 'قصّ ورفع' }));

    expect(await within(field).findByRole('alert')).toHaveTextContent('تعذّرت قراءة الصورة. جرّب ملفاً آخر.');
    expect(sessionStore.getSnapshot().user?.avatarUrl).toBeNull();
    expect(within(field).getByText('لم تُحدَّد صورة')).toBeInTheDocument();
  });

  it('refuses a file of another kind before anything is sent', async () => {
    signInAs(mock, users.member);
    acceptUploads(UPLOADED);
    finishApiMock(mock);
    const { field } = await openAccount();

    fireEvent.change(within(field).getByLabelText('الصورة الشخصية: اختيار من الجهاز'), { target: { files: [new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' })] } });

    expect(await within(field).findByRole('alert')).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('still takes the address of a picture kept elsewhere, saved with the form', async () => {
    signInAs(mock, users.member);
    mock.onPut('/profile').reply((config) => [200, ok({ ...users.member, ...(JSON.parse(config.data as string) as object) })]);
    finishApiMock(mock);
    const { user, field } = await openAccount();

    await user.click(within(field).getByRole('button', { name: 'رابط خارجي' }));
    await user.type(within(field).getByLabelText('الصورة الشخصية: رابط خارجي'), 'https://images.example.org/me.png');
    await user.click(screen.getAllByRole('button', { name: 'حفظ' })[0] as HTMLElement);

    await waitFor(() => expect(mock.history.put.filter((request) => request.url === '/profile')).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0]?.data as string)).toMatchObject({ avatarUrl: 'https://images.example.org/me.png' });
  });
});
