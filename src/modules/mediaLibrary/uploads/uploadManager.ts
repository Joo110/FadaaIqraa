import { toApiError } from '@/shared/api';
import type { ApiError } from '@/shared/api';

import { uploadsService } from '../services/mediaService';
import type { MediaFileType, UploadSession } from '../types/media.types';

/** How many parts of one file travel at the same time. More would only compete with each other on most connections. */
const PART_CONCURRENCY = 3;
/** How often one part is tried before the upload is reported as failed. The person can still press "try again". */
const PART_ATTEMPTS = 5;
const RETRY_BASE_MS = 800;
/** The stretch of time the speed is measured over: long enough to be steady, short enough to follow a change. */
const SPEED_WINDOW_MS = 6000;
/** How often the interface is told about progress at most. */
const NOTIFY_INTERVAL_MS = 200;
const FINGERPRINT_LIMIT = 200;

/** Reasons of the API for refusing one part that a second attempt can repair. */
const RETRYABLE_PART_CODES: readonly string[] = ['part_corrupted', 'part_size_mismatch'];

export type UploadPhase = 'waiting' | 'uploading' | 'paused' | 'finishing' | 'done' | 'failed' | 'cancelled';

/** What the interface shows of one upload. A new object whenever anything in it changes. */
export interface UploadTaskView {
  id: number;
  fileName: string;
  size: number;
  type: MediaFileType;
  phase: UploadPhase;
  /** Bytes the server holds plus the bytes of the parts on their way. */
  sentBytes: number;
  /** Bytes per second over the last few seconds; zero while nothing moves. */
  speed: number;
  etaSeconds: number | null;
  /** Whether the server already held parts of this file from an earlier attempt. */
  resumed: boolean;
  failure: ApiError | null;
  /** The file of the library the upload became. */
  assetId: string | null;
}

interface Task {
  id: number;
  file: File;
  type: MediaFileType;
  description: string | null;
  phase: UploadPhase;
  session: UploadSession | null;
  confirmedBytes: number;
  inFlight: Map<number, number>;
  samples: Array<{ at: number; bytes: number }>;
  speed: number;
  resumed: boolean;
  failure: ApiError | null;
  assetId: string | null;
  controller: AbortController | null;
}

export type UploadListener = () => void;
export type UploadFinishedListener = (task: UploadTaskView) => void;

function fingerprintOf(file: File, type: MediaFileType): string {
  const tail = `|${file.size}|${file.lastModified}|${type}`;

  return `${file.name.slice(0, FINGERPRINT_LIMIT - tail.length)}${tail}`;
}

async function sha256(part: Blob): Promise<string | null> {
  // Only offered on a secure page; without it the server still checks the size of every part.
  const subtle = globalThis.crypto?.subtle;

  if (!subtle || typeof part.arrayBuffer !== 'function') {
    return null;
  }

  try {
    const digest = new Uint8Array(await subtle.digest('SHA-256', await part.arrayBuffer()));

    return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Sends large files to the media library in parts, one file after another. It lives outside the pages so an upload
 * goes on while the person moves through the dashboard, and it knows nothing of React: components read it through
 * `subscribe` and `getSnapshot`.
 *
 * A part that fails is sent again a few times with a growing pause; a paused or failed upload continues with the
 * parts the server does not hold yet, and so does the same file chosen again after the page was reloaded.
 */
export class UploadManager {
  private tasks: Task[] = [];
  private snapshot: readonly UploadTaskView[] = [];
  private readonly listeners = new Set<UploadListener>();
  private readonly finishedListeners = new Set<UploadFinishedListener>();
  private sequence = 0;
  private busy = false;
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;

  readonly subscribe = (listener: UploadListener): (() => void) => {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): readonly UploadTaskView[] => this.snapshot;

  /** Called once for every upload that ends as a file of the library. */
  onFinished(listener: UploadFinishedListener): () => void {
    this.finishedListeners.add(listener);

    return () => this.finishedListeners.delete(listener);
  }

  /** Whether anything is still on its way; leaving the page then loses it. */
  get active(): boolean {
    return this.tasks.some((task) => task.phase === 'waiting' || task.phase === 'uploading' || task.phase === 'finishing');
  }

  add(files: readonly File[], type: MediaFileType, description: string | null = null): number[] {
    const added = files.map((file) => {
      const task: Task = {
        id: (this.sequence += 1),
        file,
        type,
        description,
        phase: 'waiting',
        session: null,
        confirmedBytes: 0,
        inFlight: new Map(),
        samples: [],
        speed: 0,
        resumed: false,
        failure: null,
        assetId: null,
        controller: null,
      };

      this.tasks.push(task);

      return task.id;
    });

    this.publish();
    void this.pump();

    return added;
  }

  pause(id: number): void {
    const task = this.find(id);

    if (task && (task.phase === 'uploading' || task.phase === 'waiting')) {
      task.phase = 'paused';
      this.stop(task);
      this.publish();
    }
  }

  /** Continues a paused upload or tries a failed one again; the parts that arrived are not sent twice. */
  resume(id: number): void {
    const task = this.find(id);

    if (task && (task.phase === 'paused' || task.phase === 'failed')) {
      task.phase = 'waiting';
      task.failure = null;
      this.publish();
      void this.pump();
    }
  }

  cancel(id: number): void {
    const task = this.find(id);

    if (!task || task.phase === 'done' || task.phase === 'cancelled') {
      return;
    }

    task.phase = 'cancelled';
    this.stop(task);

    if (task.session) {
      // The server forgets the parts it holds; when the request does not get through they expire by themselves.
      void uploadsService.cancel(task.session.id).catch(() => undefined);
    }

    this.publish();
  }

  /**
   * Takes a finished, failed or cancelled upload off the list. A failed upload is given up with it: the server is
   * told to forget the parts it holds, so they do not count against the uploads an administrator may have open.
   */
  dismiss(id: number): void {
    const task = this.find(id);

    if (task && (task.phase === 'done' || task.phase === 'failed' || task.phase === 'cancelled')) {
      if (task.phase === 'failed' && task.session) {
        void uploadsService.cancel(task.session.id).catch(() => undefined);
      }

      this.tasks = this.tasks.filter((candidate) => candidate !== task);
      this.publish();
    }
  }

  dismissFinished(): void {
    this.tasks = this.tasks.filter((task) => task.phase !== 'done' && task.phase !== 'cancelled');
    this.publish();
  }

  private find(id: number): Task | undefined {
    return this.tasks.find((task) => task.id === id);
  }

  private stop(task: Task): void {
    task.controller?.abort();
    task.controller = null;
    task.inFlight.clear();
    task.samples = [];
    task.speed = 0;
  }

  private async pump(): Promise<void> {
    if (this.busy) {
      return;
    }

    this.busy = true;

    try {
      for (let next = this.tasks.find((task) => task.phase === 'waiting'); next; next = this.tasks.find((task) => task.phase === 'waiting')) {
        await this.run(next);
      }
    } finally {
      this.busy = false;
    }
  }

  private async run(task: Task): Promise<void> {
    const controller = new AbortController();

    task.controller = controller;
    task.phase = 'uploading';
    task.failure = null;
    this.publish();

    try {
      const session = task.session
        ? await uploadsService.get(task.session.id, controller.signal)
        : await uploadsService.start(
            { fileName: task.file.name, type: task.type, totalBytes: task.file.size, description: task.description, fingerprint: fingerprintOf(task.file, task.type) },
            controller.signal,
          );

      task.session = session;

      if (session.status === 'Completed' && session.assetId) {
        this.finish(task, session.assetId);
        return;
      }

      const received = new Set(session.receivedParts);
      const pending: number[] = [];

      for (let number = 1; number <= session.partCount; number += 1) {
        if (!received.has(number)) {
          pending.push(number);
        }
      }

      task.resumed = task.resumed || received.size > 0;
      task.confirmedBytes = session.receivedParts.reduce((total, number) => total + this.partSize(session, number), 0);
      task.samples = [];
      this.publish();

      // The first part tells the server what the file is, so it travels alone before the others.
      if (pending[0] === 1) {
        await this.sendPart(task, session, 1, controller.signal);
        pending.shift();
      }

      await this.sendAll(task, session, pending, controller.signal);

      task.phase = 'finishing';
      this.publish();

      const completed = await uploadsService.complete(session.id, controller.signal);

      if (!completed.assetId) {
        throw new Error('The upload was finished without a file.');
      }

      this.finish(task, completed.assetId);
    } catch (error) {
      // A pause or a cancellation aborts the requests on purpose; only everything else is a failure.
      if (task.phase === 'uploading' || task.phase === 'finishing') {
        task.failure = toApiError(error);
        task.phase = 'failed';
        this.stop(task);
        this.publish();
      }
    } finally {
      if (task.controller === controller) {
        task.controller = null;
      }
    }
  }

  private finish(task: Task, assetId: string): void {
    task.assetId = assetId;
    task.phase = 'done';
    task.confirmedBytes = task.file.size;
    task.inFlight.clear();
    task.speed = 0;
    this.publish();

    const view = this.snapshot.find((candidate) => candidate.id === task.id);

    if (view) {
      this.finishedListeners.forEach((listener) => listener(view));
    }
  }

  private partSize(session: UploadSession, number: number): number {
    return number < session.partCount ? session.chunkBytes : session.totalBytes - session.chunkBytes * (session.partCount - 1);
  }

  private async sendAll(task: Task, session: UploadSession, numbers: number[], signal: AbortSignal): Promise<void> {
    const queue = [...numbers];

    const worker = async () => {
      for (let number = queue.shift(); number !== undefined; number = queue.shift()) {
        await this.sendPart(task, session, number, signal);
      }
    };

    await Promise.all(Array.from({ length: Math.min(PART_CONCURRENCY, queue.length) }, worker));
  }

  private async sendPart(task: Task, session: UploadSession, number: number, signal: AbortSignal): Promise<void> {
    const offset = (number - 1) * session.chunkBytes;
    const size = this.partSize(session, number);
    const part = task.file.slice(offset, offset + size);
    const hash = await sha256(part);

    for (let attempt = 1; ; attempt += 1) {
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      try {
        task.inFlight.set(number, 0);

        await uploadsService.sendPart(session.id, number, part, {
          signal,
          hash,
          onProgress: (loaded) => {
            if (task.inFlight.has(number)) {
              task.inFlight.set(number, Math.min(size, loaded));
              this.measure(task);
            }
          },
        });

        task.inFlight.delete(number);
        task.confirmedBytes += size;
        this.measure(task);

        return;
      } catch (error) {
        task.inFlight.delete(number);

        const failure = toApiError(error);
        const codes = Object.values(failure.fieldErrorCodes).flat();
        const retryable = failure.isNetworkFailure || failure.status >= 500 || failure.status === 429 || codes.some((code) => RETRYABLE_PART_CODES.includes(code));

        if (signal.aborted || !retryable || attempt >= PART_ATTEMPTS) {
          throw failure;
        }

        this.measure(task);
        await wait(RETRY_BASE_MS * 2 ** (attempt - 1), signal);
      }
    }
  }

  private sentBytes(task: Task): number {
    let sent = task.confirmedBytes;

    task.inFlight.forEach((loaded) => {
      sent += loaded;
    });

    return Math.min(task.file.size, sent);
  }

  private measure(task: Task): void {
    const now = Date.now();
    const bytes = this.sentBytes(task);

    task.samples.push({ at: now, bytes });

    while (task.samples.length > 2 && now - (task.samples[0]?.at ?? now) > SPEED_WINDOW_MS) {
      task.samples.shift();
    }

    const first = task.samples[0];
    const elapsed = first ? now - first.at : 0;

    task.speed = first && elapsed >= 500 ? Math.max(0, ((bytes - first.bytes) * 1000) / elapsed) : task.speed;

    if (this.notifyTimer === null) {
      this.notifyTimer = setTimeout(() => {
        this.notifyTimer = null;
        this.publish();
      }, NOTIFY_INTERVAL_MS);
    }
  }

  private publish(): void {
    this.snapshot = this.tasks.map((task) => {
      const sentBytes = task.phase === 'done' ? task.file.size : this.sentBytes(task);
      const moving = task.phase === 'uploading' && task.speed > 0;

      return {
        id: task.id,
        fileName: task.file.name,
        size: task.file.size,
        type: task.type,
        phase: task.phase,
        sentBytes,
        speed: task.phase === 'uploading' ? task.speed : 0,
        etaSeconds: moving ? Math.ceil((task.file.size - sentBytes) / task.speed) : null,
        resumed: task.resumed,
        failure: task.failure,
        assetId: task.assetId,
      };
    });

    this.listeners.forEach((listener) => listener());
  }
}

/** The uploads of this tab. One instance, so every page of the dashboard sees the same list. */
export const uploadManager = new UploadManager();
