import { ArrowUpRight, MonitorOff, Radio } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/shared/ui/Badge';
import { cn } from '@/shared/utils/cn';

import { isEmbeddedSource, resolveMediaSource } from './mediaSource';

export interface MediaUnavailableProps {
  title: string;
  description: string;
  sourceUrl?: string | null;
  className?: string;
}

export function MediaUnavailable({ title, description, sourceUrl, className }: MediaUnavailableProps) {
  const { t } = useTranslation(['media', 'common']);

  return (
    <div
      className={cn(
        'player-fits-screen relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl border border-gold/30 bg-deep px-6 text-center text-white',
        className,
      )}
    >
      <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-20" />
      <span className="relative flex size-16 items-center justify-center rounded-full bg-white/10 text-gold">
        <MonitorOff aria-hidden="true" className="size-8" />
      </span>
      <p className="relative text-xl font-bold">{title}</p>
      <p className="relative max-w-lg text-base text-on-deep-muted">{description}</p>
      {sourceUrl ? (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="relative inline-flex items-center gap-2 rounded-full border border-gold/60 px-4 py-2 text-base font-semibold text-gold hover:bg-gold hover:text-deep"
        >
          {t('player.openSource')}
          <ArrowUpRight aria-hidden="true" className="size-4" />
          <span className="sr-only">{t('common:a11y.externalLink')}</span>
        </a>
      ) : null}
    </div>
  );
}

export interface VideoPlayerProps {
  url: string | null | undefined;
  title: string;
  poster?: string | null;
  live?: boolean;
  unavailableTitle?: string;
  unavailableDescription?: string;
  /** Called when playback starts, once for every address the player is given. Sources shown in a provider's frame never report it. */
  onPlay?: () => void;
}

/** A live stream is followed close to its newest part; a few seconds of distance keep it steady on an uneven connection. */
const LIVE_STREAM_SETTINGS = { liveSyncDurationCount: 2, liveMaxLatencyDurationCount: 6, backBufferLength: 30 } as const;
/** How often in a row a live stream is tried again before the player gives up, and how long it waits in between. */
const LIVE_RETRIES = 12;
const LIVE_RETRY_DELAY_MS = 2500;
/** After this many failures in a row without a moment of playback, the other way of playing HLS is tried once. */
const FAILURES_BEFORE_OTHER_ENGINE = 2;
/** A viewer this far behind the newest part of a live stream is offered the way back to it. */
const LIVE_BEHIND_SECONDS = 25;
/** Where the viewer lands when going back to live: a little before the very end, so playback does not stall. */
const LIVE_EDGE_MARGIN_SECONDS = 4;

/** The newest moment of a live stream the browser can show, or `null` when it does not say. */
function seekableEnd(video: HTMLVideoElement): number | null {
  const ranges = video.seekable as TimeRanges | undefined;

  return ranges && ranges.length > 0 && Number.isFinite(ranges.end(ranges.length - 1)) ? ranges.end(ranges.length - 1) : null;
}

/** Safari, and every browser on an iPhone or iPad, plays HLS itself and does it better than a script can. */
function playsHlsItself(video: HTMLVideoElement): boolean {
  return video.canPlayType('application/vnd.apple.mpegurl') !== '';
}

function isAppleBrowser(): boolean {
  return typeof navigator !== 'undefined' && navigator.vendor.startsWith('Apple');
}

export function VideoPlayer({ url, title, poster, live = false, unavailableTitle, unavailableDescription, onPlay }: VideoPlayerProps) {
  const { t } = useTranslation(['media', 'common']);
  const source = useMemo(() => resolveMediaSource(url), [url]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reportedPlay = useRef(false);
  /** What an error of the video element leads to while a stream is played: another attempt, another engine, or the end. */
  const errorHandler = useRef<(() => void) | null>(null);
  /** Where hls.js would place a viewer who just joined the live stream. Unset when the browser plays the stream itself. */
  const liveSyncPosition = useRef<(() => number | null) | null>(null);
  const [failed, setFailed] = useState(false);
  const [behindLive, setBehindLive] = useState(false);

  useEffect(() => {
    setFailed(false);
    setBehindLive(false);
    reportedPlay.current = false;
  }, [url]);

  useEffect(() => {
    const video = videoRef.current;

    if (!video || source?.kind !== 'hls') {
      return;
    }

    const url = source.url;
    const native = playsHlsItself(video);
    let disposed = false;
    let retryTimer: number | undefined;
    let release: (() => void) | undefined;

    const giveUp = () => {
      if (!disposed) {
        errorHandler.current = null;
        window.clearTimeout(retryTimer);
        // Nothing goes on loading behind the notice that takes the place of the player.
        release?.();
        release = undefined;
        setFailed(true);
      }
    };

    /**
     * The browser plays the stream itself: Safari, and every browser on an iPhone or iPad. A live stream that fails
     * (its sender reconnects, the phone changes network) is asked for again instead of being given up at the first
     * error; when it never gets going, `otherwise` tries the other engine once.
     */
    const playNatively = (otherwise: (() => void) | null) => {
      let failures = 0;
      let retries = 0;
      let other = otherwise;

      const load = (resume: boolean) => {
        video.src = url;
        video.load();

        if (resume) {
          void video.play().catch(() => undefined);
        }
      };
      const onProgress = () => {
        if (video.currentTime > 0) {
          failures = 0;
          retries = 0;
        }
      };

      video.addEventListener('timeupdate', onProgress);
      release = () => video.removeEventListener('timeupdate', onProgress);
      errorHandler.current = () => {
        if (disposed) {
          return;
        }

        failures += 1;

        if (other && (failures >= FAILURES_BEFORE_OTHER_ENGINE || !live)) {
          const next = other;

          other = null;
          release?.();
          next();
          return;
        }

        if (live && retries < LIVE_RETRIES) {
          const resume = !video.paused;

          retries += 1;
          window.clearTimeout(retryTimer);
          retryTimer = window.setTimeout(() => load(resume), LIVE_RETRY_DELAY_MS);
          return;
        }

        giveUp();
      };
      load(false);
    };

    /** hls.js plays the stream: it follows a live stream closely and recovers from interruptions by itself. */
    const playWithScript = (otherwise: () => void) => {
      void import('hls.js')
        .then(({ default: Hls }) => {
          if (disposed) {
            return;
          }

          if (!Hls.isSupported()) {
            otherwise();
            return;
          }

          const hls = new Hls(live ? LIVE_STREAM_SETTINGS : undefined);
          let retries = 0;

          // The element itself reports a picture or sound it could not decode. hls.js only notes that, so a live
          // stream is put back on its feet here; anything else ends as it did before.
          errorHandler.current = () => {
            if (live && retries < LIVE_RETRIES) {
              retries += 1;
              hls.recoverMediaError();
            } else {
              giveUp();
            }
          };
          hls.on(Hls.Events.FRAG_BUFFERED, () => {
            retries = 0;
          });
          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (!data.fatal) {
              return;
            }

            // A live stream may pause while its sender reconnects, so it is asked for again before giving up.
            if (live && retries < LIVE_RETRIES) {
              retries += 1;

              if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                hls.recoverMediaError();
              } else {
                window.clearTimeout(retryTimer);
                retryTimer = window.setTimeout(() => hls.loadSource(url), LIVE_RETRY_DELAY_MS);
              }

              return;
            }

            giveUp();
          });
          hls.loadSource(url);
          hls.attachMedia(video);
          liveSyncPosition.current = () => hls.liveSyncPosition ?? null;
          release = () => {
            liveSyncPosition.current = null;
            hls.destroy();
          };
        })
        .catch(otherwise);
    };

    if (native && isAppleBrowser()) {
      // Where the browser cannot play what the stream carries but hls.js can, the script takes over.
      playNatively(() => playWithScript(() => playNatively(null)));
    } else {
      // Other browsers get hls.js wherever it runs. A browser that cannot run it but plays HLS itself is left to do so.
      playWithScript(() => (native ? playNatively(null) : giveUp()));
    }

    return () => {
      disposed = true;
      errorHandler.current = null;
      liveSyncPosition.current = null;
      window.clearTimeout(retryTimer);
      release?.();
    };
  }, [source, live]);

  /** The moment to jump to for the newest part of the live stream. */
  const liveEdge = (video: HTMLVideoElement): number | null => {
    const end = seekableEnd(video);

    return liveSyncPosition.current?.() ?? (end === null ? null : Math.max(end - LIVE_EDGE_MARGIN_SECONDS, 0));
  };

  const backToLive = () => {
    const video = videoRef.current;
    const edge = video ? liveEdge(video) : null;

    if (video && edge !== null) {
      video.currentTime = edge;
      setBehindLive(false);
      void video.play().catch(() => undefined);
    }
  };

  const reportPlay = () => {
    if (!reportedPlay.current) {
      reportedPlay.current = true;
      onPlay?.();
    }
  };

  if (!source) {
    return <MediaUnavailable title={unavailableTitle ?? t('player.unavailableTitle')} description={unavailableDescription ?? t('player.unavailableBody')} />;
  }

  if (failed) {
    return <MediaUnavailable title={t('player.unavailableTitle')} description={t('player.errorBody')} sourceUrl={isEmbeddedSource(source) ? source.originalUrl : source.url} />;
  }

  return (
    <div className="player-fits-screen relative aspect-video w-full overflow-hidden rounded-3xl border border-gold/30 bg-black shadow-raised">
      {isEmbeddedSource(source) ? (
        <iframe
          src={source.embedUrl}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          aria-label={title}
          poster={poster ?? undefined}
          src={source.kind === 'file' ? source.url : undefined}
          onError={() => (errorHandler.current ? errorHandler.current() : setFailed(true))}
          onPlay={reportPlay}
          onTimeUpdate={
            live
              ? (event) => {
                  const end = seekableEnd(event.currentTarget);

                  setBehindLive(end !== null && end - event.currentTarget.currentTime > LIVE_BEHIND_SECONDS);
                }
              : undefined
          }
          className="absolute inset-0 size-full bg-black"
        />
      )}
      {live ? (
        <Badge tone="live" className="pointer-events-none absolute start-4 top-4">
          {t('live.badge')}
        </Badge>
      ) : null}
      {live && behindLive ? (
        <button
          type="button"
          onClick={backToLive}
          className="absolute end-4 top-4 inline-flex items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-sm font-bold text-white backdrop-blur hover:bg-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <Radio aria-hidden="true" className="size-4" />
          {t('live.backToLive')}
        </button>
      ) : null}
    </div>
  );
}
