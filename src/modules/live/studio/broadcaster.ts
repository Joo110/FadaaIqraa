import { toApiError } from '@/shared/api';
import type { ApiError } from '@/shared/api';

import { adminLiveService } from '../services/liveService';
import type { LiveMonitor, LiveSession } from '../types/live.types';

/** Where a broadcast from this page stands. */
export type BroadcastPhase = 'idle' | 'starting' | 'live' | 'reconnecting' | 'stopping' | 'ended' | 'failed';

/**
 * Why a broadcast could not start or could not go on: another window sends it (`inProgress` before this page took
 * part, `replaced` after), it was ended or switched to an external stream from the dashboard, the browser cannot
 * record what the platform needs, or the server could not be reached for good.
 */
export type BroadcastFailure = 'inProgress' | 'replaced' | 'ended' | 'external' | 'unsupported' | 'connection';

export type StudioQualityId = 'low' | 'standard' | 'high';

export interface StudioQuality {
  id: StudioQualityId;
  width: number;
  height: number;
  frameRate: number;
  videoBitsPerSecond: number;
}

export const STUDIO_QUALITIES: readonly StudioQuality[] = [
  { id: 'low', width: 640, height: 360, frameRate: 25, videoBitsPerSecond: 800_000 },
  { id: 'standard', width: 1280, height: 720, frameRate: 30, videoBitsPerSecond: 1_800_000 },
  { id: 'high', width: 1920, height: 1080, frameRate: 30, videoBitsPerSecond: 4_000_000 },
];

export function findQuality(id: string | null | undefined): StudioQuality {
  return STUDIO_QUALITIES.find((quality) => quality.id === id) ?? (STUDIO_QUALITIES[1] as StudioQuality);
}

/**
 * The formats the platform can pass on to viewers as they are: MP4 in fragments, with H.264 video. AAC sound plays
 * everywhere; where the browser cannot encode it (Chrome on Linux) Opus is used.
 */
const VIDEO_FORMATS = ['video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4;codecs="avc1.42E01E,opus"', 'video/mp4;codecs=avc1', 'video/mp4'] as const;
const AUDIO_FORMATS = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4;codecs=opus', 'audio/mp4'] as const;

/** The recording format to ask the browser for, or `null` when it offers none the platform can use. */
export function pickRecordingFormat(hasVideo: boolean, isSupported: (type: string) => boolean = (type) => MediaRecorder.isTypeSupported(type)): string | null {
  return (hasVideo ? VIDEO_FORMATS : AUDIO_FORMATS).find((type) => isSupported(type)) ?? null;
}

/** Whether this browser can broadcast at all: it reaches the camera, records, and records in a usable format. */
export function isStudioSupported(): boolean {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    pickRecordingFormat(true) !== null
  );
}

/** What a broadcast is made of: the camera and microphone in use, and the quality they are sent in. */
export interface StudioInput {
  stream: MediaStream;
  quality: StudioQuality;
}

/** Whether a camera or a microphone of the stream is still running. Unplugged and released devices are not. */
function isRunning(stream: MediaStream | null): stream is MediaStream {
  return stream !== null && stream.getTracks().some((track) => track.readyState === 'live');
}

/** The part of the API the broadcaster talks to. Tests give it their own. */
export interface BroadcasterApi {
  start: (id: string, sessionId: string | null, takeOver?: boolean) => Promise<LiveSession>;
  sendPart: (id: string, sessionId: string, sequence: number, part: Blob, signal?: AbortSignal) => Promise<LiveMonitor>;
  stop: (id: string) => Promise<unknown>;
}

export interface BroadcasterOptions {
  broadcastId: string;
  onPhase: (phase: BroadcastPhase, failure: BroadcastFailure | null) => void;
  onMonitor: (monitor: LiveMonitor) => void;
  /** Told when the API hands out a session, with the time the broadcast went on air. */
  onSession?: (session: LiveSession) => void;
  /** Told how many seconds of the broadcast wait to be sent, whenever that number changes. */
  onBacklog?: (seconds: number) => void;
  /** Told each time a new recording of the stream begins: when the broadcast goes on air and after every restart. */
  onRecording?: () => void;
  api?: BroadcasterApi;
  createRecorder?: (stream: MediaStream, options: MediaRecorderOptions) => MediaRecorder;
  /** How long the recorder gathers before it hands over a part, and the pauses between attempts to send one. */
  timesliceMs?: number;
  retryDelaysMs?: readonly number[];
  drainMs?: number;
}

/** What the recorder is asked for besides the format. A key frame every two seconds lets every part be played on its own. */
const KEY_FRAME_INTERVAL_MS = 2000;
const AUDIO_BITS_PER_SECOND = 128_000;
/**
 * How much may wait while the connection is away or too slow. The API ends a broadcast that stays silent for longer
 * than its `ingestTimeoutSeconds`, so more than that much of the broadcast is not worth keeping, and never more than
 * this many bytes. Beyond the limit the broadcast does not try to catch up: it continues from now. What waits is
 * counted by the time it took to record, because a browser hands over a part per second or per key frame, as it likes.
 */
const MAX_QUEUED_BYTES = 96 * 1024 * 1024;
const DEFAULT_INGEST_TIMEOUT_SECONDS = 120;
const MIN_QUEUED_SECONDS = 30;
/**
 * Parts that wait are sent together, a few at a time: after an interruption, or on a connection where every request
 * takes long, the broadcast catches up instead of falling further behind. One request stays small enough to be sent
 * again cheaply when it fails.
 */
const MAX_BATCH_PARTS = 8;
const MAX_BATCH_BYTES = 6 * 1024 * 1024;
/** Ending a broadcast waits for what is still to be sent for as long as parts keep arriving at the API, up to this. */
const MAX_DRAIN_ROUNDS = 8;
/** The header of a recording (what a player needs before any picture) sits at its very start and is small. */
const MAX_HEADER_BYTES = 256 * 1024;

/**
 * The header of a recording: everything up to the end of its `moov` box. With it in front, the parts that follow can
 * be understood by a server that never saw the beginning. `null` when the start of the recording is not what an MP4
 * recorder writes.
 */
export async function readRecordingHeader(firstPart: Blob): Promise<Blob | null> {
  try {
    const bytes = new Uint8Array(await firstPart.slice(0, MAX_HEADER_BYTES).arrayBuffer());
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;

    while (offset + 8 <= bytes.length) {
      const size = view.getUint32(offset);
      const type = String.fromCharCode(bytes[offset + 4] ?? 0, bytes[offset + 5] ?? 0, bytes[offset + 6] ?? 0, bytes[offset + 7] ?? 0);

      if (size < 8 || (offset === 0 && type !== 'ftyp')) {
        return null;
      }

      offset += size;

      if (type === 'moov') {
        return offset <= bytes.length ? firstPart.slice(0, offset, firstPart.type) : null;
      }
    }
  } catch {
    // A part that cannot be read is treated like one without a header.
  }

  return null;
}
/** How often in a row the stream may be restarted without the server accepting a single part of it. */
const MAX_RESTARTS_WITHOUT_PROGRESS = 4;
const STOP_ATTEMPTS = 3;

type Reaction = 'retry' | 'restart' | BroadcastFailure;

/** What to do about an answer of the API that is not a success. */
function reactTo(error: ApiError): Reaction {
  switch (error.code) {
    case 'live_restart_required':
      return 'restart';
    case 'live_session_replaced':
      return 'replaced';
    case 'live_in_progress':
      return 'inProgress';
    case 'live_ended':
      return 'ended';
    case 'live_external_source':
      return 'external';
    default:
      break;
  }

  // The server could not read what the recorder produced: a fresh recording starts with a fresh header.
  if (error.fieldErrorCodes.content?.includes('stream_unreadable')) {
    return 'restart';
  }

  // No answer at all, a busy server or a gateway in between: the connection may come back.
  if (error.status === 0 || error.status >= 500 || error.status === 408 || error.status === 429) {
    return 'retry';
  }

  return 'connection';
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });
}

/**
 * Sends the camera and microphone of this device to the platform: the browser records them in short parts, and the
 * parts are posted to the API in order, one at a time while the connection keeps up and several together when parts
 * had to wait. A request that cannot be sent is tried again until the connection is back; when the server has lost
 * track (it restarted, or too much is missing) the recording starts afresh and viewers continue with a short break.
 * Nothing here draws anything: the studio page listens to `onPhase`, `onMonitor` and `onBacklog`.
 */
export class Broadcaster {
  private readonly id: string;
  private readonly api: BroadcasterApi;
  private readonly options: BroadcasterOptions;
  private readonly retryDelays: readonly number[];
  private phase: BroadcastPhase = 'idle';
  private stream: MediaStream | null = null;
  private quality: StudioQuality = findQuality(null);
  private recorder: MediaRecorder | null = null;
  private sessionId: string | null = null;
  private readonly timeslice: number;
  private queue: Blob[] = [];
  private queuedBytes = 0;
  /** How long each waiting part took to record, in the order of the queue. */
  private queuedMs: number[] = [];
  /** When the recorder was started or handed over its last part: the next part holds what was recorded since. */
  private lastPartAt = 0;
  /** The number of the last request of this recording that the API accepted. Requests are numbered, not parts. */
  private accepted = 0;
  /** The request that is on its way. It is sent again unchanged until the API has it, so nothing arrives twice. */
  private inFlight: { sequence: number; parts: number; bytes: number; body: Blob } | null = null;
  private maxQueuedMs: number;
  private maxBatchBytes = MAX_BATCH_BYTES;
  private reportedBacklog = 0;
  /** The header of the running recording, once it has been read from its first part. */
  private header: Blob | null = null;
  /** Set while the next request has to begin with the header: the server starts a new part of the broadcast with it. */
  private headerDue = false;
  private resuming = false;
  private resumedWithoutProgress = false;
  /** Grows with every new recording. Parts and answers that belong to an earlier one are dropped. */
  private round = 0;
  private restartsWithoutProgress = 0;
  private sending = false;
  private restarting = false;
  private restartWanted = false;
  private disposed = false;
  private readonly abort = new AbortController();

  constructor(options: BroadcasterOptions) {
    this.id = options.broadcastId;
    this.api = options.api ?? adminLiveService;
    this.options = options;
    this.retryDelays = options.retryDelaysMs ?? [500, 1000, 2000, 3000, 5000];
    this.timeslice = options.timesliceMs ?? 1000;
    this.maxQueuedMs = Broadcaster.patienceMs(DEFAULT_INGEST_TIMEOUT_SECONDS);
  }

  get currentPhase(): BroadcastPhase {
    return this.phase;
  }

  /** True while the broadcast is on air from this page, sending or trying to. */
  get onAir(): boolean {
    return this.phase === 'live' || this.phase === 'reconnecting';
  }

  /** Puts the broadcast on air. `takeOver` continues one that another window is sending. */
  async start(stream: MediaStream, quality: StudioQuality, takeOver = false): Promise<void> {
    if (this.disposed || this.phase === 'starting' || this.phase === 'stopping' || this.onAir) {
      return;
    }

    this.stream = stream;
    this.quality = quality;
    this.setPhase('starting');

    try {
      this.useSession(await this.api.start(this.id, null, takeOver));
    } catch (error) {
      const reaction = reactTo(toApiError(error));

      this.fail(reaction === 'retry' || reaction === 'restart' ? 'connection' : reaction);
      return;
    }

    if (this.record()) {
      this.setPhase('live');
    }
  }

  /**
   * Another camera, microphone or quality. `change` swaps the devices and answers with what is sent from now on. On
   * air nothing is recorded while it runs (a recording does not survive a camera that changes its picture), and the
   * stream then starts afresh: viewers see a short break.
   */
  async switchStream(change: () => Promise<StudioInput>): Promise<void> {
    const onAir = this.onAir;

    if (onAir) {
      this.round += 1;
      this.clearQueue();
      this.dropRecorder();
      this.setPhase('reconnecting');
    }

    try {
      const next = await change();

      this.stream = next.stream;
      this.quality = next.quality;
      // New devices get a fresh allowance of attempts.
      this.restartsWithoutProgress = 0;
    } finally {
      if (onAir) {
        await this.restart();
      }
    }
  }

  /** Ends the broadcast: what was recorded last is still sent, then the API is told that it is over. */
  async stop(): Promise<void> {
    if (!this.onAir) {
      return;
    }

    this.setPhase('stopping');
    await this.finishRecording();

    // What still waits is sent before the API is told. The wait goes on while the API keeps accepting, so the end of
    // a broadcast that had fallen behind is not cut off; it ends when nothing gets through any more.
    const patience = this.options.drainMs ?? 8000;
    const limit = Date.now() + patience * MAX_DRAIN_ROUNDS;
    let deadline = Date.now() + patience;
    let seen = this.accepted;

    void this.send();

    while (this.queue.length > 0 && Date.now() < deadline && !this.disposed) {
      await wait(Math.min(100, patience));

      if (this.accepted !== seen) {
        seen = this.accepted;
        deadline = Math.min(limit, Date.now() + patience);
      }
    }

    this.round += 1;
    this.clearQueue();

    for (let attempt = 0; attempt < STOP_ATTEMPTS; attempt += 1) {
      try {
        await this.api.stop(this.id);
        this.setPhase('ended');
        return;
      } catch (error) {
        if (reactTo(toApiError(error)) !== 'retry' || attempt === STOP_ATTEMPTS - 1) {
          break;
        }

        await wait(this.delay(attempt));
      }
    }

    // The server ends a broadcast by itself once nothing arrives any more.
    this.fail('connection');
  }

  /** Lets go of everything: used when the page is left. A broadcast that is on air is not ended by it. */
  dispose(): void {
    this.disposed = true;
    this.round += 1;
    this.queue = [];
    this.queuedMs = [];
    this.queuedBytes = 0;
    this.inFlight = null;
    this.abort.abort();
    this.dropRecorder();
  }

  /** Notes where the broadcast stands and tells the page, once for every change. */
  private setPhase(phase: BroadcastPhase, failure: BroadcastFailure | null = null): void {
    const changed = phase !== this.phase || failure !== null;

    this.phase = phase;

    if (changed && !this.disposed) {
      this.options.onPhase(phase, failure);
    }
  }

  private fail(failure: BroadcastFailure): void {
    this.round += 1;
    this.clearQueue();
    this.dropRecorder();
    this.setPhase(failure === 'ended' ? 'ended' : failure === 'inProgress' ? 'idle' : 'failed', failure);
  }

  private useSession(session: LiveSession): void {
    this.sessionId = session.sessionId;
    this.maxQueuedMs = Broadcaster.patienceMs(session.ingestTimeoutSeconds ?? DEFAULT_INGEST_TIMEOUT_SECONDS);
    this.maxBatchBytes = session.maxFragmentBytes > 0 ? Math.min(MAX_BATCH_BYTES, session.maxFragmentBytes) : MAX_BATCH_BYTES;
    this.options.onSession?.(session);
  }

  /** How much of the broadcast may wait: what the API would still take after a silence. */
  private static patienceMs(ingestTimeoutSeconds: number): number {
    return Math.max(MIN_QUEUED_SECONDS, ingestTimeoutSeconds) * 1000;
  }

  /** How much of the broadcast waits to be sent, as the time it took to record. */
  private waitingMs(): number {
    return this.queuedMs.reduce((sum, milliseconds) => sum + milliseconds, 0);
  }

  /** Forgets everything that waits, including the request that was on its way, and the recording it belonged to. */
  private clearQueue(): void {
    this.queue = [];
    this.queuedBytes = 0;
    this.queuedMs = [];
    this.inFlight = null;
    this.accepted = 0;
    this.header = null;
    this.headerDue = false;
    this.resumedWithoutProgress = false;
    this.reportBacklog();
  }

  /** Tells the page how far behind the broadcast is, in whole seconds, when that changed. */
  private reportBacklog(): void {
    const seconds = Math.round(this.waitingMs() / 1000);

    if (seconds !== this.reportedBacklog && !this.disposed) {
      this.reportedBacklog = seconds;
      this.options.onBacklog?.(seconds);
    }
  }

  private delay(attempt: number): number {
    return this.retryDelays[Math.min(attempt, this.retryDelays.length - 1)] ?? 1000;
  }

  /** Starts a new recording of the current stream. Its parts are numbered from one. */
  private record(): boolean {
    const stream = this.stream;
    const format = stream ? pickRecordingFormat(stream.getVideoTracks().length > 0) : null;

    if (!stream || !format) {
      this.fail('unsupported');
      return false;
    }

    this.dropRecorder();
    this.round += 1;
    this.clearQueue();

    const round = this.round;
    const settings = {
      mimeType: format,
      videoBitsPerSecond: this.quality.videoBitsPerSecond,
      audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
      videoKeyFrameIntervalDuration: KEY_FRAME_INTERVAL_MS,
    } as MediaRecorderOptions;

    try {
      const recorder = this.options.createRecorder ? this.options.createRecorder(stream, settings) : new MediaRecorder(stream, settings);

      recorder.ondataavailable = (event) => {
        if (round === this.round && event.data.size > 0) {
          this.enqueue(event.data);
        }
      };
      recorder.onerror = () => {
        if (round === this.round) {
          void this.restart();
        }
      };
      recorder.start(this.timeslice);
      this.recorder = recorder;
      this.lastPartAt = Date.now();
      this.options.onRecording?.();

      return true;
    } catch {
      this.fail('unsupported');
      return false;
    }
  }

  private dropRecorder(): void {
    const recorder = this.recorder;

    this.recorder = null;

    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onerror = null;

      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch {
        // A recorder whose tracks have ended is already stopped.
      }
    }
  }

  /** Stops the recorder and waits for the part it still holds. */
  private finishRecording(): Promise<void> {
    const recorder = this.recorder;

    if (!recorder || recorder.state === 'inactive') {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const done = () => resolve();

      recorder.addEventListener('stop', done, { once: true });
      window.setTimeout(done, 3000);

      try {
        recorder.stop();
      } catch {
        done();
      }
    });
  }

  private enqueue(part: Blob): void {
    // The first part of a recording begins with its header. It is kept, so that the recording can go on in a new
    // session of the server without starting afresh.
    if (this.header === null && this.accepted === 0 && this.queue.length === 0 && this.inFlight === null) {
      const round = this.round;

      void readRecordingHeader(part).then((header) => {
        if (round === this.round) {
          this.header = header;
        }
      });
    }

    const now = Date.now();

    this.queue.push(part);
    this.queuedBytes += part.size;
    // A part is never shorter than the recorder was asked to gather; where the browser hands over less often, longer.
    this.queuedMs.push(Math.max(this.timeslice, now - this.lastPartAt));
    this.lastPartAt = now;

    if ((this.waitingMs() > this.maxQueuedMs || this.queuedBytes > MAX_QUEUED_BYTES) && this.phase !== 'stopping') {
      void this.restart();
      return;
    }

    this.reportBacklog();
    void this.send();
  }

  /** The next request: the oldest waiting part and, when more wait, as many of the following as fit. */
  private nextBatch(): { sequence: number; parts: number; bytes: number; body: Blob } | null {
    const first = this.queue[0];

    if (!first) {
      return null;
    }

    let parts = 1;
    let bytes = first.size;

    while (parts < this.queue.length && parts < MAX_BATCH_PARTS) {
      const next = this.queue[parts] as Blob;

      if (bytes + next.size > this.maxBatchBytes) {
        break;
      }

      bytes += next.size;
      parts += 1;
    }

    const waiting = this.queue.slice(0, parts);
    const header = this.headerDue ? this.header : null;

    return { sequence: this.accepted + 1, parts, bytes, body: parts === 1 && !header ? first : new Blob(header ? [header, ...waiting] : waiting, { type: first.type }) };
  }

  /** Sends the waiting parts in order, each request until it is accepted. */
  private async send(): Promise<void> {
    // While the server is asked for a new session nothing is sent: what waits belongs behind the header, in that session.
    if (this.sending || !this.sessionId || this.resuming) {
      return;
    }

    this.sending = true;

    const round = this.round;
    let attempt = 0;

    try {
      while (round === this.round && !this.disposed) {
        const batch = this.inFlight ?? this.nextBatch();

        if (!batch) {
          return;
        }

        this.inFlight = batch;

        try {
          const monitor = await this.api.sendPart(this.id, this.sessionId, batch.sequence, batch.body, this.abort.signal);

          if (round !== this.round || this.disposed) {
            return;
          }

          this.queue.splice(0, batch.parts);
          this.queuedMs.splice(0, batch.parts);
          this.queuedBytes -= batch.bytes;
          this.accepted = batch.sequence;
          this.inFlight = null;
          this.headerDue = false;
          this.resumedWithoutProgress = false;
          this.restartsWithoutProgress = 0;
          attempt = 0;
          this.reportBacklog();

          if (this.phase === 'reconnecting') {
            this.setPhase('live');
          }

          this.options.onMonitor(monitor);
        } catch (error) {
          if (round !== this.round || this.disposed) {
            return;
          }

          const failure = toApiError(error);
          const reaction = reactTo(failure);

          if (reaction === 'restart') {
            if (this.phase === 'stopping') {
              return;
            }

            // The server no longer knows the session (it was restarted) but the recording itself is sound: it goes
            // on in a new session, and what waited is not thrown away. Anything else starts a new recording.
            if (failure.code === 'live_restart_required' && this.header !== null && !this.resumedWithoutProgress) {
              void this.resume();
            } else {
              void this.restart();
            }

            return;
          }

          if (reaction !== 'retry') {
            this.fail(reaction);
            return;
          }

          if (this.phase === 'live') {
            this.setPhase('reconnecting');
          }

          await wait(this.delay(attempt));
          attempt += 1;
        }
      }
    } finally {
      this.sending = false;

      // A recording that started while this one was still waiting for an answer has parts of its own to send.
      if (round !== this.round && this.queue.length > 0 && !this.disposed) {
        void this.send();
      }
    }
  }

  /**
   * Continues the running recording in a new session of the server: the parts that wait are sent again behind the
   * header of the recording, in the order they were recorded. Used when the server has lost track of the session
   * although nothing is wrong with the recording, which is what a restart of the server looks like from here.
   */
  private async resume(): Promise<void> {
    if (this.disposed || !this.onAir || this.resuming || this.restarting) {
      return;
    }

    this.resuming = true;
    this.setPhase('reconnecting');

    const round = this.round;

    try {
      for (let attempt = 0; !this.disposed && round === this.round && this.phase === 'reconnecting'; attempt += 1) {
        try {
          const session = await this.api.start(this.id, this.sessionId, false);

          if (this.disposed || round !== this.round || this.phase !== 'reconnecting') {
            return;
          }

          this.useSession(session);
          this.accepted = 0;
          this.inFlight = null;
          this.headerDue = true;
          this.resumedWithoutProgress = true;
          this.resuming = false;
          void this.send();
          return;
        } catch (error) {
          const reaction = reactTo(toApiError(error));

          if (reaction === 'retry' || reaction === 'restart') {
            await wait(this.delay(attempt));
            continue;
          }

          this.fail(reaction === 'inProgress' ? 'replaced' : reaction);
          return;
        }
      }
    } finally {
      this.resuming = false;
    }
  }

  /**
   * Starts the stream afresh: the server opens a new part of the broadcast and the recorder begins again with a new
   * header. Used when the server could not read the stream, when too much is waiting, and for a new camera.
   */
  private async restart(): Promise<void> {
    if (this.disposed || !this.onAir) {
      return;
    }

    // A restart that is under way notices the request and runs once more with what is current by then.
    if (this.restarting) {
      this.restartWanted = true;
      return;
    }

    this.restarting = true;
    this.restartWanted = false;
    this.round += 1;
    this.clearQueue();
    this.dropRecorder();
    this.setPhase('reconnecting');

    try {
      // Without a running camera or microphone there is nothing to send: the devices that come next start it.
      if (!isRunning(this.stream)) {
        return;
      }

      for (let attempt = 0; !this.disposed && this.phase === 'reconnecting'; attempt += 1) {
        try {
          const session = await this.api.start(this.id, this.sessionId, false);

          if (this.disposed || this.phase !== 'reconnecting') {
            return;
          }

          this.useSession(session);

          // The devices changed in the meantime: the run that follows records them.
          if (this.restartWanted || !isRunning(this.stream)) {
            return;
          }

          this.restartsWithoutProgress += 1;

          if (this.restartsWithoutProgress > MAX_RESTARTS_WITHOUT_PROGRESS) {
            this.fail('unsupported');
            return;
          }

          this.record();
          return;
        } catch (error) {
          const reaction = reactTo(toApiError(error));

          if (reaction === 'retry' || reaction === 'restart') {
            await wait(this.delay(attempt));
            continue;
          }

          // Someone else is sending this broadcast now.
          this.fail(reaction === 'inProgress' ? 'replaced' : reaction);
          return;
        }
      }
    } finally {
      this.restarting = false;

      if (this.restartWanted) {
        this.restartWanted = false;
        void this.restart();
      }
    }
  }
}
