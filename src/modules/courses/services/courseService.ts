import { http } from '@/shared/api';
import type { PagedResult } from '@/shared/api';

import type {
  AdminCourse,
  AdminCourseListQuery,
  AdminCourseSummary,
  AdminEnrollment,
  AdminEnrollmentListQuery,
  CourseDetails,
  CourseListQuery,
  CourseModule,
  CourseSummary,
  CourseWorkflowAction,
  Enrollment,
  Lesson,
  MyEnrollmentsQuery,
  SaveCourseRequest,
  SaveLessonRequest,
  SaveModuleRequest,
} from '../types/course.types';

export const courseService = {
  list(query: CourseListQuery, signal?: AbortSignal): Promise<PagedResult<CourseSummary>> {
    return http.get<PagedResult<CourseSummary>>('/courses', { params: query, signal });
  },
  getBySlug(slug: string, signal?: AbortSignal): Promise<CourseDetails> {
    return http.get<CourseDetails>(`/courses/${encodeURIComponent(slug)}`, { signal });
  },
  getLesson(id: string, signal?: AbortSignal): Promise<Lesson> {
    return http.get<Lesson>(`/lessons/${id}`, { signal });
  },
};

export const enrollmentService = {
  mine(query: MyEnrollmentsQuery, signal?: AbortSignal): Promise<PagedResult<Enrollment>> {
    return http.get<PagedResult<Enrollment>>('/enrollments', { params: query, signal });
  },
  enroll(courseId: string): Promise<Enrollment> {
    return http.post<Enrollment>('/enrollments', { courseId });
  },
  cancel(id: string): Promise<Enrollment> {
    return http.post<Enrollment>(`/enrollments/${id}/cancel`);
  },
  completeLesson(id: string, lessonId: string): Promise<Enrollment> {
    return http.post<Enrollment>(`/enrollments/${id}/lessons/${lessonId}/complete`);
  },
};

export const adminCourseService = {
  list(query: AdminCourseListQuery, signal?: AbortSignal): Promise<PagedResult<AdminCourseSummary>> {
    return http.get<PagedResult<AdminCourseSummary>>('/admin/courses', { params: query, signal });
  },
  get(id: string, signal?: AbortSignal): Promise<AdminCourse> {
    return http.get<AdminCourse>(`/admin/courses/${id}`, { signal });
  },
  create(request: SaveCourseRequest): Promise<AdminCourse> {
    return http.post<AdminCourse>('/admin/courses', request);
  },
  update(id: string, request: SaveCourseRequest): Promise<AdminCourse> {
    return http.put<AdminCourse>(`/admin/courses/${id}`, request);
  },
  runAction(id: string, action: CourseWorkflowAction): Promise<AdminCourse> {
    return http.post<AdminCourse>(`/admin/courses/${id}/${action}`);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/courses/${id}`);
  },
  createModule(courseId: string, request: SaveModuleRequest): Promise<CourseModule> {
    return http.post<CourseModule>(`/admin/courses/${courseId}/modules`, request);
  },
  updateModule(courseId: string, moduleId: string, request: SaveModuleRequest): Promise<CourseModule> {
    return http.put<CourseModule>(`/admin/courses/${courseId}/modules/${moduleId}`, request);
  },
  removeModule(courseId: string, moduleId: string): Promise<void> {
    return http.delete(`/admin/courses/${courseId}/modules/${moduleId}`);
  },
};

export const adminLessonService = {
  get(id: string, signal?: AbortSignal): Promise<Lesson> {
    return http.get<Lesson>(`/admin/lessons/${id}`, { signal });
  },
  create(moduleId: string, request: SaveLessonRequest): Promise<Lesson> {
    return http.post<Lesson>(`/admin/modules/${moduleId}/lessons`, request);
  },
  update(id: string, request: SaveLessonRequest): Promise<Lesson> {
    return http.put<Lesson>(`/admin/lessons/${id}`, request);
  },
  setPublished(id: string, published: boolean): Promise<Lesson> {
    return http.post<Lesson>(`/admin/lessons/${id}/${published ? 'publish' : 'unpublish'}`);
  },
  remove(id: string): Promise<void> {
    return http.delete(`/admin/lessons/${id}`);
  },
};

export const adminEnrollmentService = {
  list(query: AdminEnrollmentListQuery, signal?: AbortSignal): Promise<PagedResult<AdminEnrollment>> {
    return http.get<PagedResult<AdminEnrollment>>('/admin/enrollments', { params: query, signal });
  },
};
