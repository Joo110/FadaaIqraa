import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createApiMock, fail, finishApiMock, renderApp, signInAs, users } from '@/test/harness';
import { mockAdminStations } from '@/test/stationApi';
import type { StationBackend } from '@/test/stationApi';

function stationRow(name: string): HTMLElement {
  const row = within(screen.getByRole('table')).getByText(name).closest('tr');

  if (!row) {
    throw new Error(`No table row for ${name}`);
  }

  return row;
}

async function openStations() {
  const view = renderApp('/admin/stations');
  await within(await screen.findByRole('table')).findByText('إقرأ للقرآن الكريم');

  return view;
}

function requestBody(mock: MockAdapter, method: 'post' | 'put' | 'patch', index = 0): unknown {
  const request = mock.history[method].filter((entry) => entry.url?.startsWith('/admin/stations'))[index];

  return request ? JSON.parse(request.data as string) : null;
}

describe('channel management', () => {
  let mock: MockAdapter;
  let backend: StationBackend;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
    backend = mockAdminStations(mock);
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists the stations returned by the API and marks a missing stream source', async () => {
    finishApiMock(mock);
    await openStations();

    const row = stationRow('إقرأ للقرآن الكريم');
    expect(within(row).getByText('محطات الأولوية')).toBeInTheDocument();
    // The row names the original language and every language the station has been translated into.
    const badges = within(row).getByRole('list', { name: 'الترجمات' });
    expect(within(badges).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['ar', 'en', 'fr']);
    expect(within(badges).getByTitle('Français')).toBeInTheDocument();
    expect(within(row).getByText('تنطلق قريباً')).toBeInTheDocument();
    expect(within(row).getByText('لم يُضبط بعد')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4);
  });

  it('validates the form in Arabic and sends nothing until it is valid', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(screen.getByRole('button', { name: 'إضافة محطة' }));
    const dialog = screen.getByRole('dialog', { name: 'إضافة محطة' });

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findAllByText('هذا الحقل مطلوب')).toHaveLength(4);
    expect(within(dialog).getByLabelText(/الاسم بالعربية/)).toHaveAttribute('aria-invalid', 'true');
    expect(within(dialog).getByLabelText(/^التصنيف/)).toHaveAttribute('aria-invalid', 'true');

    await user.type(within(dialog).getByLabelText(/المعرّف في الرابط/), 'Bad Slug');
    await user.type(within(dialog).getByLabelText(/رابط البث المباشر/), 'not-a-link');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByText('استخدم أحرفاً لاتينية صغيرة وأرقاماً وشرطات مفردة فقط')).toBeInTheDocument();
    expect(within(dialog).getByText('أدخل رابطاً كاملاً يبدأ بـ http أو https')).toBeInTheDocument();
    expect(mock.history.post.filter((entry) => entry.url === '/admin/stations')).toHaveLength(0);
  });

  it('creates a station through the API without inventing a stream address', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(screen.getByRole('button', { name: 'إضافة محطة' }));
    const dialog = screen.getByRole('dialog', { name: 'إضافة محطة' });

    expect(within(dialog).getByLabelText(/^الرقم/)).toHaveValue(32);

    await user.type(within(dialog).getByLabelText(/الاسم بالعربية/), 'إقرأ للسيرة النبوية');
    await user.type(within(dialog).getByLabelText(/الاسم \(English\)/), 'Iqraa Seerah');
    await user.type(within(dialog).getByLabelText(/الاختصاص بالعربية/), 'السيرة النبوية الشريفة');
    await user.type(within(dialog).getByLabelText(/المعرّف في الرابط/), 'seerah');
    await user.selectOptions(within(dialog).getByLabelText(/^التصنيف/), 'cat-priority');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'إضافة محطة' })).not.toBeInTheDocument());

    expect(requestBody(mock, 'post')).toEqual({
      number: 32,
      slug: 'seerah',
      nameAr: 'إقرأ للسيرة النبوية',
      specializationAr: 'السيرة النبوية الشريفة',
      descriptionAr: null,
      translations: [{ languageCode: 'en', name: 'Iqraa Seerah', specialization: null, description: null }],
      logoUrl: null,
      coverImageUrl: null,
      liveStreamUrl: null,
      categoryId: 'cat-priority',
      status: 'Planned',
      isVisible: true,
      displayOrder: 32,
      parentStationId: null,
      // A channel starts without a country and without the verified mark; both are the administrator's to set.
      countryCode: null,
      isVerified: false,
      links: [],
    });

    const row = await waitFor(() => stationRow('إقرأ للسيرة النبوية'));
    expect(within(row).getByText('لم يُضبط بعد')).toBeInTheDocument();
    expect(backend.rows).toHaveLength(4);
  });

  it('keeps the form open and explains a duplicate station number', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(screen.getByRole('button', { name: 'إضافة محطة' }));
    const dialog = screen.getByRole('dialog', { name: 'إضافة محطة' });

    await user.clear(within(dialog).getByLabelText(/^الرقم/));
    await user.type(within(dialog).getByLabelText(/^الرقم/), '2');
    await user.type(within(dialog).getByLabelText(/الاسم بالعربية/), 'محطة مكررة');
    await user.type(within(dialog).getByLabelText(/الاختصاص بالعربية/), 'اختصاص');
    await user.type(within(dialog).getByLabelText(/المعرّف في الرابط/), 'duplicate');
    await user.selectOptions(within(dialog).getByLabelText(/^التصنيف/), 'cat-priority');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await screen.findByText('رقم المحطة مستخدم من قبل.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'إضافة محطة' })).toBeInTheDocument();
    expect(screen.queryByText(/already exists/)).not.toBeInTheDocument();
    expect(backend.rows).toHaveLength(3);
  });

  it('shows server-side field errors in Arabic under the field', async () => {
    backend.nextSaveError = [400, fail('validation_error', 'One or more validation errors occurred.', { slug: ["'Slug' is not in the correct format."] })];
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(screen.getByRole('button', { name: 'إضافة محطة' }));
    const dialog = screen.getByRole('dialog', { name: 'إضافة محطة' });

    await user.type(within(dialog).getByLabelText(/الاسم بالعربية/), 'محطة جديدة');
    await user.type(within(dialog).getByLabelText(/الاختصاص بالعربية/), 'اختصاص');
    await user.type(within(dialog).getByLabelText(/المعرّف في الرابط/), 'new-station');
    await user.selectOptions(within(dialog).getByLabelText(/^التصنيف/), 'cat-priority');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByText('لم تُقبل هذه القيمة. راجعها ثم أعد المحاولة.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/المعرّف في الرابط/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText(/correct format/)).not.toBeInTheDocument();
  });

  it('edits a station with its stored values', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('إقرأ للتاريخ')).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });

    expect(within(dialog).getByLabelText(/الاسم بالعربية/)).toHaveValue('إقرأ للتاريخ');
    expect(within(dialog).getByLabelText(/^التصنيف/)).toHaveValue('cat-complementary');

    await user.clear(within(dialog).getByLabelText(/الاسم بالعربية/));
    await user.type(within(dialog).getByLabelText(/الاسم بالعربية/), 'إقرأ للتاريخ الإسلامي');
    await user.type(within(dialog).getByLabelText(/رابط البث المباشر/), 'https://streams.example.test/history/index.m3u8');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    const row = await waitFor(() => stationRow('إقرأ للتاريخ الإسلامي'));
    expect(within(row).getByText('مُعدّ')).toBeInTheDocument();

    const request = mock.history.put[0];
    expect(request?.url).toBe('/admin/stations/station-31');
    expect(requestBody(mock, 'put')).toMatchObject({ number: 31, slug: 'history', nameAr: 'إقرأ للتاريخ الإسلامي', liveStreamUrl: 'https://streams.example.test/history/index.m3u8' });
  });

  it('hides a station and changes its launch status', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('إقرأ للقرآن الكريم')).getByRole('button', { name: 'إخفاء' }));
    await waitFor(() => expect(within(stationRow('إقرأ للقرآن الكريم')).getByText('مخفي')).toBeInTheDocument());
    expect(mock.history.patch[0]?.url).toBe('/admin/stations/station-2/visibility');
    expect(requestBody(mock, 'patch', 0)).toEqual({ isVisible: false });

    await user.click(within(stationRow('إقرأ للقرآن الكريم')).getByRole('button', { name: 'تحويل الحالة إلى «منطلقة»' }));
    await waitFor(() => expect(within(stationRow('إقرأ للقرآن الكريم')).getByText('منطلقة')).toBeInTheDocument());
    expect(mock.history.patch[1]?.url).toBe('/admin/stations/station-2/status');
    expect(requestBody(mock, 'patch', 1)).toEqual({ status: 'Live' });
    expect(within(stationRow('إقرأ للقرآن الكريم')).getByRole('button', { name: 'إظهار' })).toBeInTheDocument();
  });

  it('asks for confirmation before deleting and removes the row afterwards', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('إقرأ للتاريخ')).getByRole('button', { name: 'حذف' }));
    const dialog = screen.getByRole('dialog', { name: 'تأكيد الحذف' });
    expect(within(dialog).getByText(/هل تريد حذف «إقرأ للتاريخ»/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    expect(mock.history.delete).toHaveLength(0);
    expect(stationRow('إقرأ للتاريخ')).toBeInTheDocument();

    await user.click(within(stationRow('إقرأ للتاريخ')).getByRole('button', { name: 'حذف' }));
    await user.click(within(screen.getByRole('dialog', { name: 'تأكيد الحذف' })).getByRole('button', { name: 'حذف' }));

    expect(await screen.findByText('تم الحذف بنجاح')).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole('table')).queryByText('إقرأ للتاريخ')).not.toBeInTheDocument());
    expect(mock.history.delete[0]?.url).toBe('/admin/stations/station-31');
  });

  it('reports why a station with content cannot be deleted', async () => {
    backend.blockDeleteFor.add('station-1');
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('فضاء إقرأ الخيرية الرئيسية')).getByRole('button', { name: 'حذف' }));
    await user.click(within(screen.getByRole('dialog', { name: 'تأكيد الحذف' })).getByRole('button', { name: 'حذف' }));

    expect(await screen.findByText('لا يمكن حذف المحطة لأنها تحتوي على محتوى.')).toBeInTheDocument();
    expect(stationRow('فضاء إقرأ الخيرية الرئيسية')).toBeInTheDocument();
    expect(backend.rows).toHaveLength(3);
  });

  it('sends search text and filters to the API', async () => {
    finishApiMock(mock);
    const { user, router } = await openStations();

    await user.selectOptions(screen.getByLabelText('التصنيف'), 'cat-complementary');
    await waitFor(() => expect(within(screen.getByRole('table')).queryByText('إقرأ للقرآن الكريم')).not.toBeInTheDocument());
    expect(stationRow('إقرأ للتاريخ')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?category=cat-complementary');

    await user.selectOptions(screen.getByLabelText('الحالة'), 'Live');
    expect(await screen.findAllByText('لا توجد نتائج مطابقة. جرّب تعديل البحث أو عوامل التصفية.')).not.toHaveLength(0);

    await user.selectOptions(screen.getByLabelText('الحالة'), '');
    await user.selectOptions(screen.getByLabelText('التصنيف'), '');
    await user.type(screen.getByLabelText('ابحث بالاسم أو المعرّف'), 'quran');

    await waitFor(() => expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2));
    expect(stationRow('إقرأ للقرآن الكريم')).toBeInTheDocument();

    const lists = mock.history.get.filter((entry) => entry.url === '/admin/stations').map((entry) => entry.params as Record<string, unknown>);
    expect(lists).toContainEqual({ categoryId: 'cat-complementary', page: 1, pageSize: 20 });
    expect(lists).toContainEqual({ categoryId: 'cat-complementary', status: 'Live', page: 1, pageSize: 20 });
    expect(lists).toContainEqual({ search: 'quran', page: 1, pageSize: 20 });
  });

  it('shows the station details with a clear notice when no stream source is set', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('إقرأ للقرآن الكريم')).getByRole('button', { name: 'عرض' }));

    const dialog = screen.getByRole('dialog', { name: 'إقرأ للقرآن الكريم' });
    expect(within(dialog).getByText('مصدر البث لهذه المحطة لم يُضبط بعد، لذلك لا تُعرض للزوار بوصفها بثاً مباشراً.')).toBeInTheDocument();
    expect(dialog.querySelector('video, audio, iframe')).toBeNull();
  });

  it('translates a station into several languages without losing input between tabs', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('إقرأ للتاريخ')).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });
    const tabs = within(dialog).getByRole('tablist', { name: 'لغات الترجمة' });

    // The stored English translation is there, marked complete because it has everything the Arabic source has.
    expect(within(tabs).getByRole('tab', { name: /English/ })).toHaveAccessibleName('English مكتملة');
    expect(within(dialog).getByLabelText(/الاسم \(English\)/)).toHaveValue('Iqraa History');
    expect(within(dialog).getByText('مكتملة: 1 · جزئية: 0 · غير مترجمة: 28')).toBeInTheDocument();

    // Turkish is added, left half finished, and the editor says so.
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'إضافة لغة' }), 'tr');
    const turkishName = within(dialog).getByLabelText(/الاسم \(Türkçe\)/);
    expect(turkishName).toHaveAttribute('lang', 'tr');
    expect(turkishName).toHaveAttribute('dir', 'ltr');
    await user.type(turkishName, 'İkra Tarih');
    expect(within(tabs).getByRole('tab', { name: /Türkçe/ })).toHaveAccessibleName('Türkçe جزئية');

    // Urdu is written right to left, whatever the language of the dashboard.
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'إضافة لغة' }), 'ur');
    const urduName = within(dialog).getByLabelText(/الاسم \(اردو\)/);
    expect(urduName).toHaveAttribute('dir', 'rtl');
    await user.type(urduName, 'اقرأ تاریخ');
    await user.type(within(dialog).getByLabelText(/الاختصاص \(اردو\)/), 'اسلامی تاریخ');

    // Going back and forth keeps every language as it was typed.
    await user.click(within(tabs).getByRole('tab', { name: /Türkçe/ }));
    expect(within(dialog).getByLabelText(/الاسم \(Türkçe\)/)).toHaveValue('İkra Tarih');
    await user.click(within(tabs).getByRole('tab', { name: /اردو/ }));
    expect(within(dialog).getByLabelText(/الاسم \(اردو\)/)).toHaveValue('اقرأ تاریخ');
    expect(within(dialog).getByText('مكتملة: 2 · جزئية: 1 · غير مترجمة: 26')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();

    expect(requestBody(mock, 'put')).toMatchObject({
      nameAr: 'إقرأ للتاريخ',
      translations: [
        { languageCode: 'en', name: 'Iqraa History', specialization: 'Station focus', description: null },
        { languageCode: 'tr', name: 'İkra Tarih', specialization: null, description: null },
        { languageCode: 'ur', name: 'اقرأ تاریخ', specialization: 'اسلامی تاریخ', description: null },
      ],
    });
    expect(requestBody(mock, 'put')).not.toHaveProperty('nameEn');
    expect(backend.rows.find((row) => row.id === 'station-31')?.translations.map((translation) => translation.languageCode)).toEqual(['en', 'tr', 'ur']);
  });

  it('removes a translation and leaves the other languages alone', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('إقرأ للقرآن الكريم')).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });
    const tabs = within(dialog).getByRole('tablist', { name: 'لغات الترجمة' });

    await user.click(within(tabs).getByRole('tab', { name: /Français/ }));
    expect(within(dialog).getByLabelText(/الاسم \(Français\)/)).toHaveValue('Iqraa Saint Coran');
    await user.click(within(dialog).getByRole('button', { name: 'حذف هذه الترجمة' }));
    expect(within(tabs).queryByRole('tab', { name: /Français/ })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect((requestBody(mock, 'put') as { translations: unknown[] }).translations).toEqual([
      { languageCode: 'en', name: 'Iqraa Quran Kareem', specialization: 'Station focus', description: null },
    ]);
  });

  it('asks for the name of a translation that only has other text, and sends nothing meanwhile', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('إقرأ للتاريخ')).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });

    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'إضافة لغة' }), 'de');
    await user.type(within(dialog).getByLabelText(/الاختصاص \(Deutsch\)/), 'Islamische Geschichte');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByText('هذا الحقل مطلوب')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/الاسم \(Deutsch\)/)).toHaveAttribute('aria-invalid', 'true');
    expect(mock.history.put).toHaveLength(0);
  });

  it('opens the language a server-side translation error belongs to', async () => {
    backend.nextSaveError = [
      400,
      fail(
        'validation_error',
        'One or more validation errors occurred.',
        { 'translations[1].name': ['The translation is longer than 200 characters.'] },
        { 'translations[1].name': ['translation_too_long'] },
      ),
    ];
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(stationRow('إقرأ للقرآن الكريم')).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });
    const tabs = within(dialog).getByRole('tablist', { name: 'لغات الترجمة' });

    expect(within(tabs).getByRole('tab', { name: /English/ })).toHaveAttribute('aria-selected', 'true');
    await user.type(within(dialog).getByLabelText(/رابط البث المباشر/), 'https://streams.example.test/quran/index.m3u8');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    // The second translation is the French one: its tab comes forward and the field explains the problem in Arabic.
    expect(await within(dialog).findByText('النص أطول من الحد المسموح به.')).toBeInTheDocument();
    expect(within(tabs).getByRole('tab', { name: /Français/ })).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getByLabelText(/الاسم \(Français\)/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText(/longer than 200/)).not.toBeInTheDocument();
  });

  it('shows names in the language of the dashboard with the Arabic original underneath', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(screen.getAllByRole('button', { name: 'اللغة: العربية' })[0] as HTMLElement);
    await user.click(within(screen.getByRole('dialog', { name: 'اختر لغة الواجهة' })).getByRole('button', { name: /Français/ }));

    // French exists for this station; the other two fall back to English, as the API does.
    const row = await waitFor(() => stationRow('Iqraa Saint Coran'));
    expect(within(row).getByText('إقرأ للقرآن الكريم')).toHaveAttribute('lang', 'ar');
    expect(within(row).getByText('Chaînes prioritaires')).toBeInTheDocument();
    expect(stationRow('Iqraa History')).toBeInTheDocument();

    const requests = mock.history.get.filter((entry) => entry.url === '/admin/stations');
    expect(requests.at(-1)?.headers?.['Accept-Language']).toBe('fr');
  });

  it('shows a retry option when the list cannot be loaded', async () => {
    mock.onGet('/admin/stations').networkError();
    finishApiMock(mock);
    renderApp('/admin/stations');

    expect(await screen.findByText('تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeInTheDocument();
  });
});
