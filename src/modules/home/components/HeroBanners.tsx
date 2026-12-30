import { ArrowUpRight, ChevronLeft, ChevronRight, Info, Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { SmartImage } from '@/shared/components/SmartImage';
import { Badge, IconButton } from '@/shared/ui';
import { buttonClasses } from '@/shared/ui/Button';
import type { ButtonStyleOptions } from '@/shared/ui/Button';
import { isHttpUrl, isSitePath } from '@/shared/utils/url';

import { HERO_IMAGE_SIZES } from '../constants';
import type { HeroBanner } from '../types/home.types';

import { HeroArt } from './HeroArt';

/** How long a banner stays before the next one takes its place. */
const ROTATION_MS = 8000;

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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

/**
 * The banners an administrator put on the home page, one at a time, in place of the default hero. They change by
 * themselves unless the visitor asked for less motion, paused them, or is pointing at or working inside them.
 */
export function HeroBanners({ banners, onFirstPicture }: { banners: HeroBanner[]; onFirstPicture?: () => void }) {
  const { t } = useTranslation(['home', 'media', 'common']);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(prefersReducedMotion);
  const [engaged, setEngaged] = useState(false);
  const count = banners.length;
  const current = Math.min(index, count - 1);
  const banner = banners[current] as HeroBanner;
  const rotating = count > 1 && !paused && !engaged;

  useEffect(() => {
    if (!rotating) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setIndex((value) => (value + 1) % count);
      }
    }, ROTATION_MS);

    return () => window.clearInterval(timer);
  }, [rotating, count]);

  const go = (offset: number) => setIndex((current + offset + count) % count);
  const watchUrl = banner.watchUrl ?? (banner.stationSlug ? `/stations/${banner.stationSlug}` : null);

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
      className="relative overflow-hidden bg-deep text-white"
    >
      <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-20" />
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-primary/55 via-deep/40 to-deep" />
      <div className="container-page relative flex flex-col gap-8 py-12 sm:py-16 lg:py-20">
        <div
          role="group"
          aria-roledescription="slide"
          aria-label={t('banners.slide', { current: current + 1, total: count })}
          // Announced when the visitor changes the banner; silent while the banners change by themselves.
          aria-live={rotating ? 'off' : 'polite'}
          className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]"
        >
          <div className="flex min-w-0 flex-col gap-6">
            {banner.isLive || banner.stationName ? (
              <div className="flex flex-wrap items-center gap-2">
                {banner.isLive ? <Badge tone="live">{t('media:live.badge')}</Badge> : null}
                {banner.stationName && banner.stationSlug ? (
                  <Link to={`/stations/${banner.stationSlug}`} className="rounded-full">
                    <Badge tone="onDeep">{banner.stationName}</Badge>
                  </Link>
                ) : null}
              </div>
            ) : null}
            <h1 dir="auto" className="text-4xl font-bold leading-[1.35] sm:text-5xl sm:leading-[1.3]">
              {banner.title}
            </h1>
            <div className="gold-rule" />
            {banner.description ? (
              <p dir="auto" className="max-w-2xl text-lg leading-9 text-on-deep-muted sm:text-xl">
                {banner.description}
              </p>
            ) : null}
            {watchUrl || banner.moreUrl ? (
              <div className="flex flex-wrap gap-3 pt-2">
                {watchUrl ? (
                  <BannerAction to={watchUrl} variant="gold" icon={<Play aria-hidden="true" className="size-5 fill-current rtl:-scale-x-100" />}>
                    {t('hero.primaryCta')}
                  </BannerAction>
                ) : null}
                {banner.moreUrl ? (
                  <BannerAction to={banner.moreUrl} variant="outlineLight" icon={<Info aria-hidden="true" className="size-5" />}>
                    {t('banners.more')}
                  </BannerAction>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="mx-auto w-full max-w-xl lg:max-w-none">
            {banner.imageUrl ? (
              <SmartImage
                key={banner.id}
                src={banner.imageUrl}
                alt=""
                // The first banner is the largest thing on the first screen; the others are fetched when they are shown.
                priority={current === 0 ? 'high' : 'lazy'}
                onSettled={current === 0 ? onFirstPicture : undefined}
                sizes={HERO_IMAGE_SIZES}
                className="aspect-video w-full rounded-3xl border border-gold/30 shadow-raised"
                fallback={<HeroArt className="size-full" />}
              />
            ) : (
              <HeroArt className="h-auto w-full drop-shadow-[0_24px_60px_rgb(0_0_0/0.35)]" />
            )}
          </div>
        </div>

        {count > 1 ? (
          <div className="flex items-center gap-2">
            <IconButton tone="dark" label={t('banners.previous')} onClick={() => go(-1)}>
              <ChevronRight aria-hidden="true" className="size-6 ltr:rotate-180" />
            </IconButton>
            <span aria-hidden="true" className="min-w-16 text-center text-base font-semibold text-on-deep-muted">
              {t('banners.slide', { current: current + 1, total: count })}
            </span>
            <IconButton tone="dark" label={t('banners.next')} onClick={() => go(1)}>
              <ChevronLeft aria-hidden="true" className="size-6 ltr:rotate-180" />
            </IconButton>
            <IconButton tone="dark" label={paused ? t('banners.play') : t('banners.pause')} aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
              {paused ? <Play aria-hidden="true" className="size-5" /> : <Pause aria-hidden="true" className="size-5" />}
            </IconButton>
          </div>
        ) : null}
      </div>
    </section>
  );
}
