import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/modules/authentication';
import { MAX_PAGE_SIZE } from '@/shared/api';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

import { courseService, enrollmentService } from '../services/courseService';
import type { CourseListQuery, Enrollment, MyEnrollmentsQuery } from '../types/course.types';

export const courseKeys = {
  root: ['courses'] as const,
  list: (query: CourseListQuery) => ['courses', 'list', query] as const,
  detail: (slug: string) => ['courses', 'detail', slug] as const,
  lesson: (id: string) => ['lessons', id] as const,
  enrollments: ['me', 'enrollments'] as const,
  enrollmentList: (query: MyEnrollmentsQuery) => ['me', 'enrollments', query] as const,
};

export function useCourses(query: CourseListQuery) {
  return useQuery({
    queryKey: courseKeys.list(query),
    queryFn: ({ signal }) => courseService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCourse(slug: string | undefined) {
  return useQuery({
    queryKey: courseKeys.detail(slug ?? ''),
    queryFn: ({ signal }) => courseService.getBySlug(slug ?? '', signal),
    enabled: Boolean(slug),
  });
}

export function useLesson(id: string | undefined) {
  return useQuery({
    queryKey: courseKeys.lesson(id ?? ''),
    queryFn: ({ signal }) => courseService.getLesson(id ?? '', signal),
    enabled: Boolean(id),
    retry: false,
  });
}

export function useMyEnrollments(query: MyEnrollmentsQuery = {}) {
  const { status } = useSession();
  const fullQuery = { pageSize: MAX_PAGE_SIZE, ...query };

  return useQuery({
    queryKey: courseKeys.enrollmentList(fullQuery),
    queryFn: ({ signal }) => enrollmentService.mine(fullQuery, signal),
    enabled: status === 'authenticated',
  });
}

export function useEnrollmentForCourse(courseId: string | undefined): Enrollment | undefined {
  const { data } = useMyEnrollments();
  return data?.items.find((enrollment) => enrollment.courseId === courseId && enrollment.status !== 'Cancelled');
}

const enrollmentInvalidations = [courseKeys.enrollments, courseKeys.root] as const;

export function useEnroll() {
  const { t } = useTranslation('academies');

  return useApiMutation<Enrollment, string>({
    mutationFn: (courseId) => enrollmentService.enroll(courseId),
    invalidate: enrollmentInvalidations,
    successMessage: t('course.enrollSuccess'),
  });
}

export function useCancelEnrollment() {
  const { t } = useTranslation('academies');

  return useApiMutation<Enrollment, string>({
    mutationFn: (enrollmentId) => enrollmentService.cancel(enrollmentId),
    invalidate: enrollmentInvalidations,
    successMessage: t('course.cancelSuccess'),
  });
}

export function useCompleteLesson() {
  const { t } = useTranslation('academies');

  return useApiMutation<Enrollment, { enrollmentId: string; lessonId: string }>({
    mutationFn: ({ enrollmentId, lessonId }) => enrollmentService.completeLesson(enrollmentId, lessonId),
    invalidate: [courseKeys.enrollments],
    successMessage: t('lesson.completedMessage'),
  });
}
