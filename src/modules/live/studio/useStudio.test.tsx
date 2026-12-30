import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { adminLiveService } from '../services/liveService';
import type { LiveMonitor, LiveSession } from '../types/live.types';
import { useStudio } from './useStudio';

const monitor: LiveMonitor = {
  status: 'Live',
  hasSignal: true,
  viewers: 1,
  peakViewers: 1,
  segments: 1,
  streamedSeconds: 2,
  receivedBytes: 100,
  startedAt: '2026-12-30T10:00:00Z',
  lastReceivedAt: '2026-12-30T10:00:02Z',
};

/** A camera or microphone as the browser hands it out, with a picture size that the test can change behind the page's back. */
function fakeTrack(kind: 'video' | 'audio', settings: MediaTrackSettings) {
  const track = {
    kind,
    readyState: 'live' as 'live' | 'ended',
    enabled: true,
    settings,
    getSettings: () => track.settings,
    applyConstraints: vi.fn(async (constraints: MediaTrackConstraints) => {
      const width = (constraints.width as ConstrainULongRange | undefined)?.ideal;
      const height = (constraints.height as ConstrainULongRange | undefined)?.ideal;

      if (width && height) {
        track.settings = { ...track.settings, width, height };
      }
    }),
    addEventListener: vi.fn(),
    stop: vi.fn(() => {
      track.readyState = 'ended';
    }),
  };

  return track;
}

function fakeStream() {
  const camera = fakeTrack('video', { deviceId: 'cam-1', width: 1280, height: 720 });
  const microphone = fakeTrack('audio', { deviceId: 'mic-1' });
  const tracks = [camera, microphone];
  const stream = {
    getTracks: () => tracks,
    getVideoTracks: () => [camera],
    getAudioTracks: () => [microphone],
  } as unknown as MediaStream;

  return { stream, camera, microphone };
}

class FakeRecorder {
  static instances: FakeRecorder[] = [];
  static supports: (type: string) => boolean = (type) => type.includes('opus') || type === 'video/mp4';

  static isTypeSupported(type: string): boolean {
    return FakeRecorder.supports(type);
  }

  state: 'inactive' | 'recording' = 'inactive';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(readonly stream: MediaStream) {
    FakeRecorder.instances.push(this);
  }

  start(): void {
    this.state = 'recording';
  }

  stop(): void {
    this.state = 'inactive';
  }

  addEventListener(_type: string, listener: () => void): void {
    listener();
  }

  emit(): void {
    this.ondataavailable?.({ data: new Blob([new Uint8Array(8)]) });
  }
}

/** The preview of the studio page: a video element whose picture size the test decides, as the pictures of a camera do. */
function fakePreview(width: number, height: number) {
  const video = document.createElement('video');
  const size = { width, height };

  Object.defineProperty(video, 'videoWidth', { configurable: true, get: () => size.width });
  Object.defineProperty(video, 'videoHeight', { configurable: true, get: () => size.height });

  return {
    video,
    /** A picture of another size arrives: the browser tells the page with a `resize` event. */
    show(nextWidth: number, nextHeight: number): void {
      size.width = nextWidth;
      size.height = nextHeight;
      video.dispatchEvent(new Event('resize'));
    },
  };
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

describe('studio on the device that broadcasts', () => {
  let devices: ReturnType<typeof fakeStream>;
  let visibility: DocumentVisibilityState;
  let locks: Array<{ released: boolean; release: ReturnType<typeof vi.fn> }>;
  let requestLock: ReturnType<typeof vi.fn>;
  let start: ReturnType<typeof vi.spyOn>;
  let sendPart: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    devices = fakeStream();
    visibility = 'visible';
    locks = [];
    FakeRecorder.instances = [];
    FakeRecorder.supports = (type) => type.includes('opus') || type === 'video/mp4';
    requestLock = vi.fn(async () => {
      const lock = {
        released: false,
        release: vi.fn(async () => {
          lock.released = true;
        }),
      };

      locks.push(lock);

      return lock;
    });

    vi.stubGlobal('MediaRecorder', FakeRecorder);
    Object.defineProperty(window.navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn(async () => devices.stream), enumerateDevices: vi.fn(async () => []) },
    });
    Object.defineProperty(window.navigator, 'wakeLock', { configurable: true, value: { request: requestLock } });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });

    let sessions = 0;

    start = vi.spyOn(adminLiveService, 'start').mockImplementation(async (_id: string, sessionId: string | null): Promise<LiveSession> => {
      sessions += 1;

      return { sessionId: sessionId ?? `session-${sessions}`, maxFragmentBytes: 1024, startedAt: '2026-12-30T10:00:00Z', isRecorded: true, ingestTimeoutSeconds: 120 };
    });
    sendPart = vi.spyOn(adminLiveService, 'sendPart').mockResolvedValue(monitor);
    vi.spyOn(adminLiveService, 'stop').mockResolvedValue(undefined as never);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window.navigator, 'mediaDevices');
    Reflect.deleteProperty(window.navigator, 'wakeLock');
    Reflect.deleteProperty(document, 'visibilityState');
  });

  async function onAir(preview?: HTMLVideoElement) {
    const hook = renderHook(() => useStudio('b1'), { wrapper });

    if (preview) {
      act(() => hook.result.current.watchPreview(preview));
    }

    await act(async () => {
      await hook.result.current.enable();
    });
    await act(async () => {
      await hook.result.current.goLive();
    });
    await waitFor(() => expect(hook.result.current.phase).toBe('live'));

    return hook;
  }

  function show(state: DocumentVisibilityState): void {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  }

  it('keeps the screen awake on air and asks again when the page comes back from the background', async () => {
    const { result, unmount } = await onAir();

    await waitFor(() => expect(locks).toHaveLength(1));
    expect(requestLock).toHaveBeenCalledWith('screen');

    // Another app, or the locked screen: the browser lets go of the lock by itself.
    (locks[0] as { released: boolean }).released = true;
    act(() => show('hidden'));
    expect(requestLock).toHaveBeenCalledTimes(1);

    act(() => show('visible'));
    await waitFor(() => expect(locks).toHaveLength(2));

    // Back again while the lock is still held: nothing to ask for.
    act(() => show('visible'));
    await Promise.resolve();
    expect(requestLock).toHaveBeenCalledTimes(2);

    await act(async () => {
      await result.current.stop();
    });
    await waitFor(() => expect(locks[1]?.release).toHaveBeenCalled());

    act(() => show('visible'));
    expect(requestLock).toHaveBeenCalledTimes(2);
    unmount();
  });

  it('does not ask for the screen before the broadcast is on air', async () => {
    const { result } = renderHook(() => useStudio('b1'), { wrapper });

    await act(async () => {
      await result.current.enable();
    });

    expect(result.current.stream).toBe(devices.stream);
    expect(requestLock).not.toHaveBeenCalled();
  });

  it('starts the stream afresh when the camera changes the size of its picture by itself, as a turned phone does', async () => {
    await onAir();

    expect(start).toHaveBeenCalledTimes(1);
    expect(FakeRecorder.instances).toHaveLength(1);

    // Nothing changes: the recording goes on.
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(FakeRecorder.instances).toHaveLength(1);

    devices.camera.settings = { ...devices.camera.settings, width: 720, height: 1280 };

    await waitFor(() => expect(FakeRecorder.instances).toHaveLength(2), { timeout: 4000 });
    expect(start).toHaveBeenLastCalledWith('b1', 'session-1', false);
    expect(FakeRecorder.instances[0]?.state).toBe('inactive');
    expect(FakeRecorder.instances[1]?.stream).toBe(devices.stream);

    // Once for the change, not again for the same picture.
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(FakeRecorder.instances).toHaveLength(2);
  });

  it('starts afresh the moment the preview shows a picture of another size, without waiting for the next look', async () => {
    const preview = fakePreview(1280, 720);

    await onAir(preview.video);
    expect(FakeRecorder.instances).toHaveLength(1);

    act(() => preview.show(720, 1280));

    await waitFor(() => expect(FakeRecorder.instances).toHaveLength(2), { timeout: 400 });
    expect(FakeRecorder.instances[0]?.state).toBe('inactive');
    expect(start).toHaveBeenLastCalledWith('b1', 'session-1', false);

    // The same picture again, and the regular look at it, change nothing.
    act(() => preview.show(720, 1280));
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(FakeRecorder.instances).toHaveLength(2);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('goes by the pictures that are shown, not by what the camera says about itself', async () => {
    const preview = fakePreview(1280, 720);

    await onAir(preview.video);

    // A camera that reports another size while its pictures stay as they were: the recording is sound and goes on.
    devices.camera.settings = { ...devices.camera.settings, width: 640, height: 360 };

    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(FakeRecorder.instances).toHaveLength(1);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('ties every recording to the picture it begins with, so a phone turned back during a restart is not missed', async () => {
    const preview = fakePreview(1280, 720);
    const { result } = await onAir(preview.video);
    let open: (session: LiveSession) => void = () => undefined;
    const session: LiveSession = { sessionId: 'session-1', maxFragmentBytes: 1024, startedAt: '2026-12-30T10:00:00Z', isRecorded: true, ingestTimeoutSeconds: 120 };

    // The API takes its time with the new part of the broadcast.
    start.mockImplementationOnce(
      () =>
        new Promise<LiveSession>((resolve) => {
          open = resolve;
        }),
    );

    act(() => preview.show(720, 1280));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2));
    expect(result.current.phase).toBe('reconnecting');

    // Turned back before the new recording began.
    act(() => preview.show(1280, 720));

    await act(async () => {
      open(session);
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    // One new recording for the two turns, begun with the picture as it is now.
    await waitFor(() => expect(FakeRecorder.instances).toHaveLength(2));
    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(FakeRecorder.instances).toHaveLength(2);

    act(() => preview.show(720, 1280));
    await waitFor(() => expect(FakeRecorder.instances).toHaveLength(3), { timeout: 400 });
  });

  it('follows the camera again once the page no longer shows a preview', async () => {
    const preview = fakePreview(1280, 720);
    const { result } = await onAir(preview.video);

    act(() => result.current.watchPreview(null));
    act(() => preview.show(720, 1280));

    await new Promise((resolve) => setTimeout(resolve, 1300));
    expect(FakeRecorder.instances).toHaveLength(1);

    devices.camera.settings = { ...devices.camera.settings, width: 720, height: 1280 };
    await waitFor(() => expect(FakeRecorder.instances).toHaveLength(2), { timeout: 4000 });
  });

  it('restarts once, not twice, when the quality is changed from the page', async () => {
    const { result } = await onAir();

    await act(async () => {
      result.current.choose({ qualityId: 'low' });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    await waitFor(() => expect(FakeRecorder.instances).toHaveLength(2));
    expect(devices.camera.applyConstraints).toHaveBeenCalledTimes(1);
    expect(devices.camera.settings.height).toBe(360);

    await new Promise((resolve) => setTimeout(resolve, 1400));
    expect(FakeRecorder.instances).toHaveLength(2);
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('says how many seconds of the broadcast wait while the API does not answer', async () => {
    let answer: (value: LiveMonitor) => void = () => undefined;

    sendPart.mockImplementationOnce(
      () =>
        new Promise<LiveMonitor>((resolve) => {
          answer = resolve;
        }),
    );

    const { result } = await onAir();

    expect(result.current.backlogSeconds).toBe(0);

    act(() => {
      for (let part = 0; part < 7; part += 1) {
        FakeRecorder.instances[0]?.emit();
      }
    });

    await waitFor(() => expect(result.current.backlogSeconds).toBe(7));

    await act(async () => {
      answer(monitor);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    await waitFor(() => expect(result.current.backlogSeconds).toBe(0));
    expect(sendPart).toHaveBeenCalledTimes(2);
  });

  it('knows when this browser sends Opus sound, which older iPhones cannot play', async () => {
    const opus = renderHook(() => useStudio('b1'), { wrapper });

    expect(opus.result.current.sendsOpusSound).toBe(false);

    await act(async () => {
      await opus.result.current.enable();
    });

    expect(opus.result.current.sendsOpusSound).toBe(true);
    opus.unmount();

    FakeRecorder.supports = () => true;
    devices = fakeStream();

    const aac = renderHook(() => useStudio('b1'), { wrapper });

    await act(async () => {
      await aac.result.current.enable();
    });

    expect(aac.result.current.sendsOpusSound).toBe(false);
  });
});
