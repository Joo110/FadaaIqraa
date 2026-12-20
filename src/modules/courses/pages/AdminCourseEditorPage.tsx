import { Archive, ArchiveRestore, ChevronRight, CircleCheck, ExternalLink, Trash2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { PERMISSIONS, usePermissions } from '@/modules/authentication';
import { AdminCard, AdminPage, DetailList } from '@/shared/components/admin/AdminPage';
import { FormNotice } from '@/shared/components/admin/FormSection';
import { useFormatters } from '@/shared/hooks/useFormatters';
import { Badge, Button, ConfirmDialog, ErrorState, LinkButton, PageLoader } from '@/shared/ui';

import { CourseForm } from '../components/CourseForm';
import { CurriculumEditor } from '../components/CurriculumEditor';
import { availableCourseActions, COURSE_STATUS_TONES } from '../constants/workflow';
import { useAdminCourse, useCourseAction, useDeleteCourse } from '../hooks/useAdminCourses';
import type { AdminCourse, CourseWorkflowAction } from '../types/course.types';

const ACTION_ICONS: Record<CourseWorkflowAction, ReactNode> = {
  publish: <CircleCheck aria-hidden="true" className="size-4" />,
  unpublish: <Undo2 aria-hidden="true" className="size-4 rtl:-scale-x-100" />,
  archive: <Archive aria-hidden="true" className="size-4" />,
  restore: <ArchiveRestore aria-hidden="true" className="size-4" />,
};

function BackLink() {
  const { t } = useTranslation('admin');

  return (
    <LinkButton to="/admin/courses" variant="outline" icon={<ChevronRight aria-hidden="true" className="size-4 ltr:rotate-180" />}>
      {t('courses.backToList')}
    </LinkButton>
  );
}

function CourseStatusPanel({ course }: { course: AdminCourse }) {
  const { t } = useTranslation(['admin', 'common']);
  const format = useFormatters();
  const navigate = useNavigate();
  const permissions = usePermissions();
  const runAction = useCourseAction();
  const remove = useDeleteCourse();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canPublish = permissions.has(PERMISSIONS.coursesPublish);
  const publishedLessons = course.modules.reduce((count, module) => count + module.lessons.filter((lesson) => lesson.isPublished).length, 0);
  const missing = t('common:state.notProvided');

  return (
    <AdminCard title={t('content.workflowTitle')}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={COURSE_STATUS_TONES[course.status]}>{t(`common:enums.courseStatus.${course.status}`)}</Badge>
        {course.isFeatured ? <Badge tone="gold">{t('common:fields.featured')}</Badge> : null}
      </div>
      {course.status === 'Draft' && publishedLessons === 0 ? <FormNotice tone="info">{t('courses.publishRequirement')}</FormNotice> : null}
      <DetailList
        items={[
          { label: t('courses.enrollmentCount'), value: format.number(course.enrollmentCount) },
          { label: t('courses.publishedLessons'), value: format.number(publishedLessons) },
          { label: t('common:fields.publishedAt'), value: course.publishedAt ? format.dateTime(course.publishedAt) : missing },
          { label: t('common:fields.updatedAt'), value: course.updatedAt ? format.dateTime(course.updatedAt) : missing },
        ]}
      />
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        {canPublish
          ? availableCourseActions(course.status).map((action) => (
              <Button
                key={action}
                size="sm"
                variant={action === 'publish' ? 'primary' : 'outline'}
                icon={ACTION_ICONS[action]}
                loading={runAction.isPending && runAction.variables?.action === action}
                disabled={runAction.isPending}
                onClick={() => runAction.mutate({ id: course.id, action })}
              >
                {t(`content.actions.${action}`)}
              </Button>
            ))
          : null}
        {course.status === 'Published' ? (
          <LinkButton to={`/courses/${encodeURIComponent(course.slug)}`} size="sm" variant="ghost" icon={<ExternalLink aria-hidden="true" className="size-4 rtl:-scale-x-100" />}>
            {t('content.publicPage')}
          </LinkButton>
        ) : null}
        {permissions.has(PERMISSIONS.coursesManage) ? (
          <Button size="sm" variant="ghost" className="text-danger hover:bg-danger-soft" icon={<Trash2 aria-hidden="true" className="size-4" />} onClick={() => setConfirmDelete(true)}>
            {t('common:actions.delete')}
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title={t('common:confirm.deleteTitle')}
        body={t('common:confirm.deleteBody', { name: course.title })}
        confirmLabel={t('common:actions.delete')}
        loading={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(course.id, { onSuccess: () => void navigate('/admin/courses'), onSettled: () => setConfirmDelete(false) })}
      />
    </AdminCard>
  );
}

export function AdminCourseCreatePage() {
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const permissions = usePermissions();

  return (
    <AdminPage title={t('courses.add')} description={t('courses.addSubtitle')} actions={<BackLink />}>
      <CourseForm
        course={null}
        canManage={permissions.has(PERMISSIONS.coursesManage)}
        defaultAcademyId={searchParams.get('academy') ?? ''}
        onSaved={(saved) => void navigate(`/admin/courses/${saved.id}`, { replace: true })}
      />
    </AdminPage>
  );
}

export function AdminCourseEditPage() {
  const { t } = useTranslation('admin');
  const { id } = useParams();
  const permissions = usePermissions();
  const course = useAdminCourse(id);

  if (course.isPending) {
    return <PageLoader />;
  }

  if (course.isError) {
    return (
      <AdminPage title={t('courses.edit')} actions={<BackLink />}>
        <ErrorState error={course.error} onRetry={() => void course.refetch()} />
      </AdminPage>
    );
  }

  const canManage = permissions.has(PERMISSIONS.coursesManage);

  return (
    <AdminPage title={t('courses.edit')} description={course.data.title} actions={<BackLink />}>
      <CourseStatusPanel course={course.data} />
      <CurriculumEditor course={course.data} canManage={canManage} canPublish={permissions.has(PERMISSIONS.coursesPublish)} />
      <CourseForm key={course.data.id} course={course.data} canManage={canManage} onSaved={() => undefined} />
    </AdminPage>
  );
}
