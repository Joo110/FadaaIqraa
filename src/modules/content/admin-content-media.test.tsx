import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import arCommon from '@/i18n/locales/ar/common.json';
import { uploadManager } from '@/modules/mediaLibrary/uploads/uploadManager';
import { createApiMock, finishApiMock, ok, paged, renderApp, serverLanguages, signInAs, users } from '@/test/harness';
import { mediaAsset } from '@/test/mediaApi';
import { adminContent, adminSeason, adminSeries } from '@/test/seriesApi';
import { mockAdminStations } from '@/test/stationApi';

import type { AdminContent, SaveContentRequest } from './types/content.types';

const C = arAdmin.content;
const M = arAdmin.media;

function mockEditor(mock: MockAdapter): void {
  mockAdminStations(mock);
  mock.onGet('/languages').reply(200, ok(serverLanguages));
  mock.onGet('/admin/languages').reply(200, ok(serverLanguages));
  mock.onGet('/academies').reply(200, ok([]));
  mock.onGet('/categories/content').reply(200, ok([]));
  mock.onGet('/admin/media/limits').reply(
    200,
    ok({
      maxUploadBytes: 10 * 1024 * 1024,
      maxPixels: 40_000_000,
      acceptedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
      maxFileUploadBytes: 500 * 1024 * 1024,
      acceptedAudioTypes: ['audio/mpeg'],
      acceptedVideoTypes: ['video/mp4'],
      maxChunkedUploadBytes: 10 * 1024 * 1024 * 1024,
      chunkBytes: 1024,
      videoProcessing: true,
      maxVideoHeight: 1080,
      maxTextTrackBytes: 2 * 1024 * 1024,
    }),
  );
}

describe('the media of an item in the dashboard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
    mockEditor(mock);
  });

  afterEach(() => {
    mock.restore();
    uploadManager.getSnapshot().forEach((task) => {
      uploadManager.cancel(task.id);
      uploadManager.dismiss(task.id);
    });
  });

  it('holds publishing back while the video is being converted and says where the episode belongs', async () => {
    const item = adminContent('content-1', 'الدعوة السرية', {
      mediaAssetId: 'asset-1',
      video: { assetId: 'asset-1', fileName: 'episode-2.mp4', type: 'Video', status: 'Processing', progress: 40, error: null, originalUrl: 'https://media.example.test/a1/media.mp4', streamUrl: null, posterUrl: null, durationSeconds: 1620, width: 1920, height: 1080, renditions: [] },
      seriesId: 'series-1',
      seriesTitle: 'السيرة النبوية',
      seasonId: 'season-1',
      seasonNumber: 1,
      episodeNumber: 2,
    });

    mock.onGet('/admin/content/content-1').reply(200, ok(item));
    mock.onGet('/admin/media/asset-1').reply(200, ok(mediaAsset('asset-1', { type: 'Video', fileName: 'episode-2.mp4', durationSeconds: 1620, processingStatus: 'Processing', processingProgress: 40 })));
    finishApiMock(mock);
    renderApp('/admin/content/content-1');

    expect(await screen.findByText('تحويل الفيديو: 40٪')).toBeInTheDocument();
    expect(screen.getByText(C.videoProcessingNotice)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: C.actions.publish })).toBeDisabled();
    // The other steps stay open.
    expect(screen.getByRole('button', { name: C.actions.submit })).toBeEnabled();
    expect(screen.getByText('الحلقة 2 من الموسم 1 من')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'السيرة النبوية' })).toHaveAttribute('href', '/admin/series/series-1');

    // The form shows the file of the library instead of a link, with the state of its conversion.
    const field = await screen.findByRole('group', { name: C.libraryVideo });

    expect(await within(field).findByText('episode-2.mp4')).toBeInTheDocument();
    expect(within(field).getByText('جارٍ التحويل 40٪')).toBeInTheDocument();
    expect(within(field).getByText(M.field.processing)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: C.externalMedia })).not.toBeInTheDocument();
  });

  it('says that a failed conversion stands in the way, with the reason in the field', async () => {
    const item = adminContent('content-1', 'محاضرة', {
      mediaAssetId: 'asset-1',
      video: { assetId: 'asset-1', fileName: 'broken.mp4', type: 'Video', status: 'Failed', progress: 0, error: 'The file holds no video.', originalUrl: 'https://media.example.test/a1/media.mp4', streamUrl: null, posterUrl: null, durationSeconds: null, width: 0, height: 0, renditions: [] },
    });

    mock.onGet('/admin/content/content-1').reply(200, ok(item));
    mock.onGet('/admin/media/asset-1').reply(200, ok(mediaAsset('asset-1', { type: 'Video', fileName: 'broken.mp4', processingStatus: 'Failed', processingError: 'The file holds no video.' })));
    finishApiMock(mock);
    renderApp('/admin/content/content-1');

    expect(await screen.findByText(C.videoFailedNotice)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: C.actions.publish })).toBeDisabled();
    expect(await screen.findByText('The file holds no video.')).toBeInTheDocument();
  });

  it('uploads a video in parts from the form and saves the item with the file, not with a link', async () => {
    const bytes = 2500;
    let created: AdminContent | null = null;

    mock.onPost('/admin/uploads').reply(200, ok({ id: 'upload-1', fileName: 'lesson.mp4', type: 'Video', totalBytes: bytes, chunkBytes: 1024, partCount: 3, receivedParts: [], receivedBytes: 0, status: 'Open', fingerprint: null, description: null, assetId: null, expiresAt: '2027-01-03T00:00:00Z', createdAt: '2027-01-01T00:00:00Z' }));
    mock.onPut(/\/admin\/uploads\/upload-1\/parts\/\d/).reply(200, ok({}));
    mock.onPost('/admin/uploads/upload-1/complete').reply(200, ok({ id: 'upload-1', status: 'Completed', assetId: 'asset-7', receivedParts: [1, 2, 3] }));
    mock.onGet('/admin/media/asset-7').reply(200, ok(mediaAsset('asset-7', { type: 'Video', fileName: 'lesson.mp4', durationSeconds: 754, sizeBytes: bytes, processingStatus: 'Processing', processingProgress: 0 })));
    mock.onPost('/admin/content').reply((config) => {
      const request = JSON.parse(config.data as string) as SaveContentRequest;

      created = adminContent('content-new', request.title, { mediaAssetId: request.mediaAssetId ?? null, durationSeconds: request.durationSeconds });

      return [201, ok(created)];
    });
    mock.onGet('/admin/content/content-new').reply(() => [200, ok(created)]);
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/content/new');

    await user.type(await screen.findByRole('textbox', { name: arCommon.fields.title }), 'درس التجويد');
    await waitFor(() => expect(within(screen.getByRole('combobox', { name: arCommon.fields.station })).getAllByRole('option').length).toBeGreaterThan(1));
    await user.selectOptions(screen.getByRole('combobox', { name: arCommon.fields.station }), 'station-2');

    const field = screen.getByRole('group', { name: C.libraryVideo });

    expect(within(field).getByText(M.field.emptyVideo)).toBeInTheDocument();
    // Until a file is chosen a link is still possible.
    expect(screen.getByRole('textbox', { name: C.externalMedia })).toBeInTheDocument();

    fireEvent.change(within(field).getByLabelText(M.uploadVideo, { selector: 'input' }), { target: { files: [new File([new Uint8Array(bytes)], 'lesson.mp4', { type: 'video/mp4' })] } });

    // The file becomes a file of the library; the field shows it and the link field goes away.
    expect(await within(field).findByText('جارٍ التحويل 0٪')).toBeInTheDocument();
    expect(within(field).getByText('lesson.mp4')).toBeInTheDocument();
    expect(mock.history.put.map((request) => request.url).sort()).toEqual(['/admin/uploads/upload-1/parts/1', '/admin/uploads/upload-1/parts/2', '/admin/uploads/upload-1/parts/3']);
    expect(screen.queryByRole('textbox', { name: C.externalMedia })).not.toBeInTheDocument();
    // The floating list of uploads shows it as done.
    expect(within(screen.getByRole('region', { name: M.uploads.title })).getByText(M.uploads.done)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/content/content-new'));
    expect(JSON.parse(mock.history.post.find((request) => request.url === '/admin/content')?.data as string)).toMatchObject({
      title: 'درس التجويد',
      type: 'Video',
      mediaAssetId: 'asset-7',
      mediaUrl: null,
      durationSeconds: 754,
    });
  });

  it('refuses a file of the wrong kind before anything is sent', async () => {
    finishApiMock(mock);
    renderApp('/admin/content/new');

    const field = await screen.findByRole('group', { name: C.libraryVideo });

    fireEvent.change(within(field).getByLabelText(M.uploadVideo, { selector: 'input' }), { target: { files: [new File(['text'], 'notes.txt', { type: 'text/plain' })] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(M.errors.videoType);
    expect(mock.history.post).toHaveLength(1);
    expect(mock.history.post[0]?.url).toBe('/auth/refresh');
  });

  it('makes a new item the last episode of the season it was created from', async () => {
    const series = adminSeries('series-1', 'السيرة النبوية', { categoryId: null, seasons: [adminSeason('season-1', 1), adminSeason('season-2', 2)] });

    mock.onGet('/admin/series/series-1').reply(200, ok(series));
    mock.onPost('/admin/content').reply((config) => [201, ok(adminContent('content-new', (JSON.parse(config.data as string) as SaveContentRequest).title))]);
    mock.onPut('/admin/series/series-1/episodes/content-new').reply(200, ok(series));
    mock.onGet('/admin/content/content-new').reply(200, ok(adminContent('content-new', 'الهجرة', { seriesId: 'series-1', seriesTitle: 'السيرة النبوية', seasonId: 'season-2', seasonNumber: 2, episodeNumber: 1 })));
    mock.onGet('/admin/content').reply(200, ok(paged([])));
    finishApiMock(mock);
    const { user, router } = renderApp('/admin/content/new?type=Video&series=series-1&season=season-2');

    expect(await screen.findByRole('heading', { level: 1, name: arAdmin.series.episodes.addNew })).toBeInTheDocument();
    expect(screen.getByText('بعد الحفظ يصبح هذا المحتوى آخر حلقة في الموسم 2 من')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: arAdmin.series.backToSeries })).toHaveAttribute('href', '/admin/series/series-1');
    // The station and the language of the series are already chosen.
    await waitFor(() => expect(screen.getByRole('combobox', { name: arCommon.fields.station })).toHaveValue('station-2'));

    await user.type(screen.getByRole('textbox', { name: arCommon.fields.title }), 'الهجرة');
    await user.click(screen.getByRole('button', { name: arCommon.actions.save }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/content/content-new'));
    expect(JSON.parse(mock.history.put.find((request) => request.url === '/admin/series/series-1/episodes/content-new')?.data as string)).toEqual({ seasonId: 'season-2' });
    expect(await screen.findByText('الحلقة 1 من الموسم 2 من')).toBeInTheDocument();
  });
});
