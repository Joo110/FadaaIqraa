import type MockAdapter from 'axios-mock-adapter';

import type { MediaAsset, MediaAssetDetails, MediaKind, MediaUsage } from '@/modules/mediaLibrary/types/media.types';

import { fail, ok, paged } from './harness';

export const MEDIA_BASE = 'http://127.0.0.1:5080/media';

/** An image as the API stores it: a WebP at the uploaded size, named after its dimensions, with the smaller copies beside it. */
export function mediaAsset(id: string, overrides: Partial<MediaAssetDetails> = {}): MediaAssetDetails {
  const width = overrides.width ?? 1600;
  const height = overrides.height ?? 900;
  const folder = `${MEDIA_BASE}/2026/12/${id}`;
  const variants = [160, 320, 640, 960, 1280, 1920]
    .filter((candidate) => candidate < width)
    .map((candidate) => ({ width: candidate, height: Math.round((candidate * height) / width), sizeBytes: candidate * 20, url: `${folder}/w${candidate}.webp` }));

  return {
    id,
    fileName: `${id}.jpg`,
    altText: null,
    kind: 'General',
    type: 'Image',
    durationSeconds: null,
    url: `${folder}/o-${width}x${height}.webp`,
    contentType: 'image/webp',
    width,
    height,
    sizeBytes: 120_000,
    totalSizeBytes: 120_000 + variants.reduce((sum, variant) => sum + variant.sizeBytes, 0),
    variants,
    usageCount: overrides.usages?.length ?? 0,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: null,
    uploadedByName: 'مدير الاختبار',
    usages: [],
    processingStatus: 'None',
    processingProgress: 0,
    processingError: null,
    streamUrl: null,
    posterUrl: null,
    renditions: [],
    stillUrls: [],
    textTracks: [],
    ...overrides,
  };
}

export interface MediaBackend {
  rows: MediaAssetDetails[];
  /** What the next upload or replacement is answered with, instead of storing the file. */
  nextUploadError: [number, unknown] | null;
  /** Every file the interface sent, in order. */
  uploads: Array<{ fileName: string; kind: string | null; altText: string | null; size: number; type: string; replaces: string | null }>;
}

type Params = Record<string, string | number | boolean | undefined>;

function summary(row: MediaAssetDetails): MediaAsset {
  const { uploadedByName: _uploadedByName, usages: _usages, ...asset } = row;

  return asset;
}

function received(form: FormData, replaces: string | null): MediaBackend['uploads'][number] {
  const file = form.get('file') as File;
  const kind = form.get('kind');
  const altText = form.get('altText');

  return {
    fileName: file.name,
    kind: typeof kind === 'string' ? kind : null,
    altText: typeof altText === 'string' ? altText : null,
    size: file.size,
    type: file.type,
    replaces,
  };
}

/** The media library of the API, in memory: list with search and filters, details, upload, edit, replace and delete. */
export function mockMedia(mock: MockAdapter, rows: MediaAssetDetails[] = []): MediaBackend {
  const backend: MediaBackend = { rows: [...rows], nextUploadError: null, uploads: [] };
  let sequence = 0;

  const find = (url: string | undefined) => backend.rows.find((row) => url?.includes(`/admin/media/${row.id}`));
  const notFound = (): [number, unknown] => [404, fail('not_found', 'The image was not found.')];

  const refused = (): [number, unknown] | null => {
    const error = backend.nextUploadError;
    backend.nextUploadError = null;

    return error;
  };

  mock.onGet('/admin/media/limits').reply(200, ok({ maxUploadBytes: 10 * 1024 * 1024, maxPixels: 40_000_000, acceptedContentTypes: ['image/jpeg', 'image/png', 'image/webp'] }));

  mock.onGet('/admin/media').reply((config) => {
    const params = (config.params ?? {}) as Params;
    const search = typeof params.search === 'string' ? params.search.toLowerCase() : '';
    const items = backend.rows.filter(
      (row) =>
        (search === '' || row.fileName.toLowerCase().includes(search) || (row.altText ?? '').toLowerCase().includes(search)) &&
        (params.kind === undefined || row.kind === params.kind) &&
        (params.unused === undefined || (row.usages.length === 0) === params.unused),
    );
    const pageSize = typeof params.pageSize === 'number' ? params.pageSize : 20;
    const page = typeof params.page === 'number' ? params.page : 1;

    return [200, ok(paged(items.slice((page - 1) * pageSize, page * pageSize).map(summary), items.length, page, pageSize))];
  });

  mock.onGet(/\/admin\/media\/[^/]+$/).reply((config) => {
    const row = find(config.url);

    return row ? [200, ok(row)] : notFound();
  });

  mock.onPost('/admin/media').reply((config) => {
    const file = received(config.data as FormData, null);
    backend.uploads.push(file);

    const error = refused();

    if (error) {
      return error;
    }

    sequence += 1;
    const row = mediaAsset(`uploaded-${sequence}`, { fileName: file.fileName, kind: (file.kind ?? 'General') as MediaKind, altText: file.altText });
    backend.rows.unshift(row);

    return [201, ok(summary(row))];
  });

  mock.onPost(/\/admin\/media\/[^/]+\/replace$/).reply((config) => {
    const row = find(config.url);

    if (!row) {
      return notFound();
    }

    backend.uploads.push(received(config.data as FormData, row.id));

    const error = refused();

    if (error) {
      return error;
    }

    sequence += 1;
    // A replacement gets a new address; the record and the places that show it stay.
    const replaced = { ...mediaAsset(`replaced-${sequence}`), id: row.id, kind: row.kind, altText: row.altText, usages: row.usages, usageCount: row.usages.length, updatedAt: '2026-12-02T10:00:00Z' };
    backend.rows = backend.rows.map((item) => (item.id === row.id ? replaced : item));

    return [200, ok(summary(replaced))];
  });

  mock.onPut(/\/admin\/media\/[^/]+$/).reply((config) => {
    const row = find(config.url);

    if (!row) {
      return notFound();
    }

    const request = JSON.parse(config.data as string) as { altText: string | null; kind: MediaKind };
    const updated = { ...row, ...request, updatedAt: '2026-12-02T10:00:00Z' };
    backend.rows = backend.rows.map((item) => (item.id === row.id ? updated : item));

    return [200, ok(summary(updated))];
  });

  mock.onDelete(/\/admin\/media\/[^/]+$/).reply((config) => {
    const row = find(config.url);

    if (!row) {
      return notFound();
    }

    if (row.usages.length > 0) {
      return [409, fail('media_in_use', 'The image is in use and cannot be deleted.')];
    }

    backend.rows = backend.rows.filter((item) => item.id !== row.id);

    return [204];
  });

  return backend;
}

export function usage(entityType: MediaUsage['entityType'], name: string, field: string, entityId: string | null = 'entity-1'): MediaUsage {
  return { entityType, entityId, name, field };
}

/** A file as a person would choose it from their device. */
export function imageFile(name = 'photo.jpg', type = 'image/jpeg', size = 2048): File {
  return new File([new Uint8Array(size)], name, { type });
}
