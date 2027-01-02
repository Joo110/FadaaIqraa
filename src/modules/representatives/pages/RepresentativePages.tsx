import { Mail, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import { getLanguages } from '@/i18n/languages';
import { ContentBrowser } from '@/modules/content';
import { CountryLabel, useCountries, useCountryNames } from '@/modules/countries';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { VerifiedMark } from '@/shared/components/VerifiedMark';
import { useListParams } from '@/shared/hooks/useListParams';
import { personData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, CardGridSkeleton, EmptyState, ErrorState, FilterSelect, LinkButton, Pagination, SearchInput, SectionHeading } from '@/shared/ui';

import { RepresentativeBadge, RepresentativeGrid, RepresentativePhoto } from '../components/RepresentativeCard';
import { useRepresentative, useRepresentatives } from '../hooks/useRepresentatives';
import { SUBMISSION_TYPES } from '../types/representative.types';
import type { RepresentativeDetails } from '../types/representative.types';

const FILTER_KEYS = ['q', 'country'] as const;
const PAGE_SIZE = 24;

/** The people who represent the platform in their countries. */
export function RepresentativesPage() {
  const { t, i18n } = useTranslation(['directory', 'navigation', 'common']);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const countries = useCountries();
  const names = useCountryNames();
  const country = /^[A-Za-z]{2}$/.test(filters.country) ? filters.country.toUpperCase() : '';
  const representatives = useRepresentatives({ search: filters.q || undefined, country: country || undefined, page, pageSize: PAGE_SIZE });

  const countryOptions = useMemo(
    () =>
      (countries.data ?? [])
        .filter((entry) => entry.representativeCount > 0 || entry.code === country)
        .map((entry) => ({ value: entry.code, label: names.label(entry) }))
        .sort((left, right) => left.label.localeCompare(right.label, i18n.language, { sensitivity: 'base' })),
    [countries.data, names, country, i18n.language],
  );

  return (
    <div className="bg-deep">
      <Seo title={t('representatives.title')} description={t('representatives.subtitle')} />
      <PageHero
        title={t('representatives.title')}
        subtitle={t('representatives.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:main.representatives') }]}
        actions={
          <LinkButton to="/representatives/apply" variant="gold" icon={<ShieldCheck aria-hidden="true" className="size-5" />}>
            {t('representatives.applyCta')}
          </LinkButton>
        }
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('representatives.searchLabel')} tone="dark" className="lg:max-w-md" />
          <FilterSelect
            tone="dark"
            label={t('common:fields.country')}
            value={country}
            onValueChange={(value) => setFilter('country', value)}
            allLabel={t('people.allCountries')}
            options={countryOptions}
            className="lg:w-64"
          />
        </div>
      </PageHero>

      <div className="container-page flex flex-col gap-10 pb-16 pt-4" aria-busy={representatives.isFetching}>
        {representatives.isError ? (
          <ErrorState tone="dark" error={representatives.error} onRetry={() => void representatives.refetch()} />
        ) : representatives.isPending ? (
          <CardGridSkeleton tone="dark" count={8} />
        ) : representatives.data.items.length === 0 ? (
          <EmptyState
            tone="dark"
            icon={<ShieldCheck aria-hidden="true" className="size-10" />}
            title={hasFilters ? t('common:state.emptyFiltered') : t('representatives.empty')}
            description={hasFilters ? undefined : t('representatives.emptyHint')}
          />
        ) : (
          <>
            <RepresentativeGrid representatives={representatives.data.items} tone="dark" leading={page === 1} />
            <Pagination
              tone="dark"
              page={representatives.data.page}
              totalPages={representatives.data.totalPages}
              totalCount={representatives.data.totalCount}
              onPageChange={setPage}
            />
          </>
        )}

        <section className="flex flex-col items-start gap-4 rounded-2xl border border-gold/30 bg-deep-raised p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-bold text-white">{t('representatives.applyTeaser')}</h2>
            <p className="text-base text-on-deep-muted">{t('representatives.apply.subtitle')}</p>
          </div>
          <LinkButton to="/representatives/apply" variant="gold">
            {t('representatives.applyCta')}
          </LinkButton>
        </section>
      </div>
    </div>
  );
}

function TextSection({ title, text }: { title: string; text: string | null }) {
  if (!text) {
    return null;
  }

  return (
    <section className="flex flex-col gap-4">
      <SectionHeading title={title} />
      <p dir="auto" className="prose-reading max-w-4xl whitespace-pre-line">
        {text}
      </p>
    </section>
  );
}

function RepresentativeView({ representative }: { representative: RepresentativeDetails }) {
  const { t } = useTranslation(['directory', 'navigation', 'common']);
  const languageNames = representative.languages.map((code) => getLanguages().find((language) => language.backendCode === code.toLowerCase())?.nativeName ?? code);
  const identity = usePageIdentity();

  return (
    <>
      <Seo
        title={representative.displayName}
        description={representative.bio ?? representative.roleTitle}
        image={representative.photoUrl}
        type="profile"
        structuredData={personData(identity.site, {
          name: representative.displayName,
          description: representative.bio,
          url: identity.url,
          imageUrl: representative.photoUrl,
          jobTitle: representative.roleTitle,
        })}
      />
      <PageHero
        title={representative.displayName}
        subtitle={representative.roleTitle}
        breadcrumbs={[
          { label: t('navigation:main.home'), to: '/' },
          { label: t('navigation:main.representatives'), to: '/representatives' },
          { label: representative.displayName },
        ]}
        eyebrow={
          <>
            <RepresentativeBadge tone="onDeep" />
            {representative.isVerified ? (
              <Badge tone="onDeep" icon={<VerifiedMark label={t('people.verifiedHint')} className="size-4" />}>
                {t('common:badges.verified')}
              </Badge>
            ) : null}
            <Badge tone="onDeep">
              <CountryLabel code={representative.countryCode} linked flagClassName="w-5" />
              {representative.city ? (
                <>
                  <span aria-hidden="true">·</span>
                  <bdi>{representative.city}</bdi>
                </>
              ) : null}
            </Badge>
          </>
        }
        aside={<RepresentativePhoto photoUrl={representative.photoUrl} priority="high" sizes="208px" className="w-40 sm:w-52" />}
      />

      <div className="container-page flex flex-col gap-14 py-12 sm:py-16">
        <section className="flex flex-col gap-5">
          <SectionHeading title={t('representatives.profile.about')} />
          <p dir="auto" className="prose-reading max-w-4xl whitespace-pre-line">
            {representative.bio || t('representatives.profile.noBio')}
          </p>
          <dl className="grid gap-5 rounded-2xl border border-line bg-surface p-5 shadow-card sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <dt className="text-sm font-semibold text-ink-muted">{t('representatives.profile.countries')}</dt>
              <dd>
                <ul className="flex flex-wrap gap-2">
                  {representative.countryCodes.map((code) => (
                    <li key={code}>
                      <CountryLabel
                        code={code}
                        linked
                        flagClassName="w-5"
                        className="rounded-full border border-line bg-mist/60 px-3 py-1 text-base font-semibold text-ink hover:border-primary hover:no-underline"
                      />
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
            {languageNames.length > 0 ? (
              <div className="flex flex-col gap-2">
                <dt className="text-sm font-semibold text-ink-muted">{t('representatives.profile.languages')}</dt>
                <dd className="text-lg font-bold text-primary">
                  <bdi>{languageNames.join(' · ')}</bdi>
                </dd>
              </div>
            ) : null}
            {representative.publicContact ? (
              <div className="flex flex-col gap-2">
                <dt className="text-sm font-semibold text-ink-muted">{t('representatives.profile.contact')}</dt>
                <dd className="inline-flex items-center gap-2 text-lg font-semibold text-ink">
                  <Mail aria-hidden="true" className="size-5 shrink-0 text-primary" />
                  <bdi dir="auto" className="break-all">
                    {representative.publicContact}
                  </bdi>
                </dd>
              </div>
            ) : null}
          </dl>
        </section>

        <TextSection title={t('representatives.profile.expertise')} text={representative.expertise} />
        <TextSection title={t('representatives.profile.responsibilities')} text={representative.responsibilities} />

        {representative.stations.length > 0 ? (
          <section className="flex flex-col gap-5">
            <SectionHeading title={t('representatives.profile.channels')} />
            <ul className="flex flex-wrap gap-3">
              {representative.stations.map((station) => (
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

        {representative.contentCount > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('representatives.profile.content')} />
            <ContentBrowser label={t('representatives.profile.content')} types={SUBMISSION_TYPES} allowAllTypes representativeId={representative.id} />
          </section>
        ) : null}
      </div>
    </>
  );
}

export function RepresentativePage() {
  const { slug } = useParams();
  const query = useRepresentative(slug);

  return <QueryState detail query={query}>{(representative) => <RepresentativeView key={representative.id} representative={representative} />}</QueryState>;
}

