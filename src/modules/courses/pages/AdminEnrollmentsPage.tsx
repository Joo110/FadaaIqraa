import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { MAX_PAGE_SIZE } from '@/shared/api';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, DataTable, ErrorState, FilterSelect, Pagination } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { ENROLLMENT_STATUS_TONES } from '../constants/workflow';
import { useAdminCourses, useAdminEnrollments } from '../hooks/useAdminCourses';
import { ENROLLMENT_STATUSES } from '../types/course.types';
import type { AdminEnrollment, EnrollmentStatus } from '../types/course.types';

const FILTER_KEYS = ['course', 'status'] as const;

function isStatus(value: string): value is EnrollmentStatus {
  return (ENROLLMENT_STATUSES as readonly string[]).includes(value);
}

export function AdminEnrollmentsPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canOpenCourses = permissions.has(PERMISSIONS.coursesView);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const courses = useAdminCourses({ pageSize: MAX_PAGE_SIZE }, canOpenCourses);
  const enrollments = useAdminEnrollments({
    courseId: filters.course || undefined,
    status: isStatus(filters.status) ? filters.status : undefined,
    page,
    pageSize: 25,
  });

  const columns: Column<AdminEnrollment>[] = [
    {
      key: 'student',
      header: t('enrollments.student'),
      primary: true,
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-bold text-primary">
            <bdi>{row.userFullName}</bdi>
          </span>
          <span dir="ltr" className="text-sm font-normal text-ink-muted">
            {row.userEmail}
          </span>
        </span>
      ),
    },
    {
      key: 'course',
      header: t('common:fields.course'),
      cell: (row) =>
        canOpenCourses ? (
          <Link to={`/admin/courses/${row.courseId}`} dir="auto" className="font-semibold text-primary hover:underline">
            {row.courseTitle}
          </Link>
        ) : (
          <span dir="auto">{row.courseTitle}</span>
        ),
    },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={ENROLLMENT_STATUS_TONES[row.status]}>{t(`common:enums.enrollmentStatus.${row.status}`)}</Badge>,
    },
    { key: 'completed', header: t('enrollments.completedLessons'), cell: (row) => format.number(row.completedLessons) },
    { key: 'enrolledAt', header: t('enrollments.enrolledAt'), cell: (row) => format.date(row.enrolledAt) },
  ];

  return (
    <AdminPage title={t('nav.enrollments')} description={t('enrollments.subtitle')}>
      <AdminToolbar>
        {canOpenCourses ? (
          <FilterSelect
            label={t('common:fields.course')}
            value={filters.course}
            onValueChange={(value) => setFilter('course', value)}
            allLabel={t('common:fields.all')}
            options={(courses.data?.items ?? []).map((course) => ({ value: course.id, label: course.title }))}
            className="lg:min-w-80"
          />
        ) : null}
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={ENROLLMENT_STATUSES.map((value) => ({ value, label: t(`common:enums.enrollmentStatus.${value}`) }))}
        />
      </AdminToolbar>
      {enrollments.isError ? (
        <ErrorState error={enrollments.error} onRetry={() => void enrollments.refetch()} />
      ) : (
        <>
          <DataTable
            caption={t('nav.enrollments')}
            columns={columns}
            rows={enrollments.data?.items}
            rowKey={(row) => row.id}
            loading={enrollments.isPending}
            emptyTitle={hasFilters ? t('common:state.emptyFiltered') : t('enrollments.empty')}
          />
          {enrollments.data ? (
            <Pagination page={enrollments.data.page} totalPages={enrollments.data.totalPages} totalCount={enrollments.data.totalCount} onPageChange={setPage} />
          ) : null}
        </>
      )}
    </AdminPage>
  );
}
