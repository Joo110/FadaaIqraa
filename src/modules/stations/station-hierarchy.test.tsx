import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { adminStation, createApiMock, finishApiMock, ok, paged, renderApp, signInAs, stations, users } from '@/test/harness';
import { mockMedia } from '@/test/mediaApi';
import { mockAdminStations, mockPublicStations } from '@/test/stationApi';
import type { StationBackend } from '@/test/stationApi';

import type { SaveStationRequest, StationDetails, StationSummary } from './types/station.types';

const QURAN = stations[1] as StationSummary;
const MAIN = stations[0] as StationSummary;
const HISTORY = stations[2] as StationSummary;

function listRequests(mock: MockAdapter): Record<string, unknown>[] {
  return mock.history.get.filter((entry) => entry.url === '/admin/stations').map((entry) => entry.params as Record<string, unknown>);
}

function saved(mock: MockAdapter, method: 'post' | 'put'): SaveStationRequest {
  const request = mock.history[method].filter((entry) => entry.url?.startsWith('/admin/stations') && !entry.url.endsWith('/order')).at(-1);

  return JSON.parse(request?.data as string) as SaveStationRequest;
}

function rowNames(): string[] {
  return within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? '');
}

async function openStations(path = '/admin/stations') {
  const view = renderApp(path);
  await within(await screen.findByRole('table')).findByText('إقرأ للقرآن الكريم');

  return view;
}

describe('main channels and subchannels in the dashboard', () => {
  let mock: MockAdapter;
  let backend: StationBackend;

  beforeEach(() => {
    mock = createApiMock();
    backend = mockAdminStations(mock);
    mockMedia(mock);
    signInAs(mock, users.superAdmin);
  });

  afterEach(() => {
    mock.restore();
  });

  it('creates a subchannel under a main channel, in the category of that channel', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(screen.getByRole('button', { name: 'إضافة محطة' }));
    const dialog = screen.getByRole('dialog', { name: 'إضافة محطة' });
    const parent = within(dialog).getByLabelText('القناة الأم');
    const category = within(dialog).getByLabelText(/^التصنيف/);

    await waitFor(() => expect(within(parent).getAllByRole('option').map((option) => option.textContent)).toEqual(['قناة رئيسية (بلا قناة أم)', MAIN.name, QURAN.name, HISTORY.name]));
    expect(category).toBeEnabled();

    await user.selectOptions(parent, HISTORY.id);

    // The history channel is in the complementary category; the subchannel follows it and cannot be put elsewhere.
    await waitFor(() => expect(category).toHaveValue('cat-complementary'));
    expect(category).toBeDisabled();
    expect(within(dialog).getByText('التصنيف يتبع القناة الأم.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/الاسم بالعربية/), 'تاريخ الأندلس');
    await user.type(within(dialog).getByLabelText(/الاختصاص بالعربية/), 'حضارة الأندلس');
    await user.type(within(dialog).getByLabelText(/المعرّف في الرابط/), 'andalus-history');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await screen.findByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect(saved(mock, 'post')).toMatchObject({ slug: 'andalus-history', parentStationId: HISTORY.id, categoryId: 'cat-complementary', links: [] });

    const row = (await within(screen.getByRole('table')).findByText('تاريخ الأندلس')).closest('tr') as HTMLElement;
    expect(within(row).getByText(`فرعية من: ${HISTORY.name}`)).toBeInTheDocument();
    const parentRow = within(screen.getByRole('table')).getByText(HISTORY.name, { selector: 'bdi, span' }).closest('tr') as HTMLElement;
    await waitFor(() => expect(within(parentRow).getByText('القنوات الفرعية: 1')).toBeInTheDocument());
  });

  it('frees the category again when the channel is made a main channel', async () => {
    backend.rows.push(adminStation(HISTORY, { id: 'station-sub', number: 50, slug: 'andalus', name: 'تاريخ الأندلس', nameAr: 'تاريخ الأندلس', parentStationId: HISTORY.id, displayOrder: 50, translations: [] }));
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within((await screen.findByText('تاريخ الأندلس')).closest('tr') as HTMLElement).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });
    const parent = within(dialog).getByLabelText('القناة الأم');

    await waitFor(() => expect(parent).toHaveValue(HISTORY.id));
    expect(within(dialog).getByLabelText(/^التصنيف/)).toBeDisabled();

    await user.selectOptions(parent, '');
    expect(within(dialog).getByLabelText(/^التصنيف/)).toBeEnabled();
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(saved(mock, 'put')).toMatchObject({ parentStationId: null, categoryId: 'cat-complementary' }));
    await waitFor(() => expect(screen.queryByText(`فرعية من: ${HISTORY.name}`)).not.toBeInTheDocument());
  });

  it('does not let a channel that has subchannels become a subchannel, and never offers a channel as its own parent', async () => {
    backend.rows.push(adminStation(HISTORY, { id: 'station-sub', number: 50, slug: 'andalus', name: 'تاريخ الأندلس', nameAr: 'تاريخ الأندلس', parentStationId: HISTORY.id, displayOrder: 50, translations: [] }));
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within((await screen.findByText('القنوات الفرعية: 1')).closest('tr') as HTMLElement).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });
    const parent = within(dialog).getByLabelText('القناة الأم');

    expect(parent).toBeDisabled();
    expect(within(dialog).getByText('لهذه القناة قنوات فرعية، فلا يمكن جعلها قناة فرعية.')).toBeInTheDocument();
    await waitFor(() => expect(within(parent).getAllByRole('option')).toHaveLength(3));
    expect(within(parent).queryByRole('option', { name: HISTORY.name })).not.toBeInTheDocument();

    // Hiding it would hide its subchannels too, and the form says so.
    await user.click(within(dialog).getByRole('checkbox', { name: /^ظاهر/ }));
    expect(within(dialog).getByText('إخفاء قناة رئيسية يخفي قنواتها الفرعية ومحتواها عن الزوار.')).toBeInTheDocument();
  });

  it('stores the social links that were filled in, and checks that each is a full address', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(within(screen.getByRole('table')).getByText('إقرأ للقرآن الكريم').closest('tr') as HTMLElement).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });

    await user.type(within(dialog).getByLabelText('YouTube'), 'https://www.youtube.com/@iqraa-quran');
    await user.type(within(dialog).getByLabelText('الموقع الإلكتروني'), 'https://quran.example.org');
    await user.type(within(dialog).getByLabelText('Telegram'), 't.me/iqraa');
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    expect(await within(dialog).findByText('أدخل رابطاً كاملاً يبدأ بـ http أو https')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Telegram')).toHaveAttribute('aria-invalid', 'true');
    expect(mock.history.put).toHaveLength(0);

    await user.clear(within(dialog).getByLabelText('Telegram'));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() =>
      expect(saved(mock, 'put').links).toEqual([
        { platform: 'Website', url: 'https://quran.example.org' },
        { platform: 'YouTube', url: 'https://www.youtube.com/@iqraa-quran' },
      ]),
    );
  });

  it('shows the stored links again and removes the ones that are cleared', async () => {
    backend.rows = backend.rows.map((row) => (row.id === QURAN.id ? { ...row, links: [{ platform: 'X', url: 'https://x.com/iqraa' }, { platform: 'TikTok', url: 'https://www.tiktok.com/@iqraa' }] } : row));
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within(within(screen.getByRole('table')).getByText('إقرأ للقرآن الكريم').closest('tr') as HTMLElement).getByRole('button', { name: 'تعديل' }));
    const dialog = screen.getByRole('dialog', { name: 'تعديل المحطة' });

    expect(within(dialog).getByLabelText('X')).toHaveValue('https://x.com/iqraa');
    expect(within(dialog).getByLabelText('TikTok')).toHaveValue('https://www.tiktok.com/@iqraa');

    await user.clear(within(dialog).getByLabelText('X'));
    await user.click(within(dialog).getByRole('button', { name: 'حفظ' }));

    await waitFor(() => expect(saved(mock, 'put').links).toEqual([{ platform: 'TikTok', url: 'https://www.tiktok.com/@iqraa' }]));
  });

  it('reorders the main channels and stores the order of the whole group', async () => {
    finishApiMock(mock);
    const { user } = await openStations();

    expect(screen.getByText(/لإعادة ترتيب القنوات اختر/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تحريك لأسفل' })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('المستوى'), 'main');

    await waitFor(() => expect(listRequests(mock)).toContainEqual({ topLevelOnly: true, page: 1, pageSize: 100 }));
    expect(await screen.findByText('استخدم سهمي التحريك في كل صف لتغيير ترتيب العرض.')).toBeInTheDocument();
    expect(rowNames().map((name) => name.replace(/^\d+/, ''))).toEqual([expect.stringContaining(MAIN.name), expect.stringContaining(QURAN.name), expect.stringContaining(HISTORY.name)]);

    const first = within(screen.getByRole('table')).getByText(MAIN.name, { selector: 'bdi, span' }).closest('tr') as HTMLElement;
    expect(within(first).getByRole('button', { name: 'تحريك لأعلى' })).toBeDisabled();
    await user.click(within(first).getByRole('button', { name: 'تحريك لأسفل' }));

    expect(await screen.findByText('تم تحديث الترتيب')).toBeInTheDocument();
    expect(JSON.parse(mock.history.put.at(-1)?.data as string)).toEqual({
      items: [
        { id: QURAN.id, displayOrder: 1 },
        { id: MAIN.id, displayOrder: 2 },
        { id: HISTORY.id, displayOrder: 3 },
      ],
    });
    expect(mock.history.put.at(-1)?.url).toBe('/admin/stations/order');
    await waitFor(() => expect(rowNames()[0]).toContain(QURAN.name));
    expect(rowNames()[1]).toContain(MAIN.name);
  });

  it('lists the subchannels of one channel and reorders them among themselves', async () => {
    backend.rows.push(
      adminStation(HISTORY, { id: 'sub-a', number: 50, slug: 'andalus', name: 'تاريخ الأندلس', nameAr: 'تاريخ الأندلس', parentStationId: HISTORY.id, displayOrder: 1, translations: [] }),
      adminStation(HISTORY, { id: 'sub-b', number: 51, slug: 'ottoman', name: 'التاريخ العثماني', nameAr: 'التاريخ العثماني', parentStationId: HISTORY.id, displayOrder: 2, translations: [] }),
    );
    finishApiMock(mock);
    const { user, router } = await openStations();

    const level = screen.getByLabelText('المستوى');
    await waitFor(() => expect(within(level).getByRole('option', { name: `فروع: ${HISTORY.name}` })).toBeInTheDocument());
    // Only channels that have subchannels are offered.
    expect(within(level).queryByRole('option', { name: `فروع: ${QURAN.name}` })).not.toBeInTheDocument();

    await user.selectOptions(level, HISTORY.id);

    await waitFor(() => expect(listRequests(mock)).toContainEqual({ parentId: HISTORY.id, page: 1, pageSize: 100 }));
    await waitFor(() => expect(rowNames()).toHaveLength(2));
    expect(router.state.location.search).toBe(`?level=${HISTORY.id}`);

    const second = within(screen.getByRole('table')).getByText('التاريخ العثماني').closest('tr') as HTMLElement;
    expect(within(second).getByRole('button', { name: 'تحريك لأسفل' })).toBeDisabled();
    await user.click(within(second).getByRole('button', { name: 'تحريك لأعلى' }));

    await waitFor(() =>
      expect(JSON.parse(mock.history.put.at(-1)?.data as string)).toEqual({
        items: [
          { id: 'sub-b', displayOrder: 1 },
          { id: 'sub-a', displayOrder: 2 },
        ],
      }),
    );
    await waitFor(() => expect(rowNames()[0]).toContain('التاريخ العثماني'));
  });

  it('offers no reordering while the list is searched or sorted another way', async () => {
    finishApiMock(mock);
    const { user } = await openStations('/admin/stations?level=main');

    expect((await screen.findAllByRole('button', { name: 'تحريك لأسفل' })).length).toBeGreaterThan(0);

    await user.selectOptions(screen.getByLabelText('الترتيب'), 'name');

    await waitFor(() => expect(screen.queryByRole('button', { name: 'تحريك لأسفل' })).not.toBeInTheDocument());
    expect(screen.getByText(/لإعادة ترتيب القنوات اختر/)).toBeInTheDocument();
    expect(mock.history.put).toHaveLength(0);
  });

  it('explains why a channel that still has subchannels cannot be deleted', async () => {
    backend.rows.push(adminStation(HISTORY, { id: 'station-sub', number: 50, slug: 'andalus', name: 'تاريخ الأندلس', nameAr: 'تاريخ الأندلس', parentStationId: HISTORY.id, displayOrder: 50, translations: [] }));
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within((await screen.findByText('القنوات الفرعية: 1')).closest('tr') as HTMLElement).getByRole('button', { name: 'حذف' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'تأكيد الحذف' })).getByRole('button', { name: 'حذف' }));

    expect(await screen.findByText('ما زالت للمحطة قنوات فرعية. انقل قنواتها الفرعية أو احذفها أولاً.')).toBeInTheDocument();
    expect(backend.rows).toHaveLength(4);
  });

  it('shows the parent and the links in the details of a channel', async () => {
    backend.rows.push(
      adminStation(HISTORY, {
        id: 'station-sub',
        number: 50,
        slug: 'andalus',
        name: 'تاريخ الأندلس',
        nameAr: 'تاريخ الأندلس',
        parentStationId: HISTORY.id,
        displayOrder: 50,
        translations: [],
        links: [{ platform: 'YouTube', url: 'https://www.youtube.com/@andalus' }],
      }),
    );
    finishApiMock(mock);
    const { user } = await openStations();

    await user.click(within((await screen.findByText('تاريخ الأندلس')).closest('tr') as HTMLElement).getByRole('button', { name: 'عرض' }));
    const dialog = screen.getByRole('dialog', { name: 'تاريخ الأندلس' });

    expect(within(dialog).getByText('القناة الأم').nextElementSibling).toHaveTextContent(HISTORY.name);
    expect(within(dialog).getByRole('link', { name: 'https://www.youtube.com/@andalus' })).toHaveAttribute('target', '_blank');
    expect(within(dialog).queryByText('القنوات الفرعية')).not.toBeInTheDocument();
  });
});

function summary(source: StationSummary, overrides: Partial<StationSummary>): StationSummary {
  return { ...source, ...overrides };
}

function details(overrides: Partial<StationDetails>): StationDetails {
  return {
    id: HISTORY.id,
    number: HISTORY.number,
    slug: HISTORY.slug,
    name: HISTORY.name,
    specialization: HISTORY.specialization,
    description: 'قناة تعنى بالتاريخ الإسلامي.',
    nameAr: HISTORY.nameAr,
    nameEn: HISTORY.nameEn,
    specializationAr: HISTORY.specializationAr,
    specializationEn: HISTORY.specializationEn,
    descriptionAr: 'قناة تعنى بالتاريخ الإسلامي.',
    descriptionEn: null,
    logoUrl: null,
    coverImageUrl: null,
    liveStreamUrl: null,
    status: 'Planned',
    categoryId: HISTORY.categoryId,
    categorySlug: HISTORY.categorySlug,
    categoryName: 'المحطات المكملة',
    categoryNameAr: 'المحطات المكملة',
    categoryNameEn: 'Complementary Stations',
    displayOrder: HISTORY.displayOrder,
    publishedContentCount: 0,
    sections: [],
    parentStationId: null,
    parent: null,
    subchannels: [],
    links: [],
    totalViews: 0,
    followersCount: 0,
    languages: [],
    ...overrides,
  };
}

describe('main channels and subchannels for visitors', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    mockPublicStations(mock);
    mock.onGet('/content').reply(200, ok(paged([])));
    mock.onGet('/categories/content').reply(200, ok([]));
  });

  afterEach(() => {
    mock.restore();
  });

  it('asks for main channels only, and for every channel when searching', async () => {
    finishApiMock(mock);
    const { user } = renderApp('/stations');
    await screen.findByRole('heading', { level: 2, name: 'محطات الأولوية' });

    const requests = () => mock.history.get.filter((entry) => entry.url === '/stations').map((entry) => entry.params as Record<string, unknown>);
    expect(requests()).toContainEqual({ topLevelOnly: true, pageSize: 100 });

    await user.type(screen.getByRole('searchbox', { name: 'ابحث عن محطة' }), 'الأندلس');

    await waitFor(() => expect(requests().some((params) => params.search === 'الأندلس' && params.topLevelOnly === undefined)).toBe(true));
  });

  it('says on the card how many subchannels a channel has', async () => {
    mock.onGet('/stations').reply(200, ok(paged([summary(HISTORY, { subchannelCount: 3 }), QURAN], 2, 1, 100)));
    finishApiMock(mock);
    renderApp('/stations');

    const card = (await screen.findByRole('link', { name: new RegExp(HISTORY.name) })).closest('article') as HTMLElement;
    const other = screen.getByRole('link', { name: new RegExp(QURAN.name) }).closest('article') as HTMLElement;

    expect(within(card).getByText('القنوات الفرعية: 3')).toBeInTheDocument();
    expect(within(other).queryByText(/القنوات الفرعية/)).not.toBeInTheDocument();
  });

  it('presents a main channel with its cover, numbers, links and subchannels', async () => {
    const cover = 'https://cdn.example.test/media/2026/12/abc123/o-1600x900.webp';
    mock.onGet(`/stations/${HISTORY.slug}`).reply(
      200,
      ok(
        details({
          coverImageUrl: cover,
          publishedContentCount: 12,
          totalViews: 3456,
          languages: ['ar', 'en', 'tr'],
          links: [
            { platform: 'Website', url: 'https://history.example.org' },
            { platform: 'YouTube', url: 'https://www.youtube.com/@iqraa-history' },
            { platform: 'X', url: 'javascript:alert(1)' },
          ],
          subchannels: [
            summary(HISTORY, { id: 'sub-a', number: 50, slug: 'andalus', name: 'تاريخ الأندلس', parentStationId: HISTORY.id, parentSlug: HISTORY.slug }),
            summary(HISTORY, { id: 'sub-b', number: 51, slug: 'ottoman', name: 'التاريخ العثماني', parentStationId: HISTORY.id, parentSlug: HISTORY.slug }),
          ],
        }),
      ),
    );
    finishApiMock(mock);
    const { container } = renderApp(`/stations/${HISTORY.slug}`);

    expect(await screen.findByRole('heading', { level: 1, name: HISTORY.name })).toBeInTheDocument();

    const banner = container.querySelector(`img[src="${cover}"]`) as HTMLImageElement;
    expect(banner).toHaveAttribute('sizes', '100vw');
    expect(banner).toHaveAttribute('fetchpriority', 'high');
    expect(banner.getAttribute('srcset')).toContain('w1280.webp 1280w');

    const numbers = screen.getByLabelText('القناة في أرقام');
    expect(within(numbers).getByText('المواد المنشورة').nextElementSibling).toHaveTextContent('12');
    expect(within(numbers).getByText('المشاهدات').nextElementSibling).toHaveTextContent('3,456');
    expect(within(numbers).getByText('القنوات الفرعية').nextElementSibling).toHaveTextContent('2');
    expect(within(numbers).getByText('لغات المحتوى').nextElementSibling).toHaveTextContent('العربية · English · Türkçe');

    const links = (screen.getByRole('heading', { level: 3, name: 'روابط القناة' }).parentElement as HTMLElement);
    expect(within(links).getByRole('link', { name: /الموقع الإلكتروني/ })).toHaveAttribute('href', 'https://history.example.org');
    expect(within(links).getByRole('link', { name: /YouTube/ })).toHaveAttribute('rel', 'noopener noreferrer');
    // An address that is not a web address is never turned into a link.
    expect(within(links).getAllByRole('link')).toHaveLength(2);

    const subchannels = screen.getByRole('heading', { level: 2, name: 'القنوات الفرعية' }).closest('section') as HTMLElement;
    expect(within(subchannels).getByRole('link', { name: 'تاريخ الأندلس' })).toHaveAttribute('href', '/stations/andalus');
    expect(within(subchannels).getByRole('link', { name: 'التاريخ العثماني' })).toHaveAttribute('href', '/stations/ottoman');
  });

  it('leads from a subchannel back to its main channel', async () => {
    mock.onGet('/stations/andalus').reply(
      200,
      ok(details({ id: 'sub-a', number: 50, slug: 'andalus', name: 'تاريخ الأندلس', nameAr: 'تاريخ الأندلس', parentStationId: HISTORY.id, parent: HISTORY })),
    );
    finishApiMock(mock);
    renderApp('/stations/andalus');

    expect(await screen.findByRole('heading', { level: 1, name: 'تاريخ الأندلس' })).toBeInTheDocument();

    const trail = screen.getByRole('navigation', { name: 'مسار التنقل' });
    expect(within(trail).getByRole('link', { name: HISTORY.name })).toHaveAttribute('href', `/stations/${HISTORY.slug}`);
    expect(screen.getByRole('link', { name: `قناة فرعية من ${HISTORY.name}` })).toHaveAttribute('href', `/stations/${HISTORY.slug}`);
  });

  it('shows no empty section for a channel without numbers, links or subchannels', async () => {
    mock.onGet(`/stations/${HISTORY.slug}`).reply(200, ok(details({})));
    finishApiMock(mock);
    const { container } = renderApp(`/stations/${HISTORY.slug}`);

    expect(await screen.findByRole('heading', { level: 1, name: HISTORY.name })).toBeInTheDocument();
    expect(screen.queryByLabelText('القناة في أرقام')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'روابط القناة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'القنوات الفرعية' })).not.toBeInTheDocument();
    expect(container.querySelector('img[sizes="100vw"]')).toBeNull();
    // One heading names the live section, not two.
    expect(screen.getAllByRole('heading', { name: 'البث المباشر' })).toHaveLength(1);
  });
});
