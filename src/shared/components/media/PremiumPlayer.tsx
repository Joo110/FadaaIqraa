import {
  Captions,
  CaptionsOff,
  Check,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RectangleHorizontal,
  RotateCcw,
  RotateCw,
  Settings,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';

import { attachSource } from './playerEngine';
import type { EngineAudioTrack, EngineLevel, PlayableSource, PlayerEngine } from './playerEngine';
import { readPlayerPreferences, savePlayerPreferences } from './playerPreferences';
import { MediaUnavailable } from './VideoPlayer';

/** Subtitles of a video in one language. */
export interface PlayerTextTrack {
  languageCode: string;
  label: string;
  kind: 'Subtitles' | 'Captions';
  url: string;
  isDefault: boolean;
}

/** Another video the player can move on to: the episode before or after this one. */
export interface PlayerLink {
  to: string;
  title: string;
  thumbnailUrl?: string | null;
}

export interface PremiumPlayerProps {
  source: PlayableSource;
  title: string;
  poster?: string | null;
  textTracks?: readonly PlayerTextTrack[];
  /** Where the viewer stopped last time, in seconds. The player starts there and says so. */
  resumeAt?: number | null;
  /** Starts without waiting for the viewer, as when the previous episode led here. */
  autoPlay?: boolean;
  previous?: PlayerLink | null;
  next?: PlayerLink | null;
  /** What the platform does at the end of an episode until the viewer decides otherwise. */
  autoplayNextDefault?: boolean;
  /** The page shows the player wide when asked to; without this the button is not offered. */
  theatre?: boolean;
  onTheatreChange?: (on: boolean) => void;
  /** Called once, when playback starts. */
  onPlay?: () => void;
  /** Told now and then how far the viewer is: while playing, at a pause, at the end and when the player closes. */
  onProgress?: (positionSeconds: number, durationSeconds: number) => void;
  /**
   * Told how many seconds were really played since it was last told: now and then while playing, at a pause, at the
   * end and when the player closes. Time spent paused, loading or looking for another position is not in it.
   */
  onWatched?: (seconds: number) => void;
  /** Asked to open another video. `autoplay` says the viewer did not choose it by hand. */
  onNavigate?: (to: string, autoplay: boolean) => void;
}

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;
const SKIP_SECONDS = 10;
const ARROW_SECONDS = 5;
const VOLUME_STEP = 0.05;
/** How long the controls stay after the last movement while the video plays. */
const CONTROLS_HIDE_MS = 3000;
/** How often the page is told how far the viewer is. */
const PROGRESS_EVERY_MS = 15_000;
/** Played seconds are handed on in portions of this size while the video plays; what is left goes with the next pause or close. */
const WATCHED_EVERY_SECONDS = 30;
/** The longest stretch between two ticks of the video that still counts as playing: a longer one was a stall or a sleeping tab. */
const WATCHED_TICK_LIMIT_MS = 1500;
/** A position this close to the start or the end is not worth resuming from. */
const RESUME_MARGIN_SECONDS = 10;
const RESUME_NOTICE_MS = 8000;
const NEXT_COUNTDOWN_SECONDS = 8;
const DOUBLE_TAP_MS = 300;

type Menu = 'settings' | 'captions' | null;
type SettingsView = 'root' | 'speed' | 'quality' | 'audio' | 'shortcuts';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface AppleVideoElement extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
}

function clock(seconds: number): string {
  return formatDuration(seconds) ?? '0:00';
}

/** The text of a subtitle line without the markup WebVTT allows inside it. */
function cueText(cue: TextTrackCue): string {
  return ((cue as VTTCue).text ?? '').replace(/<[^>]*>/g, '').trim();
}

function ControlButton({
  label,
  onClick,
  pressed,
  expanded,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  expanded?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-haspopup={expanded === undefined ? undefined : 'menu'}
      onClick={onClick}
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:bg-white/20 focus-visible:outline-2 focus-visible:outline-gold',
        className,
      )}
    >
      {children}
    </button>
  );
}

function MenuRow({ label, value, onClick }: { label: string; value?: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-semibold hover:bg-white/10 focus-visible:bg-white/15 focus-visible:outline-none">
      <span>{label}</span>
      <span className="flex items-center gap-1 text-white/70">
        {value ? <bdi>{value}</bdi> : null}
        <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
      </span>
    </button>
  );
}

function MenuChoice({ label, checked, onClick }: { label: string; checked: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-semibold hover:bg-white/10 focus-visible:bg-white/15 focus-visible:outline-none"
    >
      <span className="flex size-4 shrink-0 items-center justify-center">{checked ? <Check aria-hidden="true" className="size-4 text-gold" /> : null}</span>
      <bdi>{label}</bdi>
    </button>
  );
}

/**
 * The player of the platform for its own videos: a stream in several sizes or a single file, with its own controls.
 *
 * It resumes where the viewer stopped, lets them choose the size, the speed, the subtitles and the sound track,
 * skips back and forth, fills the screen or a corner of it, moves on to the next episode by itself when asked to,
 * and recovers from a bad connection before giving up. Everything works from the keyboard and by touch; the bar of
 * controls always runs left to right, as timelines do in every language.
 */
export function PremiumPlayer({
  source,
  title,
  poster,
  textTracks = [],
  resumeAt,
  autoPlay = false,
  previous,
  next,
  autoplayNextDefault = true,
  theatre = false,
  onTheatreChange,
  onPlay,
  onProgress,
  onWatched,
  onNavigate,
}: PremiumPlayerProps) {
  const { t, i18n } = useTranslation(['media', 'common']);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  /** The button that opened the menu; the focus goes back to it when the menu closes. */
  const menuOpener = useRef<HTMLElement | null>(null);
  const engineRef = useRef<PlayerEngine | null>(null);
  const hideTimer = useRef<number | undefined>(undefined);
  const reportedPlay = useRef(false);
  const appliedResume = useRef(false);
  const lastReport = useRef({ at: 0, position: -1 });
  /** How far the viewer is. Kept apart from the element, which is already gone when the player closes. */
  const latest = useRef({ position: 0, duration: 0 });
  const lastTap = useRef({ at: 0, x: 0 });
  const touchRef = useRef(false);
  /** Where playback goes on after the player was started again following an error. */
  const restartAt = useRef<number | null>(null);
  const progressRef = useRef(onProgress);
  const watchedRef = useRef(onWatched);
  /** Playing time not handed on yet, and when the video last ticked while playing (`null` while it is not playing). */
  const watched = useRef<{ milliseconds: number; tick: number | null }>({ milliseconds: 0, tick: null });
  const initial = useMemo(readPlayerPreferences, []);

  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(initial.volume);
  const [muted, setMuted] = useState(initial.muted);
  const [rate, setRate] = useState(1);
  const [levels, setLevels] = useState<EngineLevel[]>([]);
  const [chosenLevel, setChosenLevel] = useState(-1);
  const [playingLevel, setPlayingLevel] = useState(-1);
  const [audioTracks, setAudioTracks] = useState<EngineAudioTrack[]>([]);
  const [audioTrack, setAudioTrack] = useState(0);
  const [captions, setCaptions] = useState<string | null>(() => {
    if (initial.captions !== undefined) {
      return initial.captions;
    }

    return textTracks.find((track) => track.isDefault)?.languageCode ?? null;
  });
  const [cues, setCues] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [touch, setTouch] = useState(false);
  const [menu, setMenu] = useState<Menu>(null);
  const [settingsView, setSettingsView] = useState<SettingsView>('root');
  const [fullscreen, setFullscreen] = useState(false);
  const [pictureInPicture, setPictureInPicture] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [resumedFrom, setResumedFrom] = useState<number | null>(null);
  const [autoplayNext, setAutoplayNext] = useState(initial.autoplayNext ?? autoplayNextDefault);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [hoverTime, setHoverTime] = useState<{ ratio: number; seconds: number } | null>(null);
  const [skipFlash, setSkipFlash] = useState<'back' | 'forward' | null>(null);

  progressRef.current = onProgress;
  watchedRef.current = onWatched;

  // The viewer's own choice wins; until they make one, the setting of the platform applies, whenever it arrives.
  useEffect(() => {
    if (initial.autoplayNext === undefined) {
      setAutoplayNext(autoplayNextDefault);
    }
  }, [autoplayNextDefault, initial.autoplayNext]);

  const activeCaptions = textTracks.some((track) => track.languageCode === captions) ? captions : null;
  const canPictureInPicture = typeof document !== 'undefined' && document.pictureInPictureEnabled === true;
  const controlsVisible = !playing || active || menu !== null || ended || failed;
  const played = duration > 0 ? Math.min(currentTime / duration, 1) : 0;
  const buffered = duration > 0 ? Math.min(bufferedEnd / duration, 1) : 0;

  const report = useCallback((force: boolean) => {
    const { position, duration: length } = latest.current;

    if (length <= 0) {
      return;
    }

    const now = Date.now();

    if (position === lastReport.current.position || (!force && now - lastReport.current.at < PROGRESS_EVERY_MS)) {
      return;
    }

    lastReport.current = { at: now, position };
    progressRef.current?.(position, length);
  }, []);

  /** Adds the time since the last tick to what was played. The clock is the wall clock: a video played at double speed is watched for half as long. */
  const tick = useCallback((playing: boolean) => {
    const now = performance.now();
    const state = watched.current;

    if (playing && state.tick !== null) {
      state.milliseconds += Math.min(Math.max(0, now - state.tick), WATCHED_TICK_LIMIT_MS);
    }

    state.tick = playing ? now : null;
  }, []);

  const handOnWatched = useCallback((force: boolean) => {
    const seconds = Math.floor(watched.current.milliseconds / 1000);

    if (seconds < 1 || (!force && seconds < WATCHED_EVERY_SECONDS)) {
      return;
    }

    watched.current.milliseconds -= seconds * 1000;
    watchedRef.current?.(seconds);
  }, []);

  const note = useCallback((video: HTMLVideoElement) => {
    latest.current = { position: Math.floor(video.currentTime), duration: Number.isFinite(video.duration) ? Math.floor(video.duration) : 0 };
  }, []);

  /* The source */

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return undefined;
    }

    setFailed(false);
    setWaiting(true);
    setReady(false);
    setLevels([]);
    setPlayingLevel(-1);
    setChosenLevel(-1);
    setAudioTracks([]);

    const engine = attachSource(video, source, {
      onLevels: setLevels,
      onLevelPlaying: setPlayingLevel,
      onAudioTracks: (tracks, current) => {
        setAudioTracks(tracks);
        setAudioTrack(current);
      },
      onFatal: () => {
        restartAt.current = video.currentTime;
        setFailed(true);
        setWaiting(false);
      },
    });

    engineRef.current = engine;

    return () => {
      engineRef.current = null;
      engine.destroy();
    };
  }, [source, attempt]);

  // A new video starts from a clean slate: nothing of the one before is reported for it.
  useEffect(() => {
    reportedPlay.current = false;
    appliedResume.current = false;
    lastReport.current = { at: 0, position: -1 };
    latest.current = { position: 0, duration: 0 };
    watched.current = { milliseconds: 0, tick: null };
    restartAt.current = null;
    setEnded(false);
    setCountdown(null);
    setResumedFrom(null);
    setCurrentTime(0);
    setDuration(0);
    setBufferedEnd(0);
  }, [source]);

  useEffect(() => {
    const video = videoRef.current;

    if (video) {
      video.volume = volume;
      video.muted = muted;
    }
  }, [volume, muted, attempt]);

  // Where the viewer stopped last time. The answer may arrive after the video is ready; it is applied once, and
  // only while nothing has been played yet.
  useEffect(() => {
    const video = videoRef.current;

    if (!video || !ready || appliedResume.current) {
      return;
    }

    if (restartAt.current !== null) {
      const position = restartAt.current;

      restartAt.current = null;
      appliedResume.current = true;
      video.currentTime = position;
      void video.play().catch(() => undefined);
      return;
    }

    if (resumeAt === undefined) {
      return;
    }

    appliedResume.current = true;

    if (resumeAt !== null && resumeAt >= RESUME_MARGIN_SECONDS && resumeAt < video.duration - RESUME_MARGIN_SECONDS && video.currentTime < 1) {
      video.currentTime = resumeAt;
      setCurrentTime(resumeAt);
      setResumedFrom(resumeAt);
    }
  }, [ready, resumeAt]);

  useEffect(() => {
    if (resumedFrom === null) {
      return undefined;
    }

    const timer = window.setTimeout(() => setResumedFrom(null), RESUME_NOTICE_MS);

    return () => window.clearTimeout(timer);
  }, [resumedFrom]);

  /* Progress */

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') {
        report(true);
        handOnWatched(true);
      }
    };

    document.addEventListener('visibilitychange', onHidden);

    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      report(true);
      handOnWatched(true);
    };
  }, [report, handOnWatched, source]);

  // An iPhone shows a video that fills the screen with its own controls, and a floating window is the browser's too:
  // in both the browser draws the subtitles itself.
  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return undefined;
    }

    const onBegin = () => setNativeFullscreen(true);
    const onEnd = () => setNativeFullscreen(false);
    const onFloat = () => setPictureInPicture(true);
    const onLand = () => setPictureInPicture(false);

    video.addEventListener('webkitbeginfullscreen', onBegin);
    video.addEventListener('webkitendfullscreen', onEnd);
    video.addEventListener('enterpictureinpicture', onFloat);
    video.addEventListener('leavepictureinpicture', onLand);

    return () => {
      video.removeEventListener('webkitbeginfullscreen', onBegin);
      video.removeEventListener('webkitendfullscreen', onEnd);
      video.removeEventListener('enterpictureinpicture', onFloat);
      video.removeEventListener('leavepictureinpicture', onLand);
    };
  }, [attempt]);

  /* Subtitles */

  const showsOwnCaptions = !nativeFullscreen && !pictureInPicture;
  const trackSignature = textTracks.map((track) => track.url).join('|');

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return undefined;
    }

    let chosen: TextTrack | null = null;

    // A browser without text tracks simply has no subtitles to show.
    for (const track of Array.from(video.textTracks ?? [])) {
      if (activeCaptions !== null && track.language === activeCaptions && chosen === null) {
        chosen = track;
        // The player draws the lines itself, above its controls; where the browser takes the picture over (its own
        // full screen on an iPhone, a floating window) it is left to draw them.
        track.mode = showsOwnCaptions ? 'hidden' : 'showing';
      } else {
        track.mode = 'disabled';
      }
    }

    if (chosen === null) {
      setCues([]);
      return undefined;
    }

    const track = chosen;
    const onCueChange = () => setCues(Array.from(track.activeCues ?? []).map(cueText).filter(Boolean));

    onCueChange();
    track.addEventListener('cuechange', onCueChange);

    return () => track.removeEventListener('cuechange', onCueChange);
  }, [activeCaptions, showsOwnCaptions, trackSignature, ready, attempt]);

  /* Full screen and the floating window */

  useEffect(() => {
    const onChange = () => {
      const current = document.fullscreenElement ?? (document as FullscreenDocument).webkitFullscreenElement ?? null;

      setFullscreen(current !== null && current === containerRef.current);
    };

    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);

    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current as FullscreenElement | null;
    const video = videoRef.current as AppleVideoElement | null;
    const page = document as FullscreenDocument;

    if (!container || !video) {
      return;
    }

    if (document.fullscreenElement ?? page.webkitFullscreenElement) {
      void (document.exitFullscreen ? document.exitFullscreen() : page.webkitExitFullscreen?.());
    } else if (container.requestFullscreen) {
      void container.requestFullscreen().catch(() => undefined);
    } else if (container.webkitRequestFullscreen) {
      void container.webkitRequestFullscreen();
    } else {
      // An iPhone only lets the video itself fill the screen, with the controls of the phone.
      video.webkitEnterFullscreen?.();
    }
  }, []);

  const togglePictureInPicture = useCallback(() => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    if (document.pictureInPictureElement) {
      void document.exitPictureInPicture().catch(() => undefined);
    } else {
      void video.requestPictureInPicture?.().catch(() => undefined);
    }
  }, []);

  /* Playback */

  const togglePlay = useCallback(() => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    if (video.paused || video.ended) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const video = videoRef.current;

    if (!video || !Number.isFinite(video.duration)) {
      return;
    }

    const target = Math.min(Math.max(seconds, 0), video.duration);

    video.currentTime = target;
    latest.current = { position: Math.floor(target), duration: Math.floor(video.duration) };
    setCurrentTime(target);
    setEnded(false);
    setCountdown(null);
  }, []);

  const skip = useCallback(
    (seconds: number) => {
      const video = videoRef.current;

      if (video) {
        seekTo(video.currentTime + seconds);
        setSkipFlash(seconds < 0 ? 'back' : 'forward');
      }
    },
    [seekTo],
  );

  useEffect(() => {
    if (skipFlash === null) {
      return undefined;
    }

    const timer = window.setTimeout(() => setSkipFlash(null), 500);

    return () => window.clearTimeout(timer);
  }, [skipFlash]);

  const changeVolume = useCallback((value: number) => {
    const level = Math.min(Math.max(value, 0), 1);

    setVolume(level);
    setMuted(level === 0);
    savePlayerPreferences({ volume: level, muted: level === 0 });
  }, []);

  const toggleMute = useCallback(() => {
    const silent = muted || volume === 0;

    // Turning the sound back on when it was turned all the way down gives something to hear.
    if (silent && volume === 0) {
      setVolume(0.5);
    }

    setMuted(!silent);
    savePlayerPreferences({ muted: !silent, volume: silent && volume === 0 ? 0.5 : volume });
  }, [muted, volume]);

  const changeRate = useCallback((value: number) => {
    setRate(value);

    if (videoRef.current) {
      videoRef.current.playbackRate = value;
    }
  }, []);

  const chooseCaptions = useCallback((languageCode: string | null) => {
    setCaptions(languageCode);
    savePlayerPreferences({ captions: languageCode });
  }, []);

  const toggleAutoplayNext = useCallback(() => {
    setAutoplayNext((current) => {
      savePlayerPreferences({ autoplayNext: !current });

      return !current;
    });
  }, []);

  const restart = useCallback(() => {
    appliedResume.current = false;
    setFailed(false);
    setWaiting(true);
    setAttempt((current) => current + 1);
  }, []);

  const replay = useCallback(() => {
    seekTo(0);
    void videoRef.current?.play().catch(() => undefined);
  }, [seekTo]);

  const goTo = useCallback(
    (link: PlayerLink | null | undefined, automatic: boolean) => {
      if (link) {
        report(true);
        handOnWatched(true);
        onNavigate?.(link.to, automatic);
      }
    },
    [onNavigate, report, handOnWatched],
  );

  // The end of an episode: the next one starts by itself after a few seconds, unless the viewer says no.
  useEffect(() => {
    if (countdown === null) {
      return undefined;
    }

    if (countdown <= 0) {
      setCountdown(null);
      goTo(next, true);
      return undefined;
    }

    const timer = window.setTimeout(() => setCountdown((current) => (current === null ? null : current - 1)), 1000);

    return () => window.clearTimeout(timer);
  }, [countdown, goTo, next]);

  /* The controls come and go */

  const wake = useCallback(() => {
    setActive(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setActive(false), CONTROLS_HIDE_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  const closeMenu = useCallback((returnFocus = false) => {
    setMenu(null);
    setSettingsView('root');

    if (returnFocus) {
      menuOpener.current?.focus();
    }
  }, []);

  const openMenu = (which: Exclude<Menu, null>) => {
    menuOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSettingsView('root');
    setMenu((current) => (current === which ? null : which));
    wake();
  };

  // A menu that opens, or shows another of its pages, takes the focus to its first entry: the keyboard is then
  // inside it, and Escape closes it wherever the choice that was just made has gone.
  useEffect(() => {
    if (menu !== null) {
      menuRef.current?.querySelector('button')?.focus();
    }
  }, [menu, settingsView]);

  const onSurfacePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    touchRef.current = event.pointerType === 'touch';
    setTouch(touchRef.current);
  };

  const onSurfaceClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (menu !== null) {
      closeMenu();
      containerRef.current?.focus({ preventScroll: true });
      return;
    }

    containerRef.current?.focus({ preventScroll: true });

    if (!touchRef.current) {
      togglePlay();
      wake();
      return;
    }

    // By touch: two quick taps on a side skip, one tap shows or hides the controls.
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / Math.max(bounds.width, 1);
    const now = Date.now();
    const sameSide = x < 0.4 === lastTap.current.x < 0.4 && x > 0.6 === lastTap.current.x > 0.6;

    if (now - lastTap.current.at < DOUBLE_TAP_MS && sameSide && (x < 0.4 || x > 0.6)) {
      lastTap.current = { at: 0, x };
      skip(x < 0.4 ? -SKIP_SECONDS : SKIP_SECONDS);
      wake();
      return;
    }

    lastTap.current = { at: now, x };

    if (active && playing) {
      window.clearTimeout(hideTimer.current);
      setActive(false);
    } else {
      wake();
    }
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;

    if (event.key === 'Escape' && menu !== null) {
      event.preventDefault();
      closeMenu(true);
      return;
    }

    if (event.altKey || event.ctrlKey || event.metaKey || target.closest('input, select, textarea')) {
      return;
    }

    // Inside a menu the arrows move between its entries; the other keys keep their meaning for the entry itself.
    const openMenuElement = target.closest('[data-player-menu]');

    if (openMenuElement) {
      const entries = Array.from(openMenuElement.querySelectorAll<HTMLButtonElement>('button'));
      const index = entries.indexOf(target.closest('button') as HTMLButtonElement);
      const move =
        event.key === 'ArrowDown' ? index + 1 : event.key === 'ArrowUp' ? index - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1 : null;

      if (move !== null && entries.length > 0) {
        event.preventDefault();
        entries[(move + entries.length) % entries.length]?.focus();
      }

      return;
    }

    const onButton = target.closest('button') !== null;
    const video = videoRef.current;

    if (!video) {
      return;
    }

    const handled = () => {
      event.preventDefault();
      wake();
    };

    switch (event.key) {
      case ' ':
      case 'Enter':
        if (onButton) {
          return;
        }

        togglePlay();
        handled();
        return;
      case 'k':
      case 'K':
        togglePlay();
        handled();
        return;
      case 'ArrowLeft':
        skip(-ARROW_SECONDS);
        handled();
        return;
      case 'ArrowRight':
        skip(ARROW_SECONDS);
        handled();
        return;
      case 'j':
      case 'J':
        skip(-SKIP_SECONDS);
        handled();
        return;
      case 'l':
      case 'L':
        skip(SKIP_SECONDS);
        handled();
        return;
      case 'ArrowUp':
        changeVolume((muted ? 0 : volume) + VOLUME_STEP);
        handled();
        return;
      case 'ArrowDown':
        changeVolume((muted ? 0 : volume) - VOLUME_STEP);
        handled();
        return;
      case 'm':
      case 'M':
        toggleMute();
        handled();
        return;
      case 'f':
      case 'F':
        toggleFullscreen();
        handled();
        return;
      case 't':
      case 'T':
        if (onTheatreChange && !fullscreen) {
          onTheatreChange(!theatre);
          handled();
        }

        return;
      case 'c':
      case 'C':
        if (textTracks.length > 0) {
          chooseCaptions(activeCaptions === null ? (textTracks.find((track) => track.isDefault) ?? textTracks[0])?.languageCode ?? null : null);
          handled();
        }

        return;
      case 'i':
      case 'I':
        if (canPictureInPicture) {
          togglePictureInPicture();
          handled();
        }

        return;
      case 'N':
        if (event.shiftKey && next) {
          goTo(next, false);
          handled();
        }

        return;
      case 'P':
        if (event.shiftKey && previous) {
          goTo(previous, false);
          handled();
        }

        return;
      case '<':
      case '>': {
        const index = PLAYBACK_RATES.indexOf(rate as (typeof PLAYBACK_RATES)[number]);
        const nextRate = PLAYBACK_RATES[Math.min(Math.max(index + (event.key === '>' ? 1 : -1), 0), PLAYBACK_RATES.length - 1)];

        if (nextRate !== undefined) {
          changeRate(nextRate);
        }

        handled();
        return;
      }
      case 'Home':
        seekTo(0);
        handled();
        return;
      case 'End':
        seekTo(video.duration);
        handled();
        return;
      default:
        if (/^[0-9]$/.test(event.key) && Number.isFinite(video.duration)) {
          seekTo((video.duration * Number(event.key)) / 10);
          handled();
        }
    }
  };

  /* What is shown */

  const qualityLabel = (index: number) => {
    const level = levels.find((item) => item.index === index);

    return level ? `${level.height}p` : '';
  };
  const qualityValue = chosenLevel === -1 ? (playingLevel >= 0 ? t('player.qualityAutoNow', { quality: qualityLabel(playingLevel) }) : t('player.qualityAuto')) : qualityLabel(chosenLevel);
  const sortedLevels = useMemo(() => [...levels].sort((a, b) => b.height - a.height || b.bitrate - a.bitrate), [levels]);
  const rateLabel = (value: number) => (value === 1 ? t('player.speedNormal') : `${value}×`);
  const audioLabel = (track: EngineAudioTrack) => track.label || track.language || String(track.index + 1);
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const shortcuts: Array<[string, string]> = [
    ['Space / K', t('player.shortcuts.playPause')],
    ['← / →', t('player.shortcuts.seek', { seconds: ARROW_SECONDS })],
    ['J / L', t('player.shortcuts.seek', { seconds: SKIP_SECONDS })],
    ['↑ / ↓', t('player.shortcuts.volume')],
    ['M', t('player.shortcuts.mute')],
    ['F', t('player.shortcuts.fullscreen')],
    ['T', t('player.shortcuts.theatre')],
    ['C', t('player.shortcuts.captions')],
    ['0 – 9', t('player.shortcuts.jump')],
    ['< / >', t('player.shortcuts.speed')],
    ['Shift + N / P', t('player.shortcuts.episodes')],
  ];

  if (failed) {
    return (
      <div className="relative">
        <MediaUnavailable title={t('player.stoppedTitle')} description={t('player.stoppedBody')} />
        <div className="absolute inset-x-0 bottom-6 flex justify-center sm:bottom-10">
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 text-base font-bold text-deep transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <RotateCcw aria-hidden="true" className="size-5" />
            {t('common:actions.retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={t('player.videoTitle', { title })}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onPointerMove={wake}
      onFocus={wake}
      data-theatre={theatre || undefined}
      className={cn(
        'group/player player-fits-screen relative aspect-video w-full overflow-hidden bg-black text-white shadow-raised outline-none',
        fullscreen ? 'max-w-none! rounded-none' : theatre ? 'rounded-none' : 'rounded-3xl border border-gold/30',
        controlsVisible ? '' : 'cursor-none',
      )}
    >
      <video
        ref={videoRef}
        playsInline
        preload="metadata"
        aria-label={title}
        poster={poster ?? undefined}
        autoPlay={autoPlay}
        // Subtitles kept with the video on another address are only readable when the video is asked for this way.
        crossOrigin={textTracks.length > 0 ? 'anonymous' : undefined}
        onLoadedMetadata={(event) => {
          setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0);
          note(event.currentTarget);
          setReady(true);
        }}
        onDurationChange={(event) => {
          setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0);
          note(event.currentTarget);
        }}
        onCanPlay={() => setWaiting(false)}
        onWaiting={() => {
          tick(false);
          setWaiting(true);
        }}
        onSeeking={() => {
          tick(false);
          setWaiting(true);
        }}
        onSeeked={() => setWaiting(false)}
        onPlaying={() => {
          setWaiting(false);
          setPlaying(true);
          setEnded(false);
          setCountdown(null);
          wake();

          if (!reportedPlay.current) {
            reportedPlay.current = true;
            onPlay?.();
          }
        }}
        onPause={(event) => {
          note(event.currentTarget);
          tick(false);
          setPlaying(false);
          report(true);
          handOnWatched(true);
        }}
        onEnded={(event) => {
          note(event.currentTarget);
          tick(false);
          setPlaying(false);
          setEnded(true);
          report(true);
          handOnWatched(true);

          if (next && autoplayNext) {
            setCountdown(NEXT_COUNTDOWN_SECONDS);
          }
        }}
        onTimeUpdate={(event) => {
          const video = event.currentTarget;

          setCurrentTime(video.currentTime);
          note(video);
          tick(!video.paused && !video.seeking && !video.ended);

          if (!video.paused) {
            report(false);
            handOnWatched(false);
          }
        }}
        onProgress={(event) => {
          const video = event.currentTarget;
          let end = 0;

          for (let index = 0; index < video.buffered.length; index += 1) {
            if (video.buffered.start(index) <= video.currentTime + 1) {
              end = Math.max(end, video.buffered.end(index));
            }
          }

          setBufferedEnd(end);
        }}
        onVolumeChange={(event) => {
          // The keys of a keyboard or a headset may change the sound without the player's buttons.
          setMuted(event.currentTarget.muted);
          setVolume(event.currentTarget.volume);
        }}
        onRateChange={(event) => setRate(event.currentTarget.playbackRate)}
        className="absolute inset-0 size-full bg-black"
      >
        {textTracks.map((track) => (
          <track key={track.url} kind={track.kind === 'Captions' ? 'captions' : 'subtitles'} src={track.url} srcLang={track.languageCode} label={track.label} />
        ))}
      </video>

      {/* The surface that takes clicks and taps, under the controls. */}
      <div aria-hidden="true" className="absolute inset-0" onPointerDown={onSurfacePointerDown} onClick={onSurfaceClick} onDoubleClick={() => (touchRef.current ? undefined : toggleFullscreen())} />

      {waiting && !ended ? (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <LoaderCircle aria-hidden="true" className="size-14 animate-spin text-white/90 motion-reduce:animate-none" />
          <span className="sr-only">{t('player.loading')}</span>
        </div>
      ) : null}

      {skipFlash ? (
        <div
          aria-hidden="true"
          className={cn('pointer-events-none absolute inset-y-0 flex w-1/3 items-center justify-center', skipFlash === 'back' ? 'left-0' : 'right-0')}
        >
          <span className="flex size-16 items-center justify-center rounded-full bg-black/55 text-sm font-bold">{skipFlash === 'back' ? `−${SKIP_SECONDS}` : `+${SKIP_SECONDS}`}</span>
        </div>
      ) : null}

      {/* The large button in the middle: always while paused, and with the controls on a touch screen. */}
      {!ended && !waiting && (!playing || (touch && controlsVisible)) ? (
        <div dir="ltr" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-6 sm:gap-10">
          {touch ? (
            <button
              type="button"
              aria-label={t('player.back', { seconds: SKIP_SECONDS })}
              onClick={() => skip(-SKIP_SECONDS)}
              className="pointer-events-auto flex size-12 items-center justify-center rounded-full bg-black/50 text-white"
            >
              <RotateCcw aria-hidden="true" className="size-6" />
            </button>
          ) : null}
          <button
            type="button"
            aria-label={playing ? t('player.pause') : t('player.play')}
            onClick={togglePlay}
            className="pointer-events-auto flex size-14 items-center justify-center rounded-full bg-gold text-deep shadow-raised transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:size-20"
          >
            {playing ? <Pause aria-hidden="true" className="size-7 sm:size-9" /> : <Play aria-hidden="true" className="size-7 translate-x-0.5 sm:size-9" />}
          </button>
          {touch ? (
            <button
              type="button"
              aria-label={t('player.forward', { seconds: SKIP_SECONDS })}
              onClick={() => skip(SKIP_SECONDS)}
              className="pointer-events-auto flex size-12 items-center justify-center rounded-full bg-black/50 text-white"
            >
              <RotateCw aria-hidden="true" className="size-6" />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Subtitles, drawn above the controls so that the two never cover each other. */}
      {showsOwnCaptions && cues.length > 0 ? (
        <div className={cn('pointer-events-none absolute inset-x-0 flex flex-col items-center gap-1 px-4 text-center transition-[bottom] duration-200', controlsVisible ? 'bottom-20 sm:bottom-24' : 'bottom-4 sm:bottom-6')}>
          {cues.map((line, index) => (
            <span key={`${index}-${line}`} dir="auto" className="max-w-[90%] whitespace-pre-line rounded-md bg-black/75 px-2.5 py-1 text-base font-semibold leading-snug sm:text-xl lg:text-2xl">
              {line}
            </span>
          ))}
        </div>
      ) : null}

      {resumedFrom !== null && !ended ? (
        <div className="absolute start-4 top-14 flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-3 rounded-2xl bg-black/75 px-4 py-2 text-sm font-semibold backdrop-blur">
          <span role="status">
            {t('player.resumed')} <bdi dir="ltr">{clock(resumedFrom)}</bdi>
          </span>
          <button
            type="button"
            onClick={() => {
              seekTo(0);
              setResumedFrom(null);
            }}
            className="rounded-full border border-gold/70 px-3 py-1 text-gold hover:bg-gold hover:text-deep focus-visible:outline-2 focus-visible:outline-gold"
          >
            {t('player.startOver')}
          </button>
        </div>
      ) : null}

      {/* The end: what comes next, or again from the start. */}
      {ended ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80 px-6 text-center">
          {next ? (
            <>
              <p className="text-sm font-bold uppercase tracking-wide text-gold">{t('player.upNext')}</p>
              <p dir="auto" className="line-clamp-2 max-w-xl text-xl font-bold sm:text-2xl">
                {next.title}
              </p>
              {countdown !== null ? (
                <p role="status" className="text-base text-white/80">
                  {t('player.nextIn', { seconds: countdown })}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => goTo(next, false)}
                  className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 text-base font-bold text-deep hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Play aria-hidden="true" className="size-5" />
                  {t('player.playNext')}
                </button>
                {countdown !== null ? (
                  <button
                    type="button"
                    onClick={() => setCountdown(null)}
                    className="rounded-full border border-white/50 px-6 py-2.5 text-base font-bold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-gold"
                  >
                    {t('common:actions.cancel')}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={replay}
                  className="inline-flex items-center gap-2 rounded-full border border-white/50 px-6 py-2.5 text-base font-bold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-gold"
                >
                  <RotateCcw aria-hidden="true" className="size-5" />
                  {t('player.replay')}
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={replay}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 text-base font-bold text-deep hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <RotateCcw aria-hidden="true" className="size-5" />
              {t('player.replay')}
            </button>
          )}
        </div>
      ) : null}

      {/* The title, with the controls. */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent px-4 pb-8 pt-3 transition-opacity duration-200',
          controlsVisible && !ended ? 'opacity-100' : 'opacity-0',
        )}
      >
        <p dir="auto" className="truncate text-base font-bold sm:text-lg">
          {title}
        </p>
      </div>

      {/* The bar of controls. It runs left to right in every language, like the timeline it carries. */}
      <div
        dir="ltr"
        // The shade behind the bar reaches up into the picture; only the bar itself takes presses, so the large
        // button in the middle of a small player stays reachable.
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-2 pb-2 pt-6 transition-opacity duration-200 sm:px-4 sm:pb-3 sm:pt-10',
          controlsVisible && !ended ? 'opacity-100 *:pointer-events-auto' : 'opacity-0',
        )}
      >
        <div
          className="relative h-5"
          onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            const ratio = Math.min(Math.max((event.clientX - bounds.left) / Math.max(bounds.width, 1), 0), 1);

            setHoverTime(duration > 0 ? { ratio, seconds: ratio * duration } : null);
          }}
          onPointerLeave={() => setHoverTime(null)}
        >
          <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/25">
            <div className="absolute inset-y-0 left-0 bg-white/40" style={{ width: `${buffered * 100}%` }} />
            <div className="absolute inset-y-0 left-0 bg-gold" style={{ width: `${played * 100}%` }} />
          </div>
          {hoverTime ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 rounded-md bg-black/85 px-2 py-0.5 text-xs font-bold"
              style={{ left: `${hoverTime.ratio * 100}%` }}
            >
              {clock(hoverTime.seconds)}
            </span>
          ) : null}
          <input
            type="range"
            aria-label={t('player.seek')}
            aria-valuetext={t('player.timeOf', { current: clock(currentTime), total: clock(duration) })}
            min={0}
            max={duration || 0}
            step={1}
            value={Math.min(currentTime, duration || 0)}
            disabled={duration === 0}
            onChange={(event) => seekTo(Number(event.target.value))}
            className="player-range absolute inset-0 w-full"
          />
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <ControlButton label={playing ? t('player.pause') : t('player.play')} onClick={togglePlay}>
            {playing ? <Pause aria-hidden="true" className="size-5" /> : <Play aria-hidden="true" className="size-5" />}
          </ControlButton>
          {previous ? (
            <ControlButton label={t('player.previousEpisode')} onClick={() => goTo(previous, false)} className="max-sm:hidden">
              <SkipBack aria-hidden="true" className="size-5" />
            </ControlButton>
          ) : null}
          {next ? (
            <ControlButton label={t('player.nextEpisode')} onClick={() => goTo(next, false)}>
              <SkipForward aria-hidden="true" className="size-5" />
            </ControlButton>
          ) : null}
          <ControlButton label={t('player.back', { seconds: SKIP_SECONDS })} onClick={() => skip(-SKIP_SECONDS)} className="max-sm:hidden">
            <RotateCcw aria-hidden="true" className="size-5" />
          </ControlButton>
          <ControlButton label={t('player.forward', { seconds: SKIP_SECONDS })} onClick={() => skip(SKIP_SECONDS)} className="max-sm:hidden">
            <RotateCw aria-hidden="true" className="size-5" />
          </ControlButton>
          <ControlButton label={muted ? t('player.unmute') : t('player.mute')} pressed={muted} onClick={toggleMute} className="max-sm:hidden">
            <VolumeIcon aria-hidden="true" className="size-5" />
          </ControlButton>
          <input
            type="range"
            aria-label={t('player.volume')}
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(event) => changeVolume(Number(event.target.value))}
            className="player-range player-range-filled w-20 max-md:hidden"
            style={{ '--range-fill': `${(muted ? 0 : volume) * 100}%` } as CSSProperties}
          />
          <span className="ms-1 whitespace-nowrap text-xs font-semibold tabular-nums sm:ms-2 sm:text-sm">
            {clock(currentTime)} <span className="text-white/60">/ {clock(duration)}</span>
          </span>

          <span className="flex-1" />

          {textTracks.length > 0 ? (
            <ControlButton label={t('player.captions')} expanded={menu === 'captions'} onClick={() => openMenu('captions')}>
              {activeCaptions === null ? <CaptionsOff aria-hidden="true" className="size-5" /> : <Captions aria-hidden="true" className="size-5 text-gold" />}
            </ControlButton>
          ) : null}
          <ControlButton label={t('player.settings')} expanded={menu === 'settings'} onClick={() => openMenu('settings')}>
            <Settings aria-hidden="true" className="size-5" />
          </ControlButton>
          {canPictureInPicture ? (
            <ControlButton label={t('player.pictureInPicture')} pressed={pictureInPicture} onClick={togglePictureInPicture} className="max-sm:hidden">
              <PictureInPicture2 aria-hidden="true" className="size-5" />
            </ControlButton>
          ) : null}
          {onTheatreChange && !fullscreen ? (
            <ControlButton label={t('player.theatre')} pressed={theatre} onClick={() => onTheatreChange(!theatre)} className="max-lg:hidden">
              <RectangleHorizontal aria-hidden="true" className="size-5" />
            </ControlButton>
          ) : null}
          <ControlButton label={fullscreen ? t('player.exitFullscreen') : t('player.fullscreen')} pressed={fullscreen} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize aria-hidden="true" className="size-5" /> : <Maximize aria-hidden="true" className="size-5" />}
          </ControlButton>
        </div>
      </div>

      {/* The menus open above the bar; their texts follow the language of the page. */}
      {menu !== null && !ended ? (
        <div
          ref={menuRef}
          id={menuId}
          data-player-menu=""
          // The list of keyboard shortcuts is something to read, not a set of choices, so it is no menu.
          role={menu === 'settings' && settingsView === 'shortcuts' ? 'group' : 'menu'}
          aria-label={menu === 'captions' ? t('player.captions') : t('player.settings')}
          dir={i18n.dir()}
          className="absolute bottom-16 right-2 z-10 flex max-h-[calc(100%-5rem)] w-72 max-w-[calc(100%-1rem)] flex-col gap-0.5 overflow-y-auto rounded-2xl border border-white/15 bg-black/90 p-2 shadow-raised backdrop-blur sm:bottom-[4.5rem] sm:right-4"
        >
          {menu === 'captions' ? (
            <>
              <MenuChoice
                label={t('player.captionsOff')}
                checked={activeCaptions === null}
                onClick={() => {
                  chooseCaptions(null);
                  closeMenu(true);
                }}
              />
              {textTracks.map((track) => (
                <MenuChoice
                  key={track.url}
                  label={track.label}
                  checked={activeCaptions === track.languageCode}
                  onClick={() => {
                    chooseCaptions(track.languageCode);
                    closeMenu(true);
                  }}
                />
              ))}
            </>
          ) : settingsView === 'root' ? (
            <>
              <MenuRow label={t('player.speed')} value={rateLabel(rate)} onClick={() => setSettingsView('speed')} />
              {levels.length > 1 ? <MenuRow label={t('player.quality')} value={qualityValue} onClick={() => setSettingsView('quality')} /> : null}
              {audioTracks.length > 1 ? (
                <MenuRow label={t('player.audio')} value={audioTracks[audioTrack] ? audioLabel(audioTracks[audioTrack]) : undefined} onClick={() => setSettingsView('audio')} />
              ) : null}
              {next !== undefined ? (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={autoplayNext}
                  onClick={toggleAutoplayNext}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start text-sm font-semibold hover:bg-white/10 focus-visible:bg-white/15 focus-visible:outline-none"
                >
                  <span>{t('player.autoplayNext')}</span>
                  <span aria-hidden="true" className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', autoplayNext ? 'bg-gold' : 'bg-white/30')}>
                    <span className={cn('absolute top-0.5 size-4 rounded-full bg-white transition-[inset-inline-start]', autoplayNext ? 'start-[1.125rem]' : 'start-0.5')} />
                  </span>
                </button>
              ) : null}
              {touch ? null : <MenuRow label={t('player.shortcuts.title')} onClick={() => setSettingsView('shortcuts')} />}
            </>
          ) : (
            <>
              <button
                type="button"
                role={settingsView === 'shortcuts' ? undefined : 'menuitem'}
                onClick={() => setSettingsView('root')}
                className="mb-1 flex w-full items-center gap-2 rounded-xl border-b border-white/10 px-3 py-2.5 text-start text-sm font-bold hover:bg-white/10 focus-visible:bg-white/15 focus-visible:outline-none"
              >
                <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
                {settingsView === 'speed' ? t('player.speed') : settingsView === 'quality' ? t('player.quality') : settingsView === 'audio' ? t('player.audio') : t('player.shortcuts.title')}
              </button>
              {settingsView === 'speed'
                ? PLAYBACK_RATES.map((value) => (
                    <MenuChoice
                      key={value}
                      label={rateLabel(value)}
                      checked={rate === value}
                      onClick={() => {
                        changeRate(value);
                        setSettingsView('root');
                      }}
                    />
                  ))
                : null}
              {settingsView === 'quality' ? (
                <>
                  <MenuChoice
                    label={t('player.qualityAuto')}
                    checked={chosenLevel === -1}
                    onClick={() => {
                      setChosenLevel(-1);
                      engineRef.current?.setLevel(-1);
                      setSettingsView('root');
                    }}
                  />
                  {sortedLevels.map((level) => (
                    <MenuChoice
                      key={level.index}
                      label={`${level.height}p`}
                      checked={chosenLevel === level.index}
                      onClick={() => {
                        setChosenLevel(level.index);
                        engineRef.current?.setLevel(level.index);
                        setSettingsView('root');
                      }}
                    />
                  ))}
                </>
              ) : null}
              {settingsView === 'audio'
                ? audioTracks.map((track) => (
                    <MenuChoice
                      key={track.index}
                      label={audioLabel(track)}
                      checked={audioTrack === track.index}
                      onClick={() => {
                        setAudioTrack(track.index);
                        engineRef.current?.setAudioTrack(track.index);
                        setSettingsView('root');
                      }}
                    />
                  ))
                : null}
              {settingsView === 'shortcuts' ? (
                <dl className="flex flex-col gap-1.5 px-3 py-1 text-sm">
                  {shortcuts.map(([keys, meaning]) => (
                    <div key={keys} className="flex items-baseline justify-between gap-3">
                      <dt className="text-white/80">{meaning}</dt>
                      <dd dir="ltr" className="shrink-0 rounded-md bg-white/15 px-1.5 py-0.5 text-xs font-bold">
                        {keys}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
