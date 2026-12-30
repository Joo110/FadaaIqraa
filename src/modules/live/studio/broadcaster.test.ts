import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/shared/api';

import type { LiveMonitor, LiveSession } from '../types/live.types';
import { Broadcaster, findQuality, pickRecordingFormat, readRecordingHeader, STUDIO_QUALITIES } from './broadcaster';
import type { BroadcasterApi, BroadcastFailure, BroadcastPhase } from './broadcaster';

/** A recorder that produces a part whenever the test says so. */
class FakeRecorder {
  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: (() => void) | null = null;
  private readonly stopListeners = new Set<() => void>();

  constructor(
    readonly stream: MediaStream,
    readonly options: MediaRecorderOptions,
  ) {}

  start(): void {
    this.state = 'recording';
  }

  stop(): void {
    this.state = 'inactive';
    this.stopListeners.forEach((listener) => listener());
  }

  addEventListener(_type: string, listener: () => void): void {
    this.stopListeners.add(listener);
  }

  /** Hands over a part of `size` bytes, the way the browser does every second. */
  emit(size = 8): void {
    this.ondataavailable?.({ data: new Blob([new Uint8Array(size)]) });
  }

  /** Hands over the first part of a real recording: its header (40 bytes) and `size` bytes of picture and sound. */
  emitStart(size = 10): void {
    this.ondataavailable?.({ data: new Blob([recordingHeader(), new Uint8Array(size)], { type: 'video/mp4' }) });
  }
}

/** What an MP4 recorder writes first: a `ftyp` box of 16 bytes and a `moov` box of 24. */
function recordingHeader(): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(40);
  const view = new DataView(bytes.buffer);
  const name = (offset: number, type: string) => [...type].forEach((letter, index) => view.setUint8(offset + index, letter.charCodeAt(0)));

  view.setUint32(0, 16);
  name(4, 'ftyp');
  view.setUint32(16, 24);
  name(20, 'moov');

  return bytes;
}

interface FakeTrack {
  kind: 'video' | 'audio';
  readyState: 'live' | 'ended';
}

function fakeStream(...kinds: Array<'video' | 'audio'>): MediaStream & { tracks: FakeTrack[] } {
  const tracks: FakeTrack[] = kinds.map((kind) => ({ kind, readyState: 'live' }));

  return {
    tracks,
    getTracks: () => tracks,
    getVideoTracks: () => tracks.filter((track) => track.kind === 'video'),
    getAudioTracks: () => tracks.filter((track) => track.kind === 'audio'),
  } as unknown as MediaStream & { tracks: FakeTrack[] };
}

const monitor: LiveMonitor = {
  status: 'Live',
  hasSignal: true,
  viewers: 3,
  peakViewers: 4,
  segments: 2,
  streamedSeconds: 4,
  receivedBytes: 1000,
  startedAt: '2026-12-29T10:00:00Z',
  lastReceivedAt: '2026-12-29T10:00:04Z',
};

function session(id: string, overrides: Partial<LiveSession> = {}): LiveSession {
  return { sessionId: id, maxFragmentBytes: 1024, startedAt: '2026-12-29T10:00:00Z', isRecorded: true, ...overrides };
}

/** A promise that the test settles when it wants to: an answer of the API that is still on its way. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void } {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });

  return { promise, resolve, reject };
}

function apiError(code: string, status = 409, fieldErrorCodes: Record<string, string[]> = {}): ApiError {
  return new ApiError({ status, code, fieldErrorCodes });
}

interface Studio {
  broadcaster: Broadcaster;
  api: { start: ReturnType<typeof vi.fn>; sendPart: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> };
  recorders: FakeRecorder[];
  phases: Array<[BroadcastPhase, BroadcastFailure | null]>;
  monitors: LiveMonitor[];
  /** How many seconds of the broadcast waited to be sent, every time that number changed. */
  backlogs: number[];
  /** How many recorders ran each time the page was told that a new recording began. */
  recordings: number[];
  /** The numbers of the requests the API was sent, with the session each was sent in. */
  sent: () => Array<[string, number]>;
  /** How many bytes each of those requests carried: one part, or several that had waited. */
  sizes: () => number[];
  recorder: () => FakeRecorder;
}

function createStudio(sessionOverrides: Partial<LiveSession> = {}): Studio {
  const recorders: FakeRecorder[] = [];
  const phases: Array<[BroadcastPhase, BroadcastFailure | null]> = [];
  const monitors: LiveMonitor[] = [];
  const backlogs: number[] = [];
  const recordings: number[] = [];
  let sessions = 0;
  const api = {
    start: vi.fn(async (_id: string, sessionId: string | null) => {
      sessions += 1;

      return session(sessionId ?? `session-${sessions}`, sessionOverrides);
    }),
    sendPart: vi.fn(async (_id: string, _sessionId: string, _sequence: number, _part: Blob) => monitor),
    stop: vi.fn(async () => undefined),
  };
  const broadcaster = new Broadcaster({
    broadcastId: 'broadcast-1',
    api: api as unknown as BroadcasterApi,
    onPhase: (phase, failure) => phases.push([phase, failure]),
    onMonitor: (value) => monitors.push(value),
    onBacklog: (seconds) => backlogs.push(seconds),
    onRecording: () => recordings.push(recorders.filter((recorder) => recorder.state === 'recording').length),
    createRecorder: (stream, options) => {
      const recorder = new FakeRecorder(stream, options);

      recorders.push(recorder);

      return recorder as unknown as MediaRecorder;
    },
    retryDelaysMs: [0],
    drainMs: 300,
  });

  return {
    broadcaster,
    api,
    recorders,
    phases,
    monitors,
    backlogs,
    recordings,
    sent: () => api.sendPart.mock.calls.map((call) => [call[1], call[2]]),
    sizes: () => api.sendPart.mock.calls.map((call) => (call[3] as Blob).size),
    recorder: () => recorders[recorders.length - 1] as FakeRecorder,
  };
}

describe('recording format of the studio', () => {
  it('prefers MP4 with H.264 and AAC, and takes Opus where the browser has no AAC', () => {
    expect(pickRecordingFormat(true, () => true)).toBe('video/mp4;codecs="avc1.42E01E,mp4a.40.2"');
    expect(pickRecordingFormat(true, (type) => !type.includes('mp4a'))).toBe('video/mp4;codecs="avc1.42E01E,opus"');
    expect(pickRecordingFormat(false, (type) => type.startsWith('audio/mp4'))).toBe('audio/mp4;codecs=mp4a.40.2');
  });

  it('offers nothing to a browser that only records WebM', () => {
    expect(pickRecordingFormat(true, (type) => type.startsWith('video/webm'))).toBeNull();
  });

  it('knows three qualities and falls back to the standard one', () => {
    expect(STUDIO_QUALITIES.map((quality) => quality.id)).toEqual(['low', 'standard', 'high']);
    expect(findQuality('low').height).toBe(360);
    expect(findQuality('unknown').id).toBe('standard');
    expect(findQuality(null).id).toBe('standard');
  });
});

describe('broadcaster of the studio', () => {
  beforeEach(() => {
    vi.stubGlobal('MediaRecorder', { isTypeSupported: (type: string) => type.includes('opus') || type === 'video/mp4' });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('goes on air and sends the parts in the order they were recorded', async () => {
    const studio = createStudio();

    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));

    expect(studio.api.start).toHaveBeenCalledWith('broadcast-1', null, false);
    expect(studio.broadcaster.onAir).toBe(true);
    expect(studio.recorder().options.videoBitsPerSecond).toBe(1_800_000);
    expect(studio.recorder().options.mimeType).toBe('video/mp4;codecs="avc1.42E01E,opus"');

    for (let part = 1; part <= 3; part += 1) {
      studio.recorder().emit();
      await vi.waitFor(() => expect(studio.monitors).toHaveLength(part));
    }

    // A connection that keeps up gets one part per request, each as soon as it was recorded.
    expect(studio.sent()).toEqual([['session-1', 1], ['session-1', 2], ['session-1', 3]]);
    expect(studio.sizes()).toEqual([8, 8, 8]);
    expect(studio.phases.map(([phase]) => phase)).toEqual(['starting', 'live']);
  });

  it('sends parts that had to wait together, a few at a time and in order, until it has caught up', async () => {
    const studio = createStudio();
    const first = deferred<LiveMonitor>();

    studio.api.sendPart.mockReturnValueOnce(first.promise);
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));

    // Twenty parts of 1 to 20 bytes: the size of a request tells which parts it carried.
    for (let size = 1; size <= 20; size += 1) {
      studio.recorder().emit(size);
    }

    expect(studio.api.sendPart).toHaveBeenCalledTimes(1);
    first.resolve(monitor);

    await vi.waitFor(() => expect(studio.monitors).toHaveLength(4));

    const sum = (from: number, to: number) => ((from + to) * (to - from + 1)) / 2;

    expect(studio.sent()).toEqual([['session-1', 1], ['session-1', 2], ['session-1', 3], ['session-1', 4]]);
    expect(studio.sizes()).toEqual([1, sum(2, 9), sum(10, 17), sum(18, 20)]);
    expect(studio.backlogs[studio.backlogs.length - 1]).toBe(0);
    expect(Math.max(...studio.backlogs)).toBe(20);

    // Caught up: the next part travels alone again.
    studio.recorder().emit(5);
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(5));
    expect(studio.sizes()[4]).toBe(5);
  });

  it('sends a request that failed again unchanged, however many parts wait by then', async () => {
    const studio = createStudio();
    const first = deferred<LiveMonitor>();

    studio.api.sendPart.mockReturnValueOnce(first.promise).mockRejectedValueOnce(apiError('server_error', 503));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emit(8);
    studio.recorder().emit(16);
    studio.recorder().emit(32);
    first.reject(apiError('network_error', 0));

    await vi.waitFor(() => expect(studio.monitors).toHaveLength(2));

    // The API may have received the first request although its answer was lost: the same number must carry the same
    // part, or a part would arrive twice or not at all.
    expect(studio.sent()).toEqual([['session-1', 1], ['session-1', 1], ['session-1', 1], ['session-1', 2]]);
    expect(studio.sizes()).toEqual([8, 8, 8, 48]);
  });

  it('keeps a request below what the API accepts in one piece', async () => {
    const studio = createStudio();
    const first = deferred<LiveMonitor>();

    studio.api.sendPart.mockReturnValueOnce(first.promise);
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emit(8);
    studio.recorder().emit(600);
    studio.recorder().emit(600);
    studio.recorder().emit(8);
    studio.recorder().emit(2000);
    first.resolve(monitor);

    await vi.waitFor(() => expect(studio.monitors).toHaveLength(4));

    // The session allows 1024 bytes: 600 + 600 does not fit, 600 + 8 does, and a part that is too large by itself
    // still goes, alone.
    expect(studio.sizes()).toEqual([8, 600, 608, 2000]);
  });

  it('does not try to catch up with more than the API would still take: it continues from now', async () => {
    const studio = createStudio({ ingestTimeoutSeconds: 45 });
    const first = deferred<LiveMonitor>();

    studio.api.sendPart.mockReturnValueOnce(first.promise);
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));

    // The API ends a broadcast that is silent for 45 seconds, so 45 seconds of the broadcast may wait.
    for (let part = 0; part < 45; part += 1) {
      studio.recorder().emit();
    }

    expect(studio.recorders).toHaveLength(1);
    expect(studio.backlogs[studio.backlogs.length - 1]).toBe(45);

    studio.recorder().emit();

    await vi.waitFor(() => expect(studio.recorders).toHaveLength(2));
    expect(studio.api.start).toHaveBeenLastCalledWith('broadcast-1', 'session-1', false);
    expect(studio.backlogs[studio.backlogs.length - 1]).toBe(0);

    first.reject(apiError('network_error', 0));
    studio.recorder().emit(24);

    await vi.waitFor(() => expect(studio.monitors).toHaveLength(1));
    expect(studio.sizes()).toEqual([8, 24]);
    expect(studio.sent()[1]).toEqual(['session-1', 1]);
    expect(studio.broadcaster.onAir).toBe(true);
  });

  it('keeps two minutes of parts when the API does not say how long it waits', async () => {
    const studio = createStudio();
    const first = deferred<LiveMonitor>();

    studio.api.sendPart.mockReturnValueOnce(first.promise);
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));

    for (let part = 0; part < 120; part += 1) {
      studio.recorder().emit();
    }

    expect(studio.recorders).toHaveLength(1);

    studio.recorder().emit();

    await vi.waitFor(() => expect(studio.recorders).toHaveLength(2));
    first.reject(apiError('network_error', 0));
  });

  it('counts what waits by the time it took to record: a browser that hands over a part every two seconds', async () => {
    const studio = createStudio({ ingestTimeoutSeconds: 60 });
    const first = deferred<LiveMonitor>();
    let clock = 1_700_000_000_000;
    const now = vi.spyOn(Date, 'now').mockImplementation(() => clock);

    try {
      studio.api.sendPart.mockReturnValueOnce(first.promise);
      await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));

      // Chrome cuts the recording at key frames: every part holds two seconds, however often it was asked for one.
      for (let part = 0; part < 30; part += 1) {
        clock += 2000;
        studio.recorder().emit();
      }

      // Thirty parts are a minute of broadcast, which is what the API would still take.
      expect(studio.recorders).toHaveLength(1);
      expect(studio.backlogs[studio.backlogs.length - 1]).toBe(60);
      expect(studio.backlogs.slice(0, 3)).toEqual([2, 4, 6]);

      clock += 2000;
      studio.recorder().emit();

      await vi.waitFor(() => expect(studio.recorders).toHaveLength(2));
      expect(studio.backlogs[studio.backlogs.length - 1]).toBe(0);

      // A part that comes sooner than asked for still counts as the second it was asked to hold.
      clock += 100;
      studio.recorder().emit();
      expect(studio.backlogs[studio.backlogs.length - 1]).toBe(1);
    } finally {
      now.mockRestore();
      first.reject(apiError('network_error', 0));
    }
  });

  it('keeps trying a part that could not be sent and says that it is reconnecting', async () => {
    const studio = createStudio();

    studio.api.sendPart.mockRejectedValueOnce(apiError('network_error', 0)).mockRejectedValueOnce(apiError('server_error', 503));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emit();
    studio.recorder().emit();

    await vi.waitFor(() => expect(studio.monitors).toHaveLength(2));

    expect(studio.sent()).toEqual([['session-1', 1], ['session-1', 1], ['session-1', 1], ['session-1', 2]]);
    expect(studio.phases.map(([phase]) => phase)).toEqual(['starting', 'live', 'reconnecting', 'live']);
    expect(studio.api.start).toHaveBeenCalledTimes(1);
  });

  it('starts the stream afresh when the server has lost track of it', async () => {
    const studio = createStudio();

    studio.api.sendPart.mockRejectedValueOnce(apiError('live_restart_required'));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emit();

    await vi.waitFor(() => expect(studio.recorders).toHaveLength(2));

    expect(studio.api.start).toHaveBeenLastCalledWith('broadcast-1', 'session-1', false);
    expect(studio.recorders[0]?.state).toBe('inactive');

    studio.recorder().emit();

    await vi.waitFor(() => expect(studio.monitors).toHaveLength(1));
    // The new recording numbers its parts from one again.
    expect(studio.sent()).toEqual([['session-1', 1], ['session-1', 1]]);
    expect(studio.phases.map(([phase]) => phase)).toEqual(['starting', 'live', 'reconnecting', 'live']);
  });

  it('continues the same recording in a new session after the server was restarted, and loses nothing that waited', async () => {
    const studio = createStudio();

    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emitStart(10);
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(1));

    // The server comes back without any memory of the session. Two more parts are recorded while the studio finds out.
    const answer = deferred<LiveSession>();

    studio.api.sendPart.mockRejectedValueOnce(apiError('live_restart_required'));
    studio.api.start.mockReturnValueOnce(answer.promise);
    studio.recorder().emit(8);

    await vi.waitFor(() => expect(studio.api.start).toHaveBeenCalledTimes(2));
    studio.recorder().emit(16);
    studio.recorder().emit(32);
    answer.resolve(session('session-2'));

    await vi.waitFor(() => expect(studio.monitors).toHaveLength(2));

    // One recorder throughout: the recording was not started afresh. The first request of the new session carries
    // the header of the recording (40 bytes) and, behind it, the three parts that waited, in order.
    expect(studio.recorders).toHaveLength(1);
    expect(studio.recorder().state).toBe('recording');
    expect(studio.api.start).toHaveBeenLastCalledWith('broadcast-1', 'session-1', false);
    expect(studio.sent()).toEqual([['session-1', 1], ['session-1', 2], ['session-2', 1]]);
    expect(studio.sizes()).toEqual([50, 8, 40 + 8 + 16 + 32]);
    expect(studio.phases.map(([phase]) => phase)).toEqual(['starting', 'live', 'reconnecting', 'live']);

    // From here on the parts travel alone again, without the header.
    studio.recorder().emit(8);
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(3));
    expect(studio.sent()[3]).toEqual(['session-2', 2]);
    expect(studio.sizes()[3]).toBe(8);
  });

  it('starts a new recording when the server cannot follow the continued one either', async () => {
    const studio = createStudio();

    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emitStart(10);
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(1));

    studio.api.sendPart.mockRejectedValueOnce(apiError('live_restart_required')).mockRejectedValueOnce(apiError('live_restart_required'));
    studio.recorder().emit(8);

    await vi.waitFor(() => expect(studio.recorders).toHaveLength(2));
    expect(studio.api.start).toHaveBeenCalledTimes(3);
    expect(studio.sizes()).toEqual([50, 8, 48]);

    studio.recorder().emitStart(10);
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(2));
    expect(studio.broadcaster.onAir).toBe(true);
  });

  it('finds the header at the start of a recording and nothing in data that is not one', async () => {
    const header = await readRecordingHeader(new Blob([recordingHeader(), new Uint8Array(500)], { type: 'video/mp4' }));

    expect(header?.size).toBe(40);
    expect(header?.type).toBe('video/mp4');
    expect(await readRecordingHeader(new Blob([new Uint8Array(64)]))).toBeNull();
    expect(await readRecordingHeader(new Blob([recordingHeader().slice(0, 30)]))).toBeNull();
    expect(await readRecordingHeader(new Blob([new Uint8Array([0, 0, 0, 16, 109, 111, 111, 118, 0, 0, 0, 0, 0, 0, 0, 0])]))).toBeNull();
    expect(await readRecordingHeader(new Blob([]))).toBeNull();
  });

  it('restarts as well when the server cannot read what the recorder produced', async () => {
    const studio = createStudio();

    studio.api.sendPart.mockRejectedValueOnce(apiError('validation_error', 400, { content: ['stream_unreadable'] }));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emit();

    await vi.waitFor(() => expect(studio.recorders).toHaveLength(2));
    expect(studio.broadcaster.onAir).toBe(true);
  });

  it('gives up restarting when the server never accepts a part', async () => {
    const studio = createStudio();

    studio.api.sendPart.mockRejectedValue(apiError('validation_error', 400, { content: ['stream_unreadable'] }));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));

    for (let round = 0; round < 6 && studio.broadcaster.onAir; round += 1) {
      const recorders = studio.recorders.length;

      studio.recorder().emit();
      await vi.waitFor(() => expect(studio.recorders.length > recorders || !studio.broadcaster.onAir).toBe(true));
    }

    expect(studio.broadcaster.onAir).toBe(false);
    expect(studio.phases[studio.phases.length - 1]).toEqual(['failed', 'unsupported']);
  });

  it.each<[string, BroadcastPhase, BroadcastFailure]>([
    ['live_session_replaced', 'failed', 'replaced'],
    ['live_ended', 'ended', 'ended'],
    ['live_external_source', 'failed', 'external'],
    ['forbidden', 'failed', 'connection'],
  ])('stops sending when the API answers %s', async (code, phase, failure) => {
    const studio = createStudio();

    studio.api.sendPart.mockRejectedValueOnce(apiError(code, code === 'forbidden' ? 403 : 409));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emit();
    studio.recorder().emit();

    await vi.waitFor(() => expect(studio.phases[studio.phases.length - 1]).toEqual([phase, failure]));

    expect(studio.recorder().state).toBe('inactive');
    expect(studio.api.sendPart).toHaveBeenCalledTimes(1);
    expect(studio.broadcaster.onAir).toBe(false);
  });

  it('does not take a broadcast away from another window unless it is told to', async () => {
    const studio = createStudio();
    const stream = fakeStream('video', 'audio');

    studio.api.start.mockRejectedValueOnce(apiError('live_in_progress'));
    await studio.broadcaster.start(stream, findQuality('standard'));

    expect(studio.phases[studio.phases.length - 1]).toEqual(['idle', 'inProgress']);
    expect(studio.recorders).toHaveLength(0);

    await studio.broadcaster.start(stream, findQuality('standard'), true);

    expect(studio.api.start).toHaveBeenLastCalledWith('broadcast-1', null, true);
    expect(studio.broadcaster.onAir).toBe(true);
  });

  it('cannot start in a browser that records no usable format', async () => {
    const studio = createStudio();

    vi.stubGlobal('MediaRecorder', { isTypeSupported: () => false });
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));

    expect(studio.phases[studio.phases.length - 1]).toEqual(['failed', 'unsupported']);
    expect(studio.recorders).toHaveLength(0);
  });

  it('changes the camera on air: nothing is recorded during the change, then the stream starts afresh', async () => {
    const studio = createStudio();
    const first = fakeStream('video', 'audio');
    const second = fakeStream('video', 'audio');

    await studio.broadcaster.start(first, findQuality('standard'));
    studio.recorder().emit();
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(1));

    let recordingDuringChange: string | undefined;

    await studio.broadcaster.switchStream(async () => {
      recordingDuringChange = studio.recorders[0]?.state;

      return { stream: second, quality: findQuality('low') };
    });

    expect(recordingDuringChange).toBe('inactive');
    expect(studio.recorders).toHaveLength(2);
    expect(studio.recorder().stream).toBe(second);
    expect(studio.recorder().options.videoBitsPerSecond).toBe(800_000);
    expect(studio.api.start).toHaveBeenLastCalledWith('broadcast-1', 'session-1', false);

    studio.recorder().emit();
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(2));
    expect(studio.phases.map(([phase]) => phase)).toEqual(['starting', 'live', 'reconnecting', 'live']);
    // The page was told of each of the two recordings the moment it began, and only one ran at a time.
    expect(studio.recordings).toEqual([1, 1]);
  });

  it('tells the page of every new recording, and of none while a session is only continued', async () => {
    const studio = createStudio();

    expect(studio.recordings).toEqual([]);

    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    expect(studio.recordings).toEqual([1]);

    // The server was restarted: the same recording goes on in a new session.
    studio.recorder().emitStart(10);
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(1));
    studio.api.sendPart.mockRejectedValueOnce(apiError('live_restart_required'));
    studio.recorder().emit();
    await vi.waitFor(() => expect(studio.monitors).toHaveLength(2));
    expect(studio.recorders).toHaveLength(1);
    expect(studio.recordings).toEqual([1]);

    // The server cannot read the stream: a new recording begins.
    studio.api.sendPart.mockRejectedValueOnce(apiError('validation_failed', 400, { content: ['stream_unreadable'] }));
    studio.recorder().emit();
    await vi.waitFor(() => expect(studio.recorders).toHaveLength(2));
    expect(studio.recordings).toEqual([1, 1]);
  });

  it('only remembers new devices while it is off air', async () => {
    const studio = createStudio();
    const stream = fakeStream('video', 'audio');

    await studio.broadcaster.switchStream(async () => ({ stream, quality: findQuality('high') }));

    expect(studio.api.start).not.toHaveBeenCalled();
    expect(studio.recorders).toHaveLength(0);
    expect(studio.phases).toEqual([]);
  });

  it('waits for devices when the change left none running, and continues with the next ones', async () => {
    const studio = createStudio();
    const unplugged = fakeStream('video', 'audio');

    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    unplugged.tracks.forEach((track) => {
      track.readyState = 'ended';
    });

    await studio.broadcaster.switchStream(async () => ({ stream: unplugged, quality: findQuality('standard') }));

    expect(studio.recorders).toHaveLength(1);
    expect(studio.api.start).toHaveBeenCalledTimes(1);
    expect(studio.phases[studio.phases.length - 1]).toEqual(['reconnecting', null]);

    await studio.broadcaster.switchStream(async () => ({ stream: fakeStream('video', 'audio'), quality: findQuality('standard') }));

    expect(studio.recorders).toHaveLength(2);
    studio.recorder().emit();
    await vi.waitFor(() => expect(studio.phases[studio.phases.length - 1]).toEqual(['live', null]));
  });

  it('keeps the broadcast waiting when the new devices cannot be opened', async () => {
    const studio = createStudio();
    const stream = fakeStream('video', 'audio');

    await studio.broadcaster.start(stream, findQuality('standard'));

    await expect(
      studio.broadcaster.switchStream(async () => {
        // The devices in use were released before the new ones were asked for.
        stream.tracks.forEach((track) => {
          track.readyState = 'ended';
        });

        throw new DOMException('Device in use', 'NotReadableError');
      }),
    ).rejects.toThrow('Device in use');

    expect(studio.broadcaster.onAir).toBe(true);
    expect(studio.recorders).toHaveLength(1);
    expect(studio.phases[studio.phases.length - 1]).toEqual(['reconnecting', null]);
  });

  it('sends what was recorded last and then ends the broadcast', async () => {
    const studio = createStudio();

    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emit();
    studio.recorder().emit();
    await studio.broadcaster.stop();

    expect(studio.sent()).toEqual([['session-1', 1], ['session-1', 2]]);
    expect(studio.api.stop).toHaveBeenCalledWith('broadcast-1');
    expect(studio.recorder().state).toBe('inactive');
    expect(studio.phases.map(([phase]) => phase)).toEqual(['starting', 'live', 'stopping', 'ended']);
    expect(studio.broadcaster.onAir).toBe(false);
  });

  it('ends a broadcast that had fallen behind only after what waited got through', async () => {
    const studio = createStudio();
    const first = deferred<LiveMonitor>();

    // Every request takes 120 ms: the four requests take longer together than the 300 ms the end waits without
    // progress, but each of them is progress.
    studio.api.sendPart.mockReturnValueOnce(first.promise).mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(monitor), 120)));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));

    for (let part = 0; part < 20; part += 1) {
      studio.recorder().emit();
    }

    const stopped = studio.broadcaster.stop();

    setTimeout(() => first.resolve(monitor), 120);
    await stopped;

    expect(studio.sizes()).toEqual([8, 64, 64, 24]);
    expect(studio.api.stop).toHaveBeenCalledTimes(1);
    expect(studio.api.sendPart.mock.invocationCallOrder[3]).toBeLessThan(studio.api.stop.mock.invocationCallOrder[0] as number);
    expect(studio.phases[studio.phases.length - 1]).toEqual(['ended', null]);
  });

  it('does not wait for ever to end a broadcast whose parts no longer get through', async () => {
    const studio = createStudio();

    studio.api.sendPart.mockRejectedValue(apiError('network_error', 0));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.recorder().emit();
    studio.recorder().emit();

    const started = Date.now();

    await studio.broadcaster.stop();

    expect(Date.now() - started).toBeLessThan(2000);
    expect(studio.api.stop).toHaveBeenCalledTimes(1);
    expect(studio.phases[studio.phases.length - 1]).toEqual(['ended', null]);
  });

  it('reports a lost connection when the end cannot be told to the API', async () => {
    const studio = createStudio();

    studio.api.stop.mockRejectedValue(apiError('network_error', 0));
    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    await studio.broadcaster.stop();

    expect(studio.api.stop).toHaveBeenCalledTimes(3);
    expect(studio.phases[studio.phases.length - 1]).toEqual(['failed', 'connection']);
  });

  it('lets go of everything when the page is left, without ending the broadcast', async () => {
    const studio = createStudio();

    await studio.broadcaster.start(fakeStream('video', 'audio'), findQuality('standard'));
    studio.broadcaster.dispose();
    studio.recorder().emit();

    expect(studio.recorder().state).toBe('inactive');
    expect(studio.api.stop).not.toHaveBeenCalled();
    expect(studio.api.sendPart).not.toHaveBeenCalled();
  });
});
