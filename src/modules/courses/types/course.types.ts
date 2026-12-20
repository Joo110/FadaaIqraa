import type { PagedQuery } from '@/shared/api';
import type { CourseTranslation, LessonTranslation, ModuleTranslation } from '@/shared/types/translations';

export type CourseLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type CourseStatus = 'Draft' | 'Published' | 'Archived';
export type LessonType = 'Video' | 'Audio' | 'Text' | 'LiveSession';
export type EnrollmentStatus = 'Active' | 'Completed' | 'Cancelled';

export const COURSE_LEVELS: readonly CourseLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
export const COURSE_STATUSES: readonly CourseStatus[] = ['Draft', 'Published', 'Archived'];
export const LESSON_TYPES: readonly LessonType[] = ['Video', 'Audio', 'Text', 'LiveSession'];
export const ENROLLMENT_STATUSES: readonly EnrollmentStatus[] = ['Active', 'Completed', 'Cancelled'];
export const MAX_LESSON_MATERIALS = 30;

export interface CourseSummary {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  thumbnailUrl: string | null;
  level: CourseLevel;
  instructorName: string | null;
  languageCode: string;
  displayLanguageCode: string;
  academyId: string;
  academySlug: string;
  academyName: string;
  academyNameAr: string;
  academyNameEn: string | null;
  isFeatured: boolean;
  publishedAt: string | null;
  lessonCount: number;
  totalDurationMinutes: number;
}

export interface LessonOutline {
  id: string;
  title: string;
  summary: string | null;
  type: LessonType;
  durationMinutes: number | null;
  scheduledAt: string | null;
  isFreePreview: boolean;
  isPublished: boolean;
  displayOrder: number;
  /** Dashboard only: the languages the lesson has been translated into. */
  translationLanguages?: string[] | null;
}

export interface CourseModule {
  id: string;
  title: string;
  description: string | null;
  displayOrder: number;
  lessons: LessonOutline[];
  /** Dashboard only. */
  translations?: ModuleTranslation[] | null;
}

export interface CourseDetails {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  level: CourseLevel;
  instructorName: string | null;
  languageCode: string;
  displayLanguageCode: string;
  availableLanguages: string[];
  academyId: string;
  academySlug: string;
  academyName: string;
  academyNameAr: string;
  academyNameEn: string | null;
  isFeatured: boolean;
  publishedAt: string | null;
  enrollmentCount: number;
  isEnrolled: boolean;
  modules: CourseModule[];
}

export interface CourseListQuery extends PagedQuery {
  academyId?: string;
  academySlug?: string;
  level?: CourseLevel | '';
  language?: string;
  featured?: boolean;
  search?: string;
}

export interface LessonMaterial {
  id: string;
  title: string;
  url: string;
  displayOrder: number;
}

export interface Lesson {
  id: string;
  moduleId: string;
  moduleTitle: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  /** The language the course, and with it the lesson, was written in. */
  languageCode: string;
  displayLanguageCode: string;
  title: string;
  summary: string | null;
  type: LessonType;
  mediaUrl: string | null;
  body: string | null;
  durationMinutes: number | null;
  scheduledAt: string | null;
  displayOrder: number;
  isFreePreview: boolean;
  isPublished: boolean;
  materials: LessonMaterial[];
  /** Dashboard only. */
  translations?: LessonTranslation[] | null;
}

export interface Enrollment {
  id: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  courseLanguageCode: string;
  courseThumbnailUrl: string | null;
  status: EnrollmentStatus;
  enrolledAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  completedLessons: number;
  totalLessons: number;
  completedLessonIds: string[];
  progressPercent: number;
}

export interface MyEnrollmentsQuery extends PagedQuery {
  status?: EnrollmentStatus | '';
}

export interface AdminCourseListQuery extends PagedQuery {
  academyId?: string;
  status?: CourseStatus | '';
  level?: CourseLevel | '';
  search?: string;
}

export interface AdminCourseSummary {
  id: string;
  slug: string;
  title: string;
  level: CourseLevel;
  status: CourseStatus;
  academyId: string;
  academyName: string;
  academyNameAr: string;
  languageCode: string;
  isFeatured: boolean;
  displayOrder: number;
  moduleCount: number;
  lessonCount: number;
  enrollmentCount: number;
  publishedAt: string | null;
  createdAt: string;
  translationLanguages: string[];
}

export interface AdminCourse {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  instructorName: string | null;
  level: CourseLevel;
  status: CourseStatus;
  academyId: string;
  academyName: string;
  academyNameAr: string;
  languageId: string;
  languageCode: string;
  isFeatured: boolean;
  displayOrder: number;
  enrollmentCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
  modules: CourseModule[];
  translationLanguages: string[];
  translations: CourseTranslation[];
}

export interface SaveCourseRequest {
  academyId: string;
  languageId: string;
  title: string;
  slug: string | null;
  summary: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  instructorName: string | null;
  level: CourseLevel;
  isFeatured: boolean;
  displayOrder: number;
  /** The complete set of translations. Leave it out to keep the stored translations as they are. */
  translations?: CourseTranslation[];
}

export interface SaveModuleRequest {
  title: string;
  description: string | null;
  displayOrder: number;
  translations?: ModuleTranslation[];
}

export interface SaveLessonRequest {
  title: string;
  summary: string | null;
  type: LessonType;
  mediaUrl: string | null;
  body: string | null;
  durationMinutes: number | null;
  scheduledAt: string | null;
  displayOrder: number;
  isFreePreview: boolean;
  materials: Array<{ title: string; url: string }>;
  translations?: LessonTranslation[];
}

export type CourseWorkflowAction = 'publish' | 'unpublish' | 'archive' | 'restore';

export interface AdminEnrollmentListQuery extends PagedQuery {
  courseId?: string;
  status?: EnrollmentStatus | '';
}

export interface AdminEnrollment {
  id: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  courseId: string;
  courseTitle: string;
  courseLanguageCode: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  completedLessons: number;
}
