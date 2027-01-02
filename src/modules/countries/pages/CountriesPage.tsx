import { Globe2, Star } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { CardGridSkeleton, EmptyState, FilterSelect, FilterToggle, SearchInput, SectionHeading } from '@/shared/ui';

import { CountryCard, CountryFeatureCard } from '../components/CountryCards';
import { PreferredCountryBar } from '../components/PreferredCountryBar';
import { useCountries, useCountryNames } from '../hooks/useCountries';
import { CONTINENTS, isContinent } from '../types/country.types';
import type { CountrySort, CountrySummary } from '../types/country.types';

const FILTER_KEYS = ['q', 'continent', 'sort', 'content'] as const;
const SORTS = ['Featured', 'Name', 'Content'] as const satisfies readonly CountrySort[];

function hasSomething(country: CountrySummary): boolean {
  return country.contentCount + country.channelCount + country.peopleCount + country.representativeCount > 0;
}

/**
 * Every country of the platform. The list is small enough to arrive whole, so searching and filtering happen in the
 * page and answer while the visitor types, in whatever language the names are shown.
 */
export function CountriesPage() {
  const { t, i18n } = useTranslation(['directory', 'navigation', 'common']);
  const format = useFormatters();
  const { filters, hasFilters, setFilter } = useListParams(FILTER_KEYS);
  const countries = useCountries();
  const names = useCountryNames();
  const continent = isContinent(filters.continent) ? filters.continent : undefined;
  const sort = SORTS.find((value) => value === filters.sort) ?? 'Featured';
  const onlyWithContent = filters.content === 'true';

  const listed = useMemo(() => {
    const collator = new Intl.Collator(i18n.language, { sensitivity: 'base' });
    const term = filters.q.trim().toLocaleLowerCase(i18n.language);
    const byName = (left: { label: string }, right: { label: string }) => collator.compare(left.label, right.label);

    const entries = (countries.data ?? [])
      .map((country) => ({ country, label: names.label(country) }))
      .filter(({ country, label }) => {
        if (continent && country.continent !== continent) {
          return false;
        }

        if (onlyWithContent && !hasSomething(country)) {
          return false;
        }

        return (
          term === '' ||
          label.toLocaleLowerCase(i18n.language).includes(term) ||
          country.nameAr.includes(term) ||
          country.nameEn.toLowerCase().includes(term) ||
          country.code.toLowerCase() === term
        );
      });

    if (sort === 'Name') {
      return entries.sort(byName);
    }

    if (sort === 'Content') {
      return entries.sort((left, right) => right.country.contentCount - left.country.contentCount || byName(left, right));
    }

    return entries.sort(
      (left, right) => Number(right.country.isFeatured) - Number(left.country.isFeatured) || left.country.displayOrder - right.country.displayOrder || byName(left, right),
    );
  }, [countries.data, names, continent, onlyWithContent, filters.q, sort, i18n.language]);

  // The featured countries get a row of their own while nothing narrows the list; a search or a filter shows one list.
  const showFeatured = !hasFilters;
  const featured = showFeatured ? listed.filter(({ country }) => country.isFeatured) : [];
  const rest = showFeatured ? listed.filter(({ country }) => !country.isFeatured) : listed;

  return (
    <div className="bg-deep">
      <Seo title={t('countries.title')} description={t('countries.subtitle')} />
      <PageHero
        title={t('countries.title')}
        subtitle={t('countries.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:main.countries') }]}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('countries.searchLabel')} tone="dark" className="lg:max-w-md" />
          <FilterSelect
            tone="dark"
            label={t('countries.continentLabel')}
            value={continent ?? ''}
            onValueChange={(value) => setFilter('continent', value)}
            allLabel={t('countries.allContinents')}
            options={CONTINENTS.map((value) => ({ value, label: t(`common:enums.continent.${value}`) }))}
          />
          <FilterSelect
            tone="dark"
            label={t('countries.sortLabel')}
            value={sort}
            onValueChange={(value) => setFilter('sort', value === 'Featured' ? '' : value)}
            options={SORTS.map((value) => ({ value, label: t(`countries.sort.${value}`) }))}
          />
          <FilterToggle tone="dark" label={t('countries.withContentOnly')} checked={onlyWithContent} onCheckedChange={(checked) => setFilter('content', checked ? 'true' : '')} />
        </div>
      </PageHero>

      <div className="container-page flex flex-col gap-12 pb-16 pt-4" aria-busy={countries.isFetching}>
        <PreferredCountryBar />
        <QueryState
          query={countries}
          tone="dark"
          skeleton={<CardGridSkeleton tone="dark" count={12} />}
          isEmpty={() => listed.length === 0}
          empty={<EmptyState tone="dark" title={t('countries.empty')} description={hasFilters ? t('common:state.emptyFiltered') : undefined} />}
        >
          {() => (
            <>
              {featured.length > 0 ? (
                <section className="flex flex-col gap-6">
                  <SectionHeading tone="dark" title={t('countries.featuredTitle')} icon={<Star aria-hidden="true" className="size-7" />} />
                  <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {featured.map(({ country, label }, index) => (
                      <li key={country.id}>
                        <CountryFeatureCard country={country} label={label} eager={index < 4} />
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {rest.length > 0 ? (
                <section className="flex flex-col gap-6">
                  <SectionHeading
                    tone="dark"
                    title={t('countries.allTitle')}
                    subtitle={t('countries.count', { formatted: format.number(listed.length) })}
                    icon={<Globe2 aria-hidden="true" className="size-7" />}
                  />
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {rest.map(({ country, label }, index) => (
                      <li key={country.id}>
                        <CountryCard country={country} label={label} eager={featured.length === 0 && index < 12} />
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          )}
        </QueryState>
      </div>
    </div>
  );
}
