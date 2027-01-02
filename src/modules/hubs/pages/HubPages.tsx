import { BookOpen, ChevronLeft, ChevronRight, Tv } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { ContentGrid } from '@/modules/content/components/ContentCard';
import { useContentList } from '@/modules/content/hooks/useContent';
import { SectionRail } from '@/modules/home/components/HomeSections';
import { useHub } from '@/modules/home/hooks/useHome';
import type { HubKey } from '@/modules/home/types/home.types';
import { PersonCard } from '@/modules/people/components/PersonCard';
import { usePeople } from '@/modules/people/hooks/usePeople';
import type { PersonType } from '@/modules/people/types/people.types';
import { StationShortcutPage } from '@/modules/stations/pages/StationDetailsPage';
import { useAllStations } from '@/modules/stations/hooks/useStations';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { RailImages } from '@/shared/components/SmartImage';
import { NotFoundScreen } from '@/shared/components/StatusScreen';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { EmptyState, ErrorState, FilterSelect, LinkButton, PageLoader, Pagination, Rail, RailSkeleton } from '@/shared/ui';

import { SurahBrowser } from '../components/SurahBrowser';
import { findSurah, parseSurahNumber, SURAH_COUNT } from '../data/surahs';
import { useActiveHubs, useSurahCounts } from '../hooks/useHubs';
import { useSurahName } from '../hooks/useSurahName';

/** The number of the Quran channel among the channels of the platform. */
const QURAN_STATION_NUMBER = 2;
const PEOPLE_ON_HUB = 12;
const SURAH_PAGE_SIZE = 12;

/** The people of the directory who belong on a themed page: its reciters, or its scholars. */
function PeopleRail({ type, title }: { type: PersonType; title: string }) {
  const people = usePeople({ type, sort: 'Featured', page: 1, pageSize: PEOPLE_ON_HUB });
  const items = people.data?.items ?? [];

  if (items.length === 0) {
    return null;
  }

  return (
    <RailImages rail>
      <Rail title={title} items={items} itemKey={(person) => person.id} size="poster" moreUrl={`/scholars?type=${type}`}>
        {(person) => <PersonCard person={person} tone="dark" />}
      </Rail>
    </RailImages>
  );
}

interface HubViewProps {
  hubKey: HubKey;
  /** Drawn above the sections of the page: what only this page has. */
  lead?: ReactNode;
  /** Drawn below the sections. */
  trail?: ReactNode;
  actions?: ReactNode;
  /** What to show when the page has nothing: by default the visitor is told the page does not exist. */
  fallback?: ReactNode;
}

/**
 * A themed page: a heading, what only this page has, and the sections the dashboard composed for it, drawn as the
 * sections of the home page are. A page that has nothing to show does not exist for visitors.
 */
function HubView({ hubKey, lead, trail, actions, fallback }: HubViewProps) {
  const { t } = useTranslation(['hubs', 'navigation']);
  const active = useActiveHubs();
  const isActive = active.keys.has(hubKey);
  const hub = useHub(hubKey, isActive);

  if (!active.known) {
    return <PageLoader />;
  }

  if (!isActive) {
    return <>{fallback ?? <NotFoundScreen />}</>;
  }

  return (
    <>
      <Seo title={t(`${hubKey}.title`)} description={t(`${hubKey}.subtitle`)} />
      <PageHero
        title={t(`${hubKey}.title`)}
        subtitle={t(`${hubKey}.subtitle`)}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t(`${hubKey}.title`) }]}
        actions={actions}
      />
      <div className="flex flex-col gap-10 bg-deep py-10 sm:py-12">
        {lead ? <div className="container-page flex flex-col gap-10">{lead}</div> : null}
        {hub.isError ? (
          <div className="container-page">
            <ErrorState tone="dark" error={hub.error} onRetry={() => void hub.refetch()} />
          </div>
        ) : hub.isPending ? (
          <div className="container-page">
            <RailSkeleton />
          </div>
        ) : (
          hub.data.sections.map((section) => (
            <div key={section.id} className="container-page">
              <SectionRail section={section} />
            </div>
          ))
        )}
        {trail ? <div className="container-page flex flex-col gap-10">{trail}</div> : null}
      </div>
    </>
  );
}

/**
 * The Quran page: the surahs that have recitations or lessons, the reciters of the directory and the sections the
 * dashboard composed. While none of that exists, the address goes on leading to the Quran channel as it always did.
 */
export function QuranPage() {
  const { t } = useTranslation('hubs');
  const active = useActiveHubs();
  const surahs = useSurahCounts(active.keys.has('quran'));
  // The list of channels is what this address always asked for, to find the Quran channel it used to open.
  const channel = useAllStations(active.keys.has('quran')).data?.find((station) => station.number === QURAN_STATION_NUMBER);

  return (
    <HubView
      hubKey="quran"
      fallback={<StationShortcutPage stationNumber={QURAN_STATION_NUMBER} />}
      actions={
        channel ? (
          <LinkButton to={`/stations/${channel.slug}`} variant="outlineLight" icon={<Tv aria-hidden="true" className="size-5" />}>
            {t('quran.channel')}
          </LinkButton>
        ) : undefined
      }
      lead={surahs.data && surahs.data.length > 0 ? <SurahBrowser counts={surahs.data} /> : undefined}
      trail={<PeopleRail type="Reciter" title={t('reciters.title')} />}
    />
  );
}

export function KnowledgePage() {
  const { t } = useTranslation('hubs');

  return <HubView hubKey="knowledge" trail={<PeopleRail type="Scholar" title={t('scholars.title')} />} />;
}

export function HajjPage() {
  return <HubView hubKey="hajj" />;
}

export function FamilyPage() {
  return <HubView hubKey="family" />;
}

export function RamadanPage() {
  return <HubView hubKey="ramadan" />;
}

type SurahSort = 'Latest' | 'Popular';

/** What the platform has about one surah: everything an editor tagged with it, newest or most watched first. */
export function SurahPage() {
  const { t } = useTranslation(['hubs', 'navigation', 'common']);
  const { number: raw } = useParams();
  const format = useFormatters();
  const surahName = useSurahName();
  const number = parseSurahNumber(raw);
  const surah = findSurah(number);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SurahSort>('Latest');
  const list = useContentList({ surah: number ?? undefined, sort, page, pageSize: SURAH_PAGE_SIZE }, surah !== undefined);

  if (!surah) {
    return <NotFoundScreen />;
  }

  const name = surahName(surah);
  const title = t('surah.title', { name });
  const previous = findSurah(surah.number - 1);
  const next = findSurah(surah.number + 1);

  return (
    <>
      <Seo title={title} description={t('surah.subtitle')} />
      <PageHero
        title={title}
        subtitle={t('surah.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('quran.title'), to: '/quran' }, { label: title }]}
        eyebrow={
          <span className="inline-flex items-center gap-2 text-base font-semibold text-gold">
            <BookOpen aria-hidden="true" className="size-5" />
            {t('surah.number', { formatted: format.number(surah.number), total: format.number(SURAH_COUNT) })}
            <span aria-hidden="true">·</span>
            <bdi lang="ar">{surah.arabic}</bdi>
            <span aria-hidden="true">·</span>
            <bdi lang="en">{surah.latin}</bdi>
          </span>
        }
        actions={
          <>
            {previous ? (
              <LinkButton to={`/quran/surah/${previous.number}`} variant="outlineLight" icon={<ChevronRight aria-hidden="true" className="size-5 ltr:rotate-180" />}>
                {t('surah.previous')}: {surahName(previous)}
              </LinkButton>
            ) : null}
            {next ? (
              <LinkButton to={`/quran/surah/${next.number}`} variant="outlineLight">
                {t('surah.next')}: {surahName(next)}
                <ChevronLeft aria-hidden="true" className="size-5 ltr:rotate-180" />
              </LinkButton>
            ) : null}
          </>
        }
      />
      <div className="container-page flex flex-col gap-8 py-10 sm:py-14">
        <FilterSelect
          label={t('common:search.filters.sort')}
          value={sort}
          onValueChange={(value) => {
            setSort(value === 'Popular' ? 'Popular' : 'Latest');
            setPage(1);
          }}
          options={[
            { value: 'Latest', label: t('common:search.sorts.Latest') },
            { value: 'Popular', label: t('common:search.sorts.Popular') },
          ]}
          className="max-w-xs"
        />
        <QueryState
          query={list}
          isEmpty={(data) => data.items.length === 0}
          empty={
            <EmptyState
              icon={<BookOpen aria-hidden="true" className="size-10" />}
              title={t('surah.empty')}
              action={
                <LinkButton to="/quran" variant="primary">
                  {t('surah.all')}
                </LinkButton>
              }
            />
          }
        >
          {(data) => (
            <>
              <ContentGrid items={data.items} leading />
              <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} className="mt-4" />
            </>
          )}
        </QueryState>
      </div>
    </>
  );
}
