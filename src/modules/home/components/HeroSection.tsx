import { LayoutGrid, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useCurrentLanguage } from '@/i18n/useLanguages';
import { toPlatformIdentity, usePublicSettings } from '@/modules/platform/hooks/usePlatform';
import { useStationCount } from '@/modules/stations/hooks/useStations';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { LinkButton } from '@/shared/ui/Button';

import type { HomeData } from '../types/home.types';

import { HeroArt } from './HeroArt';

interface HeroCopy {
  headline: string;
  title: string | null;
  subtitle: string;
  /** True until the texts an administrator may have entered are known. */
  pending: boolean;
}

function useHeroCopy(home: HomeData | undefined): HeroCopy {
  const { t } = useTranslation(['home', 'common']);
  const settings = usePublicSettings();
  const { backendCode } = useCurrentLanguage();
  const known = home?.settings ?? settings.data;
  const identity = toPlatformIdentity(known, backendCode);

  // The texts an administrator entered for this language win; without them the interface's own translation is used.
  return {
    headline: identity.slogan ?? t('common:brand.slogan'),
    title: identity.heroTitle,
    subtitle: identity.heroSubtitle ?? t('hero.subtitle'),
    pending: !known && settings.isPending,
  };
}

function Stat({ value, label }: { value: number; label: string }) {
  const format = useFormatters();

  if (value <= 0) {
    return null;
  }

  return (
    <div className="flex flex-col-reverse border-s-2 border-gold/60 ps-4">
      <dt className="text-base font-medium text-on-deep-muted">{label}</dt>
      <dd className="text-3xl font-bold leading-tight text-white sm:text-4xl">{format.number(value)}</dd>
    </div>
  );
}

export function HeroSection({ home }: { home: HomeData | undefined }) {
  const { t } = useTranslation(['home', 'common']);
  const copy = useHeroCopy(home);
  const stationCount = useStationCount();

  return (
    <section className="relative overflow-hidden bg-deep text-white">
      <div aria-hidden="true" className="pattern-gold absolute inset-0 opacity-20" />
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-primary/55 via-deep/40 to-deep" />
      <div className="container-page relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-20">
        <div className="flex flex-col gap-6">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-gold/50 bg-white/5 px-4 py-1.5 text-base font-semibold text-gold">
            {t('hero.eyebrow')}
          </p>
          <h1 className="text-4xl font-bold leading-[1.35] sm:text-5xl sm:leading-[1.3] lg:text-6xl lg:leading-[1.3]">{copy.headline}</h1>
          <div className="gold-rule" />
          {copy.pending ? (
            // While the settings are on their way, the room the title and the subtitle usually take is held free.
            // Drawing the built-in texts first and swapping them a moment later moved the whole first screen.
            <div aria-hidden="true" className="flex flex-col gap-6">
              <div className="h-[4.875rem] sm:h-[3.05rem]" />
              <div className="h-9" />
            </div>
          ) : (
            <>
              {copy.title ? <p className="text-2xl font-semibold leading-relaxed text-gold sm:text-3xl">{copy.title}</p> : null}
              <p className="max-w-2xl text-lg leading-9 text-on-deep-muted sm:text-xl">{copy.subtitle}</p>
            </>
          )}
          <div className="flex flex-wrap gap-3 pt-2">
            <LinkButton to="/watch" variant="gold" size="lg" icon={<Play aria-hidden="true" className="size-5 fill-current rtl:-scale-x-100" />}>
              {t('hero.primaryCta')}
            </LinkButton>
            <LinkButton to="/stations" variant="outlineLight" size="lg" icon={<LayoutGrid aria-hidden="true" className="size-5" />}>
              {t('hero.secondaryCta')}
            </LinkButton>
          </div>
          <dl className="flex min-h-[5.15rem] flex-wrap gap-x-10 gap-y-5 pt-4 sm:min-h-[5.65rem]">
            {/*
              The number of stations is a request of its own and leads the row. The other two numbers wait for it:
              drawn first, they were pushed aside when it arrived, which a slow connection made visible once the home
              data began to arrive early. If that request fails, the row is drawn without the stations.
            */}
            <Stat value={stationCount.data ?? 0} label={t('hero.stationsStat')} />
            {stationCount.isPending ? null : (
              <>
                <Stat value={home?.academies.length ?? 0} label={t('hero.academiesStat')} />
                <Stat value={home?.settings.supportedLanguages.length ?? 0} label={t('hero.languagesStat')} />
              </>
            )}
          </dl>
        </div>
        <div className="mx-auto w-full max-w-md lg:max-w-none">
          <HeroArt className="h-auto w-full drop-shadow-[0_24px_60px_rgb(0_0_0/0.35)]" />
        </div>
      </div>
    </section>
  );
}
