import { ArrowLeftRight, BookOpenText, ListVideo } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { languageAttributes } from '@/i18n/languages';
import { useAcademyOptions } from '@/modules/academies/hooks/useAdminAcademies';
import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminCard, AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, DataTable, ErrorState, FilterSelect, LinkButton, PageLoader, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { CurriculumEditor } from '../components/CurriculumEditor';
import { COURSE_STATUS_TONES } from '../constants/workflow';
import { useAdminCourse, useAdminCourses } from '../hooks/useAdminCourses';
import type { AdminCourseSummary } from '../types/course.types';

const LESSONS_PATH = '/admin/lessons';
const COURSE_PARAM = 'course';
const FILTER_KEYS = ['q', 'academy'] as const;

function lessonsPath(courseId: string): string {
  return `${LESSONS_PATH}?${COURSE_PARAM}=${encodeURIComponent(courseId)}`;
}

function CoursePicker() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const academies = useAcademyOptions();
  const courses = useAdminCourses({ search: filters.q || undefined, academyId: filters.academy || undefined, page, pageSize: 20 });

  const columns: Column<AdminCourseSummary>[] = [
    {
      key: 'title',
      header: t('common:fields.course'),
      primary: true,
      cell: (row) => (
        <Link to={lessonsPath(row.id)} {...languageAttributes(row.languageCode)} className="font-bold text-primary hover:underline">
          {row.title}
        </Link>
      ),
    },
    { key: 'academy', header: t('common:fields.academy'), cell: (row) => <span dir="auto">{row.academyName}</span> },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={COURSE_STATUS_TONES[row.status]}>{t(`common:enums.courseStatus.${row.status}`)}</Badge>,
    },
    { key: 'modules', header: t('lessons.moduleCount'), cell: (row) => format.number(row.moduleCount) },
    { key: 'lessons', header: t('courses.lessonCount'), cell: (row) => format.number(row.lessonCount) },
  ];

  return (
    <>
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('courses.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.academy')}
          value={filters.academy}
          onValueChange={(value) => setFilter('academy', value)}
          allLabel={t('common:fields.all')}
          options={(academies.data ?? []).map((academy) => ({ value: academy.id, label: academy.name }))}
        />
      </AdminToolbar>

      {courses.isError ? (
        <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.courses')}
            columns={columns}
            rows={courses.data?.items}
            rowKey={(row) => row.id}
            loading={courses.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('courses.empty')}
            actions={(row) => (
              <RowActions
                actions={[{ key: 'lessons', label: t('lessons.manage'), icon: <ListVideo aria-hidden="true" className="size-5" />, to: lessonsPath(row.id) }]}
              />
            )}
          />
          {courses.data ? <Pagination page={courses.data.page} totalPages={courses.data.totalPages} totalCount={courses.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}
    </>
  );
}

function CourseLessons({ courseId }: { courseId: string }) {
  const { t } = useTranslation(['admin', 'common']);
  const permissions = usePermissions();
  const course = useAdminCourse(courseId);

  if (course.isPending) {
    return <PageLoader />;
  }

  if (course.isError) {
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;
  }

  return (
    <>
      <AdminCard>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <h2 {...languageAttributes(course.data.languageCode)} className="text-xl font-bold text-primary">
              {course.data.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={COURSE_STATUS_TONES[course.data.status]}>{t(`common:enums.courseStatus.${course.data.status}`)}</Badge>
              <span dir="auto" className="text-base text-ink-muted">
                {course.data.academyName}
              </span>
            </div>
          </div>
          <LinkButton to={`/admin/courses/${course.data.id}`} variant="outline" size="sm" icon={<BookOpenText aria-hidden="true" className="size-4" />}>
            {t('lessons.openCourse')}
          </LinkButton>
        </div>
      </AdminCard>
      <CurriculumEditor course={course.data} canManage={permissions.has(PERMISSIONS.coursesManage)} canPublish={permissions.has(PERMISSIONS.coursesPublish)} />
    </>
  );
}

/**
 * The lessons section of the dashboard: pick a course, then manage its modules and lessons with the same editor the
 * course page uses. Lessons belong to a course in the API, so this is a second way in, not a second copy of the data.
 */
export function AdminLessonsPage() {
  const { t } = useTranslation('admin');
  const [searchParams] = useSearchParams();
  const courseId = searchParams.get(COURSE_PARAM) ?? '';

  return (
    <AdminPage
      title={t('nav.lessons')}
      description={t('lessons.subtitle')}
      actions={
        courseId ? (
          <LinkButton to={LESSONS_PATH} variant="outline" icon={<ArrowLeftRight aria-hidden="true" className="size-4" />}>
            {t('lessons.changeCourse')}
          </LinkButton>
        ) : null
      }
    >
      {courseId ? <CourseLessons key={courseId} courseId={courseId} /> : <CoursePicker />}
    </AdminPage>
  );
}
