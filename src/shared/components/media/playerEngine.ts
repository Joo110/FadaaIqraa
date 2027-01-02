import type Hls from 'hls.js';

/** What the on-demand player can show itself: a stream in sizes it switches between, or one file. */
export interface PlayableSource {
  kind: 'hls' | 'file';
  url: string;
}

/** One size of an adaptive stream. */
export interface EngineLevel {
  index: number;
  height: number;
  bitrate: number;
}

/** One sound track of a stream that carries several (dubbings, commentary). */
export interface EngineAudioTrack {
  index: number;
  label: string;
  language: string;
}

export interface EngineEvents {
  /** The sizes on offer, once the stream is known. A single file has none. */
  onLevels: (levels: EngineLevel[]) => void;
  /** The size that is being played now. */
  onLevelPlaying: (index: number) => void;
  onAudioTracks: (tracks: EngineAudioTrack[], current: number) => void;
  /** Playback cannot go on: every way of recovering was tried. */
  onFatal: () => void;
}

export interface PlayerEngine {
  /** Plays one size only; -1 lets the player choose by the speed of the connection. */
  setLevel: (index: number) => void;
  setAudioTrack: (index: number) => void;
  destroy: () => void;
}

/** How often a stream is asked for again after the network failed, and how long the first wait is. */
const NETWORK_RETRIES = 4;
const NETWORK_RETRY_MS = 1500;
/** How often a picture or sound that could not be decoded is recovered before giving up. */
const MEDIA_RECOVERIES = 2;
/** How often a file, or a stream the browser plays itself, is loaded again after an error. */
const NATIVE_RETRIES = 2;

function playsHlsItself(video: HTMLVideoElement): boolean {
  return video.canPlayType('application/vnd.apple.mpegurl') !== '';
}

function isAppleBrowser(): boolean {
  return typeof navigator !== 'undefined' && navigator.vendor.startsWith('Apple');
}

/**
 * Plays a source in a video element and keeps it playing: a stream through hls.js wherever that runs (which gives
 * the choice of sizes), through the browser itself on Apple devices, a file directly. Network failures and decoding
 * errors are recovered from a few times, resuming where the viewer was, before the player is told it is over.
 */
export function attachSource(video: HTMLVideoElement, source: PlayableSource, events: EngineEvents): PlayerEngine {
  let disposed = false;
  let timer: number | undefined;
  let hls: Hls | null = null;
  let releaseNative: (() => void) | undefined;

  const fatal = () => {
    if (!disposed) {
      window.clearTimeout(timer);
      events.onFatal();
    }
  };

  /** The browser plays the address itself. After an error it is loaded again where the viewer was. */
  const playNatively = (otherwise: (() => void) | null) => {
    let retries = 0;
    let other = otherwise;

    const onError = () => {
      if (disposed) {
        return;
      }

      if (other && video.currentTime === 0) {
        const next = other;

        other = null;
        releaseNative?.();
        next();
        return;
      }

      if (retries >= NATIVE_RETRIES) {
        fatal();
        return;
      }

      const position = video.currentTime;
      const resume = !video.paused;

      retries += 1;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (disposed) {
          return;
        }

        video.src = source.url;
        video.load();

        if (position > 0) {
          video.addEventListener(
            'loadedmetadata',
            () => {
              video.currentTime = position;
            },
            { once: true },
          );
        }

        if (resume) {
          void video.play().catch(() => undefined);
        }
      }, NETWORK_RETRY_MS * retries);
    };
    const onProgress = () => {
      if (video.currentTime > 0) {
        retries = 0;
      }
    };

    video.addEventListener('error', onError);
    video.addEventListener('timeupdate', onProgress);
    releaseNative = () => {
      video.removeEventListener('error', onError);
      video.removeEventListener('timeupdate', onProgress);
    };
    events.onLevels([]);
    video.src = source.url;
    video.load();
  };

  const playWithScript = (otherwise: () => void) => {
    void import('hls.js')
      .then(({ default: HlsClass }) => {
        if (disposed) {
          return;
        }

        if (!HlsClass.isSupported()) {
          otherwise();
          return;
        }

        // The size follows the connection and never exceeds what the player can show on this screen.
        const instance = new HlsClass({ capLevelToPlayerSize: true, startLevel: -1, maxBufferLength: 30, backBufferLength: 60 });
        let networkRetries = 0;
        let mediaRecoveries = 0;

        hls = instance;
        instance.on(HlsClass.Events.MANIFEST_PARSED, () => {
          events.onLevels(instance.levels.map((level, index) => ({ index, height: level.height, bitrate: level.bitrate })));
        });
        instance.on(HlsClass.Events.LEVEL_SWITCHED, (_event, data) => events.onLevelPlaying(data.level));
        instance.on(HlsClass.Events.AUDIO_TRACKS_UPDATED, () => {
          events.onAudioTracks(
            instance.audioTracks.map((track, index) => ({ index, label: track.name, language: track.lang ?? '' })),
            instance.audioTrack,
          );
        });
        instance.on(HlsClass.Events.AUDIO_TRACK_SWITCHED, () => {
          events.onAudioTracks(
            instance.audioTracks.map((track, index) => ({ index, label: track.name, language: track.lang ?? '' })),
            instance.audioTrack,
          );
        });
        instance.on(HlsClass.Events.FRAG_BUFFERED, () => {
          networkRetries = 0;
          mediaRecoveries = 0;
        });
        instance.on(HlsClass.Events.ERROR, (_event, data) => {
          if (!data.fatal || disposed) {
            return;
          }

          if (data.type === HlsClass.ErrorTypes.NETWORK_ERROR && networkRetries < NETWORK_RETRIES) {
            networkRetries += 1;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
              if (!disposed) {
                // Before the stream was read there is nothing to go on loading, so it is asked for from the start.
                if (instance.levels.length === 0) {
                  instance.loadSource(source.url);
                } else {
                  instance.startLoad();
                }
              }
            }, NETWORK_RETRY_MS * networkRetries);
            return;
          }

          if (data.type === HlsClass.ErrorTypes.MEDIA_ERROR && mediaRecoveries < MEDIA_RECOVERIES) {
            mediaRecoveries += 1;

            if (mediaRecoveries > 1) {
              instance.swapAudioCodec();
            }

            instance.recoverMediaError();
            return;
          }

          fatal();
        });
        instance.loadSource(source.url);
        instance.attachMedia(video);
      })
      .catch(otherwise);
  };

  if (source.kind === 'file') {
    playNatively(null);
  } else if (playsHlsItself(video) && isAppleBrowser()) {
    playNatively(() => playWithScript(fatal));
  } else {
    playWithScript(() => (playsHlsItself(video) ? playNatively(null) : fatal()));
  }

  return {
    setLevel: (index) => {
      if (hls) {
        // `currentLevel` switches at once; -1 hands the choice back to the player.
        hls.currentLevel = index;
      }
    },
    setAudioTrack: (index) => {
      if (hls) {
        hls.audioTrack = index;
      }
    },
    destroy: () => {
      disposed = true;
      window.clearTimeout(timer);
      releaseNative?.();
      hls?.destroy();
      hls = null;
    },
  };
}
