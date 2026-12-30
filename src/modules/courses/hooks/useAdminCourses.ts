import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { adminCourseService, adminEnrollmentService, adminLessonService } from '../services/courseService';
import type {
  AdminCourse,
  AdminCourseListQuery,
  AdminEnrollmentListQuery,
  CourseModule,
  CourseWorkflowAction,
  Lesson,
  SaveCourseRequest,
  SaveLessonRequest,
  SaveModuleRequest,
} from '../types/course.types';

export const adminCourseKeys = {
  root: ['admin', 'courses'] as const,
  list: (query: AdminCourseListQuery) => ['admin', 'courses', 'list', query] as const,
  detail: (id: string) => ['admin', 'courses', 'detail', id] as const,
  lesson: (id: string) => ['admin', 'courses', 'lesson', id] as const,
  enrollments: (query: AdminEnrollmentListQuery) => ['admin', 'enrollments', query] as const,
};

const COURSE_INVALIDATIONS = [adminCourseKeys.root, ['courses'], ['lessons'], ['academies'], ['home'], ['search'], ['admin', 'dashboard'], ['admin', 'academies']] as const;

export function useAdminCourses(query: AdminCourseListQuery, enabled = true) {
  return useQuery({
    queryKey: adminCourseKeys.list(query),
    queryFn: ({ signal }) => adminCourseService.list(query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminCourse(id: string | undefined) {
  return useQuery({
    queryKey: adminCourseKeys.detail(id ?? ''),
    queryFn: ({ signal }) => adminCourseService.get(id ?? '', signal),
    enabled: Boolean(id),
  });
}

export function useAdminLesson(id: string | null) {
  return useQuery({
    queryKey: adminCourseKeys.lesson(id ?? ''),
    queryFn: ({ signal }) => adminLessonService.get(id ?? '', signal),
    enabled: Boolean(id),
    staleTime: 0,
  });
}

export function useAdminEnrollments(query: AdminEnrollmentListQuery) {
  return useQuery({
    queryKey: adminCourseKeys.enrollments(query),
    queryFn: ({ signal }) => adminEnrollmentService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useSaveCourse() {
  const { t } = useTranslation();

  return useApiMutation<AdminCourse, { id: string | null; request: SaveCourseRequest }>({
    mutationFn: ({ id, request }) => (id ? adminCourseService.update(id, request) : adminCourseService.create(request)),
    invalidate: COURSE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useCourseAction() {
  const { t } = useTranslation();

  return useApiMutation<AdminCourse, { id: string; action: CourseWorkflowAction }>({
    mutationFn: ({ id, action }) => adminCourseService.runAction(id, action),
    invalidate: COURSE_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useDeleteCourse() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (id) => adminCourseService.remove(id),
    invalidate: COURSE_INVALIDATIONS,
    deleted: (id) => [adminCourseKeys.detail(id)],
    successMessage: t('feedback.deleted'),
  });
}

export function useSaveModule(courseId: string) {
  const { t } = useTranslation();

  return useApiMutation<CourseModule, { moduleId: string | null; request: SaveModuleRequest }>({
    mutationFn: ({ moduleId, request }) =>
      moduleId ? adminCourseService.updateModule(courseId, moduleId, request) : adminCourseService.createModule(courseId, request),
    invalidate: COURSE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useDeleteModule(courseId: string) {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (moduleId) => adminCourseService.removeModule(courseId, moduleId),
    invalidate: COURSE_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}

export function useSaveLesson() {
  const { t } = useTranslation();

  return useApiMutation<Lesson, { moduleId: string; lessonId: string | null; request: SaveLessonRequest }>({
    mutationFn: ({ moduleId, lessonId, request }) => (lessonId ? adminLessonService.update(lessonId, request) : adminLessonService.create(moduleId, request)),
    invalidate: COURSE_INVALIDATIONS,
    successMessage: t('feedback.saved'),
  });
}

export function useLessonPublication() {
  const { t } = useTranslation();

  return useApiMutation<Lesson, { lessonId: string; published: boolean }>({
    mutationFn: ({ lessonId, published }) => adminLessonService.setPublished(lessonId, published),
    invalidate: COURSE_INVALIDATIONS,
    successMessage: t('feedback.done'),
  });
}

export function useDeleteLesson() {
  const { t } = useTranslation();

  return useApiMutation<void, string>({
    mutationFn: (lessonId) => adminLessonService.remove(lessonId),
    invalidate: COURSE_INVALIDATIONS,
    successMessage: t('feedback.deleted'),
  });
}
