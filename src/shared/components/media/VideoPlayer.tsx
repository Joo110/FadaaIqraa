import { ArrowUpRight, MonitorOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/shared/ui/Badge';
import { cn } from '@/shared/utils/cn';

import { resolveMediaSource } from './mediaSource';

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
        'relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl border border-gold/30 bg-deep px-6 text-center text-white',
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
}

export function VideoPlayer({ url, title, poster, live = false, unavailableTitle, unavailableDescription }: VideoPlayerProps) {
  const { t } = useTranslation(['media', 'common']);
  const source = useMemo(() => resolveMediaSource(url), [url]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  useEffect(() => {
    const video = videoRef.current;

    if (!video || source?.kind !== 'hls') {
      return;
    }

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = source.url;
      return;
    }

    let disposed = false;
    let destroy: (() => void) | undefined;

    void import('hls.js')
      .then(({ default: Hls }) => {
        if (disposed) {
          return;
        }

        if (!Hls.isSupported()) {
          setFailed(true);
          return;
        }

        const hls = new Hls();
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setFailed(true);
          }
        });
        hls.loadSource(source.url);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      })
      .catch(() => setFailed(true));

    return () => {
      disposed = true;
      destroy?.();
    };
  }, [source]);

  if (!source) {
    return <MediaUnavailable title={unavailableTitle ?? t('player.unavailableTitle')} description={unavailableDescription ?? t('player.unavailableBody')} />;
  }

  if (failed) {
    return <MediaUnavailable title={t('player.unavailableTitle')} description={t('player.errorBody')} sourceUrl={source.kind === 'youtube' ? source.originalUrl : source.url} />;
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-3xl border border-gold/30 bg-black shadow-raised">
      {source.kind === 'youtube' ? (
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
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full bg-black"
        />
      )}
      {live ? (
        <Badge tone="live" className="pointer-events-none absolute start-4 top-4">
          {t('live.badge')}
        </Badge>
      ) : null}
    </div>
  );
}
