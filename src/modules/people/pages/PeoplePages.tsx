import { useQueryClient } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { getLanguages } from '@/i18n/languages';
import { useRegisteredLanguages } from '@/i18n/useLanguages';
import { ContentBrowser, CONTENT_TYPES, isContentType } from '@/modules/content';
import type { ContentType } from '@/modules/content';
import { CountryLabel, useCountries, useCountryNames } from '@/modules/countries';
import { PersonFollowButton } from '@/modules/favorites/components/LibraryButtons';
import { PodcastGrid } from '@/modules/podcasts/components/PodcastCards';
import { usePodcastList } from '@/modules/podcasts/hooks/usePodcasts';
import { SeriesGrid } from '@/modules/series/components/SeriesCard';
import { useSeriesList } from '@/modules/series/hooks/useSeries';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { VerifiedMark } from '@/shared/components/VerifiedMark';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { personData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, CardGridSkeleton, EmptyState, ErrorState, FilterSelect, FilterToggle, LinkButton, Pagination, SearchInput, SectionHeading } from '@/shared/ui';

import { PersonGrid, PersonPhoto } from '../components/PersonCard';
import { peopleKeys, useFollowedPeople, usePeople, usePerson } from '../hooks/usePeople';
import { isPersonType, PERSON_TYPES } from '../types/people.types';
import type { PersonDetails, PersonSort } from '../types/people.types';

const FILTER_KEYS = ['q', 'type', 'country', 'language', 'verified', 'sort'] as const;
const SORTS = ['Featured', 'Name', 'Latest', 'Followers'] as const satisfies readonly PersonSort[];
const PAGE_SIZE = 24;
const NO_FILTERS = [] as const;

/** The directory of scholars, reciters, teachers, presenters and guests. */
export function PeoplePage() {
  const { t, i18n } = useTranslation(['directory', 'navigation', 'common']);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const languages = useRegisteredLanguages();
  const countries = useCountries();
  const names = useCountryNames();
  const sort = SORTS.find((value) => value === filters.sort) ?? 'Featured';
  const country = /^[A-Za-z]{2}$/.test(filters.country) ? filters.country.toUpperCase() : '';

  const people = usePeople({
    search: filters.q || undefined,
    type: isPersonType(filters.type) ? filters.type : undefined,
    country: country || undefined,
    language: filters.language || undefined,
    verified: filters.verified === 'true' ? true : undefined,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });

  // Only countries that have a profile are worth offering as a filter; the chosen one stays on the list in any case.
  const countryOptions = useMemo(
    () =>
      (countries.data ?? [])
        .filter((entry) => entry.peopleCount > 0 || entry.code === country)
        .map((entry) => ({ value: entry.code, label: names.label(entry) }))
        .sort((left, right) => left.label.localeCompare(right.label, i18n.language, { sensitivity: 'base' })),
    [countries.data, names, country, i18n.language],
  );

  return (
    <div className="bg-deep">
      <Seo title={t('people.title')} description={t('people.subtitle')} />
      <PageHero
        title={t('people.title')}
        subtitle={t('people.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:main.scholars') }]}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('people.searchLabel')} tone="dark" className="lg:max-w-md" />
            <FilterSelect
              tone="dark"
              label={t('people.kindLabel')}
              value={isPersonType(filters.type) ? filters.type : ''}
              onValueChange={(value) => setFilter('type', value)}
              allLabel={t('people.allKinds')}
              options={PERSON_TYPES.map((value) => ({ value, label: t(`common:enums.personType.${value}`) }))}
            />
            <FilterSelect
              tone="dark"
              label={t('people.sortLabel')}
              value={sort}
              onValueChange={(value) => setFilter('sort', value === 'Featured' ? '' : value)}
              options={SORTS.map((value) => ({ value, label: t(`people.sort.${value}`) }))}
            />
          </div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <FilterSelect
              tone="dark"
              label={t('common:fields.country')}
              value={country}
              onValueChange={(value) => setFilter('country', value)}
              allLabel={t('people.allCountries')}
              options={countryOptions}
              className="lg:w-64"
            />
            <FilterSelect
              tone="dark"
              label={t('people.languageLabel')}
              value={filters.language}
              onValueChange={(value) => setFilter('language', value)}
              allLabel={t('people.allLanguages')}
              options={languages.map((entry) => ({ value: entry.backendCode, label: entry.nativeName }))}
              className="lg:w-56"
            />
            <FilterToggle tone="dark" label={t('people.verifiedOnly')} checked={filters.verified === 'true'} onCheckedChange={(checked) => setFilter('verified', checked ? 'true' : '')} />
          </div>
        </div>
      </PageHero>

      <div className="container-page flex flex-col gap-8 pb-16 pt-4" aria-busy={people.isFetching}>
        {people.isError ? (
          <ErrorState tone="dark" error={people.error} onRetry={() => void people.refetch()} />
        ) : people.isPending ? (
          <CardGridSkeleton tone="dark" count={12} />
        ) : people.data.items.length === 0 ? (
          <EmptyState
            tone="dark"
            icon={<Users aria-hidden="true" className="size-10" />}
            title={hasFilters ? t('common:state.emptyFiltered') : t('people.empty')}
            description={hasFilters ? undefined : t('people.emptyHint')}
          />
        ) : (
          <>
            <PersonGrid people={people.data.items} tone="dark" leading={page === 1} />
            <Pagination tone="dark" page={people.data.page} totalPages={people.data.totalPages} totalCount={people.data.totalCount} onPageChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}

function PersonView({ person }: { person: PersonDetails }) {
  const { t } = useTranslation(['directory', 'navigation', 'common']);
  const identity = usePageIdentity();
  const format = useFormatters();
  const queryClient = useQueryClient();
  const series = useSeriesList({ personId: person.id, pageSize: 12 }, person.seriesCount > 0);
  const podcasts = usePodcastList({ personId: person.id, pageSize: 12 }, person.podcastCount > 0);
  const languageNames = person.languages.map((code) => getLanguages().find((language) => language.backendCode === code.toLowerCase())?.nativeName ?? code);

  // The kinds of content the person appears in become the tabs of the list; kinds without anything are left out.
  const types = useMemo(() => {
    const present = new Set(person.contentTypes.map((entry) => entry.type));

    return CONTENT_TYPES.filter((type): type is ContentType => isContentType(type) && present.has(type));
  }, [person.contentTypes]);

  const stats = [
    { label: t('people.stats.content'), value: person.contentCount },
    { label: t('people.stats.series'), value: person.seriesCount },
    { label: t('people.stats.podcasts'), value: person.podcastCount },
  ].filter((entry) => entry.value > 0);

  return (
    <>
      <Seo
        title={person.name}
        description={person.bio ?? person.specialization}
        image={person.photoUrl}
        type="profile"
        structuredData={personData(identity.site, { name: person.name, description: person.bio, url: identity.url, imageUrl: person.photoUrl, jobTitle: person.specialization })}
      />
      <PageHero
        title={person.name}
        subtitle={person.specialization}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:main.scholars'), to: '/scholars' }, { label: person.name }]}
        eyebrow={
          <>
            <Badge tone="onDeep">{t(`common:enums.personType.${person.type}`)}</Badge>
            {person.isVerified ? (
              <Badge tone="onDeep" icon={<VerifiedMark label={t('people.verifiedHint')} className="size-4" />}>
                {t('common:badges.verified')}
              </Badge>
            ) : null}
            {person.countryCode ? (
              <Badge tone="onDeep">
                <CountryLabel code={person.countryCode} linked flagClassName="w-5" />
              </Badge>
            ) : null}
          </>
        }
        actions={
          <PersonFollowButton
            personId={person.id}
            name={person.name}
            followerCount={person.followerCount}
            // The server answers with the new number of followers; the page shows it without asking again.
            onChange={(followerCount) =>
              queryClient.setQueryData<PersonDetails>(peopleKeys.detail(person.slug), (current) => (current ? { ...current, followerCount } : current))
            }
          />
        }
        aside={<PersonPhoto photoUrl={person.photoUrl} type={person.type} priority="high" sizes="208px" className="w-40 sm:w-52" />}
      />

      <div className="container-page flex flex-col gap-14 py-12 sm:py-16">
        <section className="flex flex-col gap-5">
          <SectionHeading title={t('people.about')} />
          <p dir="auto" className="prose-reading max-w-4xl whitespace-pre-line">
            {person.bio || t('people.noBio')}
          </p>
          {stats.length > 0 || languageNames.length > 0 ? (
            <dl aria-label={t('people.statsTitle')} className="flex flex-wrap gap-x-10 gap-y-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
              {stats.map((entry) => (
                <div key={entry.label} className="flex flex-col gap-0.5">
                  <dt className="text-sm font-semibold text-ink-muted">{entry.label}</dt>
                  <dd className="text-xl font-bold text-primary">{format.number(entry.value)}</dd>
                </div>
              ))}
              {languageNames.length > 0 ? (
                <div className="flex flex-col gap-0.5">
                  <dt className="text-sm font-semibold text-ink-muted">{t('people.speaks')}</dt>
                  <dd className="text-xl font-bold text-primary">
                    <bdi>{languageNames.join(' · ')}</bdi>
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </section>

        {person.stations.length > 0 ? (
          <section className="flex flex-col gap-5">
            <SectionHeading title={t('people.channels')} />
            <ul className="flex flex-wrap gap-3">
              {person.stations.map((station) => (
                <li key={station.id}>
                  <Link
                    to={`/stations/${station.slug}`}
                    className="inline-flex items-center gap-3 rounded-full border border-line bg-surface py-1.5 pe-4 ps-1.5 text-base font-semibold text-ink shadow-card transition-colors hover:border-primary"
                  >
                    <SmartImage src={station.logoUrl} alt="" fit="contain" sizes="40px" className="size-10 rounded-full bg-mist" fallback={<span className="block size-full bg-mist" />} />
                    <bdi>{station.name}</bdi>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {person.contentCount > 0 && types.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('people.work')} />
            <ContentBrowser label={t('people.work')} types={types} allowAllTypes personId={person.id} />
          </section>
        ) : null}

        {(series.data?.items.length ?? 0) > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('people.series')} />
            <SeriesGrid items={series.data?.items ?? []} />
          </section>
        ) : null}

        {(podcasts.data?.items.length ?? 0) > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('people.podcasts')} />
            <PodcastGrid podcasts={podcasts.data?.items ?? []} />
          </section>
        ) : null}
      </div>
    </>
  );
}

export function PersonPage() {
  const { slug } = useParams();
  const query = usePerson(slug);

  return <QueryState detail query={query}>{(person) => <PersonView key={person.id} person={person} />}</QueryState>;
}

/** The scholars and presenters the signed-in member follows. */
export function FollowedPeoplePage() {
  const { t } = useTranslation(['directory', 'navigation', 'common']);
  const { page, setPage } = useListParams(NO_FILTERS);
  const people = useFollowedPeople({ page, pageSize: PAGE_SIZE });

  return (
    <>
      <Seo title={t('people.followed.title')} noIndex />
      <PageHero
        title={t('people.followed.title')}
        subtitle={t('people.followed.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:account.profile'), to: '/account' }, { label: t('people.followed.title') }]}
      />
      <div className="container-page flex flex-col gap-8 py-12" aria-busy={people.isFetching}>
        <QueryState
          query={people}
          skeleton={<CardGridSkeleton count={8} />}
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              icon={<Users aria-hidden="true" className="size-10" />}
              title={t('people.followed.empty')}
              description={t('people.followed.emptyHint')}
              action={
                <LinkButton to="/scholars" variant="primary">
                  {t('people.followed.browse')}
                </LinkButton>
              }
            />
          }
        >
          {(data) => (
            <>
              <PersonGrid people={data.items} leading />
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} />
            </>
          )}
        </QueryState>
      </div>
    </>
  );
}
