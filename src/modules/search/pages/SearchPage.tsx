import { Clock, Search, TrendingUp, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { ContentGrid } from '@/modules/content';
import { CONTENT_TYPES } from '@/modules/content/types/content.types';
import type { ContentType } from '@/modules/content/types/content.types';
import { CountrySelect } from '@/modules/countries';
import { CountryCard } from '@/modules/countries/components/CountryCards';
import { useCountryNames } from '@/modules/countries/hooks/useCountries';
import { CourseGrid } from '@/modules/courses/components/CourseCard';
import { BroadcastGrid } from '@/modules/live/components/BroadcastCard';
import { PersonGrid } from '@/modules/people/components/PersonCard';
import { useContentLanguages } from '@/modules/platform/hooks/usePlatform';
import { EpisodeGrid, PodcastGrid } from '@/modules/podcasts/components/PodcastCards';
import { QuestionGrid } from '@/modules/questions/components/QuestionCard';
import { RepresentativeGrid } from '@/modules/representatives/components/RepresentativeCard';
import { SeriesGrid } from '@/modules/series/components/SeriesCard';
import { StationGrid } from '@/modules/stations/components/StationCard';
import { HighlightProvider } from '@/shared/components/Highlight';
import { PageHero } from '@/shared/components/PageHero';
import { Seo } from '@/shared/components/Seo';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Button, CardGridSkeleton, EmptyState, ErrorState, FilterSelect, Pagination, SectionHeading, Tabs } from '@/shared/ui';
import { cn } from '@/shared/utils/cn';

import { SearchBox } from '../components/SearchBox';
import { useRecentSearches, useSearch, useTrendingSearches } from '../hooks/useSearch';
import { MIN_SEARCH_LENGTH, SEARCH_DURATIONS, SEARCH_PERIODS, SEARCH_QUALITIES, SEARCH_SCOPES, SEARCH_SORTS } from '../types/search.types';
import type { SearchDuration, SearchFilters, SearchQuality, SearchResult, SearchScope, SearchSort } from '../types/search.types';

const FILTER_KEYS = ['q', 'type', 'duration', 'days', 'quality', 'country', 'language', 'scope', 'sort', 'exact'] as const;
const CONTENT_FILTERS = ['type', 'duration', 'days', 'quality', 'country', 'language'] as const;

function oneOf<T extends string>(values: readonly T[], value: string): T | undefined {
  return (values as readonly string[]).includes(value) ? (value as T) : undefined;
}

function readFilters(filters: Record<(typeof FILTER_KEYS)[number], string>): SearchFilters {
  const days = Number.parseInt(filters.days, 10);

  return {
    type: oneOf(CONTENT_TYPES, filters.type),
    duration: oneOf(SEARCH_DURATIONS, filters.duration),
    days: (SEARCH_PERIODS as readonly number[]).includes(days) ? days : undefined,
    quality: oneOf(SEARCH_QUALITIES, filters.quality),
    country: /^[A-Za-z]{2}$/.test(filters.country) ? filters.country.toUpperCase() : undefined,
    language: filters.language || undefined,
    scope: oneOf(SEARCH_SCOPES, filters.scope),
    sort: oneOf(SEARCH_SORTS, filters.sort),
    exact: filters.exact === 'true' ? true : undefined,
  };
}

function ResultSection({ title, count, moreTo, moreLabel, children }: { title: string; count?: number; moreTo?: string; moreLabel?: string; children: ReactNode }) {
  const { number } = useFormatters();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <SectionHeading title={title} />
          {count === undefined ? null : <span className="text-base font-semibold text-ink-muted">{number(count)}</span>}
        </div>
        {moreTo && moreLabel ? (
          <Link to={moreTo} className="font-semibold text-primary underline-offset-4 hover:underline">
            {moreLabel}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

interface SearchResultsProps {
  result: SearchResult;
  filters: SearchFilters;
  onPageChange: (page: number) => void;
  onTypeChange: (type: ContentType | '') => void;
}

function SearchResults({ result, filters, onPageChange, onTypeChange }: SearchResultsProps) {
  const { t } = useTranslation(['common', 'media', 'navigation', 'directory']);
  const { number } = useFormatters();
  const names = useCountryNames();
  const query = encodeURIComponent(result.query);
  const podcasts = result.podcasts ?? [];
  const episodes = result.episodes ?? [];
  const series = result.series ?? [];
  const people = result.people ?? [];
  const countries = result.countries ?? [];
  const representatives = result.representatives ?? [];
  const categories = result.categories ?? [];
  const broadcasts = result.broadcasts ?? [];
  const types = result.types ?? [];
  const matching = types.reduce((sum, entry) => sum + entry.count, 0);

  const total =
    result.total ??
    result.content.totalCount +
      result.stations.length +
      result.courses.length +
      result.questions.length +
      podcasts.length +
      episodes.length +
      series.length +
      people.length +
      countries.length +
      representatives.length +
      categories.length +
      broadcasts.length;

  if (total === 0 && matching === 0) {
    return <EmptyState title={t('search.emptyTitle')} description={t('search.emptyBody')} />;
  }

  return (
    <HighlightProvider query={result.query}>
      <div className="flex flex-col gap-14">
        {broadcasts.length > 0 ? (
          <ResultSection title={t('search.broadcasts')} count={broadcasts.length} moreTo="/live" moreLabel={t('search.allBroadcasts')}>
            <BroadcastGrid broadcasts={broadcasts} />
          </ResultSection>
        ) : null}
        {series.length > 0 ? (
          <ResultSection title={t('search.series')} count={series.length} moreTo={`/series?q=${query}`} moreLabel={t('search.more')}>
            <SeriesGrid items={series} />
          </ResultSection>
        ) : null}
        {matching > 0 ? (
          <ResultSection title={t('search.content')} count={result.content.totalCount}>
            {types.length > 1 || filters.type ? (
              <div role="group" aria-label={t('search.filters.type')} className="flex flex-wrap gap-2">
                {[{ type: '' as const, count: matching }, ...types].map((entry) => {
                  const selected = (filters.type ?? '') === entry.type;

                  return (
                    <button
                      key={entry.type || 'all'}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onTypeChange(entry.type)}
                      className={cn(
                        'rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors',
                        selected ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:border-primary/50',
                      )}
                    >
                      {entry.type ? t(`enums.contentType.${entry.type}`) : t('search.filters.allTypes')} ({number(entry.count)})
                    </button>
                  );
                })}
              </div>
            ) : null}
            {result.content.items.length > 0 ? (
              <>
                <ContentGrid items={result.content.items} />
                <Pagination page={result.content.page} totalPages={result.content.totalPages} totalCount={result.content.totalCount} onPageChange={onPageChange} />
              </>
            ) : (
              <EmptyState title={t('state.emptyFiltered')} />
            )}
          </ResultSection>
        ) : null}
        {people.length > 0 ? (
          <ResultSection title={t('navigation:main.scholars')} count={people.length} moreTo={`/scholars?q=${query}`} moreLabel={t('search.more')}>
            <PersonGrid people={people} />
          </ResultSection>
        ) : null}
        {result.stations.length > 0 ? (
          <ResultSection title={t('search.stations')} count={result.stations.length}>
            <StationGrid stations={result.stations} tone="light" />
          </ResultSection>
        ) : null}
        {podcasts.length > 0 ? (
          <ResultSection title={t('media:podcasts.title')} count={podcasts.length}>
            <PodcastGrid podcasts={podcasts} />
          </ResultSection>
        ) : null}
        {episodes.length > 0 ? (
          <ResultSection title={t('media:podcasts.episodes')} count={episodes.length}>
            <EpisodeGrid episodes={episodes} />
          </ResultSection>
        ) : null}
        {countries.length > 0 ? (
          <ResultSection title={t('navigation:main.countries')} count={countries.length} moreTo={`/countries?q=${query}`} moreLabel={t('search.more')}>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {countries.map((country) => (
                <li key={country.code}>
                  <CountryCard country={country} label={names.label(country)} />
                </li>
              ))}
            </ul>
          </ResultSection>
        ) : null}
        {representatives.length > 0 ? (
          <ResultSection title={t('navigation:main.representatives')} count={representatives.length}>
            <RepresentativeGrid representatives={representatives} />
          </ResultSection>
        ) : null}
        {categories.length > 0 ? (
          <ResultSection title={t('search.categories')} count={categories.length}>
            <ul className="flex flex-wrap gap-3">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    to={`/discover?section=${encodeURIComponent(category.id)}`}
                    className="inline-flex rounded-full border border-line bg-surface px-5 py-2 font-semibold text-primary transition-colors hover:border-primary/50 hover:bg-mist"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </ResultSection>
        ) : null}
        {result.courses.length > 0 ? (
          <ResultSection title={t('search.courses')} count={result.courses.length}>
            <CourseGrid courses={result.courses} />
          </ResultSection>
        ) : null}
        {result.questions.length > 0 ? (
          <ResultSection title={t('search.questions')} count={result.questions.length}>
            <QuestionGrid questions={result.questions} />
          </ResultSection>
        ) : null}
      </div>
    </HighlightProvider>
  );
}

/** What to show before a search: what this visitor looked for lately and what everyone looks for. */
function SearchStart({ onSearch }: { onSearch: (query: string) => void }) {
  const { t } = useTranslation();
  const { recent, forget, clear } = useRecentSearches();
  const trending = useTrendingSearches();
  const popular = trending.data ?? [];

  if (recent.length === 0 && popular.length === 0) {
    return <EmptyState icon={<Search aria-hidden="true" className="size-7" />} title={t('search.startTitle')} description={t('search.hint')} />;
  }

  return (
    <div className="flex flex-col gap-10">
      {recent.length > 0 ? (
        <section aria-labelledby="recent-searches" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="recent-searches" className="flex items-center gap-2 text-xl font-bold text-primary">
              <Clock aria-hidden="true" className="size-5" />
              {t('search.recent')}
            </h2>
            <Button variant="ghost" size="sm" onClick={clear}>
              {t('search.clearRecent')}
            </Button>
          </div>
          <ul className="flex flex-wrap gap-3">
            {recent.map((entry) => (
              <li key={entry} className="inline-flex items-center rounded-full border border-line bg-surface">
                <button type="button" onClick={() => onSearch(entry)} className="bidi-auto rounded-s-full py-2 ps-5 pe-2 font-semibold text-ink hover:text-primary">
                  {entry}
                </button>
                <button
                  type="button"
                  aria-label={t('search.forget', { query: entry })}
                  onClick={() => forget(entry)}
                  className="me-1 inline-flex size-8 items-center justify-center rounded-full text-ink-muted hover:bg-mist"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {popular.length > 0 ? (
        <section aria-labelledby="trending-searches" className="flex flex-col gap-4">
          <h2 id="trending-searches" className="flex items-center gap-2 text-xl font-bold text-primary">
            <TrendingUp aria-hidden="true" className="size-5" />
            {t('search.trending')}
          </h2>
          <ul className="flex flex-wrap gap-3">
            {popular.map((entry) => (
              <li key={entry.term}>
                <button
                  type="button"
                  onClick={() => onSearch(entry.term)}
                  className="bidi-auto rounded-full border border-line bg-surface px-5 py-2 font-semibold text-ink transition-colors hover:border-primary/50 hover:text-primary"
                >
                  {entry.term}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function SearchPage() {
  const { t } = useTranslation(['common', 'navigation']);
  const { filters, page, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [, setSearchParams] = useSearchParams();
  const languages = useContentLanguages();
  const term = filters.q.trim();
  const ready = term.length >= MIN_SEARCH_LENGTH;
  const active = readFilters(filters);
  const search = useSearch(term, page, active);
  const scope: SearchScope = active.scope ?? 'All';
  const narrowed = CONTENT_FILTERS.some((key) => filters[key] !== '');
  const corrected = search.data?.correctedFrom;

  // A new query starts from a clean page: one step in the history, without the filters of the search before it.
  const runSearch = (query: string) => {
    setSearchParams(query ? { q: query } : {});
  };

  const clearFilters = () => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        for (const key of [...CONTENT_FILTERS, 'page']) {
          next.delete(key);
        }

        return next;
      },
      { replace: true },
    );
  };

  return (
    <>
      <Seo title={ready ? t('search.resultsFor', { query: term }) : t('search.title')} noIndex />
      <PageHero
        title={t('search.title')}
        subtitle={ready ? t('search.resultsFor', { query: search.data?.query ?? term }) : t('search.hint')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('search.title') }]}
      >
        <SearchBox value={filters.q} onSearch={runSearch} size="hero" className="max-w-3xl" />
      </PageHero>
      <div className="container-page flex flex-col gap-8 py-10 sm:py-14">
        {ready ? (
          <div className="flex flex-col gap-5">
            <Tabs
              label={t('search.filters.scope')}
              value={scope}
              onChange={(value: SearchScope) => setFilter('scope', value === 'All' ? '' : value)}
              tabs={SEARCH_SCOPES.map((value) => ({ id: value, label: t(`search.scopes.${value}`) }))}
            />
            {scope !== 'Live' ? (
              <div className="flex flex-wrap items-end gap-3">
                <FilterSelect
                  label={t('search.filters.duration')}
                  value={active.duration ?? ''}
                  onValueChange={(value) => setFilter('duration', value)}
                  allLabel={t('search.filters.anyDuration')}
                  options={SEARCH_DURATIONS.map((value: SearchDuration) => ({ value, label: t(`search.durations.${value}`) }))}
                />
                <FilterSelect
                  label={t('search.filters.period')}
                  value={active.days ? String(active.days) : ''}
                  onValueChange={(value) => setFilter('days', value)}
                  allLabel={t('search.filters.anyTime')}
                  options={SEARCH_PERIODS.map((days) => ({ value: String(days), label: t(`search.periods.${days}`) }))}
                />
                <FilterSelect
                  label={t('search.filters.quality')}
                  value={active.quality ?? ''}
                  onValueChange={(value) => setFilter('quality', value)}
                  allLabel={t('search.filters.anyQuality')}
                  options={SEARCH_QUALITIES.map((value: SearchQuality) => ({ value, label: t(`search.qualities.${value}`) }))}
                />
                <FilterSelect
                  label={t('search.filters.language')}
                  value={active.language ?? ''}
                  onValueChange={(value) => setFilter('language', value)}
                  allLabel={t('search.filters.anyLanguage')}
                  options={(languages.data ?? []).map((language) => ({ value: language.code, label: language.nativeName }))}
                />
                <CountrySelect
                  label={t('search.filters.country')}
                  emptyLabel={t('search.filters.anyCountry')}
                  value={active.country ?? ''}
                  onChange={(event) => setFilter('country', event.target.value)}
                  className="min-w-52"
                />
                <FilterSelect
                  label={t('search.filters.sort')}
                  value={active.sort ?? 'Relevance'}
                  onValueChange={(value) => setFilter('sort', value === 'Relevance' ? '' : value)}
                  options={SEARCH_SORTS.map((value: SearchSort) => ({ value, label: t(`search.sorts.${value}`) }))}
                />
                {narrowed ? (
                  <Button variant="ghost" onClick={clearFilters}>
                    {t('search.filters.clear')}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {narrowed && scope !== 'Live' ? <p className="text-sm text-ink-muted">{t('search.filters.contentOnly')}</p> : null}
          </div>
        ) : null}

        <div aria-live="polite" aria-busy={search.isFetching} className="flex flex-col gap-8">
          {corrected ? (
            <p role="status" className="rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4 text-ink">
              {t('search.corrected', { query: search.data?.query ?? '' })}{' '}
              <button type="button" onClick={() => setFilter('exact', 'true')} className="bidi-auto font-semibold text-primary underline underline-offset-4">
                {t('search.searchInstead', { query: corrected })}
              </button>
            </p>
          ) : null}
          {!ready ? (
            <SearchStart onSearch={runSearch} />
          ) : search.isPending ? (
            <CardGridSkeleton count={8} />
          ) : search.isError ? (
            <ErrorState error={search.error} onRetry={() => void search.refetch()} />
          ) : (
            <SearchResults result={search.data} filters={active} onPageChange={setPage} onTypeChange={(type) => setFilter('type', type)} />
          )}
        </div>
      </div>
    </>
  );
}
