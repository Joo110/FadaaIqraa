import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { StationCategory } from '@/modules/stations/types/station.types';
import { categories as seedCategories, createApiMock, finishApiMock, ok, paged, renderApp, signInAs, stations, users } from '@/test/harness';
import { mediaAsset, mockMedia } from '@/test/mediaApi';

const PICTURE = 'http://127.0.0.1:5080/media/2026/12/category-1/o-600x600.webp';
const SMALL = PICTURE.replace('o-600x600.webp', 'w160.webp');

describe('the picture of a station category', () => {
  let mock: MockAdapter;
  let rows: StationCategory[];

  beforeEach(() => {
    mock = createApiMock();
    rows = seedCategories.map((category, index) => ({ ...category, imageUrl: index === 0 ? PICTURE : null }));
    mock.onGet('/admin/station-categories').reply(() => [200, ok(rows)]);
    mock.onPut(/\/admin\/station-categories\/.+/).reply((config) => {
      const id = config.url?.split('/').pop();
      const request = JSON.parse(config.data as string) as Partial<StationCategory>;

      rows = rows.map((row) => (row.id === id ? { ...row, ...request } : row));

      return [200, ok(rows.find((row) => row.id === id))];
    });
    mock.onGet('/admin/content-categories').reply(200, ok([{ id: 'section-1', name: 'قسم', nameAr: 'قسم', nameEn: null, slug: 'section', description: null, stationId: null, displayOrder: 1, isActive: true, translations: [] }]));
    mock.onPut(/\/admin\/content-categories\/.+/).reply((config) => [200, ok(JSON.parse(config.data as string))]);
    mock.onGet('/admin/stations').reply(200, ok(paged([])));
    mock.onGet('/languages').reply(200, ok([]));
  });

  afterEach(() => {
    mock.restore();
  });

  it('is shown small beside the name in the dashboard and edited with the image field', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/station-categories');

    const table = await screen.findByRole('table');
    const pictured = within(table).getByRole('row', { name: /محطات الأولوية/ });
    const plain = within(table).getByRole('row', { name: /المحطات المكملة/ });

    expect(pictured.querySelector('img')).toHaveAttribute('src', SMALL);
    expect(plain.querySelector('img')).toBeNull();

    await user.click(within(plain).getByRole('button', { name: /تعديل/ }));

    const dialog = await screen.findByRole('dialog', { name: 'تعديل التصنيف' });
    const field = within(dialog).getByRole('group', { name: 'صورة التصنيف' });

    expect(within(field).getByRole('button', { name: 'اختيار من الجهاز' })).toBeInTheDocument();
    expect(within(field).getByRole('button', { name: 'اختيار من المكتبة' })).toBeInTheDocument();

    await user.click(within(field).getByRole('button', { name: 'رابط خارجي' }));
    await user.type(within(field).getByLabelText('صورة التصنيف: رابط خارجي'), 'https://images.example.org/category.png');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0]?.data as string)).toMatchObject({ slug: 'complementary', imageUrl: 'https://images.example.org/category.png' });
  });

  it('is removed by emptying the field', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/station-categories');

    const table = await screen.findByRole('table');
    await user.click(within(within(table).getByRole('row', { name: /محطات الأولوية/ })).getByRole('button', { name: /تعديل/ }));

    const dialog = await screen.findByRole('dialog', { name: 'تعديل التصنيف' });
    await user.click(within(within(dialog).getByRole('group', { name: 'صورة التصنيف' })).getByRole('button', { name: 'إزالة الصورة' }));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0]?.data as string)).toMatchObject({ slug: 'priority', imageUrl: null });
  });

  it('is not offered for content sections, and nothing about it is sent for them', async () => {
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/content-categories');

    const table = await screen.findByRole('table');
    await user.click(within(within(table).getByRole('row', { name: /قسم/ })).getByRole('button', { name: /تعديل/ }));

    const dialog = await screen.findByRole('dialog', { name: 'تعديل التصنيف' });

    expect(within(dialog).queryByRole('group', { name: 'صورة التصنيف' })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(mock.history.put).toHaveLength(1));
    expect(JSON.parse(mock.history.put[0]?.data as string)).not.toHaveProperty('imageUrl');
  });

  it('is named among the places that use an image of the media library', async () => {
    mockMedia(mock, [
      mediaAsset('category-1', { fileName: 'category.png', width: 600, height: 600, usages: [{ entityType: 'StationCategory', entityId: 'cat-priority', name: 'محطات الأولوية', field: 'ImageUrl' }] }),
    ]);
    signInAs(mock, users.superAdmin);
    finishApiMock(mock);
    const { user } = renderApp('/admin/media');

    await user.click(await screen.findByRole('button', { name: 'تفاصيل: category.png' }));

    const dialog = await screen.findByRole('dialog', { name: 'تفاصيل الصورة' });
    const link = await within(dialog).findByRole('link', { name: 'محطات الأولوية' });

    expect(link).toHaveAttribute('href', '/admin/station-categories');
    expect(link.parentElement).toHaveTextContent('تصنيفات المحطات');
  });

  it('decorates the heading of its group on the channels page', async () => {
    mock.onGet('/categories/stations').reply(200, ok(rows));
    mock.onGet('/stations').reply(200, ok(paged(stations)));
    finishApiMock(mock);
    renderApp('/stations');

    const pictured = await screen.findByRole('heading', { level: 2, name: 'محطات الأولوية' });
    const plain = await screen.findByRole('heading', { level: 2, name: 'المحطات المكملة' });

    expect(pictured.querySelector('img')).toHaveAttribute('src', SMALL);
    // The picture repeats nothing the name does not say: it is hidden from assistive technology.
    expect(pictured.querySelector('img')).toHaveAttribute('alt', '');
    expect(plain.querySelector('img')).toBeNull();
  });
});
