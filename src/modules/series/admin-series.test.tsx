import { screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import { createApiMock, fail, finishApiMock, ok, paged, renderApp, serverLanguages, signInAs, users } from '@/test/harness';
import { adminContent, adminEpisode, adminSeason, adminSeries } from '@/test/seriesApi';
import { mockAdminStations } from '@/test/stationApi';

import type { AdminSeries, PlaceEpisodeRequest, SaveSeasonRequest, SaveSeriesRequest } from './types/series.types';

const S = arAdmin.series;

interface SeriesBackend {
  row: AdminSeries;
}

/** A small stand-in for the series endpoints: it keeps one series and changes it the way the API would. */
function mockSeries(mock: MockAdapter, initial: AdminSeries): SeriesBackend {
  const backend: SeriesBackend = { row: initial };
  const recount = () => {
    const seasons = backend.row.seasons ?? [];

    backend.row = { ...backend.row, seasonCount: seasons.length, episodeCount: seasons.reduce((count, item) => count + item.episodes.length, 0) };
  };

  mockAdminStations(mock);
  mock.onGet('/languages').reply(200, ok(serverLanguages));
  mock.onGet('/admin/languages').reply(200, ok(serverLanguages));
  mock.onGet('/categories/content').reply(200, ok([]));
  mock.onGet('/admin/series').reply(() => [200, ok(paged([backend.row]))]);
  mock.onGet(`/admin/series/${initial.id}`).reply(() => [200, ok(backend.row)]);
  mock.onPost('/admin/series').reply((config) => {
    const request = JSON.parse(config.data as string) as SaveSeriesRequest;

    backend.row = adminSeries('series-new', request.title, { ...request, slug: 'series-new', languageCode: 'ar', translations: [] });

    return [201, ok(backend.row)];
  });
  mock.onGet('/admin/series/series-new').reply(() => [200, ok(backend.row)]);
  mock.onPost(new RegExp(`/admin/series/${initial.id}/(publish|unpublish|archive|restore)$`)).reply((config) => {
    const action = config.url?.split('/').pop();

    backend.row = { ...backend.row, status: action === 'publish' ? 'Published' : action === 'archive' ? 'Archived' : 'Draft', publishedAt: action === 'publish' ? '2027-01-01T10:00:00Z' : backend.row.publishedAt };

    return [200, ok(backend.row)];
  });
  mock.onPost(`/admin/series/${initial.id}/seasons`).reply((config) => {
    const request = JSON.parse(config.data as string) as SaveSeasonRequest;

    if ((backend.row.seasons ?? []).some((item) => item.number === request.number)) {
      return [400, fail('validation_failed', 'Refused.', { number: ['Taken.'] }, { number: ['season_number_taken'] })];
    }

    backend.row = { ...backend.row, seasons: [...(backend.row.seasons ?? []), adminSeason(`season-${request.number}`, request.number, [], request.title)] };
    recount();

    return [200, ok(backend.row)];
  });
  mock.onDelete(new RegExp(`/admin/series/${initial.id}/seasons/[^/]+$`)).reply((config) => {
    const seasonId = config.url?.split('/').pop();

    backend.row = { ...backend.row, seasons: (backend.row.seasons ?? []).filter((item) => item.id !== seasonId) };
    recount();

    return [200, ok(backend.row)];
  });
  mock.onPut(new RegExp(`/admin/series/${initial.id}/seasons/[^/]+/order$`)).reply((config) => {
    const seasonId = config.url?.split('/').at(-2);
    const { contentIds } = JSON.parse(config.data as string) as { contentIds: string[] };

    backend.row = {
      ...backend.row,
      seasons: (backend.row.seasons ?? []).map((item) =>
        item.id === seasonId
          ? { ...item, episodes: contentIds.map((id, index) => ({ ...item.episodes.find((episode) => episode.contentId === id)!, episodeNumber: index + 1 })) }
          : item,
      ),
    };

    return [200, ok(backend.row)];
  });
  mock.onPut(new RegExp(`/admin/series/${initial.id}/episodes/[^/]+$`)).reply((config) => {
    const contentId = config.url?.split('/').pop() ?? '';
    const request = JSON.parse(config.data as string) as PlaceEpisodeRequest;
    const existing = (backend.row.seasons ?? []).flatMap((item) => item.episodes).find((episode) => episode.contentId === contentId);

    backend.row = {
      ...backend.row,
      seasons: (backend.row.seasons ?? []).map((item) => {
        const others = item.episodes.filter((episode) => episode.contentId !== contentId);

        return item.id === request.seasonId ? { ...item, episodes: [...others, { ...(existing ?? adminEpisode(contentId, 'محاضرة من المكتبة', 0, { status: 'Draft' })), episodeNumber: others.length + 1 }] } : { ...item, episodes: others };
      }),
    };
    recount();

    return [200, ok(backend.row)];
  });
  mock.onDelete(new RegExp(`/admin/series/${initial.id}/episodes/[^/]+$`)).reply((config) => {
    const contentId = config.url?.split('/').pop();

    backend.row = { ...backend.row, seasons: (backend.row.seasons ?? []).map((item) => ({ ...item, episodes: item.episodes.filter((episode) => episode.contentId !== contentId) })) };
    recount();

    return [200, ok(backend.row)];
  });
  mock.onDelete(`/admin/series/${initial.id}`).reply(204);

  return backend;
}

const sirah = () =>
  adminSeries('series-1', 'السيرة النبوية', {
    seasons: [
      adminSeason('season-1', 1, [adminEpisode('ep-1', 'بداية الوحي', 1), adminEpisode('ep-2', 'الدعوة السرية', 2, { status: 'Draft', videoStatus: 'Processing' }), adminEpisode('ep-3', 'الهجرة إلى الحبشة', 3)], 'العهد المكي'),
      adminSeason('season-2', 2, []),
    ],
  });

describe('series in the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
  });

  afterEach(() => {
    mock.restore();
  });

  it('lists the series with their seasons and episodes and publishes one from its menu', async () => {
    const backend = mockSeries(mock, sirah());

    finishApiMock(mock);
    const { user } = renderApp('/admin/series');

    const row = (await screen.findByRole('link', { name: 'السيرة النبوية' })).closest('tr') as HTMLElement;

    expect(screen.getByRole('link', { name: 'السيرة النبوية' })).toHaveAttribute('href', '/admin/series/series-1');
    expect(within(row).getByText(arCommon.enums.contentStatus.Draft)).toBeInTheDocument();
    expect(within(row).getByText(S.types.Series)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: S.add })).toHaveAttribute('href', '/admin/series/new');
    // The dashboard menu leads here.
    expect(screen.getAllByRole('link', { name: arAdmin.nav.series })[0]).toHaveAttribute('href', '/admin/series');

    await user.click(within(row).getByRole('button', { name: arAdmin.content.workflowTitle }));
    await user.click(await screen.findByRole('menuitem', { name: arAdmin.content.actions.publish }));

    await waitFor(() => expect(backend.row.status).toBe('Published'));
    expect(await within(row).findByText(arCommon.enums.contentStatus.Published)).toBeInTheDocument();
  });

  it('creates a series as a draft and opens it to add its episodes', async () => {
    mockSeries(mock, sirah());
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/series/new');

    await user.type(await screen.findByRole('textbox', { name: arCommon.fields.title }), 'رجال حول الرسول');
    await user.selectOptions(screen.getByRole('combobox', { name: S.kind }), 'Program');
    await waitFor(() => expect(within(screen.getByRole('combobox', { name: arCommon.fields.station })).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(screen.getByRole('combobox', { name: arCommon.fields.station }), 'station-2');
    await user.type(screen.getByRole('spinbutton', { name: S.releaseYear }), '2026');
    await user.click(screen.getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/series/series-new'));
    expect(JSON.parse(mock.history.post.find((request) => request.url === '/admin/series')?.data as string)).toMatchObject({
      title: 'رجال حول الرسول',
      type: 'Program',
      stationId: 'station-2',
      languageId: serverLanguages.find((language) => language.isDefault)?.id,
      releaseYear: 2026,
      slug: null,
      posterUrl: null,
      isFeatured: false,
    });
    expect(await screen.findByRole('heading', { name: S.seasons.heading })).toBeInTheDocument();
  });

  it('refuses a year outside the range before anything is sent', async () => {
    mockSeries(mock, sirah());
    finishApiMock(mock);
    const { user } = renderApp('/admin/series/new');

    await user.type(await screen.findByRole('textbox', { name: arCommon.fields.title }), 'سلسلة');
    await user.type(screen.getByRole('spinbutton', { name: S.releaseYear }), '1200');
    await user.click(screen.getByRole('button', { name: arCommon.actions.save }));

    expect(await screen.findByText('أدخل سنة بين 1900 و2200.')).toBeInTheDocument();
    expect(mock.history.post.filter((request) => request.url === '/admin/series')).toHaveLength(0);
  });

  it('shows the seasons with their episodes, puts them in order and takes one out', async () => {
    const backend = mockSeries(mock, sirah());

    finishApiMock(mock);
    const { user } = renderApp('/admin/series/series-1');

    const first = await screen.findByRole('region', { name: 'الموسم 1' });

    expect(within(first).getByRole('heading', { name: /الموسم 1 — العهد المكي/ })).toBeInTheDocument();
    expect(within(first).getAllByRole('listitem').map((item) => within(item).getByRole('link').textContent)).toEqual(['بداية الوحي', 'الدعوة السرية', 'الهجرة إلى الحبشة']);
    // An episode says what stands between it and the visitors.
    expect(within(within(first).getAllByRole('listitem')[1]!).getByText(S.episodes.videoProcessing)).toBeInTheDocument();
    expect(within(first).getByRole('link', { name: 'بداية الوحي' })).toHaveAttribute('href', '/admin/content/ep-1');
    expect(within(first).getByRole('link', { name: S.episodes.addNew })).toHaveAttribute('href', '/admin/content/new?type=Video&series=series-1&season=season-1');

    await user.click(within(first).getByRole('button', { name: 'تأخير «بداية الوحي» موضعاً واحداً' }));

    await waitFor(() => expect(backend.row.seasons?.[0]?.episodes.map((episode) => episode.contentId)).toEqual(['ep-2', 'ep-1', 'ep-3']));
    expect(JSON.parse(mock.history.put.at(-1)?.data as string)).toEqual({ contentIds: ['ep-2', 'ep-1', 'ep-3'] });
    await waitFor(() => expect(within(first).getAllByRole('listitem').map((item) => within(item).getByRole('link').textContent)).toEqual(['الدعوة السرية', 'بداية الوحي', 'الهجرة إلى الحبشة']));

    // Moving an episode to another season, then taking it out of the series altogether.
    await user.selectOptions(within(first).getByRole('combobox', { name: 'موسم «الهجرة إلى الحبشة»' }), 'season-2');
    await waitFor(() => expect(backend.row.seasons?.[1]?.episodes.map((episode) => episode.contentId)).toEqual(['ep-3']));

    const second = screen.getByRole('region', { name: 'الموسم 2' });

    await user.click(await within(second).findByRole('button', { name: 'إخراج «الهجرة إلى الحبشة» من السلسلة' }));
    await waitFor(() => expect(backend.row.seasons?.[1]?.episodes).toEqual([]));
    expect(mock.history.delete.at(-1)?.url).toBe('/admin/series/series-1/episodes/ep-3');
    expect(await within(second).findByText(S.episodes.empty)).toBeInTheDocument();
  });

  it('adds a season with the next number and deletes only an empty one', async () => {
    const backend = mockSeries(mock, sirah());

    finishApiMock(mock);
    const { user } = renderApp('/admin/series/series-1');

    const first = await screen.findByRole('region', { name: 'الموسم 1' });

    // A season with episodes cannot be deleted.
    expect(within(first).getByRole('button', { name: 'حذف الموسم 1' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: S.seasons.add }));

    const dialog = await screen.findByRole('dialog', { name: S.seasons.add });
    const number = within(dialog).getByRole('spinbutton', { name: S.seasons.number });

    expect(number).toHaveValue(3);
    await user.clear(number);
    await user.type(number, '2');
    expect(within(dialog).getByText(S.seasons.numberTaken)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: arCommon.actions.save })).toBeDisabled();

    await user.clear(number);
    await user.type(number, '3');
    await user.type(within(dialog).getByRole('textbox', { name: S.seasons.title }), 'الفتوحات');
    await user.click(within(dialog).getByRole('button', { name: arCommon.actions.save }));

    const third = await screen.findByRole('region', { name: 'الموسم 3' });

    expect(within(third).getByRole('heading', { name: /الموسم 3 — الفتوحات/ })).toBeInTheDocument();
    expect(JSON.parse(mock.history.post.at(-1)?.data as string)).toEqual({ number: 3, title: 'الفتوحات' });

    await user.click(within(third).getByRole('button', { name: 'حذف الموسم 3' }));
    await user.click(within(await screen.findByRole('dialog', { name: arCommon.confirm.deleteTitle })).getByRole('button', { name: arCommon.actions.delete }));

    await waitFor(() => expect(backend.row.seasons?.map((item) => item.number)).toEqual([1, 2]));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'الموسم 3' })).not.toBeInTheDocument());
  });

  it('takes content of the library as an episode and says which items belong elsewhere', async () => {
    const backend = mockSeries(mock, sirah());

    mock.onGet('/admin/content').reply(
      200,
      ok(
        paged([
          adminContent('lecture-9', 'محاضرة من المكتبة'),
          adminContent('ep-1', 'بداية الوحي', { seriesId: 'series-1', seriesTitle: 'السيرة النبوية', seasonNumber: 1, episodeNumber: 1 }),
          adminContent('other-1', 'حلقة من سلسلة أخرى', { seriesId: 'series-7', seriesTitle: 'قصص الأنبياء', seasonNumber: 1, episodeNumber: 4 }),
        ]),
      ),
    );
    finishApiMock(mock);
    const { user } = renderApp('/admin/series/series-1');

    const second = await screen.findByRole('region', { name: 'الموسم 2' });

    await user.click(within(second).getByRole('button', { name: S.episodes.addExisting }));

    const dialog = await screen.findByRole('dialog', { name: S.episodes.pickTitle });
    const rows = await within(dialog).findAllByRole('listitem');

    expect(within(rows[1]!).getByText(S.episodes.alreadyHere)).toBeInTheDocument();
    expect(within(rows[1]!).getByRole('button', { name: S.episodes.addThis })).toBeDisabled();
    expect(within(rows[2]!).getByText('قصص الأنبياء')).toBeInTheDocument();
    expect(within(rows[2]!).getByRole('button', { name: S.episodes.addThis })).toBeDisabled();

    await user.click(within(rows[0]!).getByRole('button', { name: S.episodes.addThis }));

    await waitFor(() => expect(backend.row.seasons?.[1]?.episodes.map((episode) => episode.contentId)).toEqual(['lecture-9']));
    expect(JSON.parse(mock.history.put.at(-1)?.data as string)).toEqual({ seasonId: 'season-2' });

    await user.click(within(dialog).getByRole('button', { name: S.episodes.pickDone }));
    expect(await within(second).findByRole('link', { name: 'محاضرة من المكتبة' })).toHaveAttribute('href', '/admin/content/lecture-9');
  });

  it('gives a viewer of content the series without the means to change them', async () => {
    mockSeries(mock, sirah());
    mock.onPost('/auth/refresh').reply(200, ok({ accessToken: 'access-viewer', refreshToken: 'refresh-viewer', expiresAt: '2099-01-01T00:00:00Z', user: users.stationViewer }));
    finishApiMock(mock);
    renderApp('/admin/series/series-1');

    const first = await screen.findByRole('region', { name: 'الموسم 1' });

    expect(within(first).queryByRole('button', { name: S.episodes.addExisting })).not.toBeInTheDocument();
    expect(within(first).queryByRole('button', { name: /تأخير/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: S.seasons.add })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: arCommon.actions.save })).not.toBeInTheDocument();
  });
});
