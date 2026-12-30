import { BookOpenText } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useAcademies } from '@/modules/academies/hooks/useAcademies';
import { useSession } from '@/modules/authentication';
import { PageHero } from '@/shared/components/PageHero';
import { QueryState } from '@/shared/components/QueryState';
import { Seo } from '@/shared/components/Seo';
import { useListParams } from '@/shared/hooks/useListParams';
import { CardGridSkeleton, EmptyState, FilterSelect, LinkButton, Pagination, SearchInput } from '@/shared/ui';

import { CourseGrid } from '../components/CourseCard';
import { useCourses } from '../hooks/useCourses';
import { COURSE_LEVELS } from '../types/course.types';
import type { CourseLevel } from '../types/course.types';

const FILTER_KEYS = ['q', 'academy', 'level'] as const;

function isCourseLevel(value: string): value is CourseLevel {
  return (COURSE_LEVELS as readonly string[]).includes(value);
}

export function LearnPage() {
  const { t } = useTranslation(['academies', 'navigation', 'common']);
  const { status } = useSession();
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const academies = useAcademies();
  const level = isCourseLevel(filters.level) ? filters.level : undefined;

  const courses = useCourses({
    search: filters.q || undefined,
    academySlug: filters.academy || undefined,
    level,
    page,
    pageSize: 12,
  });

  return (
    <>
      <Seo title={t('learn.title')} description={t('learn.subtitle')} />
      <PageHero
        title={t('learn.title')}
        subtitle={t('learn.subtitle')}
        breadcrumbs={[{ label: t('navigation:main.home'), to: '/' }, { label: t('learn.title') }]}
        actions={
          status === 'authenticated' ? (
            <LinkButton to="/account/courses" variant="gold" icon={<BookOpenText aria-hidden="true" className="size-5" />}>
              {t('myCourses.title')}
            </LinkButton>
          ) : null
        }
      />
      <div className="container-page flex flex-col gap-6 py-10 sm:py-14">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('learn.searchLabel')} className="lg:max-w-xl" />
          <div className="flex flex-wrap gap-4">
            <FilterSelect
              label={t('common:fields.academy')}
              value={filters.academy}
              onValueChange={(value) => setFilter('academy', value)}
              allLabel={t('common:fields.all')}
              options={(academies.data ?? []).map((academy) => ({ value: academy.slug, label: academy.name }))}
            />
            <FilterSelect
              label={t('common:fields.level')}
              value={level ?? ''}
              onValueChange={(value) => setFilter('level', value)}
              allLabel={t('common:fields.all')}
              options={COURSE_LEVELS.map((value) => ({ value, label: t(`common:enums.courseLevel.${value}`) }))}
            />
          </div>
        </div>
        <section aria-label={t('learn.catalogueLabel')} aria-busy={courses.isFetching}>
          <QueryState
            query={courses}
            skeleton={<CardGridSkeleton count={8} />}
            isEmpty={(data) => data.items.length === 0}
            empty={hasFilters ? <EmptyState title={t('common:state.emptyFiltered')} /> : <EmptyState title={t('learn.empty')} description={t('learn.emptyHint')} />}
          >
            {(data) => (
              <div className="flex flex-col gap-8">
                <CourseGrid courses={data.items} leading />
                <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPageChange={setPage} />
              </div>
            )}
          </QueryState>
        </section>
      </div>
    </>
  );
}
