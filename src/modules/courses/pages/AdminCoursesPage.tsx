import { EllipsisVertical, Pencil, Plus, ScanEye, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { useAcademyOptions } from '@/modules/academies/hooks/useAdminAcademies';
import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { languageAttributes } from '@/i18n/languages';
import { AdminPage, AdminToolbar } from '@/shared/components/admin/AdminPage';
import { RowActions } from '@/shared/components/admin/RowActions';
import { TranslationBadges } from '@/shared/components/admin/TranslationBadges';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { useListParams } from '@/shared/hooks/useListParams';
import { Badge, ConfirmDialog, DataTable, DropdownMenu, ErrorState, FilterSelect, LinkButton, Pagination, SearchInput } from '@/shared/ui';
import type { Column } from '@/shared/ui';

import { availableCourseActions, COURSE_STATUS_TONES } from '../constants/workflow';
import { useAdminCourses, useCourseAction, useDeleteCourse } from '../hooks/useAdminCourses';
import { COURSE_LEVELS, COURSE_STATUSES } from '../types/course.types';
import type { AdminCourseSummary, CourseLevel, CourseStatus } from '../types/course.types';

const FILTER_KEYS = ['q', 'academy', 'status', 'level'] as const;

function isStatus(value: string): value is CourseStatus {
  return (COURSE_STATUSES as readonly string[]).includes(value);
}

function isLevel(value: string): value is CourseLevel {
  return (COURSE_LEVELS as readonly string[]).includes(value);
}

export function AdminCoursesPage() {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const permissions = usePermissions();
  const canManage = permissions.has(PERMISSIONS.coursesManage);
  const canPublish = permissions.has(PERMISSIONS.coursesPublish);
  const { filters, page, hasFilters, setFilter, setPage } = useListParams(FILTER_KEYS);
  const [deleting, setDeleting] = useState<AdminCourseSummary | null>(null);
  const academies = useAcademyOptions();
  const runAction = useCourseAction();
  const remove = useDeleteCourse();

  const courses = useAdminCourses({
    search: filters.q || undefined,
    academyId: filters.academy || undefined,
    status: isStatus(filters.status) ? filters.status : undefined,
    level: isLevel(filters.level) ? filters.level : undefined,
    page,
    pageSize: 20,
  });

  const columns: Column<AdminCourseSummary>[] = [
    {
      key: 'title',
      header: t('common:fields.title'),
      primary: true,
      cell: (row) => (
        <span className="flex items-start gap-2">
          {row.isFeatured ? <Star aria-label={t('common:fields.featured')} className="mt-1 size-4 shrink-0 fill-gold text-gold" /> : null}
          <Link to={`/admin/courses/${row.id}`} {...languageAttributes(row.languageCode)} className="font-bold text-primary hover:underline">
            {row.title}
          </Link>
        </span>
      ),
    },
    { key: 'academy', header: t('common:fields.academy'), cell: (row) => <span dir="auto">{row.academyName}</span> },
    { key: 'level', header: t('common:fields.level'), cell: (row) => t(`common:enums.courseLevel.${row.level}`) },
    {
      key: 'status',
      header: t('common:fields.status'),
      cell: (row) => <Badge tone={COURSE_STATUS_TONES[row.status]}>{t(`common:enums.courseStatus.${row.status}`)}</Badge>,
    },
    {
      key: 'language',
      header: t('common:fields.language'),
      cell: (row) => <TranslationBadges codes={row.translationLanguages} source={row.languageCode} />,
    },
    { key: 'lessons', header: t('courses.lessonCount'), cell: (row) => format.number(row.lessonCount) },
    { key: 'enrollments', header: t('courses.enrollmentCount'), cell: (row) => format.number(row.enrollmentCount) },
  ];

  return (
    <AdminPage
      title={t('nav.courses')}
      description={t('courses.subtitle')}
      actions={
        canManage ? (
          <LinkButton
            to={filters.academy ? `/admin/courses/new?academy=${filters.academy}` : '/admin/courses/new'}
            variant="primary"
            icon={<Plus aria-hidden="true" className="size-5" />}
          >
            {t('courses.add')}
          </LinkButton>
        ) : null
      }
    >
      <AdminToolbar>
        <SearchInput value={filters.q} onSearch={(value) => setFilter('q', value)} label={t('courses.searchLabel')} className="lg:max-w-sm" />
        <FilterSelect
          label={t('common:fields.academy')}
          value={filters.academy}
          onValueChange={(value) => setFilter('academy', value)}
          allLabel={t('common:fields.all')}
          options={(academies.data ?? []).map((academy) => ({ value: academy.id, label: academy.name }))}
        />
        <FilterSelect
          label={t('common:fields.status')}
          value={filters.status}
          onValueChange={(value) => setFilter('status', value)}
          allLabel={t('common:fields.all')}
          options={COURSE_STATUSES.map((value) => ({ value, label: t(`common:enums.courseStatus.${value}`) }))}
        />
        <FilterSelect
          label={t('common:fields.level')}
          value={filters.level}
          onValueChange={(value) => setFilter('level', value)}
          allLabel={t('common:fields.all')}
          options={COURSE_LEVELS.map((value) => ({ value, label: t(`common:enums.courseLevel.${value}`) }))}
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
              <>
                <RowActions
                  actions={[
                    {
                      key: 'open',
                      label: canManage ? t('common:actions.edit') : t('common:actions.view'),
                      icon: canManage ? <Pencil aria-hidden="true" className="size-5" /> : <ScanEye aria-hidden="true" className="size-5" />,
                      to: `/admin/courses/${row.id}`,
                    },
                  ]}
                />
                {canPublish ? (
                  <DropdownMenu
                    label={t('content.workflowTitle')}
                    items={availableCourseActions(row.status).map((action) => ({
                      key: action,
                      label: t(`content.actions.${action}`),
                      onSelect: () => runAction.mutate({ id: row.id, action }),
                    }))}
                    triggerClassName="inline-flex size-10 items-center justify-center rounded-full text-primary transition-colors hover:bg-mist"
                    trigger={<EllipsisVertical aria-hidden="true" className="size-5" />}
                  />
                ) : null}
                <RowActions
                  actions={[
                    {
                      key: 'delete',
                      label: t('common:actions.delete'),
                      icon: <Trash2 aria-hidden="true" className="size-5" />,
                      tone: 'danger',
                      hidden: !canManage,
                      onClick: () => setDeleting(row),
                    },
                  ]}
                />
              </>
            )}
          />
          {courses.data ? <Pagination page={courses.data.page} totalPages={courses.data.totalPages} totalCount={courses.data.totalCount} onPageChange={setPage} /> : null}
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={t('common:confirm.deleteTitle')}
        body={deleting ? t('common:confirm.deleteBody', { name: deleting.title }) : ''}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            remove.mutate(deleting.id, { onSettled: () => setDeleting(null) });
          }
        }}
      />
    </AdminPage>
  );
}
