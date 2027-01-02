import { ArrowUpRight, ChevronLeft, ChevronRight, Clock, Info, Languages, Pause, Play, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { FavoriteButton, WatchLaterButton } from '@/modules/favorites/components/LibraryButtons';
import { SmartImage } from '@/shared/components/SmartImage';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { Badge } from '@/shared/ui/Badge';
import { IconButton } from '@/shared/ui/Button';
import { buttonClasses } from '@/shared/ui/Button';
import type { ButtonStyleOptions } from '@/shared/ui/Button';
import { cn } from '@/shared/utils/cn';
import { formatDuration } from '@/shared/utils/format';
import { isHttpUrl, isSitePath } from '@/shared/utils/url';

import { HERO_COVER_SIZES, HERO_IMAGE_SIZES, HERO_NARROW_QUERY } from '../constants';
import type { HeroBanner } from '../types/home.types';

import { HeroArt } from './HeroArt';

/** How long a banner stays before the next one takes its place. */
const ROTATION_MS = 8000;
/** How long a banner has to be on the screen before its preview video is fetched. */
const PREVIEW_DELAY_MS = 1800;
/** The preview is for screens that are wide enough to be a desk or a television, never for a phone on mobile data. */
const PREVIEW_QUERY = '(min-width: 1024px)';

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** True when the visitor asked the browser to use less data; no video is fetched for them. */
function savesData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;

  return connection?.saveData === true;
}

/**
 * A button of a banner. A path of this site is opened inside the application; a web address opens in a new tab.
 * Anything else is not a link the API would have stored, and is not rendered.
 */
function BannerAction({ to, variant, icon, children }: { to: string; variant: ButtonStyleOptions['variant']; icon: ReactNode; children: ReactNode }) {
  const { t } = useTranslation();
  const className = buttonClasses({ variant, size: 'lg' });

  if (isSitePath(to)) {
    return (
      <Link to={to} className={className}>
        {icon}
        {children}
      </Link>
    );
  }

  if (!isHttpUrl(to)) {
    return null;
  }

  return (
    <a href={to} target="_blank" rel="noopener noreferrer" className={className}>
      {icon}
      {children}
      <ArrowUpRight aria-hidden="true" className="size-4" />
      <span className="sr-only">{t('a11y.externalLink')}</span>
    </a>
  );
}

function watchUrlOf(banner: HeroBanner): string | null {
  return banner.watchUrl ?? (banner.stationSlug ? `/stations/${banner.stationSlug}` : null);
}

/** What the banner leads to when the visitor wants to read about it first: its own link, or the page of what it features. */
function moreUrlOf(banner: HeroBanner): string | null {
  return banner.moreUrl ?? (banner.content && banner.watchUrl !== `/content/${banner.content.slug}` ? `/content/${banner.content.slug}` : null);
}

function Actions({ banner }: { banner: HeroBanner }) {
  const { t } = useTranslation(['home', 'common']);
  const watchUrl = watchUrlOf(banner);
  const moreUrl = moreUrlOf(banner);

  if (!watchUrl && !moreUrl && !banner.content) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      {watchUrl ? (
        <BannerAction to={watchUrl} variant="gold" icon={<Play aria-hidden="true" className="size-5 fill-current rtl:-scale-x-100" />}>
          {t('hero.primaryCta')}
        </BannerAction>
      ) : null}
      {moreUrl ? (
        <BannerAction to={moreUrl} variant="outlineLight" icon={<Info aria-hidden="true" className="size-5" />}>
          {t('banners.more')}
        </BannerAction>
      ) : null}
      {banner.content ? (
        <>
          <FavoriteButton type="Content" targetId={banner.content.id} name={banner.title} tone="dark" />
          <WatchLaterButton contentItemId={banner.content.id} name={banner.title} tone="dark" />
        </>
      ) : null}
    </div>
  );
}

/** The channel, and whether it is on air: the first thing a visitor should know about a banner. */
function Labels({ banner }: { banner: HeroBanner }) {
  const { t } = useTranslation(['media', 'common']);
  const category = banner.content?.categoryName ?? banner.broadcast?.categoryName ?? null;

  if (!banner.isLive && !banner.stationName && !category && !banner.content) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {banner.isLive ? <Badge tone="live">{t('live.badge')}</Badge> : null}
      {banner.content ? <Badge tone="onDeep">{t(`common:enums.contentType.${banner.content.type}`)}</Badge> : null}
      {category ? (
        <Badge tone="onDeep">
          <bdi>{category}</bdi>
        </Badge>
      ) : null}
      {banner.stationName && banner.stationSlug ? (
        <Link to={`/stations/${banner.stationSlug}`} className="rounded-full">
          <Badge tone="onDeep">{banner.stationName}</Badge>
        </Link>
      ) : null}
    </div>
  );
}

/** What is known about the featured item: who presents it, how long it is, which language it is in. */
function Facts({ banner }: { banner: HeroBanner }) {
  const { t } = useTranslation('common');
  const item = banner.content;
  const duration = formatDuration(item?.durationSeconds ?? banner.broadcast?.recordingDurationSeconds ?? null);
  const language = item ? (item.displayLanguageCode || item.languageCode).toUpperCase() : null;

  if (!item?.authorName && !duration && !language) {
    return null;
  }

  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base font-medium text-on-deep-muted">
      {item?.authorName ? (
        <li className="inline-flex items-center gap-2">
          <UserRound aria-hidden="true" className="size-5 text-gold" />
          <bdi>{item.authorName}</bdi>
        </li>
      ) : null}
      {duration ? (
        <li className="inline-flex items-center gap-2">
          <Clock aria-hidden="true" className="size-5 text-gold" />
          <span className="sr-only">{t('fields.duration')}</span>
          <span dir="ltr">{duration}</span>
        </li>
      ) : null}
      {language ? (
        <li className="inline-flex items-center gap-2">
          <Languages aria-hidden="true" className="size-5 text-gold" />
          <span className="sr-only">{t('language.contentLanguage')}</span>
          <span dir="ltr">{language}</span>
        </li>
      ) : null}
    </ul>
  );
}

/**
 * The silent preview of a banner. It is not part of the page until the banner has been shown on a wide screen for a
 * moment, so opening the home page never fetches a video; visitors who asked for less motion or less data never get it.
 */
function PreviewVideo({ src, active }: { src: string; active: boolean }) {
  const wide = useMediaQuery(PREVIEW_QUERY);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setReady(false);
    setPlaying(false);

    if (!active || !wide || prefersReducedMotion() || savesData()) {
      return undefined;
    }

    const timer = window.setTimeout(() => setReady(true), PREVIEW_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [src, active, wide]);

  if (!ready) {
    return null;
  }

  return (
    <video
      src={src}
      muted
      loop
      autoPlay
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      onPlaying={() => setPlaying(true)}
      onError={() => setReady(false)}
      className={cn('absolute inset-0 size-full object-cover transition-opacity duration-700', playing ? 'opacity-100' : 'opacity-0')}
    />
  );
}

interface SlideProps {
  banner: HeroBanner;
  first: boolean;
  moving: boolean;
  /** True when the marks and arrows of the carousel lie over the lower edge, which then needs room for them. */
  controls: boolean;
  onFirstPicture?: () => void;
}

/** The least height of a cinematic banner: a short text does not make the hero lower than its picture deserves. */
const CINEMATIC_MIN_HEIGHT = 'min-h-[30rem] sm:min-h-[34rem] lg:min-h-[40rem]';

/**
 * The room of a cinematic banner, held free while the home answer is on its way in a browser that saw such a banner
 * on its last visit. What follows the hero then stays where it is when the banner arrives.
 */
export function CinematicHeroPlaceholder() {
  return <div aria-hidden="true" data-hero-placeholder="" className={cn('bg-deep', CINEMATIC_MIN_HEIGHT)} />;
}

/** A banner whose picture fills the hero, with its text over the lower part of it. */
function CinematicSlide({ banner, first, moving, controls, onFirstPicture }: SlideProps) {
  const narrow = useMediaQuery(HERO_NARROW_QUERY);
  const picture = (narrow ? banner.mobileImageUrl : null) ?? banner.imageUrl ?? banner.content?.thumbnailUrl ?? banner.broadcast?.thumbnailUrl ?? null;

  return (
    <>
      <div className="absolute inset-0">
        <SmartImage
          key={`${banner.id}:${picture ?? ''}`}
          src={picture}
          alt=""
          // The first banner is the largest thing on the first screen; the others are fetched when they are shown.
          priority={first ? 'high' : 'lazy'}
          onSettled={first ? onFirstPicture : undefined}
          sizes={HERO_COVER_SIZES}
          className={cn('size-full', moving && 'animate-rise motion-reduce:animate-none')}
          fallback={<div className="pattern-gold size-full opacity-20" />}
        />
        {banner.previewVideoUrl ? <PreviewVideo src={banner.previewVideoUrl} active /> : null}
        {/* Two veils: one under the text along the bottom, one along the side the text starts on. */}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-deep via-deep/70 to-deep/15" />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-deep/85 via-deep/30 to-transparent rtl:bg-linear-to-l" />
      </div>
      <div className={cn('container-page relative flex flex-col justify-end pt-24', CINEMATIC_MIN_HEIGHT, controls ? 'pb-24 lg:pb-28' : 'pb-12 lg:pb-16')}>
        <div className={cn('flex max-w-3xl flex-col gap-4', moving && 'animate-rise motion-reduce:animate-none')}>
          <Labels banner={banner} />
          <h1 dir="auto" className="text-3xl font-bold leading-[1.4] text-balance sm:text-5xl sm:leading-[1.3] lg:text-6xl lg:leading-[1.25]">
            {banner.title}
          </h1>
          {banner.description ? (
            <p dir="auto" className="line-clamp-3 max-w-2xl text-lg leading-8 text-on-deep-muted sm:text-xl sm:leading-9">
              {banner.description}
            </p>
          ) : null}
          <Facts banner={banner} />
          <Actions banner={banner} />
        </div>
      </div>
    </>
  );
}

/** A banner that shows its text beside a framed picture: the layout the banners had before the cinematic one. */
function SplitSlide({ banner, first, moving, controls, onFirstPicture }: SlideProps) {
  return (
    <>
      <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-20" />
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-primary/55 via-deep/40 to-deep" />
      <div className={cn('container-page relative pt-12 sm:pt-16 lg:pt-20', controls ? 'pb-24 sm:pb-28' : 'pb-12 sm:pb-16 lg:pb-20')}>
        <div className={cn('grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]', moving && 'animate-rise motion-reduce:animate-none')}>
          <div className="flex min-w-0 flex-col gap-6">
            <Labels banner={banner} />
            <h1 dir="auto" className="text-4xl font-bold leading-[1.35] sm:text-5xl sm:leading-[1.3]">
              {banner.title}
            </h1>
            <div className="gold-rule" />
            {banner.description ? (
              <p dir="auto" className="max-w-2xl text-lg leading-9 text-on-deep-muted sm:text-xl">
                {banner.description}
              </p>
            ) : null}
            <Facts banner={banner} />
            <Actions banner={banner} />
          </div>
          <div className="mx-auto w-full max-w-xl lg:max-w-none">
            {banner.imageUrl ? (
              <SmartImage
                key={banner.id}
                src={banner.imageUrl}
                alt=""
                priority={first ? 'high' : 'lazy'}
                onSettled={first ? onFirstPicture : undefined}
                sizes={HERO_IMAGE_SIZES}
                className="aspect-video w-full rounded-3xl border border-gold/30 shadow-raised"
                fallback={<HeroArt className="size-full" />}
              />
            ) : (
              <HeroArt className="h-auto w-full drop-shadow-[0_24px_60px_rgb(0_0_0/0.35)]" />
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * The banners at the top of the home page, one at a time. They change by themselves unless the visitor asked for
 * less motion, paused them, or is pointing at or working inside them. The visitor moves between them with the
 * arrows, the marks under them, the arrow keys, or a swipe.
 */
export function HeroBanners({ banners, onFirstPicture }: { banners: HeroBanner[]; onFirstPicture?: () => void }) {
  const { t } = useTranslation(['home', 'media', 'common']);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(prefersReducedMotion);
  const [engaged, setEngaged] = useState(false);
  // Set once the visitor or the timer changed the banner: only then does a banner arrive with a movement.
  const [moved, setMoved] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const count = banners.length;
  const current = Math.min(index, count - 1);
  const banner = banners[current] as HeroBanner;
  const rotating = count > 1 && !paused && !engaged;
  const cinematic = banner.layout === 'Cinematic';

  useEffect(() => {
    if (!rotating) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setMoved(true);
        setIndex((value) => (value + 1) % count);
      }
    }, ROTATION_MS);

    return () => window.clearInterval(timer);
  }, [rotating, count]);

  const show = (next: number) => {
    setMoved(true);
    setIndex((next + count) % count);
  };

  const Slide = cinematic ? CinematicSlide : SplitSlide;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('banners.label')}
      onMouseEnter={() => setEngaged(true)}
      onMouseLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setEngaged(false);
        }
      }}
      onKeyDown={(event) => {
        if (count < 2 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') || (event.target as HTMLElement).closest('input, textarea, select')) {
          return;
        }

        const forward = window.getComputedStyle(event.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';

        show(current + (event.key === forward ? 1 : -1));
      }}
      onTouchStart={(event) => {
        const point = event.touches[0];

        touch.current = point ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={(event) => {
        const start = touch.current;
        const point = event.changedTouches[0];

        touch.current = null;

        if (!start || !point || count < 2) {
          return;
        }

        const across = point.clientX - start.x;

        // A swipe is mostly sideways and longer than a slip of the thumb; anything else is the page being scrolled.
        if (Math.abs(across) < 48 || Math.abs(across) < Math.abs(point.clientY - start.y) * 1.5) {
          return;
        }

        const forward = window.getComputedStyle(event.currentTarget).direction === 'rtl' ? 1 : -1;

        show(current + (Math.sign(across) === forward ? 1 : -1));
      }}
      className="relative isolate overflow-hidden bg-deep text-white"
    >
      <div
        key={banner.id}
        role="group"
        aria-roledescription="slide"
        aria-label={t('banners.slide', { current: current + 1, total: count })}
        // Announced when the visitor changes the banner; silent while the banners change by themselves.
        aria-live={rotating ? 'off' : 'polite'}
      >
        <Slide banner={banner} first={current === 0} moving={moved} controls={count > 1} onFirstPicture={onFirstPicture} />
      </div>

      {count > 1 ? (
        <div className="absolute inset-x-0 bottom-6 sm:bottom-8">
          <div className="container-page flex items-center justify-between gap-4">
            <ol aria-label={t('banners.choose')} className="flex min-w-0 items-center gap-2">
              {banners.map((candidate, position) => (
                <li key={candidate.id}>
                  <button
                    type="button"
                    aria-label={t('banners.slide', { current: position + 1, total: count })}
                    aria-current={position === current ? 'true' : undefined}
                    onClick={() => show(position)}
                    className="group flex h-10 items-center"
                  >
                    <span
                      className={cn(
                        'block h-1.5 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none',
                        position === current ? 'w-10 bg-gold' : 'w-5 bg-white/45 group-hover:bg-white/80',
                      )}
                    />
                  </button>
                </li>
              ))}
            </ol>
            <div className="flex shrink-0 items-center gap-1">
              <IconButton tone="dark" label={t('banners.previous')} onClick={() => show(current - 1)}>
                <ChevronRight aria-hidden="true" className="size-6 ltr:rotate-180" />
              </IconButton>
              <IconButton tone="dark" label={t('banners.next')} onClick={() => show(current + 1)}>
                <ChevronLeft aria-hidden="true" className="size-6 ltr:rotate-180" />
              </IconButton>
              <IconButton tone="dark" label={paused ? t('banners.play') : t('banners.pause')} aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
                {paused ? <Play aria-hidden="true" className="size-5" /> : <Pause aria-hidden="true" className="size-5" />}
              </IconButton>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
