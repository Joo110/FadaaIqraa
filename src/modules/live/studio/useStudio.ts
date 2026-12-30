import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { LIVE_INVALIDATIONS } from '../hooks/useAdminLive';
import type { LiveMonitor } from '../types/live.types';
import { Broadcaster, findQuality, isStudioSupported, pickRecordingFormat } from './broadcaster';
import type { BroadcastFailure, BroadcastPhase, StudioQualityId } from './broadcaster';

export interface StudioDevice {
  id: string;
  label: string;
}

/**
 * Whether the page may use the camera and the microphone: not asked yet, being asked, allowed, refused by the person
 * or the browser, no device found, or the device is held by another application.
 */
export type DeviceAccess = 'unknown' | 'asking' | 'granted' | 'denied' | 'missing' | 'busy';

/** Why this browser or this page cannot broadcast at all. */
export type StudioSupport = 'ok' | 'unsupported' | 'insecure';

function studioSupport(): StudioSupport {
  // Browsers hand out the camera to pages on https (and on the developer's own machine) only.
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    return 'insecure';
  }

  return isStudioSupported() ? 'ok' : 'unsupported';
}

function accessFor(error: unknown): DeviceAccess {
  const name = error instanceof DOMException ? error.name : '';

  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'denied';
  }

  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'busy';
  }

  return 'missing';
}

interface Choice {
  cameraId: string;
  microphoneId: string;
  qualityId: StudioQualityId;
}

/** The picture a camera is asked for in a quality. The camera answers with the nearest it can do. */
function pictureOf(choice: Choice): MediaTrackConstraints {
  const quality = findQuality(choice.qualityId);

  return { width: { ideal: quality.width }, height: { ideal: quality.height }, frameRate: { ideal: quality.frameRate } };
}

/** Asks for the chosen camera and microphone. A device without one of the two still gets the other. */
async function openDevices(choice: Choice): Promise<MediaStream> {
  const video: MediaTrackConstraints = { deviceId: choice.cameraId ? { exact: choice.cameraId } : undefined, ...pictureOf(choice) };
  const audio: MediaTrackConstraints = { deviceId: choice.microphoneId ? { exact: choice.microphoneId } : undefined, echoCancellation: true, noiseSuppression: true };

  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio });
  } catch (error) {
    if (accessFor(error) !== 'missing') {
      throw error;
    }
  }

  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: false });
  } catch (error) {
    if (accessFor(error) !== 'missing') {
      throw error;
    }
  }

  return navigator.mediaDevices.getUserMedia({ video: false, audio });
}

function stopTracks(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

function isRunning(stream: MediaStream | null): stream is MediaStream {
  return stream !== null && stream.getTracks().some((track) => track.readyState === 'live');
}

/** The size of the picture a camera delivers right now, or `null` while it is not known. */
function pictureSize(stream: MediaStream | null): string | null {
  const settings = stream?.getVideoTracks()[0]?.getSettings();

  return settings?.width && settings.height ? `${settings.width}x${settings.height}` : null;
}

/** How often the picture of the camera is looked at while the broadcast is on air, besides when the preview reports a change. */
const PICTURE_CHECK_MS = 1000;

/**
 * Brings the devices in line with a new choice and answers with the stream that runs afterwards, and with the choice
 * it really belongs to.
 *
 * A camera that is opened a second time while it runs keeps the picture size it has, and what is recorded from it
 * keeps that size too, whatever was asked for. So a new quality is asked of the running camera itself, and other
 * devices are opened only after the ones in use were released (many phones cannot run two cameras at once anyway).
 * When the new choice cannot be opened, the devices that worked take over again.
 */
async function switchDevices(current: MediaStream | null, used: Choice | null, next: Choice): Promise<{ stream: MediaStream; choice: Choice }> {
  const camera = current?.getVideoTracks()[0];

  if (current && used && camera?.readyState === 'live' && used.cameraId === next.cameraId && used.microphoneId === next.microphoneId) {
    try {
      await camera.applyConstraints(pictureOf(next));

      return { stream: current, choice: next };
    } catch {
      // A camera that refuses is opened afresh.
    }
  }

  stopTracks(current);

  try {
    return { stream: await openDevices(next), choice: next };
  } catch (error) {
    if (!used) {
      throw error;
    }

    return { stream: await openDevices(used), choice: used };
  }
}

/**
 * Everything the studio page needs: the camera and microphone of this device, the choice between them, and the
 * broadcast itself. The page only draws what this hook reports.
 */
export function useStudio(broadcastId: string) {
  const queryClient = useQueryClient();
  const [support] = useState<StudioSupport>(studioSupport);
  const [access, setAccess] = useState<DeviceAccess>('unknown');
  const [cameras, setCameras] = useState<StudioDevice[]>([]);
  const [microphones, setMicrophones] = useState<StudioDevice[]>([]);
  const [choice, setChoice] = useState<Choice>({ cameraId: '', microphoneId: '', qualityId: 'standard' });
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(true);
  const [microphoneOn, setMicrophoneOn] = useState(true);
  const [phase, setPhase] = useState<BroadcastPhase>('idle');
  const [failure, setFailure] = useState<BroadcastFailure | null>(null);
  const [monitor, setMonitor] = useState<LiveMonitor | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [backlogSeconds, setBacklogSeconds] = useState(0);
  const streamRef = useRef<MediaStream | null>(null);
  const choiceRef = useRef(choice);
  const switches = useRef({ camera: true, microphone: true });
  const broadcaster = useRef<Broadcaster | null>(null);
  /** The choice the running devices were opened with: what the selects show after the browser named the devices. */
  const usedRef = useRef<Choice | null>(null);
  const openRef = useRef<(() => Promise<void>) | null>(null);
  const pending = useRef<Promise<void>>(Promise.resolve());
  /** The picture size the running recording was started with, and whether the devices are being changed right now. */
  const pictureRef = useRef<string | null>(null);
  const changing = useRef(0);
  const previewRef = useRef<HTMLVideoElement | null>(null);

  /**
   * The size of the picture as it is right now. The preview knows it from the pictures it really shows, which is what
   * the recorder receives as well; before the preview has shown one, the camera is asked what it delivers.
   */
  const shownPicture = useCallback((): string | null => {
    const preview = previewRef.current;

    return preview && preview.videoWidth > 0 && preview.videoHeight > 0 ? `${preview.videoWidth}x${preview.videoHeight}` : pictureSize(streamRef.current);
  }, []);

  const refresh = useCallback(() => {
    LIVE_INVALIDATIONS.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
  }, [queryClient]);

  // One broadcaster for the life of the page. It keeps sending while the page re-renders.
  useEffect(() => {
    const created = new Broadcaster({
      broadcastId,
      onPhase: (next, reason) => {
        setPhase(next);
        setFailure(reason);

        // The lists and the public pages follow what happened: on air, ended, taken over.
        if (next === 'live' || next === 'ended' || next === 'failed') {
          refresh();
        }
      },
      onMonitor: setMonitor,
      onSession: (session) => setStartedAt(session.startedAt),
      onBacklog: setBacklogSeconds,
      // Every recording is tied to the picture it began with: see the check of the picture further down.
      onRecording: () => {
        pictureRef.current = shownPicture();
      },
    });

    broadcaster.current = created;

    return () => {
      created.dispose();
      broadcaster.current = null;
      stopTracks(streamRef.current);
      streamRef.current = null;
    };
  }, [broadcastId, refresh, shownPicture]);

  const listDevices = useCallback(async (current: MediaStream) => {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const listed = (kind: MediaDeviceKind) =>
      devices
        .filter((device) => device.kind === kind && device.deviceId)
        .map((device, index) => ({ id: device.deviceId, label: device.label || `${index + 1}` }));

    setCameras(listed('videoinput'));
    setMicrophones(listed('audioinput'));

    const usedCamera = current.getVideoTracks()[0]?.getSettings().deviceId ?? '';
    const usedMicrophone = current.getAudioTracks()[0]?.getSettings().deviceId ?? '';

    const named = { ...choiceRef.current, cameraId: usedCamera || choiceRef.current.cameraId, microphoneId: usedMicrophone || choiceRef.current.microphoneId };

    choiceRef.current = named;
    setChoice(named);
  }, []);

  /**
   * Opens the devices of the current choice, shows them and, on air, sends them. Changes that follow each other
   * quickly run one after the other, and each works with the choice that is current when its turn comes.
   */
  const open = useCallback(() => {
    const run = async () => {
      const wanted = choiceRef.current;

      setAccess((current) => (current === 'granted' ? current : 'asking'));

      const change = async () => {
        const previous = streamRef.current;
        const { stream: opened, choice: applied } = await switchDevices(previous, usedRef.current, wanted);

        opened.getVideoTracks().forEach((track) => {
          track.enabled = switches.current.camera;
        });
        opened.getAudioTracks().forEach((track) => {
          track.enabled = switches.current.microphone;
        });

        if (opened !== previous) {
          // A camera that is unplugged or taken by another application ends its track: the default devices take over.
          opened.getTracks().forEach((track) => {
            track.addEventListener('ended', () => {
              if (streamRef.current === opened) {
                choiceRef.current = { ...choiceRef.current, cameraId: '', microphoneId: '' };
                void openRef.current?.();
              }
            });
          });
        }

        streamRef.current = opened;
        choiceRef.current = applied;
        setChoice(applied);
        setStream(opened);
        setAccess('granted');
        await listDevices(opened);
        usedRef.current = choiceRef.current;

        return { stream: opened, quality: findQuality(applied.qualityId) };
      };

      changing.current += 1;

      try {
        if (broadcaster.current) {
          await broadcaster.current.switchStream(change);
        } else {
          await change();
        }
      } catch (error) {
        // Nothing runs any more: the page says why and offers to try again.
        if (!isRunning(streamRef.current)) {
          streamRef.current = null;
          usedRef.current = null;
          setStream(null);
          setAccess(accessFor(error));
        }
      } finally {
        changing.current -= 1;
      }
    };

    const turn = pending.current.then(run);

    pending.current = turn;

    return turn;
  }, [listDevices]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const enable = open;

  const choose = useCallback(
    (change: Partial<Choice>) => {
      const next = { ...choiceRef.current, ...change };

      choiceRef.current = next;
      setChoice(next);

      if (streamRef.current) {
        void open();
      }
    },
    [open],
  );

  const toggleCamera = useCallback(() => {
    const next = !switches.current.camera;

    switches.current.camera = next;
    streamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = next;
    });
    setCameraOn(next);
  }, []);

  const toggleMicrophone = useCallback(() => {
    const next = !switches.current.microphone;

    switches.current.microphone = next;
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = next;
    });
    setMicrophoneOn(next);
  }, []);

  const goLive = useCallback(async (takeOver = false) => {
    if (streamRef.current) {
      setFailure(null);
      await broadcaster.current?.start(streamRef.current, findQuality(choiceRef.current.qualityId), takeOver);
    }
  }, []);

  const stop = useCallback(async () => {
    await broadcaster.current?.stop();
  }, []);

  const onAir = phase === 'live' || phase === 'reconnecting';

  // The screen of a phone stays awake while it is the camera of a broadcast. The browser lets go of that whenever the
  // page is hidden (another app, a locked screen), so it is asked again each time the page comes back.
  useEffect(() => {
    if (!onAir || !('wakeLock' in navigator)) {
      return;
    }

    let lock: WakeLockSentinel | null = null;
    let asking = false;
    let released = false;

    const keepAwake = () => {
      if (asking || released || (lock !== null && !lock.released) || document.visibilityState !== 'visible') {
        return;
      }

      asking = true;

      void navigator.wakeLock
        .request('screen')
        .then((sentinel) => {
          if (released) {
            void sentinel.release();
          } else {
            lock = sentinel;
          }
        })
        .catch(() => undefined)
        .finally(() => {
          asking = false;
        });
    };

    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);

    return () => {
      released = true;
      document.removeEventListener('visibilitychange', keepAwake);
      void lock?.release();
    };
  }, [onAir]);

  // A phone that is turned, or a camera that an operating system reconfigures, changes the size of the picture while
  // it is being recorded. A recording does not survive that (Chrome says so in its console), so the stream starts
  // afresh with the picture as it is now: viewers see a short break instead of a broken picture until the end.
  // The preview tells at once when its picture changes, so the part that was being recorded is dropped before it is
  // sent; a look every second covers a page without a preview and a browser that does not tell.
  const checkPicture = useCallback(() => {
    const size = shownPicture();
    const current = streamRef.current;

    if (size === null || changing.current > 0 || !broadcaster.current?.onAir || !isRunning(current)) {
      return;
    }

    // A recording that began before its picture was known is tied to the first picture that shows.
    if (pictureRef.current === null) {
      pictureRef.current = size;
      return;
    }

    if (size !== pictureRef.current) {
      // The recording that starts now notes the picture it starts with; until then this size is not acted on twice.
      pictureRef.current = size;
      void broadcaster.current.switchStream(() => Promise.resolve({ stream: current, quality: findQuality(choiceRef.current.qualityId) }));
    }
  }, [shownPicture]);

  /** Given to the preview of the page: the hook then learns of a new picture size the moment it is shown. */
  const watchPreview = useCallback(
    (video: HTMLVideoElement | null) => {
      previewRef.current?.removeEventListener('resize', checkPicture);
      previewRef.current = video;
      video?.addEventListener('resize', checkPicture);
    },
    [checkPicture],
  );

  useEffect(() => {
    if (!onAir) {
      return;
    }

    const timer = window.setInterval(checkPicture, PICTURE_CHECK_MS);

    return () => window.clearInterval(timer);
  }, [onAir, checkPicture]);

  // Closing or reloading the page would cut the broadcast, so the browser asks first.
  useEffect(() => {
    if (!onAir && phase !== 'stopping') {
      return;
    }

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };

    window.addEventListener('beforeunload', warn);

    return () => window.removeEventListener('beforeunload', warn);
  }, [onAir, phase]);

  return {
    support,
    access,
    cameras,
    microphones,
    choice,
    stream,
    hasCamera: (stream?.getVideoTracks().length ?? 0) > 0,
    hasMicrophone: (stream?.getAudioTracks().length ?? 0) > 0,
    /** Whether this browser sends the sound as Opus because it cannot record AAC: older iPhones and iPads stay silent. */
    sendsOpusSound: stream !== null && (stream.getAudioTracks().length ?? 0) > 0 && (pickRecordingFormat(stream.getVideoTracks().length > 0)?.includes('opus') ?? false),
    /** How many seconds of the broadcast wait to be sent: more than a few means that the connection is too slow. */
    backlogSeconds: onAir ? backlogSeconds : 0,
    cameraOn,
    microphoneOn,
    phase,
    failure,
    monitor,
    startedAt,
    onAir,
    enable,
    choose,
    watchPreview,
    toggleCamera,
    toggleMicrophone,
    goLive,
    stop,
  };
}
