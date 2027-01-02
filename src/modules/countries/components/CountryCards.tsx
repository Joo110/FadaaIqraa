import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';

import type { CountrySummary } from '../types/country.types';

import { CountryFlag } from './CountryFlag';

/** What a country has to show, in a few words: only the figures that are not zero. */
export function useCountryFigures(): (country: CountrySummary) => string[] {
  const { t } = useTranslation('directory');
  const format = useFormatters();

  return (country) =>
    [
      country.contentCount > 0 ? t('countries.card.content', { formatted: format.number(country.contentCount) }) : null,
      country.channelCount > 0 ? t('countries.card.channels', { formatted: format.number(country.channelCount) }) : null,
      country.peopleCount > 0 ? t('countries.card.people', { formatted: format.number(country.peopleCount) }) : null,
      country.representativeCount > 0 ? t('countries.card.representatives', { formatted: format.number(country.representativeCount) }) : null,
    ].filter((entry): entry is string => entry !== null);
}

interface CountryCardProps {
  country: CountrySummary;
  /** The name in the language of the interface. */
  label: string;
  /** True for the first cards of the page, whose flags are on the first screen. */
  eager?: boolean;
}

/** One country of the long list: its flag, its name and, when it has any, what it has to show. */
export function CountryCard({ country, label, eager = false }: CountryCardProps) {
  const figures = useCountryFigures()(country);

  return (
    <Link
      to={`/countries/${country.slug}`}
      className="group flex h-full items-center gap-3 rounded-xl border border-white/10 bg-deep-raised p-3 transition-colors hover:border-gold focus-visible:border-gold"
    >
      <CountryFlag code={country.code} eager={eager} className="w-10" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base font-semibold text-white group-hover:text-gold">
          <bdi>{label}</bdi>
        </span>
        {figures.length > 0 ? <span className="truncate text-sm text-on-deep-muted">{figures.join(' · ')}</span> : null}
      </span>
    </Link>
  );
}

/** A featured country: its cover picture when the administration gave it one, its flag otherwise. */
export function CountryFeatureCard({ country, label, eager = false }: CountryCardProps) {
  const figures = useCountryFigures()(country);

  return (
    <Link
      to={`/countries/${country.slug}`}
      className="group relative isolate flex aspect-[16/10] overflow-hidden rounded-2xl border border-gold/30 bg-deep-raised transition-colors hover:border-gold focus-visible:border-gold"
    >
      {country.coverImageUrl ? (
        <SmartImage src={country.coverImageUrl} alt="" priority={eager ? 'high' : 'lazy'} className="absolute inset-0 -z-10 size-full" fallback={null} />
      ) : (
        <span aria-hidden="true" className="absolute inset-0 -z-10 grid place-items-center">
          <span className="pattern-gold absolute inset-0 opacity-25" />
          <CountryFlag code={country.code} eager={eager} className="relative w-2/5 rounded-md shadow-raised" />
        </span>
      )}
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-deep via-deep/55 to-transparent" />
      <span className="mt-auto flex w-full items-center gap-3 p-4">
        {country.coverImageUrl ? <CountryFlag code={country.code} eager={eager} className="w-9" /> : null}
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-lg font-bold text-white group-hover:text-gold">
            <bdi>{label}</bdi>
          </span>
          {figures.length > 0 ? <span className="truncate text-sm text-on-deep-muted">{figures.join(' · ')}</span> : null}
        </span>
      </span>
    </Link>
  );
}
