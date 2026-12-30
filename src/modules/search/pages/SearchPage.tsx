import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ContentGrid } from '@/modules/content';
import { CourseGrid } from '@/modules/courses/components/CourseCard';
import { EpisodeGrid, PodcastGrid } from '@/modules/podcasts/components/PodcastCards';
import { QuestionGrid } from '@/modules/questions/components/QuestionCard';
import { StationGrid } from '@/modules/stations/components/StationCard';
import { PageHero } from '@/shared/components/PageHero';
import { Seo } from '@/shared/components/Seo';
import { useListParams } from '@/shared/hooks/useListParams';
import { CardGridSkeleton, EmptyState, ErrorState, Pagination, SearchInput, SectionHeading } from '@/shared/ui';

import { useSearch } from '../hooks/useSearch';
import { MIN_SEARCH_LENGTH } from '../types/search.types';
import type { SearchResult } from '../types/search.types';

const FILTER_KEYS = ['q'] as const;

function SearchResults({ result, onPageChange }: { result: SearchResult; onPageChange: (page: number) => void }) {
  const { t } = useTranslation(['common', 'media']);
  const podcasts = result.podcasts ?? [];
  const episodes = result.episodes ?? [];
  const total = result.content.totalCount + result.stations.length + result.courses.length + result.questions.length + podcasts.length + episodes.length;

  if (total === 0) {
    return <EmptyState title={t('search.emptyTitle')} description={t('search.emptyBody')} />;
  }

  return (
    <div className="flex flex-col gap-14">
      {result.stations.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('search.stations')} />
          <StationGrid stations={result.stations} tone="light" />
        </section>
      ) : null}
      {result.content.items.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('search.content')} />
          <ContentGrid items={result.content.items} />
          <Pagination page={result.content.page} totalPages={result.content.totalPages} totalCount={result.content.totalCount} onPageChange={onPageChange} />
        </section>
      ) : null}
      {result.courses.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('search.courses')} />
          <CourseGrid courses={result.courses} />
        </section>
      ) : null}
      {result.questions.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('search.questions')} />
          <QuestionGrid questions={result.questions} />
        </section>
      ) : null}
      {podcasts.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('media:podcasts.title')} />
          <PodcastGrid podcasts={podcasts} />
        </section>
      ) : null}
      {episodes.length > 0 ? (
        <section className="flex flex-col gap-6">
          <SectionHeading title={t('media:podcasts.episodes')} />
          <EpisodeGrid episodes={episodes} />
        </section>
      ) : null}
    </div>
  );
}

export function SearchPage() {
  const { t } = useTranslation(['common', 'navigation']);
  const { filters, page, setFilter, setPage } = useListParams(FILTER_KEYS);
  const term = filters.q.trim();
  const ready = term.length >= MIN_SEARCH_LENGTH;
  const search = useSearch(term, page);

  return (
    <>
      <Seo title={ready ? t('search.resultsFor', { query: term }) : t('search.title')} noIndex />
      <PageHero
        title={t('search.title')}
        subtitle={ready ? t('search.resultsFor', { query: term }) : t('search.hint')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('search.title') }]}
      >
        <div role="search" className="max-w-3xl">
          <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('search.placeholder')} tone="dark" />
        </div>
      </PageHero>
      <div className="container-page py-10 sm:py-14" aria-live="polite" aria-busy={search.isFetching}>
        {!ready ? (
          <EmptyState icon={<Search aria-hidden="true" className="size-7" />} title={t('search.startTitle')} description={t('search.hint')} />
        ) : search.isPending ? (
          <CardGridSkeleton count={8} />
        ) : search.isError ? (
          <ErrorState error={search.error} onRetry={() => void search.refetch()} />
        ) : (
          <SearchResults result={search.data} onPageChange={setPage} />
        )}
      </div>
    </>
  );
}
