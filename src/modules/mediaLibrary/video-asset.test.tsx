import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import arAdmin from '@/i18n/locales/ar/admin.json';
import { createApiMock, fail, finishApiMock, ok, renderApp, serverLanguages, signInAs, users } from '@/test/harness';
import { mediaAsset, mockMedia } from '@/test/mediaApi';
import type { MediaBackend } from '@/test/mediaApi';

import type { MediaAssetDetails } from './types/media.types';
import { uploadManager } from './uploads/uploadManager';

const M = arAdmin.media;
const V = M.video;
const BASE = 'https://media.example.test/2027/01/v1';

function video(overrides: Partial<MediaAssetDetails> = {}): MediaAssetDetails {
  return mediaAsset('video-1', {
    type: 'Video',
    fileName: 'lecture.mp4',
    contentType: 'video/mp4',
    durationSeconds: 1800,
    url: `${BASE}/media.mp4`,
    width: 1920,
    height: 1080,
    processingStatus: 'Ready',
    processingProgress: 100,
    streamUrl: `${BASE}/stream-1/master.m3u8`,
    posterUrl: `${BASE}/stream-1/still-2.jpg`,
    renditions: [360, 720, 1080],
    stillUrls: [1, 2, 3, 4].map((number) => `${BASE}/stream-1/still-${number}.jpg`),
    textTracks: [{ id: 'track-ar', languageCode: 'ar', label: 'العربية', kind: 'Subtitles', url: `${BASE}/tracks/ar.vtt`, isDefault: true, sizeBytes: 420 }],
    variants: [],
    ...overrides,
  });
}

/** The endpoints of a video on top of the media library the other tests use. */
function mockVideo(mock: MockAdapter, row: MediaAssetDetails): MediaBackend {
  mock.onGet('/languages').reply(200, ok(serverLanguages));

  const backend = mockMedia(mock, [row]);

  // Replaces the limits of the library mock, which knows nothing of videos.
  mock.onGet('/admin/media/limits').reply(
    200,
    ok({
      maxUploadBytes: 10 * 1024 * 1024,
      maxPixels: 40_000_000,
      acceptedContentTypes: ['image/jpeg'],
      maxFileUploadBytes: 500 * 1024 * 1024,
      acceptedAudioTypes: ['audio/mpeg'],
      acceptedVideoTypes: ['video/mp4'],
      maxChunkedUploadBytes: 10 * 1024 * 1024 * 1024,
      chunkBytes: 8 * 1024 * 1024,
      videoProcessing: true,
      maxVideoHeight: 1080,
      maxTextTrackBytes: 1024,
    }),
  );

  const current = () => backend.rows[0]!;
  const change = (next: Partial<MediaAssetDetails>) => {
    backend.rows = [{ ...current(), ...next }];
  };

  mock.onPut('/admin/media/video-1/poster').reply((config) => {
    change({ posterUrl: `${BASE}/stream-1/still-${(JSON.parse(config.data as string) as { still: number }).still}.jpg` });

    return [200, ok(current())];
  });
  mock.onPost('/admin/media/video-1/reprocess').reply(() => {
    change({ processingStatus: 'Processing', processingProgress: 0, processingError: null });

    return [200, ok(current())];
  });
  mock.onPost('/admin/media/video-1/tracks').reply((config) => {
    const form = config.data as FormData;
    const languageCode = form.get('languageCode') as string;

    if (current().textTracks.some((track) => track.languageCode === languageCode)) {
      return [409, fail('track_exists', 'The video already has subtitles in this language.')];
    }

    const track = { id: `track-${languageCode}`, languageCode, label: (form.get('label') as string | null) || 'English', kind: 'Subtitles' as const, url: `${BASE}/tracks/${languageCode}.vtt`, isDefault: form.get('isDefault') === 'true', sizeBytes: (form.get('file') as File).size };

    change({ textTracks: [...current().textTracks, track] });

    return [201, ok(track)];
  });
  mock.onDelete(/\/admin\/media\/video-1\/tracks\/.+/).reply((config) => {
    change({ textTracks: current().textTracks.filter((track) => !config.url?.endsWith(track.id)) });

    return [204];
  });

  return backend;
}

describe('a video of the media library', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
    signInAs(mock, users.superAdmin);
  });

  afterEach(() => {
    mock.restore();
    uploadManager.getSnapshot().forEach((task) => {
      uploadManager.cancel(task.id);
      uploadManager.dismiss(task.id);
    });
  });

  it('shows its sizes, lets the poster be chosen among its stills and plays the stream', async () => {
    const backend = mockVideo(mock, video());

    finishApiMock(mock);
    const { user } = renderApp('/admin/media?type=Video');

    expect(await screen.findByText(V.statusReady)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: `${M.open}: lecture.mp4` }));

    const dialog = await screen.findByRole('dialog', { name: M.fileDetails });

    expect(await within(dialog).findByText(V.ready)).toBeInTheDocument();
    expect(['360p', '720p', '1080p'].every((size) => within(dialog).queryByText(size) !== null)).toBe(true);

    const stills = within(dialog).getAllByRole('button', { name: /استخدام اللقطة \d غلافاً/ });

    expect(stills.map((still) => still.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false']);
    await user.click(stills[3]!);

    await waitFor(() => expect(backend.rows[0]?.posterUrl).toBe(`${BASE}/stream-1/still-4.jpg`));
    expect(JSON.parse(mock.history.put.at(-1)?.data as string)).toEqual({ still: 4 });
    await waitFor(() => expect(within(dialog).getAllByRole('button', { name: /استخدام اللقطة \d غلافاً/ })[3]).toHaveAttribute('aria-pressed', 'true'));
  });

  it('adds and removes subtitles and says why a file is refused', async () => {
    const backend = mockVideo(mock, video());

    finishApiMock(mock);
    const { user } = renderApp('/admin/media?type=Video');

    await user.click(await screen.findByRole('button', { name: `${M.open}: lecture.mp4` }));

    const dialog = await screen.findByRole('dialog', { name: M.fileDetails });
    const tracks = (await within(dialog).findByRole('heading', { name: V.tracks })).closest('section') as HTMLElement;
    const upload = within(tracks).getByRole('button', { name: V.trackUpload });
    const input = within(tracks).getByLabelText(V.trackUpload, { selector: 'input' });

    expect(within(within(tracks).getAllByRole('listitem')[0]!).getByText('العربية')).toBeInTheDocument();
    expect(within(tracks).getByText(V.trackDefault)).toBeInTheDocument();
    // A file needs its language first.
    expect(upload).toBeDisabled();

    await waitFor(() => expect(within(within(tracks).getByRole('combobox', { name: 'اللغة' })).getAllByRole('option').length).toBeGreaterThan(2));
    await user.selectOptions(within(tracks).getByRole('combobox', { name: 'اللغة' }), 'en');
    expect(upload).toBeEnabled();

    // Too large for a subtitle file: refused before it is sent.
    fireEvent.change(input, { target: { files: [new File([new Uint8Array(4096)], 'long.vtt', { type: 'text/vtt' })] } });
    expect(await within(tracks).findByRole('alert')).toHaveTextContent('ملف الترجمة أكبر من');
    expect(mock.history.post.filter((request) => request.url?.endsWith('/tracks'))).toHaveLength(0);

    fireEvent.change(input, { target: { files: [new File(['WEBVTT\n\n00:01.000 --> 00:03.000\nPeace be upon you'], 'en.vtt', { type: 'text/vtt' })] } });

    await waitFor(() => expect(within(tracks).getAllByRole('listitem')).toHaveLength(2));
    expect(within(within(tracks).getAllByRole('listitem')[1]!).getByText('English')).toBeInTheDocument();
    expect(within(tracks).queryByRole('alert')).not.toBeInTheDocument();

    const sent = mock.history.post.find((request) => request.url === '/admin/media/video-1/tracks')?.data as FormData;

    expect([sent.get('languageCode'), sent.get('kind'), sent.get('isDefault'), (sent.get('file') as File).name]).toEqual(['en', 'Subtitles', 'false', 'en.vtt']);

    // The same language again is refused by the server, and the reason is said in words.
    await user.selectOptions(within(tracks).getByRole('combobox', { name: 'اللغة' }), 'en');
    fireEvent.change(input, { target: { files: [new File(['WEBVTT'], 'en-2.vtt', { type: 'text/vtt' })] } });
    expect(await within(tracks).findByRole('alert')).toHaveTextContent(V.trackExists);

    await user.click(within(tracks).getByRole('button', { name: 'حذف الترجمة: English' }));
    await waitFor(() => expect(backend.rows[0]?.textTracks.map((track) => track.id)).toEqual(['track-ar']));
    await waitFor(() => expect(within(tracks).getAllByRole('listitem')).toHaveLength(1));
  });

  it('queues a failed video for conversion again and follows it', async () => {
    const backend = mockVideo(mock, video({ processingStatus: 'Failed', processingError: 'The file holds no video.', streamUrl: null, posterUrl: null, renditions: [], stillUrls: [], textTracks: [] }));

    finishApiMock(mock);
    const { user } = renderApp('/admin/media?type=Video');

    expect(await screen.findByText(V.statusFailed)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: `${M.open}: lecture.mp4` }));

    const dialog = await screen.findByRole('dialog', { name: M.fileDetails });

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The file holds no video.');
    await user.click(within(dialog).getByRole('button', { name: V.convertAgain }));

    await waitFor(() => expect(backend.rows[0]?.processingStatus).toBe('Processing'));
    expect(await within(dialog).findByRole('status')).toHaveTextContent('جارٍ التحويل: 0٪');
    expect(within(dialog).queryByRole('button', { name: V.convertAgain })).not.toBeInTheDocument();
  });

  it('says in a floating note how many videos are being converted, on any page of the dashboard', async () => {
    // Takes the place of the answer every other test gets: nothing is being converted.
    mock.onGet('/admin/media/processing').reply(200, ok({ enabled: true, processing: 2, failed: 0, items: [{ id: 'video-1', fileName: 'lecture.mp4', status: 'Processing', progress: 35, error: null, sizeBytes: 1000, createdAt: '2027-01-01T00:00:00Z' }] }));
    mockVideo(mock, video({ processingStatus: 'Processing', processingProgress: 35, streamUrl: null, renditions: [], stillUrls: [], posterUrl: null }));
    finishApiMock(mock);
    renderApp('/admin/media?type=Video');

    const note = await screen.findByRole('region', { name: M.uploads.title });

    expect(within(note).getByRole('status')).toHaveTextContent(V.converting);
    expect(within(note).getByText('فيديوهات قيد التحويل: 2. تظهر جاهزة هنا تلقائياً.')).toBeInTheDocument();
    expect(await screen.findByText('جارٍ التحويل 35٪')).toBeInTheDocument();
  });
});
