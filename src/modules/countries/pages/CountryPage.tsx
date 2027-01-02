import { Check, Megaphone, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { getLanguages } from '@/i18n/languages';
import { AcademyGrid } from '@/modules/academies/components/AcademyCard';
import { useAcademies } from '@/modules/academies/hooks/useAcademies';
import { ContentBrowser, CONTENT_TYPES } from '@/modules/content';
import { BroadcastGrid } from '@/modules/live/components/BroadcastCard';
import { useBroadcasts } from '@/modules/live/hooks/useLive';
import { PersonGrid } from '@/modules/people/components/PersonCard';
import { usePeople } from '@/modules/people/hooks/usePeople';
import { PodcastGrid } from '@/modules/podcasts/components/PodcastCards';
import { usePodcastList } from '@/modules/podcasts/hooks/usePodcasts';
import { RepresentativeGrid } from '@/modules/representatives/components/RepresentativeCard';
import { useRepresentatives } from '@/modules/representatives/hooks/useRepresentatives';
import { SeriesGrid } from '@/modules/series/components/SeriesCard';
import { useSeriesList } from '@/modules/series/hooks/useSeries';
import { StationGrid } from '@/modules/stations/components/StationCard';
import { useStations } from '@/modules/stations/hooks/useStations';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { SmartImage } from '@/shared/components/SmartImage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { collectionData } from '@/shared/seo/structuredData';
import { usePageIdentity } from '@/shared/seo/usePageIdentity';
import { Badge, Button, EmptyState, LinkButton, SectionHeading } from '@/shared/ui';

import { CountryFlag } from '../components/CountryFlag';
import { useCountryDetails, useCountryNames } from '../hooks/useCountries';
import { usePreferredCountry } from '../hooks/usePreferredCountry';
import type { CountryDetails } from '../types/country.types';

const SECTION_SIZE = 12;

function CountryView({ country }: { country: CountryDetails }) {
  const { t } = useTranslation(['directory', 'navigation', 'common']);
  const identity = usePageIdentity();
  const format = useFormatters();
  const names = useCountryNames();
  const preferred = usePreferredCountry();
  const name = names.label(country);
  const code = country.code;
  const isMine = preferred.code === code;

  // Each list is asked for only when the country has something of that kind.
  const representatives = useRepresentatives({ country: code, pageSize: SECTION_SIZE }, country.representativeCount > 0);
  const channels = useStations({ country: code, pageSize: SECTION_SIZE }, country.channelCount > 0);
  const broadcasts = useBroadcasts({ country: code, pageSize: SECTION_SIZE }, { enabled: country.broadcastCount > 0 });
  const series = useSeriesList({ country: code, pageSize: SECTION_SIZE }, country.seriesCount > 0);
  const podcasts = usePodcastList({ country: code, pageSize: SECTION_SIZE }, country.podcastCount > 0);
  const people = usePeople({ country: code, pageSize: SECTION_SIZE }, country.peopleCount > 0);
  const academies = useAcademies(country.academyCount > 0);
  const localAcademies = useMemo(() => (academies.data ?? []).filter((academy) => academy.countryCode === code), [academies.data, code]);

  const languageNames = country.languages.map((language) => getLanguages().find((entry) => entry.backendCode === language.toLowerCase())?.nativeName ?? language);
  const stats = [
    { label: t('country.stats.content'), value: country.contentCount },
    { label: t('country.stats.channels'), value: country.channelCount },
    { label: t('country.stats.people'), value: country.peopleCount },
    { label: t('country.stats.representatives'), value: country.representativeCount },
  ].filter((entry) => entry.value > 0);

  const channelItems = channels.data?.items ?? [];
  const isEmpty =
    country.contentCount + country.channelCount + country.peopleCount + country.representativeCount + country.seriesCount + country.podcastCount + country.broadcastCount + country.academyCount === 0;

  return (
    <>
      <Seo
        title={t('country.title', { country: name })}
        description={country.intro ?? t('country.description', { country: name })}
        image={country.coverImageUrl}
        structuredData={collectionData(identity.site, { name: t('country.title', { country: name }), description: country.intro ?? t('country.description', { country: name }), url: identity.url })}
      />
      <PageHero
        title={t('country.title', { country: name })}
        subtitle={country.intro ? null : t('country.description', { country: name })}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('navigation:main.countries'), to: '/countries' }, { label: name }]}
        eyebrow={<Badge tone="onDeep">{t(`common:enums.continent.${country.continent}`)}</Badge>}
        banner={
          country.coverImageUrl ? (
            <SmartImage src={country.coverImageUrl} alt="" priority="high" sizes="100vw" className="h-40 w-full sm:h-56 lg:h-72" fallback={null} />
          ) : undefined
        }
        aside={<CountryFlag code={code} eager className="w-40 rounded-xl shadow-raised ring-gold/40 sm:w-52" />}
        actions={
          <>
            {isMine ? (
              <Badge tone="onDeep" icon={<Check aria-hidden="true" className="size-4" />} className="px-4 py-2 text-base">
                {t('country.isMine')}
              </Badge>
            ) : (
              <Button variant="gold" onClick={() => preferred.choose(code)}>
                {t('country.makeMine')}
              </Button>
            )}
            <LinkButton to={`/representatives/apply?country=${code}`} variant="outlineLight" icon={<ShieldCheck aria-hidden="true" className="size-5" />}>
              {t('country.becomeRepresentative')}
            </LinkButton>
          </>
        }
      />

      <div className="container-page flex flex-col gap-14 py-12 sm:py-16">
        {country.announcement ? (
          <section aria-label={t('country.announcement')} className="flex items-start gap-4 rounded-2xl border border-gold/50 bg-gold-soft p-5">
            <Megaphone aria-hidden="true" className="mt-1 size-6 shrink-0 text-primary" />
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-base font-bold text-primary">{t('country.announcement')}</h2>
              <p dir="auto" className="text-lg text-ink">
                {country.announcement}
              </p>
            </div>
          </section>
        ) : null}

        {country.intro || stats.length > 0 || languageNames.length > 0 ? (
          <section className="flex flex-col gap-5">
            <SectionHeading title={t('country.about')} />
            {country.intro ? (
              <p dir="auto" className="prose-reading max-w-4xl whitespace-pre-line">
                {country.intro}
              </p>
            ) : null}
            {stats.length > 0 || languageNames.length > 0 ? (
              <dl aria-label={t('country.statsTitle')} className="flex flex-wrap gap-x-10 gap-y-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
                {stats.map((entry) => (
                  <div key={entry.label} className="flex flex-col gap-0.5">
                    <dt className="text-sm font-semibold text-ink-muted">{entry.label}</dt>
                    <dd className="text-xl font-bold text-primary">{format.number(entry.value)}</dd>
                  </div>
                ))}
                {languageNames.length > 0 ? (
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-sm font-semibold text-ink-muted">{t('country.languages')}</dt>
                    <dd className="text-xl font-bold text-primary">
                      <bdi>{languageNames.join(' · ')}</bdi>
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </section>
        ) : null}

        {isEmpty ? (
          <EmptyState
            title={t('country.emptyTitle', { country: name })}
            description={t('country.emptyBody')}
            action={
              <LinkButton to={`/representatives/apply?country=${code}`} variant="primary">
                {t('country.becomeRepresentative')}
              </LinkButton>
            }
          />
        ) : null}

        {(representatives.data?.items.length ?? 0) > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading
              title={t('country.sections.representatives', { country: name })}
              action={representatives.data && representatives.data.totalCount > SECTION_SIZE ? { label: t('common:actions.viewAll'), to: `/representatives?country=${code}` } : undefined}
            />
            <RepresentativeGrid representatives={representatives.data?.items ?? []} />
          </section>
        ) : null}

        {(broadcasts.data?.items.length ?? 0) > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('country.sections.live')} />
            <BroadcastGrid broadcasts={broadcasts.data?.items ?? []} />
          </section>
        ) : null}

        {channelItems.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('country.sections.channels')} />
            <StationGrid stations={channelItems} tone="light" />
          </section>
        ) : null}

        {country.contentCount > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('country.sections.content', { country: name })} />
            <ContentBrowser label={t('country.sections.content', { country: name })} types={CONTENT_TYPES} allowAllTypes country={code} />
          </section>
        ) : null}

        {(series.data?.items.length ?? 0) > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('country.sections.series')} />
            <SeriesGrid items={series.data?.items ?? []} />
          </section>
        ) : null}

        {(podcasts.data?.items.length ?? 0) > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('country.sections.podcasts')} />
            <PodcastGrid podcasts={podcasts.data?.items ?? []} />
          </section>
        ) : null}

        {(people.data?.items.length ?? 0) > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading
              title={t('country.sections.people')}
              action={people.data && people.data.totalCount > SECTION_SIZE ? { label: t('common:actions.viewAll'), to: `/scholars?country=${code}` } : undefined}
            />
            <PersonGrid people={people.data?.items ?? []} />
          </section>
        ) : null}

        {localAcademies.length > 0 ? (
          <section className="flex flex-col gap-6">
            <SectionHeading title={t('country.sections.academies')} />
            <AcademyGrid academies={localAcademies} />
          </section>
        ) : null}
      </div>
    </>
  );
}

/** The page of one country. The address takes the slug of the country or its two-letter code. */
export function CountryPage() {
  const { slug } = useParams();
  const query = useCountryDetails(slug);

  return <QueryState detail query={query}>{(country) => <CountryView key={country.id} country={country} />}</QueryState>;
}
