import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatDuration } from '@/shared/utils/format';

import { isEmbeddedSource, resolveMediaSource } from './mediaSource';
import { MediaUnavailable } from './VideoPlayer';

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

export interface AudioPlayerProps {
  url: string | null | undefined;
  title: string;
  subtitle?: string | null;
  /** Called when playback starts, once for every address the player is given. */
  onPlay?: () => void;
}

export function AudioPlayer({ url, title, subtitle, onPlay }: AudioPlayerProps) {
  const { t } = useTranslation(['media', 'common']);
  const audioRef = useRef<HTMLAudioElement>(null);
  const seekId = useId();
  const speedId = useId();
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState<number>(1);
  const [failed, setFailed] = useState(false);
  const reportedPlay = useRef(false);
  const source = resolveMediaSource(url);

  useEffect(() => {
    reportedPlay.current = false;
    setFailed(false);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [url]);

  if (!source || isEmbeddedSource(source)) {
    return <MediaUnavailable title={t('player.unavailableTitle')} description={t('player.unavailableBody')} sourceUrl={source?.originalUrl ?? null} />;
  }

  if (failed) {
    return <MediaUnavailable title={t('player.unavailableTitle')} description={t('player.errorBody')} sourceUrl={source.url} />;
  }

  const toggle = () => {
    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    if (audio.paused) {
      void audio.play().catch(() => setFailed(true));
    } else {
      audio.pause();
    }
  };

  const seek = (value: number) => {
    const audio = audioRef.current;

    if (audio && Number.isFinite(value)) {
      audio.currentTime = value;
      setCurrentTime(value);
    }
  };

  const changeRate = (value: number) => {
    setRate(value);

    if (audioRef.current) {
      audioRef.current.playbackRate = value;
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;

    if (audio) {
      audio.muted = !audio.muted;
      setMuted(audio.muted);
    }
  };

  return (
    <section aria-label={t('player.audioTitle')} className="relative overflow-hidden rounded-3xl border border-gold/30 bg-deep p-5 text-white shadow-raised sm:p-7">
      <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-15" />
      <audio
        ref={audioRef}
        src={source.url}
        preload="metadata"
        onPlay={() => {
          setPlaying(true);

          if (!reportedPlay.current) {
            reportedPlay.current = true;
            onPlay?.();
          }
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onError={() => setFailed(true)}
      />
      <div className="relative flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? t('player.pause') : t('player.play')}
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-gold text-deep transition-transform hover:scale-105"
          >
            {playing ? <Pause aria-hidden="true" className="size-7" /> : <Play aria-hidden="true" className="size-7 translate-x-0.5" />}
          </button>
          <div className="flex min-w-0 flex-col">
            <p className="truncate text-xl font-bold">{title}</p>
            {subtitle ? <p className="truncate text-base text-on-deep-muted">{subtitle}</p> : null}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={seekId} className="sr-only">
            {t('player.seek')}
          </label>
          <input
            id={seekId}
            type="range"
            dir="ltr"
            min={0}
            max={duration || 0}
            step={1}
            value={Math.min(currentTime, duration || 0)}
            disabled={duration === 0}
            onChange={(event) => seek(Number(event.target.value))}
            className="h-2 w-full cursor-pointer accent-gold"
          />
          <div dir="ltr" className="flex items-center justify-between text-sm font-medium text-on-deep-muted">
            <span>{formatDuration(currentTime) ?? '0:00'}</span>
            <span>{formatDuration(duration) ?? '0:00'}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? t('player.unmute') : t('player.mute')}
            aria-pressed={muted}
            className="inline-flex size-11 items-center justify-center rounded-full border border-white/25 text-white hover:border-gold hover:text-gold"
          >
            {muted ? <VolumeX aria-hidden="true" className="size-5" /> : <Volume2 aria-hidden="true" className="size-5" />}
          </button>
          <div className="flex items-center gap-2">
            <label htmlFor={speedId} className="text-sm font-semibold text-on-deep-muted">
              {t('player.speed')}
            </label>
            <select
              id={speedId}
              dir="ltr"
              value={rate}
              onChange={(event) => changeRate(Number(event.target.value))}
              className="h-10 rounded-full border border-white/25 bg-deep-raised px-3 text-sm font-semibold text-white"
            >
              {PLAYBACK_RATES.map((value) => (
                <option key={value} value={value}>
                  {value}x
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </section>
  );
}
