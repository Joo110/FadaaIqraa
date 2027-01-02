import type MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createApiMock, fail, finishApiMock, ok } from '@/test/harness';

import type { UploadSession } from '../types/media.types';

import { UploadManager } from './uploadManager';
import type { UploadTaskView } from './uploadManager';

const CHUNK = 1024;

function file(bytes: number, name = 'lecture.mp4'): File {
  return new File([new Uint8Array(bytes)], name, { type: 'video/mp4', lastModified: 1_700_000_000_000 });
}

function session(overrides: Partial<UploadSession> = {}): UploadSession {
  return {
    id: 'upload-1',
    fileName: 'lecture.mp4',
    type: 'Video',
    totalBytes: CHUNK * 3 + 100,
    chunkBytes: CHUNK,
    partCount: 4,
    receivedParts: [],
    receivedBytes: 0,
    status: 'Open',
    fingerprint: null,
    description: null,
    assetId: null,
    expiresAt: '2027-01-03T00:00:00Z',
    createdAt: '2027-01-01T00:00:00Z',
    ...overrides,
  };
}

/** Waits until the upload is in the phase, or fails with what it is in instead. */
async function until(manager: UploadManager, id: number, phase: UploadTaskView['phase']): Promise<UploadTaskView> {
  await vi.waitFor(
    () => {
      const task = manager.getSnapshot().find((candidate) => candidate.id === id);

      expect(task?.phase).toBe(phase);
    },
    { timeout: 4000, interval: 10 },
  );

  return manager.getSnapshot().find((candidate) => candidate.id === id)!;
}

describe('upload manager', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = createApiMock();
  });

  afterEach(() => {
    mock.restore();
    vi.useRealTimers();
  });

  it('sends a file in parts, the first one alone, and ends as a file of the library', async () => {
    const order: string[] = [];

    mock.onPost('/admin/uploads').reply((config) => {
      order.push('start');
      expect(JSON.parse(config.data as string)).toMatchObject({ fileName: 'lecture.mp4', type: 'Video', totalBytes: CHUNK * 3 + 100, fingerprint: `lecture.mp4|${CHUNK * 3 + 100}|1700000000000|Video` });

      return [200, ok(session())];
    });
    mock.onPut(/\/admin\/uploads\/upload-1\/parts\/\d+/).reply((config) => {
      const number = Number(config.url?.split('/').pop());

      order.push(`part ${number}`);
      expect((config.data as Blob).size).toBe(number === 4 ? 100 : CHUNK);
      expect(config.headers?.['Content-Type']).toBe('application/octet-stream');

      return [200, ok({ number, sizeBytes: (config.data as Blob).size })];
    });
    mock.onPost('/admin/uploads/upload-1/complete').reply(() => {
      order.push('complete');

      return [200, ok(session({ status: 'Completed', assetId: 'asset-9', receivedParts: [1, 2, 3, 4] }))];
    });
    finishApiMock(mock);

    const manager = new UploadManager();
    const finished = vi.fn();

    manager.onFinished(finished);

    const [id] = manager.add([file(CHUNK * 3 + 100)], 'Video');
    const done = await until(manager, id!, 'done');

    expect(done).toMatchObject({ assetId: 'asset-9', sentBytes: CHUNK * 3 + 100, failure: null, resumed: false });
    expect(order[0]).toBe('start');
    expect(order[1]).toBe('part 1');
    expect([...order.slice(2, 5)].sort()).toEqual(['part 2', 'part 3', 'part 4']);
    expect(order[5]).toBe('complete');
    expect(finished).toHaveBeenCalledTimes(1);
    expect(manager.active).toBe(false);
  });

  it('continues an interrupted upload with the parts the server does not hold', async () => {
    const sent: number[] = [];

    mock.onPost('/admin/uploads').reply(200, ok(session({ receivedParts: [1, 2], receivedBytes: CHUNK * 2 })));
    mock.onPut(/\/admin\/uploads\/upload-1\/parts\/\d+/).reply((config) => {
      sent.push(Number(config.url?.split('/').pop()));

      return [200, ok({})];
    });
    mock.onPost('/admin/uploads/upload-1/complete').reply(200, ok(session({ status: 'Completed', assetId: 'asset-9' })));
    finishApiMock(mock);

    const manager = new UploadManager();
    const [id] = manager.add([file(CHUNK * 3 + 100)], 'Video');
    const done = await until(manager, id!, 'done');

    expect(sent.sort()).toEqual([3, 4]);
    expect(done.resumed).toBe(true);
  });

  it('tries a part again after a server error and gives up on a refusal', async () => {
    let attempts = 0;

    mock.onPost('/admin/uploads').reply(200, ok(session({ totalBytes: CHUNK, partCount: 1 })));
    mock.onPut('/admin/uploads/upload-1/parts/1').reply(() => {
      attempts += 1;

      return attempts === 1 ? [503, fail('unavailable', 'Try again.')] : [400, fail('validation_failed', 'Refused.', { file: ['Not a video.'] }, { file: ['video_unreadable'] })];
    });
    finishApiMock(mock);

    const manager = new UploadManager();
    const [id] = manager.add([file(CHUNK)], 'Video');
    const failed = await until(manager, id!, 'failed');

    expect(attempts).toBe(2);
    expect(failed.failure?.fieldErrorCodes).toEqual({ file: ['video_unreadable'] });

    // Trying again asks the server what it holds and goes on from there.
    mock.resetHandlers();
    mock.onGet('/admin/uploads/upload-1').reply(200, ok(session({ totalBytes: CHUNK, partCount: 1, receivedParts: [1], status: 'Completed', assetId: 'asset-3' })));
    manager.resume(id!);

    expect((await until(manager, id!, 'done')).assetId).toBe('asset-3');
  });

  it('pauses, continues and cancels; a cancelled upload is forgotten by the server', async () => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    mock.onPost('/admin/uploads').reply(200, ok(session({ totalBytes: CHUNK * 2, partCount: 2 })));
    mock.onPut('/admin/uploads/upload-1/parts/1').reply(async () => {
      await gate;

      return [200, ok({})];
    });
    mock.onPut('/admin/uploads/upload-1/parts/2').reply(200, ok({}));
    mock.onGet('/admin/uploads/upload-1').reply(200, ok(session({ totalBytes: CHUNK * 2, partCount: 2, receivedParts: [1], receivedBytes: CHUNK })));
    mock.onDelete('/admin/uploads/upload-1').reply(204);
    finishApiMock(mock);

    const manager = new UploadManager();
    const [id] = manager.add([file(CHUNK * 2)], 'Video');

    await vi.waitFor(() => expect(mock.history.put).toHaveLength(1));
    manager.pause(id!);
    expect((await until(manager, id!, 'paused')).speed).toBe(0);
    release?.();

    manager.resume(id!);
    await vi.waitFor(() => expect(mock.history.put.map((request) => request.url)).toContain('/admin/uploads/upload-1/parts/2'));

    manager.cancel(id!);
    await until(manager, id!, 'cancelled');
    await vi.waitFor(() => expect(mock.history.delete.map((request) => request.url)).toEqual(['/admin/uploads/upload-1']));

    manager.dismiss(id!);
    expect(manager.getSnapshot()).toHaveLength(0);
  });

  it('gives a failed upload up on the server when it is taken off the list', async () => {
    mock.onPost('/admin/uploads').reply(200, ok(session({ totalBytes: CHUNK, partCount: 1 })));
    mock.onPut('/admin/uploads/upload-1/parts/1').reply(400, fail('validation_failed', 'Refused.', { file: ['Not a video.'] }, { file: ['video_unreadable'] }));
    mock.onDelete('/admin/uploads/upload-1').reply(204);
    finishApiMock(mock);

    const manager = new UploadManager();
    const [id] = manager.add([file(CHUNK)], 'Video');

    await until(manager, id!, 'failed');
    manager.dismiss(id!);

    expect(manager.getSnapshot()).toHaveLength(0);
    await vi.waitFor(() => expect(mock.history.delete.map((request) => request.url)).toEqual(['/admin/uploads/upload-1']));
  });

  it('uploads one file after another', async () => {
    let started = 0;
    let running = 0;
    let most = 0;

    mock.onPost('/admin/uploads').reply(() => {
      started += 1;
      running += 1;
      most = Math.max(most, running);

      return [200, ok(session({ id: `upload-${started}`, totalBytes: CHUNK, partCount: 1 }))];
    });
    mock.onPut(/\/admin\/uploads\/upload-\d\/parts\/1/).reply(200, ok({}));
    mock.onPost(/\/admin\/uploads\/upload-\d\/complete/).reply((config) => {
      running -= 1;

      return [200, ok(session({ status: 'Completed', assetId: `asset-${config.url?.match(/upload-(\d)/)?.[1]}` }))];
    });
    finishApiMock(mock);

    const manager = new UploadManager();
    const ids = manager.add([file(CHUNK, 'one.mp4'), file(CHUNK, 'two.mp4')], 'Video');

    expect(manager.getSnapshot().map((task) => task.phase)).toEqual(['uploading', 'waiting']);
    await until(manager, ids[1]!, 'done');

    expect(manager.getSnapshot().map((task) => task.assetId)).toEqual(['asset-1', 'asset-2']);
    expect(most).toBe(1);
  });
});
